# Database Backup & Restore

Each environment's Postgres runs on its Proxmox LXC. The backup and restore scripts reach it over SSH as
the deploy account, with the same key and host settings as `npm run deploy:<env>`.

- `scripts/db-backup.js` streams a plain-SQL `pg_dump` from the LXC to a local file.
- `scripts/db-restore.js` streams a local file back into `psql` on the LXC, after a Y/N prompt.
- `scripts/db-target.mjs` builds the remote commands. Read its comments for the flag choices.

## Behavior

- **Dumps restore onto a populated database.** `pg_dump --clean --if-exists` emits a `DROP` before each `CREATE`.
- **Restores are all-or-nothing.** `psql --single-transaction -v ON_ERROR_STOP=1` stops at the first error and rolls back. A failed restore leaves the old data in place.
- **A restore replaces the whole database.** The tables and the `drizzle` migrations schema are both replaced.
- **Production to Dev is allowed.** `--from production` seeds Dev with real data, for example to rehearse a migration.
- **Dev to Production is refused.** No flag overrides this.

## Setup

Add these keys to `.env`. The deploy script uses the same SSH keys.

| Key | Required | Meaning |
|---|---|---|
| `CALENDAR_PUZZLE_DB_BACKUP_PATH` | yes | Local backup directory, e.g. `C:\Backups\calendar-puzzle`. The script creates it. |
| `CALENDAR_PUZZLE_DEV_HOST` | yes | Address of the Dev LXC |
| `CALENDAR_PUZZLE_PRODUCTION_HOST` | yes | Address of the Production LXC |
| `CALENDAR_PUZZLE_DEPLOY_USER` | no | SSH user. Default: `deploy`. |
| `CALENDAR_PUZZLE_SSH_KEY` | no | Private key path. Default: `~/.ssh/id_ed25519_calpuzzle`. |

SSH runs with `BatchMode=yes`, so it never prompts. A key with a passphrase works only when `ssh-agent`
holds it.

## Back up

```bash
npm run backup:dev
npm run backup:production
```

The output is `<CALENDAR_PUZZLE_DB_BACKUP_PATH>\YYYY-MM-DD-<env>.sql`. The date is the local date at
backup time.

**One file per environment per day.** A second backup of the same environment on the same day overwrites
the first. Before a deploy that runs a migration, back up that environment. Do not back it up again that
day, or copy the file somewhere else first.

## Restore

Restores are manual and interactive. The script shows the target and the source file, then asks for `Y`.

```bash
npm run restore:dev -- --date 2026-05-15
npm run restore:production -- --date 2026-05-15

# Seed Dev from a Production backup
npm run restore:dev -- --from production --date 2026-05-15
```

A restore does not change the deployed code. To roll back a release that ran a migration, restore the
backup, then deploy the previous release.

### Restore a backup from before the hard or easy mode tables

Some tables reference `users`. A backup from before their migration does not contain them, so the restore cannot drop
`users`. It stops with `cannot drop constraint users_pkey` and rolls back. The database keeps its data.

Drop the tables that the backup does not contain first. The restore then succeeds. The next start of the service runs the
migration again.

| Backup from before | Tables to drop |
|---|---|
| `0009_easy_mode_table` | `easy_puzzle_stats` |
| `0008_hard_mode_tables` | `easy_puzzle_stats`, `hard_puzzle_stats`, `hard_streak_days`, `hard_solutions` |

```bash
ssh <deploy user>@<LXC host> psql -h 127.0.0.1 -U puzzle puzzle -c "DROP TABLE easy_puzzle_stats"
npm run restore:dev -- --date 2026-05-15
```

Dropping a table deletes the progress in it. Before easy mode is released, `easy_puzzle_stats` is empty.

## Restore from a Proxmox snapshot

Use this when no local `.sql` file exists for the date. The Proxmox host backs up each LXC every night.

The first step needs root on the Proxmox host, so its script lives in the `network` repo, at
`proxmox/scripts/pg-from-snapshot.mjs`. That repo's `proxmox/README.md` lists the CTIDs.

1. From the `network` repo, get the dump and read the diff. The script never writes to the live LXC.

   ```bash
   node proxmox/scripts/pg-from-snapshot.mjs --ct <ctid> --db puzzle --date 2026-11-03 \
     --label production --stop-service calendar-puzzle
   ```

   The script prints an output directory with two files. `snapshot/` holds the backup. `live/` holds the rollback copy.
   Add `--storage pbs` for a date older than the last 3 nights.

2. Read the diff. A restore undoes every row in it.

3. From this repo, restore the snapshot file. The variable overrides the directory in `.env`, for this one run.

   ```bash
   CALENDAR_PUZZLE_DB_BACKUP_PATH="<output-dir>/snapshot" npm run restore:production -- --date 2026-11-03
   ```

4. To roll back, run the same command with `<output-dir>/live` and the date in that file's name.

5. Delete the output directory. Both files hold real user data.

For Dev, use the Dev CTID, `--label dev` and `npm run restore:dev`.

## Scheduled daily backups

Run in PowerShell as Administrator. `-Force` replaces a task of the same name.

```powershell
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries

# Dev: daily at 3:00 AM
$action  = New-ScheduledTaskAction `
    -Execute "cmd.exe" `
    -Argument "/c npm run backup:dev" `
    -WorkingDirectory "C:\Dev\_MISC\calendar-puzzle"
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CalendarPuzzle-Backup-Dev" -Force `
    -Action $action -Trigger $trigger -Settings $settings `
    -Description "Daily pg_dump of calendar-puzzle dev DB"

# Production: daily at 3:15 AM
$action  = New-ScheduledTaskAction `
    -Execute "cmd.exe" `
    -Argument "/c npm run backup:production" `
    -WorkingDirectory "C:\Dev\_MISC\calendar-puzzle"
$trigger = New-ScheduledTaskTrigger -Daily -At 3:15am
Register-ScheduledTask -TaskName "CalendarPuzzle-Backup-Production" -Force `
    -Action $action -Trigger $trigger -Settings $settings `
    -Description "Daily pg_dump of calendar-puzzle production DB"
```

To test a task, open Task Scheduler (`taskschd.msc`), right-click the task, and select **Run**. A new
`.sql` file with today's date appears in the backup directory.

A scheduled backup needs three conditions:

1. The machine is on.
2. The machine reaches the LXC over the network.
3. SSH reaches the LXC without a prompt (see Setup).

There is no automatic cleanup. Delete old files in the backup directory by hand.

## Troubleshooting

| Symptom | Check |
|---|---|
| `CALENDAR_PUZZLE_<ENV>_HOST is not set` | Add the key to `.env`. |
| `Permission denied (publickey)` or a timeout | Run the command by hand. Check the key path and that the LXC is up. |
| `backup file is empty` / `pg_dump exited with code N` | Read the `[pg_dump stderr]` lines. Postgres on the LXC may be down. |
| Task shows "Did not complete" | Run `npm run backup:<env>` by hand and read the output. |
