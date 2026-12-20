import { drizzle } from "drizzle-orm/node-postgres";
import { pool } from "./connection.js";
import type { db } from "./connection.js";
import * as schema from "./schema.js";

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Runs a transaction on its own connection and destroys that connection on any error.
 * db.transaction() is not safe with a query timeout: a timeout on BEGIN leaks the connection,
 * and a later one returns it to the pool with the transaction still open.
 */
export const isolatedTransaction = async <T>(work: (tx: Transaction) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    // A checked-out client has no pool listener. Without one, a dropped connection stops the process.
    const ignore = () => {};
    client.on("error", ignore);

    try {
        const result = await drizzle(client, { schema }).transaction(work);
        client.removeListener("error", ignore);
        client.release();
        return result;
    }
    catch (error) {
        client.release(true);
        throw error;
    }
};
