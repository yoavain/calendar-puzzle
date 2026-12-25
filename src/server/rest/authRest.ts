import type { FastifyInstance } from "fastify";
import fastifyPassport from "@fastify/passport";
import type { SessionUser } from "../auth/passport.js";
import { db } from "../db/connection.js";
import { users } from "../db/schema.js";
import { getUserDates } from "../db/stores/normalStore.js";
import { getUserPuzzles as getEasyPuzzles } from "../db/stores/easyStore.js";
import { getStreakDays, getUserPuzzles } from "../db/stores/hardStore.js";
import { readTokenBalance } from "../db/tokenBalance.js";
import { eq } from "drizzle-orm";
import fs from "node:fs/promises";
import { config } from "../config.js";
import { requireAuth } from "../auth/requireAuth.js";
import { API_AUTH_CSRF_TOKEN, API_AUTH_ME, API_AUTH_PUBLIC_KEY, AUTH_GOOGLE, AUTH_GOOGLE_CALLBACK, AUTH_LOGOUT, SIGN_IN_ERROR } from "../../common/restPaths.js";
import type { CsrfTokenResponse, ErrorResponse, MeResponse, PublicKeyResponse, SuccessResponse } from "../../common/restTypes.js";

export const registerAuthRoutes = (app: FastifyInstance): void => {
    // Initiate Google OAuth flow
    app.get(AUTH_GOOGLE, {
        preValidation: fastifyPassport.authenticate("google", {
            scope: ["profile", "email"]
        })
    }, async () => {
        // This handler is never called - passport redirects to Google
    });

    // Handle Google OAuth callback
    app.get(AUTH_GOOGLE_CALLBACK, {
        preValidation: fastifyPassport.authenticate("google", {
            failureRedirect: `/?error=${SIGN_IN_ERROR.failed}`
        })
    }, async (request, reply) => {
        // Authentication successful, redirect to home
        return reply.redirect("/");
    });

    // Get current authenticated user profile and completion history
    app.get<{ Reply: MeResponse }>(API_AUTH_ME, {
        config: {
            rateLimit: {
                max: 20,
                timeWindow: "1 minute"
            }
        }
    }, async (request) => {
        const user = request.user as SessionUser | undefined;
        if (!user) {
            return { user: null, accountDataAvailable: true, completedDates: [], playedDates: [], tokenBalance: 0, settings: {} };
        }

        // Identity only. Empty lists would read as real data.
        const unavailable: MeResponse = { user, accountDataAvailable: false };
        if (request.databaseUnavailable) {
            return unavailable;
        }

        try {
            // Fetch the user's played and completed dates
            const stats = await getUserDates(user.id);

            const [userRow] = await db.select({ settings: users.settings })
                .from(users)
                .where(eq(users.id, user.id));

            const completedDates = stats
                .filter(s => s.firstCompletedAt !== null)
                .map(s => ({ month: s.month, day: s.day }));

            const playedDates = stats.map(s => ({ month: s.month, day: s.day }));

            const tokenBalance = await readTokenBalance(db, user.id);

            const hardRows = await getUserPuzzles(user.id);
            const hard = {
                completed: hardRows.filter(s => s.firstCompletedAt !== null).map(({ month, day, weekday }) => ({ month, day, weekday })),
                played: hardRows.map(({ month, day, weekday }) => ({ month, day, weekday })),
                streakDays: await getStreakDays(user.id)
            };

            const easyRows = await getEasyPuzzles(user.id);
            const easy = {
                completed: easyRows.filter(s => s.firstCompletedAt !== null).map(({ day }) => ({ day })),
                played: easyRows.map(({ day }) => ({ day }))
            };

            return {
                user,
                accountDataAvailable: true,
                completedDates,
                playedDates,
                tokenBalance,
                settings: userRow?.settings ?? {},
                hard,
                easy
            };
        }
        catch (error) {
            request.log.error(error, "[AuthRoute] Failed to read account data");
            return unavailable;
        }
    });

    // Get server's public key for encryption (Authenticated)
    app.get<{ Reply: PublicKeyResponse | ErrorResponse }>(API_AUTH_PUBLIC_KEY, { preHandler: requireAuth }, async (request, reply) => {
        const publicKeyPath = config.paths.publicKey;
        try {
            try {
                await fs.access(publicKeyPath);
            }
            catch {
                request.log.error(`Public key not found at: ${publicKeyPath}`);
                return reply.code(500).send({ error: "Server encryption not configured" });
            }
            const publicKey = await fs.readFile(publicKeyPath, "utf8");
            return { publicKey };
        }
        catch (error) {
            request.log.error(error, "Error reading public key");
            return reply.code(500).send({ error: "Failed to retrieve public key" });
        }
    });

    // Logout
    app.post<{ Reply: SuccessResponse }>(AUTH_LOGOUT, async (request) => {
        await request.logout();
        return { success: true };
    });

    // Get CSRF Token
    app.get<{ Reply: CsrfTokenResponse }>(API_AUTH_CSRF_TOKEN, {
        config: {
            rateLimit: {
                max: 10,
                timeWindow: "1 minute"
            }
        }
    }, async (request, reply) => {
        const token = await reply.generateCsrf();
        return { csrfToken: token };
    });
};
