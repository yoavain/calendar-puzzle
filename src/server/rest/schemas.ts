/**
 * Common JSON schemas for REST API input validation
 */
import { EASY_MAX_HINTS, HARD_MAX_HINTS, MAX_HINTS } from "../../common/hintTokens.js";
import { EASY_MODE } from "../../common/modes/easy.js";
import { HARD_MODE } from "../../common/modes/hard.js";
import { PUZZLE_KEY_PATTERNS } from "../../common/puzzle.js";

export const dateParamSchema = {
    type: "object",
    additionalProperties: false,
    required: ["date"],
    properties: {
        date: {
            type: "string",
            pattern: "^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$",
            description: "Date in MM-DD format"
        }
    }
};

export const positionSchema = {
    type: "object",
    additionalProperties: false,
    required: ["x", "y"],
    properties: {
        x: { type: "integer" },
        y: { type: "integer" }
    }
};

export const pieceSchema = {
    type: "object",
    additionalProperties: false,
    required: ["id", "isFlippedH", "isFlippedV", "rotation"],
    properties: {
        id: { type: "integer" },
        position: {
            oneOf: [
                positionSchema,
                { type: "null" }
            ]
        },
        isFlippedH: { type: "boolean" },
        isFlippedV: { type: "boolean" },
        rotation: {
            type: "integer",
            enum: [0, 90, 180, 270]
        },
        isLocked: { type: "boolean" }
    }
};

export const statsStartSchema = {
    type: "object",
    additionalProperties: false,
    required: ["month", "day"],
    properties: {
        month: { type: "integer", minimum: 0, maximum: 11 },
        day: { type: "integer", minimum: 1, maximum: 31 }
    }
};

export const hintRequestSchema = {
    type: "object",
    additionalProperties: false,
    required: ["month", "day", "hintNumber"],
    properties: {
        month: { type: "integer", minimum: 0, maximum: 11 },
        day: { type: "integer", minimum: 1, maximum: 31 },
        hintNumber: { type: "integer", minimum: 1, maximum: MAX_HINTS }
    }
};

// Fastify's Ajv runs with removeAdditional, so unknown keys are stripped. The
// anyOf requires at least one known key; minProperties would count unknown
// keys before they are stripped.
export const userSettingsSchema = {
    type: "object",
    additionalProperties: false,
    anyOf: [
        { required: ["tokenIntroSeen"] },
        { required: ["skipTokenConfirm"] },
        { required: ["hardIntroSeen"] }
    ],
    properties: {
        tokenIntroSeen: { type: "boolean" },
        skipTokenConfirm: { type: "boolean" },
        hardIntroSeen: { type: "boolean" }
    }
};

export const statsCompleteSchema = {
    type: "object",
    additionalProperties: false,
    required: ["month", "day", "pieces"],
    properties: {
        month: { type: "integer", minimum: 0, maximum: 11 },
        day: { type: "integer", minimum: 1, maximum: 31 },
        pieces: {
            type: "array",
            items: pieceSchema,
            minItems: 8, // The puzzle always has 8 pieces
            maxItems: 8
        }
    }
};

// ---------------------------------------------------------------------------
// Hard mode: the same requests with a weekday, 10 pieces and 9 hints
// ---------------------------------------------------------------------------

const weekdayProperty = { type: "integer", minimum: 0, maximum: 6 };

export const puzzleParamSchema = {
    type: "object",
    additionalProperties: false,
    required: ["puzzle"],
    properties: {
        puzzle: {
            type: "string",
            pattern: PUZZLE_KEY_PATTERNS.hard,
            description: "Puzzle in MM-DD-W format, W is the weekday (0 is Sunday)"
        }
    }
};

export const hardStatsStartSchema = {
    type: "object",
    additionalProperties: false,
    required: ["month", "day", "weekday"],
    properties: {
        ...statsStartSchema.properties,
        weekday: weekdayProperty
    }
};

export const hardHintRequestSchema = {
    type: "object",
    additionalProperties: false,
    required: ["month", "day", "weekday", "hintNumber"],
    properties: {
        ...statsStartSchema.properties,
        weekday: weekdayProperty,
        hintNumber: { type: "integer", minimum: 1, maximum: HARD_MAX_HINTS }
    }
};

export const hardStatsCompleteSchema = {
    type: "object",
    additionalProperties: false,
    required: ["month", "day", "weekday", "pieces"],
    properties: {
        ...statsStartSchema.properties,
        weekday: weekdayProperty,
        // The date on the player's device, YYYY-MM-DD. The route checks it. A bad or missing date costs the streak day only.
        solvedOn: { type: "string", maxLength: 32 },
        pieces: {
            type: "array",
            items: {
                ...pieceSchema,
                properties: { ...pieceSchema.properties, id: { type: "integer", enum: [...HARD_MODE.pieceIds] } }
            },
            minItems: HARD_MODE.pieceIds.length,
            maxItems: HARD_MODE.pieceIds.length
        }
    }
};

// ---------------------------------------------------------------------------
// Easy mode: the same requests with a day only, 6 pieces and 5 hints
// ---------------------------------------------------------------------------

const dayProperty = statsStartSchema.properties.day;

export const easyPuzzleParamSchema = {
    type: "object",
    additionalProperties: false,
    required: ["puzzle"],
    properties: {
        puzzle: {
            type: "string",
            pattern: PUZZLE_KEY_PATTERNS.easy,
            description: "Puzzle in DD format, the day of the month"
        }
    }
};

export const easyStatsStartSchema = {
    type: "object",
    additionalProperties: false,
    required: ["day"],
    properties: { day: dayProperty }
};

export const easyHintRequestSchema = {
    type: "object",
    additionalProperties: false,
    required: ["day", "hintNumber"],
    properties: {
        day: dayProperty,
        hintNumber: { type: "integer", minimum: 1, maximum: EASY_MAX_HINTS }
    }
};

export const easyStatsCompleteSchema = {
    type: "object",
    additionalProperties: false,
    required: ["day", "pieces"],
    properties: {
        day: dayProperty,
        pieces: {
            type: "array",
            items: {
                ...pieceSchema,
                properties: { ...pieceSchema.properties, id: { type: "integer", enum: [...EASY_MODE.pieceIds] } }
            },
            minItems: EASY_MODE.pieceIds.length,
            maxItems: EASY_MODE.pieceIds.length
        }
    }
};

export const issueSchema = {
    type: "object",
    additionalProperties: false,
    required: ["title", "description", "type"],
    properties: {
        title: { type: "string", minLength: 1, maxLength: 200 },
        description: { type: "string", minLength: 1, maxLength: 2000 },
        type: { type: "string", enum: ["bug", "enhancement"] }
    }
};

export const logSchema = {
    type: "object",
    additionalProperties: false,
    required: ["logLevel", "message"],
    properties: {
        logLevel: { type: "string", enum: ["error", "info"] },
        message: { type: "string", maxLength: 2000 },
        stack: { type: "string", maxLength: 5000 }
    }
};
