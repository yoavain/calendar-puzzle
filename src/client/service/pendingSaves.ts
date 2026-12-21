/**
 * Starts and solves that the server has not confirmed. They stay in localStorage, one list for each mode,
 * so they survive a reload and midnight. Each one carries its user, so another account on this browser gets no credit.
 */
import type { Piece } from "../../common/types";
import type { Mode } from "../../common/modes/types";
import { puzzleKey, type Puzzle } from "../../common/puzzle";
import { CLIENT_MODES, MODE_LIST } from "../modes/clientModes";
import { recordCompletion, recordStart, type SaveOutcome } from "./puzzleService.js";

/** `date` is the puzzle. Its name is the one that older stored saves already use. */
export type PendingSave = { userId: string; date: Puzzle } & (
    | { kind: "start" }
    | {
        kind: "complete";
        pieces: Piece[];
        /** The device date at the solve (YYYY-MM-DD), for a mode with streak days. Read once, so a late send keeps it. */
        solvedOn?: string;
    }
);

export interface SaveResult {
    outcome: SaveOutcome;
    tokenGranted: boolean;
    /** The server added the day of this solve to the streak */
    streakDayAdded?: boolean;
}

export interface FlushResult {
    started: Puzzle[];
    solved: Puzzle[];
    tokensGranted: number;
}

const keyOf = (save: Pick<PendingSave, "userId" | "kind" | "date">) => `${save.userId}|${save.kind}|${save.date.mode}|${puzzleKey(save.date)}`;

const isNumber = (value: unknown): value is number => typeof value === "number";

/**
 * Storage can hold anything: an older format, or a damaged entry.
 * A save from before the modes has no mode field. The list that holds it tells the mode.
 */
const readSave = (mode: Mode, value: unknown): PendingSave | null => {
    const entry = value as { userId?: unknown; kind?: unknown; date?: Record<string, unknown>; pieces?: unknown; solvedOn?: unknown } | null;
    const { month, day, weekday } = entry?.date ?? {};
    if (typeof entry?.userId !== "string" || !isNumber(month) || !isNumber(day)) {
        return null;
    }
    const date: Puzzle | null = mode === "hard"
        ? (isNumber(weekday) ? { mode, month, day, weekday } : null)
        : { mode, month, day };
    if (!date) {
        return null;
    }
    if (entry.kind === "start") {
        return { userId: entry.userId, date, kind: "start" };
    }
    if (entry.kind === "complete" && Array.isArray(entry.pieces)) {
        return {
            userId: entry.userId,
            date,
            kind: "complete",
            pieces: entry.pieces as Piece[],
            ...(typeof entry.solvedOn === "string" && { solvedOn: entry.solvedOn })
        };
    }
    return null;
};

const loadMode = (mode: Mode): PendingSave[] => {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(CLIENT_MODES[mode].pendingSavesKey) ?? "[]");
        return Array.isArray(stored) ? stored.flatMap(value => readSave(mode, value) ?? []) : [];
    }
    catch {
        return [];
    }
};

const load = (): PendingSave[] => MODE_LIST.flatMap(({ id }) => loadMode(id));

const storeMode = (mode: Mode, saves: PendingSave[]): void => {
    try {
        localStorage.setItem(CLIENT_MODES[mode].pendingSavesKey, JSON.stringify(saves));
    }
    catch {
        // Without storage, a save is still sent once
    }
};

export const addPendingSave = (save: PendingSave): void => {
    const { mode } = save.date;
    storeMode(mode, [...loadMode(mode).filter(other => keyOf(other) !== keyOf(save)), save]);
};

const removePendingSave = (save: PendingSave): void => {
    const { mode } = save.date;
    storeMode(mode, loadMode(mode).filter(other => keyOf(other) !== keyOf(save)));
};

export const hasPendingSave = (userId: string, kind: PendingSave["kind"], puzzle: Puzzle): boolean =>
    loadMode(puzzle.mode).some(save => keyOf(save) === keyOf({ userId, kind, date: puzzle }));

export const hasPendingSaves = (userId: string): boolean => load().some(save => save.userId === userId);

const inFlight = new Map<string, Promise<SaveResult>>();

const send = async (save: PendingSave): Promise<SaveResult> => {
    let result: SaveResult;
    try {
        result = save.kind === "start"
            ? { outcome: await recordStart(save.date, save.userId), tokenGranted: false }
            : await recordCompletion(save.date, save.pieces, save.userId, save.solvedOn);
    }
    catch {
        result = { outcome: "failed", tokenGranted: false };
    }

    // A rejected save can never succeed. Anything else that failed is sent again later.
    if (result.outcome === "saved" || result.outcome === "rejected") {
        removePendingSave(save);
    }
    return result;
};

/** Sends one save. A second call for the same save, while the first runs, shares its result. */
export const sendPendingSave = (save: PendingSave): Promise<SaveResult> => {
    const key = keyOf(save);
    let request = inFlight.get(key);
    if (!request) {
        request = send(save).finally(() => inFlight.delete(key));
        inFlight.set(key, request);
    }
    return request;
};

/** Sends every pending save of the user, in every mode, starts before solves. */
export const flushPendingSaves = async (userId: string): Promise<FlushResult> => {
    const result: FlushResult = { started: [], solved: [], tokensGranted: 0 };
    const saves = load()
        .filter(save => save.userId === userId)
        .sort((a, b) => Number(a.kind === "complete") - Number(b.kind === "complete"));

    for (const save of saves) {
        const { outcome, tokenGranted } = await sendPendingSave(save);
        if (outcome === "saved") {
            (save.kind === "start" ? result.started : result.solved).push(save.date);
            result.tokensGranted += tokenGranted ? 1 : 0;
        }
    }
    return result;
};
