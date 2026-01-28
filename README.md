# Post Notion Sprint Summary from JIRA

Script inputs: current sprint name or number

1. Connect to JIRA API
2. Get the current Sprint
3. Get list of all items in the sprint
4. Draft a notion-compatible markdown message summarizing

The list of tickets should be:

1. Ordered by priority
2. Categorized under their EPIC

Ticket for each text should include:

1. Ticket number, e.g. PL-534
2. Title, e.g. "SPIKE: Investigate Excessive Connections on 4.0 Postgres"
3. Assignee, e.g. "ahmed.mustafa"
4. Priority, e.g. "High"
5. Status, e.g. "To Do"
6. Story Points, e.g. "8 Points"

List should be formatted like this:

- [title of epic](URL) (Assignee: assignee)
    - [title of story/task/sub-item](URL) | priority Priority | status | points Pts
    - [title of story/task/sub-item](URL) | priority Priority | status | points Pts **if-carried-over**

- If no epic exists for a story, put it at the root level.
- If item was part of previous sprint, mark as **Carried Over**

Example:

- [EPIC: launch new feature](https://launchgood.atlassian.net/browse/PL-785)
    - [New Feature: implement widget xyz](https://launchgood.atlassian.net/browse/PL-786) | High Priority | To Do | 5 Pts
    - [New Feature: do other thing foobar](https://launchgood.atlassian.net/browse/PL-786) | High Priority | To Do | 8 Pts
- [fix problem with foodangle](https://launchgood.atlassian.net/browse/PL-785) | Med Priority | In Progress | 3 Pts **Carried Over**

