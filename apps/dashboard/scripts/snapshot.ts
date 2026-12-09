// Writes src/snapshot.json from the database so the page is prerendered with real numbers.
// Without DATABASE_URL (or if the query fails) the committed snapshot is kept as is.
import { writeFileSync } from 'node:fs';
import postgres from 'postgres';
import { loadSummary } from '../api/_queries.ts';

const url = process.env.DATABASE_URL;
if (!url) {
  console.log('snapshot: DATABASE_URL not set, keeping committed src/snapshot.json');
  process.exit(0);
}
const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 10 });
const timer = setTimeout(() => {
  console.warn('snapshot: timed out, keeping committed src/snapshot.json');
  process.exit(0);
}, 30_000);
try {
  const data = await loadSummary(sql);
  writeFileSync(new URL('../src/snapshot.json', import.meta.url), JSON.stringify(data, null, 1) + '\n');
  console.log(`snapshot: ${data.runs.length} run(s) written`);
} catch (e) {
  console.warn('snapshot: query failed, keeping committed src/snapshot.json', (e as Error).message);
} finally {
  clearTimeout(timer);
  await sql.end({ timeout: 2 });
}
