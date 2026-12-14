import { neon } from "@neondatabase/serverless";

let _sqlInstance: ReturnType<typeof neon> | null = null;

/**
 * Returns a server-only Neon Serverless SQL client (HTTPS fetch driver).
 * Fails closed if DATABASE_URL is not configured.
 */
export function getNeonSql() {
  if (_sqlInstance) return _sqlInstance;

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error(
      "CRITICAL: DATABASE_URL environment variable is required for Neon PostgreSQL connectivity."
    );
  }

  _sqlInstance = neon(databaseUrl);
  return _sqlInstance;
}

/**
 * Executes a parameterized SQL query against Neon PostgreSQL and returns typed rows.
 */
export async function neonQuery<T = Record<string, unknown>>(
  query: string,
  params: unknown[] = []
): Promise<T[]> {
  const sql = getNeonSql();
  const rows = await sql.query(query, params);
  return rows as T[];
}
