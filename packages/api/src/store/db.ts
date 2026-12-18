import type { DataSource, EntityManager } from "typeorm";

export type Db = DataSource | EntityManager;

// TypeORM answers an UPDATE or DELETE with [rows, rowCount], RETURNING or not.
type Changed<T> = [T[], number];

export async function returning<T>(db: Db, sql: string, params?: unknown[]): Promise<T[]> {
    const [rows]: Changed<T> = await db.query(sql, params);
    return rows;
}
