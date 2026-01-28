# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A script that generates Notion-compatible markdown summaries of JIRA sprints. It connects to the JIRA API, retrieves sprint items, and formats them as a hierarchical list organized by Epic and priority.

## Output Format

Sprint summaries should be formatted as:
- Items grouped under their parent Epic (with Epic title and URL)
- Items without an Epic appear at root level
- Each item shows: title (linked), priority, status, story points
- Items carried over from previous sprints are marked with **Carried Over**

## Required APIs

- JIRA API: Sprint data, tickets, epics, priorities, assignees
