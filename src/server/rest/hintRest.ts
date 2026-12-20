import type { FastifyInstance } from "fastify";
import type { ErrorResponse, HintErrorResponse, HintFailureResponse, HintResponse, HintStateResponse } from "../../common/restTypes.js";
import type { HintErrorCode } from "../../common/hintTokens.js";
import { puzzleKey } from "../../common/puzzle.js";
import { isCalendarDate } from "../utils/dateUtils.js";
import { getHintPieces } from "../service/solverService.js";
import { requireDatabaseUser } from "../auth/requireAuth.js";
import { MODE_BINDINGS } from "./modeBindings.js";
import type { ModeBinding, PuzzleFields } from "./modeBindings.js";
import type { SessionUser } from "../auth/passport.js";

const HINT_ERROR_MESSAGES: Record<HintErrorCode, string> = {
    STALE_HINT_NUMBER: "Your hints are out of date.",
    ALREADY_SOLVED: "This date is already solved.",
    NO_TOKENS: "No hint tokens left."
};

const registerModeHintRoutes = (app: FastifyInstance, binding: ModeBinding): void => {
    const { store } = binding;

    // PUT hint - Request hint #hintNumber; spends a token for #2 and later
    app.put<{ Body: PuzzleFields & { hintNumber: number }; Reply: HintResponse | HintErrorResponse | HintFailureResponse }>(
        binding.paths.hint,
        {
            preHandler: requireDatabaseUser,
            schema: {
                body: binding.schemas.hint
            },
            config: {
                rateLimit: {
                    // Room for all hints of a puzzle, plus replays and retries
                    max: 20,
                    timeWindow: "1 minute"
                }
            }
        },
        async (request, reply) => {
            const { hintNumber } = request.body;
            const puzzle = binding.puzzleOf(request.body);
            const user = request.user as SessionUser;
            if (!isCalendarDate(puzzle)) {
                return reply.code(400).send({ error: "Invalid date" });
            }

            // Set once the spend commits, so a later failure can still report the balance
            let tokenBalance: number | undefined;

            try {
                const result = await store.spendHint(user.id, puzzle, hintNumber);
                if (!result.ok) {
                    return reply.code(409).send({
                        error: HINT_ERROR_MESSAGES[result.code],
                        code: result.code,
                        tokenBalance: result.tokenBalance
                    });
                }

                tokenBalance = result.tokenBalance;

                // Outside the transaction: the solver never runs under the row lock
                const pieces = await getHintPieces(puzzle, result.hintsUsed, request.log);
                return reply.send({ pieces, tokenBalance: result.tokenBalance });
            }
            catch (error) {
                request.log.error(error, `[HintRoute] Failed to get hint #${hintNumber} for ${puzzleKey(puzzle)} (${puzzle.mode})`);
                return reply.code(500).send({
                    error: "Unable to generate hint for this date. Please try again.",
                    tokenBalance
                });
            }
        }
    );

    // GET hint state - Every hint the user has used for this puzzle
    app.get<{ Params: Record<string, string>; Reply: HintStateResponse | ErrorResponse }>(
        binding.paths.hintState,
        {
            preHandler: requireDatabaseUser,
            schema: {
                params: binding.schemas.puzzleParam
            }
        },
        async (request, reply) => {
            const puzzle = binding.parseKey(request.params[binding.paramName]);

            if (!puzzle) {
                return reply.code(400).send({ error: "Invalid date format" });
            }

            const user = request.user as SessionUser;

            try {
                const hintsUsed = await store.getHintsUsed(user.id, puzzle);
                const pieces = hintsUsed > 0 ? await getHintPieces(puzzle, hintsUsed, request.log) : [];
                return reply.send({ pieces });
            }
            catch (error) {
                request.log.error(error, `[HintRoute] Failed to check hint state for ${puzzleKey(puzzle)} (${puzzle.mode})`);
                return reply.code(500).send({ error: "Failed to check hint state" });
            }
        }
    );
};

export const registerHintRoutes = (app: FastifyInstance): void => {
    MODE_BINDINGS.forEach(binding => registerModeHintRoutes(app, binding));
};
