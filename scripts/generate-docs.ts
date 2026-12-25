/* eslint-disable no-console */
import { getTableConfig } from "drizzle-orm/pg-core";
import * as schema from "../src/server/db/schema.js";
import fs from "node:fs";
import path from "node:path";


/**
 * This script generates docs/DB_SCHEMA.md by inspecting the Drizzle schema.
 * It uses the internal Drizzle metadata to build a Mermaid ER diagram and table descriptions.
 */

async function generateDocs() {
    const tables = [
        schema.solutions,
        schema.users,
        schema.userPuzzleStats,
        schema.hardSolutions,
        schema.hardPuzzleStats,
        schema.hardStreakDays,
        schema.easyPuzzleStats
    ];

    let mermaid = "```mermaid\nerDiagram\n";
    let tableDetails = "## Tables\n\n";

    for (const table of tables) {
        if (!table) {
            continue;
        }
        const config = getTableConfig(table as any);
        const tableName = config.name;
        
        mermaid += `    ${tableName} {\n`;
        tableDetails += `### ${tableName}\n`;
        
        // Add a placeholder description - in a real scenario, we might extract this from JSDoc or a mapping
        if (tableName === "solutions") {
            tableDetails += "Stores pre-calculated solutions for each day of the year.\n";
        }
        else if (tableName === "users") {
            tableDetails += "Stores user information from Google OAuth.\n";
        }
        else if (tableName === "user_puzzle_stats") {
            tableDetails += "Tracks user progress and statistics for individual puzzles.\n";
        }
        else if (tableName === "hard_solutions") {
            tableDetails += "Hard mode solutions, cached after the first solve. One row for each puzzle.\n";
        }
        else if (tableName === "hard_puzzle_stats") {
            tableDetails += "Hard mode progress for each puzzle. The hint token balance reads this table and `user_puzzle_stats`.\n";
        }
        else if (tableName === "easy_puzzle_stats") {
            tableDetails += "Easy mode progress, one row for each user and day of the month. The hint token balance reads it too.\n";
        }
        else if (tableName === "hard_streak_days") {
            tableDetails += "The real dates on which a user solved that day's hard puzzle. A replay adds a row here and no completion.\n";
        }

        for (const column of config.columns) {
            const name = column.name;
            const type = column.columnType.replace("Pg", "").toLowerCase();
            let constraints = "";
            
            if (column.primary) {
                constraints += " PK";
            }
            // @ts-ignore - isForeignKey exists at runtime but not in the PgColumn type definition
            if (column.isForeignKey || name === "user_id") {
                constraints += " FK";
            }

            mermaid += `        ${type} ${name}${constraints}\n`;
            
            // Add column descriptions based on known schema
            if (tableName === "solutions" && name === "date_key") {
                tableDetails += "- `date_key`: Format 'MM-DD' (e.g., '01-01').\n";
            }
            if (tableName === "solutions" && name === "pieces") {
                tableDetails += "- `pieces`: JSON representation of the solution pieces and their positions.\n";
            }
            if (tableName === "users" && name === "id") {
                tableDetails += "- `id`: Unique Google ID string.\n";
            }
            if (tableName === "users" && name === "is_admin") {
                tableDetails += "- `is_admin`: Flag for administrative access.\n";
            }
            if (tableName === "user_puzzle_stats" && name === "user_id") {
                tableDetails += "- `user_id`: Reference to the user.\n";
            }
            if (tableName === "user_puzzle_stats" && (name === "month" || name === "day")) {
                tableDetails += `- \`${name}\`: Part of the puzzle date.\n`;
            }
            if (tableName.startsWith("hard_") && name === "user_id") {
                tableDetails += "- `user_id`: Reference to the user.\n";
            }
            if (tableName.startsWith("hard_") && name === "weekday") {
                tableDetails += "- `weekday`: Part of the puzzle identity. 0-6, Sunday is 0.\n";
            }
        }

        mermaid += "    }\n\n";
        tableDetails += "\n";
    }

    // Add known relationships
    mermaid += "    users ||--o{ user_puzzle_stats : \"has\"\n";
    mermaid += "    users ||--o{ hard_puzzle_stats : \"has\"\n";
    mermaid += "    users ||--o{ hard_streak_days : \"has\"\n";
    mermaid += "    users ||--o{ easy_puzzle_stats : \"has\"\n";
    mermaid += "```";

    const content = `# Database Schema

This diagram shows the database tables and their relationships.

${mermaid}

${tableDetails}`;

    const outputPath = path.resolve(process.cwd(), "docs/DB_SCHEMA.md");
    fs.writeFileSync(outputPath, content);
    console.log(`Successfully generated ${outputPath}`);
}

generateDocs().catch(console.error);
