# Post Notion Sprint Summary from JIRA

Generate Notion-compatible markdown summaries of JIRA sprints.

## Quickstart

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` to `.env` and fill in your JIRA credentials:

```bash
cp .env.example .env
```

Required variables:
- `JIRA_BASE_URL` - Your Atlassian URL (e.g., `https://yourcompany.atlassian.net`)
- `JIRA_EMAIL` - Your JIRA account email
- `JIRA_API_TOKEN` - [Generate an API token](https://id.atlassian.com/manage-profile/security/api-tokens)
- `JIRA_BOARD_ID` - The board ID containing your sprints

### 3. Run the script

```bash
# Generate summary for a specific sprint
npx tsx src/index.ts --sprint "Sprint 15: Kintai"

# List all available sprints
npx tsx src/index.ts --list-sprints

# Specify custom output file
npx tsx src/index.ts --sprint "Sprint 15" --output my-summary.md

# Exclude close-of-sprint section
npx tsx src/index.ts --sprint "Sprint 15" --no-close

# Include "Won't Do" items (excluded by default)
npx tsx src/index.ts --sprint "Sprint 15" --include-wont-do
```

### CLI Options

| Option | Description | Default |
|--------|-------------|---------|
| `--sprint, -s` | Sprint name to generate summary for | (required) |
| `--output, -o` | Output file path | `sprint-summary-{sprint-name}.md` |
| `--list-sprints, -l` | List all sprints on the board | `false` |
| `--close` | Include close-of-previous-sprint section | `true` |
| `--include-wont-do` | Include items with "Won't Do" status | `false` |
