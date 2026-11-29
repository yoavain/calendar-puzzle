/**
 * Resolves how the backup and restore scripts reach a database.
 *
 * Each environment's Postgres runs on its Proxmox LXC. The scripts reach it over SSH.
 */

import { ENVIRONMENTS, sshDestination, sshOptions } from "./proxmox-hosts.mjs";

export { ENVIRONMENTS };

const DB_USER = "puzzle";
const DB_NAME = "puzzle";

/**
 * Force a TCP connection on the LXC. Without -h, libpq uses the Unix socket, and
 * Debian's default pg_hba maps that to peer authentication: the OS user `deploy`
 * would have to BE the `puzzle` role, which it is not. TCP to loopback takes the
 * password path instead.
 */
const PG_HOST_ARGS = ["-h", "127.0.0.1"];

/**
 * psql continues after an error by default and still exits 0, so a partial restore
 * looks like a successful one. ON_ERROR_STOP makes it stop and report.
 *
 * --single-transaction is what makes that safe. Without it, stopping at the first
 * error leaves a half-restored database, which is worse than either finishing or
 * not starting. With it the restore is all-or-nothing.
 *
 * Together these turn "restoring a dump onto tables that already exist" from a wall
 * of ignored "already exists" errors into one clean, loud failure.
 */
const PSQL_RESTORE_ARGS = ["-v", "ON_ERROR_STOP=1", "--single-transaction"];

/**
 * Make the dump able to land on a populated database.
 *
 * A plain pg_dump emits CREATE but never DROP, so it only restores into an empty
 * database. That contradicts what the restore script's own banner promises, and it
 * is why restoring twice fails on "schema drizzle already exists".
 *
 * --clean emits DROP for every object it is about to create; --if-exists keeps those
 * DROPs quiet when the object is absent, so one dump serves both an empty target and
 * a populated one. Combined with --single-transaction on the restore, the drop and
 * the reload are one atomic step: a failure leaves the old data in place.
 */
const PG_DUMP_ARGS = ["--clean", "--if-exists"];

/** One line naming where the data comes from or goes to, for the console. */
export const describeTarget = (env) => `ssh ${sshDestination(env)}`;

/** Command that writes a plain-SQL dump to stdout. */
export const dumpCommand = (env) => ({
    command: "ssh",
    args: [...sshOptions(), sshDestination(env), "pg_dump", ...PG_DUMP_ARGS, ...PG_HOST_ARGS, "-U", DB_USER, DB_NAME]
});

/** Command that reads a plain-SQL dump from stdin. */
export const restoreCommand = (env) => ({
    command: "ssh",
    args: [...sshOptions(), sshDestination(env), "psql", ...PSQL_RESTORE_ARGS, ...PG_HOST_ARGS, "-U", DB_USER, DB_NAME]
});
