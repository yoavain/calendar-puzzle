# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Layering

`src/common/` is the **pure game logic layer — no DOM dependencies, no React.** `src/client/` is the
UI layer; `src/server/` is the Fastify backend.

Directory-scoped guidance loads on demand when you work under those paths:

- `src/client/CLAUDE.md` — styling convention, drag-and-drop patterns, known mobile issues.
- `src/server/CLAUDE.md` — Fastify route generics.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the architecture overview and
[docs/DESIGN.md](docs/DESIGN.md) for schema information. The root [DESIGN.md](DESIGN.md) is a different file: it
holds the visual design system.

## Environments

Each environment runs on its own Proxmox LXC, with its own DNS and its own Postgres.
`scripts/deploy-proxmox.mjs` ships the built tree over SSH and restarts the `calendar-puzzle` systemd unit.
It ships no secrets; those live on each LXC.

| Environment | Deploy command | DB backup |
|---|---|---|
| **Dev** | `npm run deploy:dev` | `npm run backup:dev` |
| **Production** | `npm run deploy:production` | `npm run backup:production` |

**Every change must be deployed to Dev first and manually tested before being promoted to Production.**
Deploy to Production only after Dev validation.

- The server applies pending DB migrations at startup, so each deploy migrates that environment's DB.
  Back up an environment before a deploy that adds a migration. See
  [docs/DB_BACKUP_SETUP.md](docs/DB_BACKUP_SETUP.md) for backup, restore and rollback.
- `.node-version` sets the Node version on the LXC. The deploy installs that version when the LXC differs. After the service is healthy, it removes every other Node version from the LXC (`install-node --prune`).

## Testing

**Persistent end-to-end tests cover core flows only.** They run in CI on every change. They prove that the game stays
playable in all three layouts, through the real drag-and-drop package.

**Test each UX feature end to end, but ad hoc.** Drive the real app with `playwright-cli` (global skill), and keep any
script out of the repo. Use the default fresh profile; do not use `attach` or `--profile`. Report the result. Do not add the check to `test/e2e/` or to CI. A new feature, a bug fix or a ticket's
acceptance list is not a reason for a new persistent test. Add one only when the user asks.

Put logic tests in Jest. The manual Dev test above still applies to every change.

## Conventions

All commits should follow `<subject> – <description>` style.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- Use `graphify query "<question>"` for a concept question that has no single grep-able name. Example: "how do restored boards reconcile hints with the server". Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for one concept.
- When you know the identifier or file name, grep or read it directly. Do not run graphify first.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- Run `graphify update .` once at the end of a task that changed code (AST-only, no API cost). Do not run it after each edit.

## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage roles are used as-is: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
