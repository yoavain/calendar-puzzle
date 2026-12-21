import { Octokit } from "@octokit/rest";
import { config } from "../config.js";
import type { Piece, PuzzleDate } from "../../common/types.js";
import type { Puzzle } from "../../common/puzzle.js";

const octokit = new Octokit({
    auth: config.github.token
});

export type IssueType = "bug" | "enhancement";

/**
 * Base function to create a GitHub issue
 */
async function createGitHubIssue(title: string, body: string, labels: string[]) {
    return await octokit.issues.create({
        owner: config.github.owner!,
        repo: config.github.repo!,
        title,
        body,
        labels
    });
}

function escapeMarkdown(text: string): string {
    return text
        .replace(/[\r\n]+/g, " ")
        .replace(/[\\`*_{}[\]()#+\-.!|@]/g, "\\$&");
}

/**
 * Submits a generic issue (bug report or feature request).
 * No reporter identifier is included — issues are public once the repo is public,
 * and the per-user rate limit / cooldown already runs server-side on the raw ID.
 */
export async function submitIssue(title: string, description: string, type: IssueType) {
    const safeTitle = escapeMarkdown(title);
    const safeDescription = escapeMarkdown(description);
    const body = `**Description:**\n${safeDescription}`;
    return await createGitHubIssue(safeTitle, body, [type]);
}

/**
 * Specifically reports an invalid solution submitted by a user
 */
export async function submitInvalidSolutionReport(pieces: Piece[], expectedDate: Puzzle | PuzzleDate, actualDate: Puzzle | PuzzleDate | null) {
    const label = (puzzle: Puzzle | PuzzleDate) =>
        `${puzzle.month + 1}/${puzzle.day}${"weekday" in puzzle ? ` (weekday ${puzzle.weekday})` : ""}`;
    const actualDateStr = actualDate ? label(actualDate) : "None/Invalid";

    // Project to known fields only — prevents any extra properties that slipped past
    // schema validation from being embedded verbatim in the GitHub issue body.
    const safePieces = pieces.map(({ id, position, isFlippedH, isFlippedV, rotation, isLocked }) => ({
        id, position, isFlippedH, isFlippedV, rotation, isLocked
    }));

    // A hard mode report names its mode and weekday. A normal report stays as it was.
    const hardFields = "weekday" in expectedDate ? { mode: "hard", weekday: expectedDate.weekday } : {};

    const title = `Bug: Invalid solution submitted for ${label(expectedDate)}${"weekday" in expectedDate ? " in hard mode" : ""}`;
    const description = `
**Target Date:** ${label(expectedDate)}
**Actual Date Found by Server:** ${actualDateStr}

**Submission Data:**
\`\`\`json
${JSON.stringify({ month: expectedDate.month, day: expectedDate.day, ...hardFields, pieces: safePieces }, null, 2)}
\`\`\`
    `;

    return await createGitHubIssue(title, description, ["bug", "automated-report"]);
}
