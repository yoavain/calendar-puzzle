/**
 * @jest-environment jsdom
 */
import { addPendingSave, flushPendingSaves, hasPendingSave, sendPendingSave, type PendingSave } from "../../src/client/service/pendingSaves";
import { recordCompletion, recordStart } from "../../src/client/service/puzzleService";

jest.mock("../../src/client/service/puzzleService", () => ({
    recordStart: jest.fn(),
    recordCompletion: jest.fn()
}));

const mockStart = recordStart as jest.Mock;
const mockCompletion = recordCompletion as jest.Mock;
const JAN_1 = { mode: "normal", month: 0, day: 1 } as const;

const completion: PendingSave = { userId: "u1", date: JAN_1, kind: "complete", pieces: [] };
const start: PendingSave = { userId: "u1", date: JAN_1, kind: "start" };

describe("pendingSaves", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        localStorage.clear();
        mockStart.mockResolvedValue("saved");
        mockCompletion.mockResolvedValue({ outcome: "saved", tokenGranted: true });
    });

    it("sends starts before solves and reports what was saved", async () => {
        const order: string[] = [];
        mockStart.mockImplementation(async () => {
            order.push("start");
            return "saved";
        });
        mockCompletion.mockImplementation(async () => {
            order.push("complete");
            return { outcome: "saved", tokenGranted: true };
        });
        addPendingSave(completion);
        addPendingSave(start);

        await expect(flushPendingSaves("u1")).resolves.toEqual({ started: [JAN_1], solved: [JAN_1], tokensGranted: 1 });

        expect(order).toEqual(["start", "complete"]);
        expect(hasPendingSave("u1", "complete", JAN_1)).toBe(false);
        expect(hasPendingSave("u1", "start", JAN_1)).toBe(false);
    });

    describe("the modes", () => {
        const SAT_DEC_5 = { mode: "hard", month: 11, day: 5, weekday: 6 } as const;
        const hardCompletion: PendingSave = { userId: "u1", date: SAT_DEC_5, kind: "complete", pieces: [], solvedOn: "2026-12-05" };

        it("stores a hard save under its own key, and keeps the date it carries", () => {
            addPendingSave(hardCompletion);
            addPendingSave(completion);

            expect(JSON.parse(localStorage.getItem("calendar-puzzle-pending-saves-hard")!)).toEqual([hardCompletion]);
            expect(JSON.parse(localStorage.getItem("calendar-puzzle-pending-saves")!)).toHaveLength(1);
            expect(hasPendingSave("u1", "complete", SAT_DEC_5)).toBe(true);
        });

        it("sends the saves of both modes in one flush, with the solve date of the hard solve", async () => {
            addPendingSave(hardCompletion);
            addPendingSave(completion);

            const result = await flushPendingSaves("u1");

            expect(result.solved).toEqual([JAN_1, SAT_DEC_5]);
            expect(mockCompletion).toHaveBeenCalledWith(SAT_DEC_5, [], "u1", "2026-12-05");
            expect(mockCompletion).toHaveBeenCalledWith(JAN_1, [], "u1", undefined);
            expect(hasPendingSave("u1", "complete", SAT_DEC_5)).toBe(false);
        });

        it("reads a normal save that was stored before the modes, which has no mode field", async () => {
            localStorage.setItem("calendar-puzzle-pending-saves", JSON.stringify([
                { userId: "u1", date: { month: 0, day: 1 }, kind: "start" }
            ]));

            expect(hasPendingSave("u1", "start", JAN_1)).toBe(true);
            await flushPendingSaves("u1");
            expect(mockStart).toHaveBeenCalledWith(JAN_1, "u1");
        });

        it("does not mix the same date of two modes", () => {
            addPendingSave(start);

            expect(hasPendingSave("u1", "start", { mode: "hard", month: 0, day: 1, weekday: 1 })).toBe(false);
        });

        it("drops a hard save that has no weekday", () => {
            localStorage.setItem("calendar-puzzle-pending-saves-hard", JSON.stringify([
                { userId: "u1", date: { month: 11, day: 5 }, kind: "start" }
            ]));

            expect(hasPendingSave("u1", "start", SAT_DEC_5)).toBe(false);
        });
    });

    it("does not send the saves of another user", async () => {
        addPendingSave(completion);

        await flushPendingSaves("u2");

        expect(mockCompletion).not.toHaveBeenCalled();
        expect(hasPendingSave("u1", "complete", JAN_1)).toBe(true);
    });

    it.each([
        ["saved", false],
        ["rejected", false],
        ["failed", true],
        ["signed-out", true]
    ])("after a %s answer, keeps the save: %s", async (outcome, kept) => {
        mockCompletion.mockResolvedValue({ outcome, tokenGranted: false });
        addPendingSave(completion);

        await flushPendingSaves("u1");

        expect(hasPendingSave("u1", "complete", JAN_1)).toBe(kept);
    });

    it("keeps the save when the request throws", async () => {
        mockCompletion.mockRejectedValue(new TypeError("Failed to fetch"));
        addPendingSave(completion);

        await flushPendingSaves("u1");

        expect(hasPendingSave("u1", "complete", JAN_1)).toBe(true);
    });

    it("shares one request between two callers", async () => {
        addPendingSave(completion);

        await Promise.all([sendPendingSave(completion), sendPendingSave(completion)]);

        expect(mockCompletion).toHaveBeenCalledTimes(1);
    });

    it("ignores damaged entries and sends the rest", async () => {
        localStorage.setItem("calendar-puzzle-pending-saves", JSON.stringify([null, 5, { userId: "u1" }, { userId: "u1", kind: "complete", date: JAN_1 }, completion]));

        await expect(flushPendingSaves("u1")).resolves.toMatchObject({ solved: [JAN_1] });

        expect(mockCompletion).toHaveBeenCalledTimes(1);
        expect(mockCompletion).toHaveBeenCalledWith(JAN_1, [], "u1", undefined);
    });

    it("ignores stored data that is not a list", async () => {
        localStorage.setItem("calendar-puzzle-pending-saves", "{broken");

        await expect(flushPendingSaves("u1")).resolves.toEqual({ started: [], solved: [], tokensGranted: 0 });
    });
});
