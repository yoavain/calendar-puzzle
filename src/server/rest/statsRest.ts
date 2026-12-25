import type { FastifyInstance } from "fastify";
import type { SessionUser } from "../auth/passport.js";
import { requireDatabaseUser, requireSameUser } from "../auth/requireAuth.js";
import { isBeyondTomorrow, isSolvedOn } from "../../common/progress/hard.js";
import { puzzleKey } from "../../common/puzzle.js";
import type { PuzzleFields } from "../../common/puzzle.js";
import { submitInvalidSolutionReport } from "../service/issueSubmitter.js";
import { MODE_BINDINGS } from "./modeBindings.js";
import type { ModeBinding } from "./modeBindings.js";
import type { CompletePuzzleResponse, ErrorResponse, SuccessResponse } from "../../common/restTypes.js";
import type { Piece } from "../../common/types.js";

const lastIssueSentAt = new Map<string, number>();
const ISSUE_COOLDOWN_MS = 10 * 60 * 1000;

const registerModeStatsRoutes = (app: FastifyInstance, binding: ModeBinding): void => {
    const { store } = binding;

    // Record that a user started a puzzle
    app.post<{ Body: PuzzleFields; Reply: SuccessResponse | ErrorResponse }>(
        binding.paths.statsStart,
        { 
            preHandler: [requireDatabaseUser, requireSameUser],
            schema: {
                body: binding.schemas.statsStart
            },
            config: {
                rateLimit: {
                    max: 10,
                    timeWindow: "1 minute"
                }
            }
        },
        async (request, reply) => {
            const puzzle = binding.puzzleOf(request.body);
            const user = request.user as SessionUser;

            if (!puzzle) {
                return reply.code(400).send({ error: "Invalid date" });
            }

            try {
                await store.recordStart(user.id, puzzle);

                return { success: true };
            }
            catch (error) {
                request.log.error(error, "[StatsRoute] Failed to record start");
                return reply.code(500).send({ error: "Failed to record progress" });
            }
        }
    );

    // Record that a user completed a puzzle (with server-side validation)
    app.post<{ Body: PuzzleFields & { pieces: Piece[]; solvedOn?: string }; Reply: CompletePuzzleResponse | ErrorResponse }>(
        binding.paths.statsComplete,
        { 
            preHandler: [requireDatabaseUser, requireSameUser],
            schema: {
                body: binding.schemas.statsComplete
            },
            config: {
                rateLimit: {
                    max: 5,
                    timeWindow: "1 minute"
                }
            }
        },
        async (request, reply) => {
            const { pieces, solvedOn } = request.body;
            const puzzle = binding.puzzleOf(request.body);
            const user = request.user as SessionUser;

            if (!puzzle) {
                return reply.code(400).send({ error: "Invalid date" });
            }

            // The device date names the streak day. A date that is not real, or that no device can have yet,
            // costs the player the streak day only. The solve and its token still count.
            const streakDate = solvedOn !== undefined && isSolvedOn(solvedOn) && !isBeyondTomorrow(solvedOn, Date.now()) ? solvedOn : undefined;

            try {
                // 1. Validate the solution on the server directly using pieces
                const solved = binding.solved(pieces);
                const isValid = solved !== null && puzzleKey(solved) === puzzleKey(puzzle);

                if (isValid) {
                    // 2. Record completion in DB. A token is granted on the first completion only.
                    const result = await store.recordCompletion(user.id, puzzle, streakDate);

                    return { success: true, ...result };
                }
                else {
                    // Automatically report a bug to GitHub if a solution fails server-side validation
                    // Rate-limited per user to prevent GitHub API quota exhaustion
                    const now = Date.now();
                    const last = lastIssueSentAt.get(user.id) ?? 0;
                    if (now - last > ISSUE_COOLDOWN_MS) {
                        lastIssueSentAt.set(user.id, now);
                        try {
                            await submitInvalidSolutionReport(pieces, puzzle, solved);

                            request.log.info({ userId: user.id, puzzle: puzzleKey(puzzle), mode: puzzle.mode }, "Automated bug report created for invalid solution");
                        }
                        catch (githubError) {
                            request.log.error(githubError, "[StatsRoute] Failed to report bug to GitHub");
                        }
                    }

                    return reply.code(400).send({ error: "Invalid solution" });
                }
            }
            catch (error) {
                request.log.error(error, "[StatsRoute] Failed to validate or record completion");
                return reply.code(500).send({ error: "Failed to record completion" });
            }
        }
    );
};

export const registerStatsRoutes = (app: FastifyInstance): void => {
    MODE_BINDINGS.forEach(binding => registerModeStatsRoutes(app, binding));
};
