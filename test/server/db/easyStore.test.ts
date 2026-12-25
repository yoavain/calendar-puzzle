/**
 * The easy mode queries, with real drizzle over a fake pg client.
 * The fake answers each query by a part of its SQL, so the rows are the ones of the test.
 */
import { pool } from "../../../src/server/db/connection";
import { getHintsUsed, getUserPuzzles, recordCompletion, spendHint } from "../../../src/server/db/stores/easyStore";
import type { EasyPuzzle } from "../../../src/common/puzzle";

jest.mock("../../../src/server/db/connection", () => {
    const { drizzle } = jest.requireActual("drizzle-orm/node-postgres");
    const client = { query: jest.fn(), on: jest.fn(), removeListener: jest.fn(), release: jest.fn() };
    return { db: drizzle(client), pool: { ...client, connect: async () => client } };
});

const mockQuery = pool.query as unknown as jest.Mock;

const DAY_5: EasyPuzzle = { mode: "easy", day: 5 };
const DONE = "2026-01-01 00:00:00";

/** `answers` maps a part of the SQL text to the rows (as arrays) that the query returns. Returns the SQL that ran. */
const answerWith = (answers: Array<[string, unknown[][]]>): string[] => {
    const statements: string[] = [];
    mockQuery.mockImplementation(async (query: string | { text: string }) => {
        const text = (typeof query === "string" ? query : query.text).toLowerCase();
        statements.push(text);
        const rows = answers.find(([part]) => text.includes(part))?.[1] ?? [];
        return { rows, rowCount: rows.length };
    });
    return statements;
};

describe("recordCompletion (easy mode)", () => {
    it("grants a token for the first solve, and none for a replay", async () => {
        const statements = answerWith([["insert into \"easy_puzzle_stats\"", [["u1"]]]]);
        expect(await recordCompletion("u1", DAY_5)).toEqual({ tokenGranted: true });
        // This condition is what makes a replay return no row
        expect(statements[0]).toContain("where \"easy_puzzle_stats\".\"first_completed_at\" is null");

        answerWith([]);
        expect(await recordCompletion("u1", DAY_5)).toEqual({ tokenGranted: false });
    });
});

describe("spendHint (easy mode)", () => {
    // The row of the puzzle is the select that names the day. The other select is for the balance: +1.
    const withPuzzleRow = (row: unknown[][]) => answerWith([
        ["\"easy_puzzle_stats\".\"day\"", row],
        ["from \"easy_puzzle_stats\"", [[DONE, 0]]],
        ["from \"users\"", [["u1"]]]
    ]);

    it("gives the first hint free, and takes a token for the second", async () => {
        const statements = withPuzzleRow([]);
        expect(await spendHint("u1", DAY_5, 1)).toEqual({ ok: true, hintsUsed: 1, tokenBalance: 1 });
        expect(statements.filter(s => s.startsWith("insert into \"easy_puzzle_stats\""))).toHaveLength(1);

        withPuzzleRow([[null, 1]]);
        expect(await spendHint("u1", DAY_5, 2)).toEqual({ ok: true, hintsUsed: 2, tokenBalance: 0 });
    });

    it("allows hint 5 and refuses hint 6", async () => {
        withPuzzleRow([[null, 4]]);
        expect(await spendHint("u1", DAY_5, 5)).toMatchObject({ ok: true, hintsUsed: 5 });

        const statements = withPuzzleRow([[null, 5]]);
        expect(await spendHint("u1", DAY_5, 6)).toMatchObject({ ok: false, code: "STALE_HINT_NUMBER" });
        expect(statements.some(s => s.startsWith("insert"))).toBe(false);
    });
});

describe("easy progress of a user", () => {
    it("reads the hints of a day, and 0 without a row", async () => {
        answerWith([["from \"easy_puzzle_stats\"", [[3]]]]);
        expect(await getHintsUsed("u1", DAY_5)).toBe(3);

        answerWith([]);
        expect(await getHintsUsed("u1", DAY_5)).toBe(0);
    });

    it("lists the started and the solved days", async () => {
        answerWith([["from \"easy_puzzle_stats\"", [[5, DONE], [31, null]]]]);
        expect(await getUserPuzzles("u1")).toEqual([
            { day: 5, firstCompletedAt: expect.any(Date) },
            { day: 31, firstCompletedAt: null }
        ]);
    });
});
