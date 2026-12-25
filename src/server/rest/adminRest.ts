import type { FastifyInstance } from "fastify";
import { createHmac } from "node:crypto";
import { requireAdmin, requireDatabaseUser } from "../auth/requireAuth.js";
import { solvePuzzle } from "../service/solverService.js";
import { MODE_BINDINGS } from "./modeBindings.js";
import { STORES } from "../db/stores/index.js";
import { TOTAL_DATES } from "../../common/consts.js";
import type { ModeBinding } from "./modeBindings.js";
import { config } from "../config.js";
import { puzzleKey } from "../../common/puzzle.js";
import type { ErrorResponse, SolutionResponse, UserDataResponse } from "../../common/restTypes.js";
import type { SessionUser } from "../auth/passport.js";

const registerModeAdminRoutes = (app: FastifyInstance, binding: ModeBinding): void => {
    // GET admin solution - Get full puzzle solution for a puzzle (Admin only)
    app.get<{ Params: Record<string, string>; Reply: SolutionResponse | ErrorResponse }>(
        binding.paths.adminSolution,
        { 
            preHandler: requireAdmin,
            schema: {
                params: binding.schemas.puzzleParam
            },
            config: {
                rateLimit: {
                    max: 10,
                    timeWindow: "1 minute"
                }
            }
        },
        async (request, reply) => {
            const puzzle = binding.parseKey(request.params[binding.paramName]);

            if (!puzzle) {
                return reply.code(400).send({
                    error: "Invalid date format. Expected MM-DD (e.g., 01-15 for January 15th), in hard mode MM-DD-W with the weekday, and in easy mode DD"
                });
            }

            try {
                const pieces = await solvePuzzle(puzzle, request.log);
                return reply.send({ pieces });
            }
            catch (error) {
                request.log.error(error, `[AdminSolutionRoute] Failed to solve puzzle ${puzzleKey(puzzle)} (${puzzle.mode})`);
                return reply.code(500).send({
                    error: "Unable to solve puzzle for this date. Please try again."
                });
            }
        }
    );

    // GET hall of fame - Get user activity statistics (authenticated users, not admin-only)
    app.get<{ Reply: UserDataResponse | ErrorResponse }>(
        binding.paths.hallOfFame,
        { 
            preHandler: requireDatabaseUser,
            config: {
                rateLimit: {
                    max: 5,
                    timeWindow: "1 minute"
                }
            }
        },
        async (request, reply) => {
            try {
                const requestingUserId = (request.user as SessionUser).id;
                const stats = await binding.store.getHallOfFameCounts();
                // The badge is about the normal dates in every mode, so another mode reads the normal counts too
                const normalStats = binding.store === STORES.normal ? stats : await STORES.normal.getHallOfFameCounts();
                const solvedEveryDate = new Set(
                    normalStats.filter(({ daysSolved }) => daysSolved >= TOTAL_DATES).map(({ userId }) => userId)
                );

                const mapped = stats.map(({ userId, daysPlayed, daysSolved, daysPlayedWithHint, daysSolvedWithHint }) => ({
                    userKey: createHmac("sha256", config.hallOfFame.pepper as string).update(userId).digest("hex").slice(0, 16),
                    isCurrentUser: userId === requestingUserId,
                    daysPlayed,
                    daysSolved,
                    daysPlayedWithHint,
                    daysSolvedWithHint,
                    solvedEveryDate: solvedEveryDate.has(userId)
                }));
                return reply.send({ users: mapped });
            }
            catch (error) {
                request.log.error(error, "[AdminUserDataRoute] Failed to fetch user data");
                return reply.code(500).send({ error: "Failed to fetch user activity data" });
            }
        }
    );
};

export const registerAdminRoutes = (app: FastifyInstance): void => {
    MODE_BINDINGS.forEach(binding => registerModeAdminRoutes(app, binding));
};
