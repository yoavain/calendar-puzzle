/**
 * The hard mode queries, with the real drizzle transaction over a fake pg client.
 * The fake answers each query by the table it reads, so the token balance rows are the ones of the test.
 */
import { pool } from "../../../src/server/db/connection";
import { recordCompletion, spendHint } from "../../../src/server/db/stores/hardStore";
import type { HardPuzzle } from "../../../src/common/puzzle";

jest.mock("../../../src/server/db/connection", () => ({
    db: {},
    pool: { connect: jest.fn() }
}));

const mockConnect = pool.connect as unknown as jest.Mock;

const SAT_DEC_5: HardPuzzle = { mode: "hard", month: 11, day: 5, weekday: 6 };

type Rows = unknown[][];

/** A fake client: `answers` maps a part of the SQL text to the rows (as arrays) that the query returns. */
const fakeClient = (answers: Array<[string, Rows]> = []) => {
    const statements: string[] = [];
    const client = {
        statements,
        query: jest.fn(async (query: string | { text: string }) => {
            const text = (typeof query === "string" ? query : query.text).toLowerCase();
            statements.push(text);
            const answer = answers.find(([part]) => text.includes(part));
            const rows = answer ? answer[1] : [];
            return { rows, rowCount: rows.length };
        }),
        on: jest.fn(),
        removeListener: jest.fn(),
        release: jest.fn()
    };
    mockConnect.mockResolvedValue(client);
    return client;
};

const DONE = "2026-01-01 00:00:00";
const inserts = (client: { statements: string[] }, table: string) => client.statements.filter(s => s.startsWith(`insert into "${table}"`));

describe("recordCompletion (hard mode)", () => {
    it("adds a streak day when the player solved the puzzle on the day it names", async () => {
        const client = fakeClient([["insert into", [["u1"]]]]);

        const result = await recordCompletion("u1", SAT_DEC_5, "2026-12-05");

        expect(result).toEqual({ tokenGranted: true, streakDayAdded: true });
        expect(inserts(client, "hard_puzzle_stats")).toHaveLength(1);
        expect(inserts(client, "hard_streak_days")).toHaveLength(1);
    });

    it("adds no streak day for a solve on another day", async () => {
        const client = fakeClient([["insert into", [["u1"]]]]);

        const result = await recordCompletion("u1", SAT_DEC_5, "2026-12-12");

        expect(result).toEqual({ tokenGranted: true, streakDayAdded: false });
        expect(inserts(client, "hard_streak_days")).toHaveLength(0);
    });

    it("grants the token and adds no streak day without a solve date", async () => {
        const client = fakeClient([["insert into", [["u1"]]]]);

        const result = await recordCompletion("u1", SAT_DEC_5);

        expect(result).toEqual({ tokenGranted: true, streakDayAdded: false });
        expect(inserts(client, "hard_streak_days")).toHaveLength(0);
    });

    it("grants no token for a replay, and still adds the streak day", async () => {
        // The completion insert finds the puzzle solved and returns no row. The streak day is new.
        const client = fakeClient([["insert into \"hard_streak_days\"", [["u1"]]]]);

        const result = await recordCompletion("u1", SAT_DEC_5, "2026-12-05");

        expect(result).toEqual({ tokenGranted: false, streakDayAdded: true });
        expect(inserts(client, "hard_streak_days")).toHaveLength(1);
    });

    it("reports no new streak day when the day is already stored", async () => {
        fakeClient([["insert into \"hard_puzzle_stats\"", [["u1"]]]]);

        const result = await recordCompletion("u1", SAT_DEC_5, "2026-12-05");

        expect(result).toEqual({ tokenGranted: true, streakDayAdded: false });
    });

    it("keeps both writes in one transaction", async () => {
        const client = fakeClient([["insert into", [["u1"]]]]);

        await recordCompletion("u1", SAT_DEC_5, "2026-12-05");

        expect(client.statements[0]).toBe("begin");
        expect(client.statements[client.statements.length - 1]).toBe("commit");
    });
});

describe("spendHint (hard mode)", () => {
    // Balance rows come from both stats tables. The row of the puzzle is the select that names the month.
    const balanceAnswers = (puzzleRow: Rows): Array<[string, Rows]> => [
        ["\"hard_puzzle_stats\".\"month\"", puzzleRow],
        ["from \"hard_puzzle_stats\"", [[null, 2]]], // -1: two hints on an unsolved hard puzzle
        ["from \"user_puzzle_stats\"", [[DONE, 0], [DONE, 0], [DONE, 0]]], // +3: three solved normal dates
        ["from \"users\"", [["u1"]]]
    ];

    it("counts the stats of both modes, and takes the cost of a paid hint", async () => {
        const client = fakeClient(balanceAnswers([[null, 2]])); // hint 3 on this puzzle costs 1 token

        const result = await spendHint("u1", SAT_DEC_5, 3);

        expect(result).toEqual({ ok: true, hintsUsed: 3, tokenBalance: 1 }); // 3 - 1 - 1
        expect(inserts(client, "hard_puzzle_stats")).toHaveLength(1);
    });

    it("counts the tokens of the easy mode in the one balance", async () => {
        fakeClient([
            ["from \"easy_puzzle_stats\"", [[DONE, 0], [DONE, 3]]], // +2 - 2: the second one used three hints
            ...balanceAnswers([[null, 2]])
        ]);

        expect(await spendHint("u1", SAT_DEC_5, 1)).toMatchObject({ ok: true, tokenBalance: 2 }); // 3 - 1 + 0

        fakeClient([["from \"easy_puzzle_stats\"", [[DONE, 0]]], ...balanceAnswers([[null, 2]])]);

        expect(await spendHint("u1", SAT_DEC_5, 1)).toMatchObject({ ok: true, tokenBalance: 3 }); // 3 - 1 + 1
    });

    it("gives the first hint of a puzzle free", async () => {
        fakeClient(balanceAnswers([]));

        const result = await spendHint("u1", SAT_DEC_5, 1);

        expect(result).toEqual({ ok: true, hintsUsed: 1, tokenBalance: 2 }); // 3 - 1: nothing spent
    });

    it("allows hint 9 and refuses hint 10", async () => {
        fakeClient(balanceAnswers([[null, 8]]));
        expect(await spendHint("u1", SAT_DEC_5, 9)).toMatchObject({ ok: true, hintsUsed: 9 });

        fakeClient(balanceAnswers([[null, 9]]));
        expect(await spendHint("u1", SAT_DEC_5, 10)).toMatchObject({ ok: false, code: "STALE_HINT_NUMBER" });
    });

    it("refuses a paid hint when the balance is empty", async () => {
        fakeClient([
            ["\"hard_puzzle_stats\".\"month\"", [[null, 1]]],
            ["from \"hard_puzzle_stats\"", [[null, 1]]],
            ["from \"users\"", [["u1"]]]
        ]);

        expect(await spendHint("u1", SAT_DEC_5, 2)).toEqual({ ok: false, code: "NO_TOKENS", tokenBalance: 0 });
    });

    it("refuses a paid hint on a solved puzzle", async () => {
        fakeClient(balanceAnswers([[DONE, 1]]));
        expect(await spendHint("u1", SAT_DEC_5, 2)).toMatchObject({ ok: false, code: "ALREADY_SOLVED" });
    });
});
