/** Rows per multi-row statement: keeps it far below PostgreSQL's parameter limit. */
const CHUNK = 500;

export function chunked<T>(rows: readonly T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}
