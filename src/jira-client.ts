import axios, { AxiosInstance } from 'axios';
import { JiraConfig, JiraSprint } from './types.js';

export class JiraClient {
  private client: AxiosInstance;
  private baseUrl: string;

  constructor(config: JiraConfig) {
    this.baseUrl = config.baseUrl;
    const auth = Buffer.from(`${config.email}:${config.apiToken}`).toString('base64');

    this.client = axios.create({
      baseURL: config.baseUrl,
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
    });
  }

  async getSprints(boardId: number): Promise<JiraSprint[]> {
    const sprints: JiraSprint[] = [];
    let startAt = 0;
    const maxResults = 50;

    while (true) {
      const response = await this.client.get(`/rest/agile/1.0/board/${boardId}/sprint`, {
        params: { startAt, maxResults },
      });

      sprints.push(...response.data.values);

      if (response.data.isLast || response.data.values.length === 0) {
        break;
      }
      startAt += maxResults;
    }

    return sprints;
  }

  async findSprintByName(boardId: number, sprintName: string): Promise<JiraSprint | null> {
    const sprints = await this.getSprints(boardId);
    const normalizedSearch = sprintName.toLowerCase().trim();

    return (
      sprints.find(
        (s) =>
          s.name.toLowerCase() === normalizedSearch ||
          s.name.toLowerCase().includes(normalizedSearch)
      ) || null
    );
  }

  async getSprintIssues(sprintId: number): Promise<any[]> {
    const issues: any[] = [];
    let startAt = 0;
    const maxResults = 50;

    while (true) {
      const response = await this.client.get(`/rest/agile/1.0/sprint/${sprintId}/issue`, {
        params: {
          startAt,
          maxResults,
          fields: 'summary,assignee,priority,status,customfield_10068,parent,issuetype',
        },
      });

      issues.push(...response.data.issues);

      if (startAt + maxResults >= response.data.total) {
        break;
      }
      startAt += maxResults;
    }

    return issues;
  }

  async getIssue(issueKey: string): Promise<any> {
    const response = await this.client.get(`/rest/api/3/issue/${issueKey}`, {
      params: {
        fields: 'summary,assignee,priority,status,customfield_10068,parent,issuetype',
      },
    });
    return response.data;
  }

  async getSprintContext(
    boardId: number,
    currentSprint: JiraSprint
  ): Promise<{ previousSprint: JiraSprint | null; sprintMap: Map<number, string> }> {
    const sprints = await this.getSprints(boardId);

    const sortedSprints = sprints
      .filter((s) => s.startDate)
      .sort((a, b) => new Date(b.startDate!).getTime() - new Date(a.startDate!).getTime());

    const currentIndex = sortedSprints.findIndex((s) => s.id === currentSprint.id);

    // Build a map of sprint ID to name for all previous sprints
    const sprintMap = new Map<number, string>();
    if (currentIndex !== -1) {
      for (const s of sortedSprints.slice(currentIndex + 1)) {
        sprintMap.set(s.id, s.name);
      }
    }

    // Get the immediately previous sprint
    const previousSprint =
      currentIndex !== -1 && currentIndex < sortedSprints.length - 1
        ? sortedSprints[currentIndex + 1]
        : null;

    return { previousSprint, sprintMap };
  }

  async getSprintIssuesWithHistory(sprintId: number): Promise<any[]> {
    const issues: any[] = [];
    let startAt = 0;
    const maxResults = 50;

    while (true) {
      const response = await this.client.get(`/rest/agile/1.0/sprint/${sprintId}/issue`, {
        params: {
          startAt,
          maxResults,
          fields: 'summary,assignee,priority,status,customfield_10068,parent,issuetype,customfield_10020',
        },
      });

      issues.push(...response.data.issues);

      if (startAt + maxResults >= response.data.total) {
        break;
      }
      startAt += maxResults;
    }

    return issues;
  }

  async getIssueSprintHistory(issueKey: string): Promise<number[]> {
    const response = await this.client.get(`/rest/api/3/issue/${issueKey}`, {
      params: {
        fields: 'customfield_10020',
        expand: 'changelog',
      },
    });

    // Collect all sprint IDs from both current field and changelog history
    const sprintIds = new Set<number>();

    // Add current sprint associations
    const sprintField = response.data.fields.customfield_10020;
    if (sprintField && Array.isArray(sprintField)) {
      for (const s of sprintField) {
        sprintIds.add(s.id);
      }
    }

    // Parse changelog to find all historical sprint associations
    const changelog = response.data.changelog;
    if (changelog && changelog.histories) {
      for (const history of changelog.histories) {
        for (const item of history.items) {
          if (item.field === 'Sprint') {
            // Parse sprint names from "from" and "to" strings
            // Format: "Sprint 13: Ikitsuki, Sprint 14: JK"
            const fromSprints = this.parseSprintNamesFromChangelog(item.fromString);
            const toSprints = this.parseSprintNamesFromChangelog(item.toString);

            // We need to resolve names to IDs, so store the names temporarily
            // and resolve them later using the sprint cache
            for (const name of [...fromSprints, ...toSprints]) {
              const id = this.sprintNameToIdCache.get(name);
              if (id) {
                sprintIds.add(id);
              }
            }
          }
        }
      }
    }

    return Array.from(sprintIds);
  }

  private sprintNameToIdCache = new Map<string, number>();

  async buildSprintNameCache(boardId: number): Promise<void> {
    const sprints = await this.getSprints(boardId);
    for (const sprint of sprints) {
      this.sprintNameToIdCache.set(sprint.name, sprint.id);
    }
  }

  private parseSprintNamesFromChangelog(sprintString: string | null): string[] {
    if (!sprintString) return [];
    // Sprint names are comma-separated
    return sprintString.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
  }

  getIssueUrl(issueKey: string): string {
    return `${this.baseUrl}/browse/${issueKey}`;
  }
}
