export interface JiraConfig {
  baseUrl: string;
  email: string;
  apiToken: string;
  boardId: number;
}

export interface JiraSprint {
  id: number;
  name: string;
  state: 'active' | 'closed' | 'future';
  startDate?: string;
  endDate?: string;
}

export interface JiraUser {
  accountId: string;
  displayName: string;
  emailAddress?: string;
}

export interface JiraPriority {
  id: string;
  name: string;
}

export interface JiraStatus {
  name: string;
  statusCategory: {
    name: string;
  };
}

export interface JiraParent {
  key: string;
  summary: string;
  url: string;
  issueType: string;
}

export interface CarryOverInfo {
  sprintName: string;
  isPreviousSprint: boolean;
}

export interface JiraIssue {
  key: string;
  summary: string;
  assignee: JiraUser | null;
  priority: JiraPriority | null;
  status: JiraStatus;
  storyPoints: number | null;
  parent: JiraParent | null;
  carryOver: CarryOverInfo | null;
  url: string;
}

export interface GroupedIssues {
  parent: JiraParent | null;
  issues: JiraIssue[];
}
