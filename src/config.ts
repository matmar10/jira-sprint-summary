import dotenv from 'dotenv';
import { JiraConfig } from './types.js';

dotenv.config();

function getEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function loadConfig(): JiraConfig {
  return {
    baseUrl: getEnvVar('JIRA_BASE_URL').replace(/\/$/, ''),
    email: getEnvVar('JIRA_EMAIL'),
    apiToken: getEnvVar('JIRA_API_TOKEN'),
    boardId: parseInt(getEnvVar('JIRA_BOARD_ID'), 10),
  };
}
