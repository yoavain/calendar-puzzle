import type { EncryptedPayload, Piece } from "../../common/types";
import { puzzleFields, type Puzzle } from "../../common/puzzle";
import type { Mode } from "../../common/modes/types";
import { CLIENT_MODES, clientModeOf } from "../modes/clientModes";
import type {
    CompletePuzzleResponse,
    ErrorResponse,
    HintErrorResponse,
    HintResponse,
    HintStateResponse,
    IssueRequest,
    SolutionResponse,
    UserActivity,
    UserDataResponse,
    UserSettings,
    UserSettingsResponse
} from "../../common/restTypes";
import type { HintErrorCode } from "../../common/hintTokens";
import { encryptPayload } from "../utils/encryption.js";
import { logToServer } from "./logService.js";
import { getCsrfToken, clearCsrfToken } from "./csrfService.js";
import { SERVER_FAILURE_EVENT, USER_CHANGED_EVENT } from "./serverStatus.js";
import {
    API_AUTH_PUBLIC_KEY,
    API_ISSUE,
    EXPECTED_USER_HEADER,
    API_USER_SETTINGS
} from "../../common/restPaths.js";

let cachedPublicKey: string | null = null;

/** "rejected": the server will never accept it. "signed-out" and "failed": send it again later. */
export type SaveOutcome = "saved" | "rejected" | "signed-out" | "failed";

const toSaveOutcome = (response: Response): SaveOutcome => {
    if (response.ok) {
        return "saved";
    }
    if (response.status === 409) {
        window.dispatchEvent(new CustomEvent(USER_CHANGED_EVENT));
    }
    if (response.status === 401) {
        return "signed-out";
    }
    return response.status === 400 ? "rejected" : "failed";
};

/** fetch, plus a signal when the server fails or does not answer. */
const watchedFetch = async (url: string, options: RequestInit): Promise<Response> => {
    try {
        const response = await fetch(url, options);
        if (response.status >= 500) {
            window.dispatchEvent(new CustomEvent(SERVER_FAILURE_EVENT));
        }
        return response;
    }
    catch (error) {
        window.dispatchEvent(new CustomEvent(SERVER_FAILURE_EVENT));
        throw error;
    }
};

/**
 * Custom fetch wrapper to handle 401s and other global concerns.
 * On a 403, if the request carried a CSRF token, the cache is cleared,
 * a fresh token is fetched, and the request is retried once.
 */
const apiFetch = async (url: string, options: RequestInit = {}): Promise<Response> => {
    const response = await watchedFetch(url, options);

    if (response.status === 401) {
        window.dispatchEvent(new CustomEvent("app:unauthorized"));
    }

    const headers = options.headers as Record<string, string> | undefined;
    if (response.status === 403 && headers?.["X-CSRF-Token"]) {
        clearCsrfToken();
        const freshToken = await getCsrfToken();
        if (freshToken) {
            const retryHeaders = { ...headers, "X-CSRF-Token": freshToken };
            const retryResponse = await watchedFetch(url, { ...options, headers: retryHeaders });
            if (retryResponse.status === 401) {
                window.dispatchEvent(new CustomEvent("app:unauthorized"));
            }
            return retryResponse;
        }
    }

    return response;
};

/**
 * Fetches the server's public key once for encryption.
 */
const getPublicKey = async (): Promise<string | null> => {
    if (cachedPublicKey) {
        return cachedPublicKey;
    }
    try {
        const response = await apiFetch(API_AUTH_PUBLIC_KEY, {
            credentials: "include"
        });
        if (response.ok) {
            const data = await response.json();
            cachedPublicKey = data.publicKey;
            return cachedPublicKey;
        }
    }
    catch (error) {
        logToServer("error", "Failed to fetch public key", error);
    }
    return null;
};

/** Build headers for a JSON write: optional encryption, plus the CSRF token. */
const prepareWrite = async <T extends object>(payload: T): Promise<{ body: T | EncryptedPayload; headers: Record<string, string> }> => {
    let body: T | EncryptedPayload = payload;
    const headers: Record<string, string> = { "Content-Type": "application/json" };

    const publicKey = await getPublicKey();
    if (publicKey) {
        body = await encryptPayload(payload, publicKey);
        headers["X-Encrypted"] = "true";
    }

    const csrfToken = await getCsrfToken();
    if (csrfToken) {
        headers["X-CSRF-Token"] = csrfToken;
    }
    return { body, headers };
};

/** A hint request the server refused (409 carries a code) or failed. */
export class HintRequestError extends Error {
    readonly code: HintErrorCode | null;
    readonly tokenBalance: number | null;
    /** HTTP status, when the server answered (429 = rate limited) */
    readonly status: number | null;

    constructor(message: string, code: HintErrorCode | null, tokenBalance: number | null, status: number | null = null) {
        super(message);
        this.name = "HintRequestError";
        this.code = code;
        this.tokenBalance = tokenBalance;
        this.status = status;
    }
}

/**
 * Get the full puzzle solution for a puzzle (Admin only)
 */
export const getSolution = async (puzzle: Puzzle): Promise<Piece[]> => {
    const response = await apiFetch(clientModeOf(puzzle).paths.adminSolution(puzzle), {
        credentials: "include"
    });
    
    if (!response.ok) {
        const errorData = await response.json() as ErrorResponse;
        throw new Error(errorData.error || `Failed to get solution: ${response.statusText}`);
    }
    
    const data = await response.json() as SolutionResponse;
    return data.pieces;
};

/**
 * Request hint #hintNumber for a puzzle. Hint #2 and later spend a token.
 * Returns every hint so far, in order, and the new balance.
 */
export const getHint = async (puzzle: Puzzle, hintNumber: number): Promise<HintResponse> => {
    const { body, headers } = await prepareWrite({ ...puzzleFields(puzzle), hintNumber });

    const response = await apiFetch(clientModeOf(puzzle).paths.hint, {
        method: "PUT",
        headers,
        body: JSON.stringify(body),
        credentials: "include"
    });

    if (!response.ok) {
        const errorData = await response.json() as Partial<HintErrorResponse>;
        throw new HintRequestError(
            errorData.error || `Failed to get hint: ${response.statusText}`,
            errorData.code ?? null,
            errorData.tokenBalance ?? null,
            response.status
        );
    }

    return await response.json() as HintResponse;
};

/**
 * Every hint the user has already used for a puzzle ([] if none).
 * Throws on failure: callers must never read an error as "no hints".
 */
export const getHintState = async (puzzle: Puzzle): Promise<Piece[]> => {
    const response = await apiFetch(clientModeOf(puzzle).paths.hintState(puzzle), {
        credentials: "include"
    });

    if (!response.ok) {
        throw new Error(`Failed to load hint state: ${response.statusText}`);
    }

    const data = await response.json() as HintStateResponse;
    return data.pieces;
};

/**
 * Record that a user started a puzzle
 */
export const recordStart = async (puzzle: Puzzle, userId: string): Promise<SaveOutcome> => {
    let body: object | EncryptedPayload = puzzleFields(puzzle);
    const headers: Record<string, string> = { "Content-Type": "application/json", [EXPECTED_USER_HEADER]: userId };

    const publicKey = await getPublicKey();
    if (publicKey) {
        body = await encryptPayload(body, publicKey);
        headers["X-Encrypted"] = "true";
    }

    const csrfToken = await getCsrfToken();
    if (csrfToken) {
        headers["X-CSRF-Token"] = csrfToken;
    }

    const response = await apiFetch(clientModeOf(puzzle).paths.statsStart, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        credentials: "include"
    });
    
    return toSaveOutcome(response);
};

/**
 * Record that a user completed a puzzle.
 * `solvedOn` is the date on the device at the solve. Only the hard mode reads it, for the streak day.
 */
export const recordCompletion = async (
    puzzle: Puzzle, pieces: Piece[], userId: string, solvedOn?: string
): Promise<{ outcome: SaveOutcome; tokenGranted: boolean; streakDayAdded: boolean }> => {
    let body: object | EncryptedPayload = { ...puzzleFields(puzzle), pieces, ...(solvedOn !== undefined && { solvedOn }) };
    const headers: Record<string, string> = { "Content-Type": "application/json", [EXPECTED_USER_HEADER]: userId };

    const publicKey = await getPublicKey();
    if (publicKey) {
        body = await encryptPayload(body, publicKey);
        headers["X-Encrypted"] = "true";
    }

    const csrfToken = await getCsrfToken();
    if (csrfToken) {
        headers["X-CSRF-Token"] = csrfToken;
    }

    const response = await apiFetch(clientModeOf(puzzle).paths.statsComplete, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        credentials: "include"
    });
    
    if (!response.ok) {
        return { outcome: toSaveOutcome(response), tokenGranted: false, streakDayAdded: false };
    }
    const data = await response.json() as CompletePuzzleResponse;
    return { outcome: "saved", tokenGranted: data.tokenGranted === true, streakDayAdded: data.streakDayAdded === true };
};

/**
 * Merge known settings into the user's stored settings
 */
export const saveUserSettings = async (patch: UserSettings): Promise<UserSettings> => {
    const { body, headers } = await prepareWrite(patch);

    const response = await apiFetch(API_USER_SETTINGS, {
        method: "PATCH",
        headers,
        body: JSON.stringify(body),
        credentials: "include"
    });

    if (!response.ok) {
        throw new Error(`Failed to save settings: ${response.statusText}`);
    }
    const data = await response.json() as UserSettingsResponse;
    return data.settings;
};

/**
 * Submit a bug report or feature request
 */
export const submitIssue = async (issue: IssueRequest): Promise<boolean> => {
    let body: IssueRequest | EncryptedPayload = issue;
    const headers: Record<string, string> = { "Content-Type": "application/json" };

    const publicKey = await getPublicKey();
    if (publicKey) {
        body = await encryptPayload(body, publicKey);
        headers["X-Encrypted"] = "true";
    }

    const csrfToken = await getCsrfToken();
    if (csrfToken) {
        headers["X-CSRF-Token"] = csrfToken;
    }

    const response = await apiFetch(API_ISSUE, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        credentials: "include"
    });
    
    return response.ok;
};

/**
 * Fetch all user activity statistics (Hall of Fame)
 */
export const getUserActivity = async (mode: Mode = "normal"): Promise<UserActivity[]> => {
    const response = await apiFetch(CLIENT_MODES[mode].paths.hallOfFame, {
        credentials: "include"
    });

    if (!response.ok) {
        const errorData = await response.json() as ErrorResponse;
        throw new Error(errorData.error || `Failed to fetch user activity: ${response.statusText}`);
    }

    const data = await response.json() as UserDataResponse;
    return data.users;
};
