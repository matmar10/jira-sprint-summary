import { writeFileSync } from 'fs';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import { loadConfig } from './config.js';
import { JiraClient } from './jira-client.js';
import { SprintFetcher } from './sprint-fetcher.js';
import { formatSprintSummary } from './formatter.js';

interface Arguments {
  sprint: string;
  output?: string;
  listSprints?: boolean;
  close?: boolean;
  includeWontDo?: boolean;
}

async function main() {
  const argv = await yargs(hideBin(process.argv))
    .usage('Usage: $0 --sprint <sprint-name> [options]')
    .option('sprint', {
      alias: 's',
      type: 'string',
      description: 'Sprint name or number to generate summary for',
    })
    .option('output', {
      alias: 'o',
      type: 'string',
      description: 'Output file path (defaults to sprint-summary-<name>.md)',
    })
    .option('list-sprints', {
      alias: 'l',
      type: 'boolean',
      description: 'List all available sprints',
    })
    .option('close', {
      alias: 'c',
      type: 'boolean',
      default: true,
      description: 'Include close-of-sprint summary section',
    })
    .option('include-wont-do', {
      type: 'boolean',
      default: false,
      description: 'Include items with "Won\'t Do" status (excluded by default)',
    })
    .check((argv) => {
      if (!argv.listSprints && !argv.sprint) {
        throw new Error('You must provide --sprint or use --list-sprints');
      }
      return true;
    })
    .example('$0 --sprint "Sprint 42"', 'Generate summary for Sprint 42')
    .example('$0 -s "Sprint 42" -o summary.md', 'Generate summary to specific file')
    .example('$0 -s "Sprint 42" --close', 'Include close-of-sprint summary')
    .example('$0 --list-sprints', 'List all available sprints')
    .help()
    .alias('help', 'h')
    .parse() as Arguments;

  try {
    console.log('Loading configuration...');
    const config = loadConfig();

    console.log('Connecting to JIRA...');
    const client = new JiraClient(config);

    if (argv.listSprints) {
      console.log('Fetching sprints...\n');
      const sprints = await client.getSprints(config.boardId);
      console.log('Available sprints:');
      for (const sprint of sprints) {
        console.log(`  - ${sprint.name} (ID: ${sprint.id}, State: ${sprint.state})`);
      }
      return;
    }

    const fetcher = new SprintFetcher(client, config.boardId);

    console.log(`Finding sprint "${argv.sprint}"...`);
    const sprint = await fetcher.fetchSprint(argv.sprint);
    console.log(`Found sprint: ${sprint.name} (ID: ${sprint.id})`);

    console.log('Fetching sprint issues...');
    const sprintData = await fetcher.fetchSprintIssues(sprint);
    console.log(`Found ${sprintData.issues.length} issues`);

    let previousSprintIssues = null;
    if (argv.close && sprintData.previousSprint) {
      console.log(`Fetching previous sprint issues (${sprintData.previousSprint.name})...`);
      previousSprintIssues = await fetcher.fetchPreviousSprintIssues(sprintData.previousSprint);
      console.log(`Found ${previousSprintIssues.length} issues in previous sprint`);
    }

    console.log('Generating summary...');
    const summary = formatSprintSummary(sprint, sprintData.issues, {
      includeClose: argv.close,
      includeWontDo: argv.includeWontDo,
      previousSprint: sprintData.previousSprint,
      previousSprintIssues,
      currentSprintIssues: sprintData.issues,
    });

    const paramCase = sprint.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const outputFile = argv.output ?? `sprint-summary-${paramCase}.md`;

    writeFileSync(outputFile, summary, 'utf-8');
    console.log(`Summary written to ${outputFile}`);

    console.log('\n--- Preview ---\n');
    console.log(summary);
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Error: ${error.message}`);
    } else {
      console.error('An unexpected error occurred');
    }
    process.exit(1);
  }
}

main();
