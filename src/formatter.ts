import { JiraIssue, JiraSprint, GroupedIssues } from './types.js';

const PRIORITY_ORDER: Record<string, number> = {
  Highest: 1,
  High: 2,
  Medium: 3,
  Low: 4,
  Lowest: 5,
};

function formatDate(dateString: string | undefined): string {
  if (!dateString) return 'TBD';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

interface FormatOptions {
  includeClose?: boolean;
  includeWontDo?: boolean;
  previousSprint?: JiraSprint | null;
  previousSprintIssues?: JiraIssue[] | null;
  currentSprintIssues?: JiraIssue[] | null;
}

export function formatSprintSummary(
  sprint: JiraSprint,
  issues: JiraIssue[],
  options: FormatOptions = {}
): string {
  const filteredIssues = options.includeWontDo
    ? issues
    : issues.filter((issue) => issue.status.name !== "Won't Do");

  const grouped = groupByParent(filteredIssues);
  const sortedGroups = sortGroups(grouped);

  const lines: string[] = [];

  const startDate = formatDate(sprint.startDate);
  const endDate = formatDate(sprint.endDate);
  lines.push(`*Platform Pod Sprint Plan Summary - "${sprint.name}" | ${startDate} - ${endDate}*`);

  const totalPoints = filteredIssues.reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0);
  const newPoints = filteredIssues
    .filter((issue) => issue.carryOver === null)
    .reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0);
  const carriedOverPoints = filteredIssues
    .filter((issue) => issue.carryOver?.isPreviousSprint === true)
    .reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0);
  const otherPoints = filteredIssues
    .filter((issue) => issue.carryOver !== null && issue.carryOver.isPreviousSprint === false)
    .reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0);
  lines.push(`_*Story Points* Total Booked: ${totalPoints} | New: ${newPoints} | Carried Over: ${carriedOverPoints} | Other: ${otherPoints}_`);
  lines.push('');

  lines.push(...formatIssueGroups(sortedGroups));

  if (options.includeClose && options.previousSprint && options.previousSprintIssues) {
    const prevSprint = options.previousSprint;
    const prevIssues = options.includeWontDo
      ? options.previousSprintIssues
      : options.previousSprintIssues.filter((issue) => issue.status.name !== "Won't Do");

    // Completed issues = issues still in previous sprint with Done status
    const completedIssues = prevIssues.filter((issue) => issue.status.statusCategory.name === 'Done');

    // Carried over issues = current sprint issues that came from the previous sprint
    const currentIssues = options.currentSprintIssues ?? [];
    const carriedOverFromPrev = options.includeWontDo
      ? currentIssues.filter((issue) => issue.carryOver?.isPreviousSprint === true)
      : currentIssues.filter((issue) => issue.carryOver?.isPreviousSprint === true && issue.status.name !== "Won't Do");

    const completedGrouped = groupByParent(completedIssues);
    const completedSortedGroups = sortGroups(completedGrouped);

    const carriedOverGrouped = groupByParent(carriedOverFromPrev);
    const carriedOverSortedGroups = sortGroups(carriedOverGrouped);

    const prevStartDate = formatDate(prevSprint.startDate);
    const prevEndDate = formatDate(prevSprint.endDate);

    lines.push('');
    lines.push(`*Close of ${prevSprint.name} | ${prevStartDate} - ${prevEndDate}*`);

    const completedPoints = completedIssues.reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0);
    const carriedOverClosePoints = carriedOverFromPrev.reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0);
    const prevTotalPoints = completedPoints + carriedOverClosePoints;
    lines.push(`_*Story Points* Total Booked: ${prevTotalPoints} | Completed: ${completedPoints} | Carried Over: ${carriedOverClosePoints}_`);

    if (completedIssues.length > 0) {
      lines.push('');
      lines.push('Completed');
      lines.push('');
      lines.push(...formatIssueGroups(completedSortedGroups));
    }

    if (carriedOverFromPrev.length > 0) {
      lines.push('');
      lines.push('Carried Over');
      lines.push('');
      lines.push(...formatIssueGroups(carriedOverSortedGroups));
    }
  }

  return lines.join('\n');
}

function formatIssueGroups(sortedGroups: GroupedIssues[]): string[] {
  const lines: string[] = [];

  for (const group of sortedGroups) {
    const sortedIssues = sortByPriority(group.issues);

    if (group.parent) {
      lines.push(`- [${group.parent.summary}](${group.parent.url})`);
      for (const issue of sortedIssues) {
        lines.push(`    ${formatIssue(issue)}`);
      }
    } else {
      for (const issue of sortedIssues) {
        lines.push(formatIssue(issue));
      }
    }
  }

  return lines;
}

function groupByParent(issues: JiraIssue[]): GroupedIssues[] {
  const parentMap = new Map<string | null, JiraIssue[]>();

  for (const issue of issues) {
    const parentKey = issue.parent?.key ?? null;
    if (!parentMap.has(parentKey)) {
      parentMap.set(parentKey, []);
    }
    parentMap.get(parentKey)!.push(issue);
  }

  const groups: GroupedIssues[] = [];

  for (const [parentKey, groupIssues] of parentMap) {
    const parent = parentKey ? groupIssues[0].parent : null;
    groups.push({ parent, issues: groupIssues });
  }

  return groups;
}

function sortGroups(groups: GroupedIssues[]): GroupedIssues[] {
  return groups.sort((a, b) => {
    if (a.parent && !b.parent) return -1;
    if (!a.parent && b.parent) return 1;
    if (a.parent && b.parent) {
      return a.parent.summary.localeCompare(b.parent.summary);
    }
    return 0;
  });
}

function sortByPriority(issues: JiraIssue[]): JiraIssue[] {
  return [...issues].sort((a, b) => {
    const priorityA = a.priority ? PRIORITY_ORDER[a.priority.name] ?? 99 : 99;
    const priorityB = b.priority ? PRIORITY_ORDER[b.priority.name] ?? 99 : 99;
    return priorityA - priorityB;
  });
}

function formatIssue(issue: JiraIssue): string {
  const parts: string[] = [];

  parts.push(`- [${issue.summary}](${issue.url})`);

  const assigneeName = issue.assignee?.displayName ?? 'Unassigned';
  parts.push(assigneeName);

  if (issue.priority) {
    parts.push(`${issue.priority.name} Priority`);
  }

  parts.push(issue.status.name);

  if (issue.storyPoints !== null) {
    parts.push(`${issue.storyPoints} Pts`);
  }

  let line = parts[0] + ' | ' + parts.slice(1).join(' | ');

  if (issue.carryOver) {
    if (issue.carryOver.isPreviousSprint) {
      line += ' **Carried Over**';
    } else {
      line += ` **from ${issue.carryOver.sprintName}**`;
    }
  }

  return line;
}
