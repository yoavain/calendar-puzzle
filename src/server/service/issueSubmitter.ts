import { Octokit } from "@octokit/rest";
import { config } from "../config.js";
import type { Piece } from "../../common/types.js";
import { puzzleFields } from "../../common/puzzle.js";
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

/** The puzzle in words, for the title and the body of a report. */
const label = (puzzle: Puzzle): string => {
    const { month, day, weekday } = puzzleFields(puzzle);
    if (month === undefined) {
        return `day ${day}`;
    }
    return `${month + 1}/${day}${weekday === undefined ? "" : ` (weekday ${weekday})`}`;
};

/**
 * Specifically reports an invalid solution submitted by a user
 */
export async function submitInvalidSolutionReport(pieces: Piece[], expectedDate: Puzzle, actualDate: Puzzle | null) {
    const actualDateStr = actualDate ? label(actualDate) : "None/Invalid";

    // Project to known fields only — prevents any extra properties that slipped past
    // schema validation from being embedded verbatim in the GitHub issue body.
    const safePieces = pieces.map(({ id, position, isFlippedH, isFlippedV, rotation, isLocked }) => ({
        id, position, isFlippedH, isFlippedV, rotation, isLocked
    }));

    // A report names its mode. The normal mode is the default, so its reports leave the mode out.
    const { mode } = expectedDate;
    const isNormal = mode === "normal";

    const title = `Bug: Invalid solution submitted for ${label(expectedDate)}${isNormal ? "" : ` in ${mode} mode`}`;
    const description = `
**Target Date:** ${label(expectedDate)}
**Actual Date Found by Server:** ${actualDateStr}

**Submission Data:**
\`\`\`json
${JSON.stringify({ ...(!isNormal && { mode }), ...puzzleFields(expectedDate), pieces: safePieces }, null, 2)}
\`\`\`
    `;

    return await createGitHubIssue(title, description, ["bug", "automated-report"]);
}
