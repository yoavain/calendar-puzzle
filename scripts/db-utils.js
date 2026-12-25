/* eslint-disable no-console */
import pg from "pg";

/**
 * DB utility CLI.
 * Usage: node scripts/db-utils.js <command> [flags]
 *
 * Requires DATABASE_URL env var.
 */

const printUsage = () => {
    console.log("Usage: node scripts/db-utils.js <command> [flags]");
    console.log("");
    console.log("Commands:");
    console.log("  hint-list  --id <id> [--mode <easy|normal|hard>]            List puzzles where the user used hints, with the count");
    console.log("  hint-clear --id <id> --date <MM-DD> [--mode normal]         Clear all hints for a user on a date");
    console.log("  hint-clear --id <id> --date <MM-DD-W> --mode hard           Clear all hints for a user on a hard puzzle");
    console.log("  hint-clear --id <id> --date <DD> --mode easy                Clear all hints for a user on an easy puzzle");
    console.log("");
    console.log("A hard puzzle is MM-DD-W, where W is the weekday (0 is Sunday, 6 is Saturday).");
    console.log("");
    console.log("Hint #2 and later each cost a token, and the balance is derived from the hint counts,");
    console.log("so hint-clear refunds one token for every hint after the first on that date.");
};

const withPool = async (fn) => {
    if (!process.env.DATABASE_URL) {
        console.error("Error: DATABASE_URL env var is not set.");
        process.exit(1);
    }
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    try {
        await fn(pool);
    }
    finally {
        await pool.end();
    }
};

const parseFlags = (args, allowed) => {
    const result = {};
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (!arg.startsWith("--")) {
            throw new Error(`Unexpected argument: ${arg}`);
        }
        const name = arg.slice(2);
        if (!allowed.includes(name)) {
            throw new Error(`Unknown flag: --${name}`);
        }
        const value = args[i + 1];
        if (value === undefined || value.startsWith("--")) {
            throw new Error(`Flag --${name} requires a value.`);
        }
        result[name] = value;
        i++;
    }
    return result;
};

// Each mode has its own stats table. A hard puzzle also has a weekday, and an easy puzzle has the day only.
const MODES = {
    easy: { table: "easy_puzzle_stats", keyColumns: ["day"], pattern: /^(?<day>\d{2})$/, expected: "DD" },
    normal: { table: "user_puzzle_stats", keyColumns: ["month", "day"], pattern: /^(?<month>\d{2})-(?<day>\d{2})$/, expected: "MM-DD" },
    hard: { table: "hard_puzzle_stats", keyColumns: ["month", "day", "weekday"], pattern: /^(?<month>\d{2})-(?<day>\d{2})-(?<weekday>[0-6])$/, expected: "MM-DD-W" }
};

const getMode = (name = "normal") => {
    if (!MODES[name]) {
        throw new Error(`Unknown mode "${name}". Expected easy, normal or hard.`);
    }
    return MODES[name];
};

const formatPuzzle = ({ month, day, weekday }) => {
    const dd = String(day).padStart(2, "0");
    if (month === undefined) {
        return dd;
    }
    const mm = String(month + 1).padStart(2, "0");
    return weekday === undefined ? `${mm}-${dd}` : `${mm}-${dd}-${weekday}`;
};

/** The key values of a puzzle, in the order of the mode's key columns. */
const parsePuzzle = (mode, text) => {
    const match = mode.pattern.exec(text);
    if (!match) {
        throw new Error(`Invalid puzzle "${text}". Expected ${mode.expected}.`);
    }
    // A field that the mode does not have stays undefined
    const { month, day, weekday } = Object.fromEntries(Object.entries(match.groups).map(([name, digits]) => [name, parseInt(digits, 10)]));
    if (month < 1 || month > 12) {
        throw new Error(`Invalid month in "${text}". Expected 01-12.`);
    }
    if (day < 1 || day > 31) {
        throw new Error(`Invalid day in "${text}". Expected 01-31.`);
    }
    return { ...(month !== undefined && { month: month - 1 }), day, ...(weekday !== undefined && { weekday }) };
};

const listHints = async (userId, mode) => {
    await withPool(async (pool) => {
        const { rows } = await pool.query(
            `SELECT ${mode.keyColumns.join(", ")}, hints_used
             FROM ${mode.table}
             WHERE user_id = $1 AND hints_used > 0
             ORDER BY ${mode.keyColumns.join(", ")}`,
            [userId]
        );

        if (rows.length === 0) {
            console.log(`No hints used by user ${userId}.`);
            return;
        }

        console.log(`Hints used by user ${userId} (${rows.length}):`);
        for (const { hints_used: hintsUsed, ...puzzle } of rows) {
            console.log(`  ${formatPuzzle(puzzle)}  ${hintsUsed} hint${hintsUsed === 1 ? "" : "s"}`);
        }
    });
};

const clearHint = async (userId, mode, puzzle) => {
    await withPool(async (pool) => {
        const label = formatPuzzle(puzzle);
        const where = mode.keyColumns.map((column, i) => `${column} = $${i + 2}`).join(" AND ");
        const values = [userId, ...mode.keyColumns.map((column) => puzzle[column])];

        const { rows } = await pool.query(
            `SELECT hints_used
             FROM ${mode.table}
             WHERE user_id = $1 AND ${where}`,
            values
        );

        if (rows.length === 0) {
            console.log(`No stats recorded for user ${userId} on ${label}. Nothing to clear.`);
            return;
        }

        const hintsUsed = rows[0].hints_used;
        if (hintsUsed === 0) {
            console.log(`Hints are already cleared for user ${userId} on ${label}. Nothing to do.`);
            return;
        }

        await pool.query(
            `UPDATE ${mode.table}
             SET hints_used = 0
             WHERE user_id = $1 AND ${where}`,
            values
        );
        const refunded = Math.max(hintsUsed - 1, 0);
        console.log(`Cleared ${hintsUsed} hint${hintsUsed === 1 ? "" : "s"} for user ${userId} on ${label} (${refunded} token${refunded === 1 ? "" : "s"} refunded).`);
    });
};

const commands = {
    "hint-list": {
        allowedFlags: ["id", "mode"],
        requiredFlags: ["id"],
        usage: "--id <id> [--mode <easy|normal|hard>]",
        run: ({ id, mode }) => listHints(id, getMode(mode))
    },
    "hint-clear": {
        allowedFlags: ["id", "date", "mode"],
        requiredFlags: ["id", "date"],
        usage: "--id <id> --date <DD | MM-DD | MM-DD-W> [--mode <easy|normal|hard>]",
        run: ({ id, date, mode }) => {
            const selected = getMode(mode);
            return clearHint(id, selected, parsePuzzle(selected, date));
        }
    }
};

const main = async () => {
    const [commandName, ...args] = process.argv.slice(2);

    if (!commandName) {
        printUsage();
        process.exit(1);
    }

    const command = commands[commandName];
    if (!command) {
        console.error(`Unknown command: ${commandName}`);
        printUsage();
        process.exit(1);
    }

    let flags;
    try {
        flags = parseFlags(args, command.allowedFlags);
    }
    catch (err) {
        console.error(`Error: ${err.message}`);
        console.error(`Usage: node scripts/db-utils.js ${commandName} ${command.usage}`);
        process.exit(1);
    }

    const missing = command.requiredFlags.filter((name) => flags[name] === undefined);
    if (missing.length > 0) {
        console.error(`Error: \`${commandName}\` requires ${missing.map((n) => `--${n}`).join(", ")}.`);
        console.error(`Usage: node scripts/db-utils.js ${commandName} ${command.usage}`);
        process.exit(1);
    }

    await command.run(flags);
};

main().catch((err) => {
    console.error("Error:", err.message ?? err);
    process.exit(1);
});
