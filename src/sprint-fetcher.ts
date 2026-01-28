import { JiraClient } from './jira-client.js';
import { JiraIssue, JiraSprint, JiraParent, CarryOverInfo } from './types.js';

interface SprintContext {
  previousSprint: JiraSprint | null;
  sprintMap: Map<number, string>;
}

export interface SprintData {
  issues: JiraIssue[];
  previousSprint: JiraSprint | null;
}

export class SprintFetcher {
  private client: JiraClient;
  private boardId: number;
  private parentCache: Map<string, JiraParent> = new Map();

  constructor(client: JiraClient, boardId: number) {
    this.client = client;
    this.boardId = boardId;
  }

  async fetchSprint(sprintName: string): Promise<JiraSprint> {
    const sprint = await this.client.findSprintByName(this.boardId, sprintName);
    if (!sprint) {
      throw new Error(`Sprint "${sprintName}" not found`);
    }
    return sprint;
  }

  async fetchSprintIssues(sprint: JiraSprint): Promise<SprintData> {
    // Build the sprint name cache for resolving changelog sprint names to IDs
    await this.client.buildSprintNameCache(this.boardId);

    const rawIssues = await this.client.getSprintIssues(sprint.id);
    const sprintContext = await this.client.getSprintContext(this.boardId, sprint);

    const issues: JiraIssue[] = [];

    for (const raw of rawIssues) {
      const issue = await this.transformIssue(raw, sprintContext);
      issues.push(issue);
    }

    return {
      issues,
      previousSprint: sprintContext.previousSprint,
    };
  }

  async fetchPreviousSprintIssues(previousSprint: JiraSprint): Promise<JiraIssue[]> {
    const rawIssues = await this.client.getSprintIssuesWithHistory(previousSprint.id);

    const issues: JiraIssue[] = [];

    for (const raw of rawIssues) {
      const issue = await this.transformIssueForClose(raw, previousSprint.id);
      issues.push(issue);
    }

    return issues;
  }

  private async transformIssueForClose(raw: any, sprintId: number): Promise<JiraIssue> {
    const fields = raw.fields;

    let parent: JiraParent | null = null;
    if (fields.parent) {
      parent = await this.getParent(fields.parent.key, fields.parent.fields);
    }

    const currentSprints = fields.customfield_10020 || [];
    const stillInSprint = currentSprints.some((s: any) => s.id === sprintId);

    const isCompleted = fields.status.statusCategory.name === 'Done';
    const wasCarriedOver = !isCompleted && !stillInSprint;

    return {
      key: raw.key,
      summary: fields.summary,
      assignee: fields.assignee
        ? {
            accountId: fields.assignee.accountId,
            displayName: fields.assignee.displayName,
            emailAddress: fields.assignee.emailAddress,
          }
        : null,
      priority: fields.priority
        ? {
            id: fields.priority.id,
            name: fields.priority.name,
          }
        : null,
      status: {
        name: fields.status.name,
        statusCategory: {
          name: fields.status.statusCategory.name,
        },
      },
      storyPoints: fields.customfield_10068 ?? null,
      parent,
      carryOver: wasCarriedOver ? { sprintName: '', isPreviousSprint: true } : null,
      url: this.client.getIssueUrl(raw.key),
    };
  }

  private async transformIssue(raw: any, context: SprintContext): Promise<JiraIssue> {
    const fields = raw.fields;

    let parent: JiraParent | null = null;
    if (fields.parent) {
      parent = await this.getParent(fields.parent.key, fields.parent.fields);
    }

    const carryOver = await this.getCarryOverInfo(raw.key, context);

    return {
      key: raw.key,
      summary: fields.summary,
      assignee: fields.assignee
        ? {
            accountId: fields.assignee.accountId,
            displayName: fields.assignee.displayName,
            emailAddress: fields.assignee.emailAddress,
          }
        : null,
      priority: fields.priority
        ? {
            id: fields.priority.id,
            name: fields.priority.name,
          }
        : null,
      status: {
        name: fields.status.name,
        statusCategory: {
          name: fields.status.statusCategory.name,
        },
      },
      storyPoints: fields.customfield_10068 ?? null,
      parent,
      carryOver,
      url: this.client.getIssueUrl(raw.key),
    };
  }

  private async getCarryOverInfo(issueKey: string, context: SprintContext): Promise<CarryOverInfo | null> {
    const sprintHistory = await this.client.getIssueSprintHistory(issueKey);

    // First, check if the previous sprint is in the history - this takes priority
    if (context.previousSprint && sprintHistory.includes(context.previousSprint.id)) {
      return {
        sprintName: context.sprintMap.get(context.previousSprint.id) ?? context.previousSprint.name,
        isPreviousSprint: true,
      };
    }

    // Otherwise, find the first older sprint in the history
    for (const sprintId of sprintHistory) {
      if (context.sprintMap.has(sprintId)) {
        const sprintName = context.sprintMap.get(sprintId)!;
        return { sprintName, isPreviousSprint: false };
      }
    }

    return null;
  }

  private async getParent(parentKey: string, parentFields?: any): Promise<JiraParent> {
    if (this.parentCache.has(parentKey)) {
      return this.parentCache.get(parentKey)!;
    }

    let summary: string;
    let issueType: string;

    if (parentFields?.summary && parentFields?.issuetype?.name) {
      summary = parentFields.summary;
      issueType = parentFields.issuetype.name;
    } else {
      const parentData = await this.client.getIssue(parentKey);
      summary = parentData.fields.summary;
      issueType = parentData.fields.issuetype?.name ?? 'Unknown';
    }

    const parent: JiraParent = {
      key: parentKey,
      summary,
      url: this.client.getIssueUrl(parentKey),
      issueType,
    };

    this.parentCache.set(parentKey, parent);
    return parent;
  }
}
