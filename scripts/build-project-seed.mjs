// Rewrites the starting-data blocks of supabase/migrations/002_project_workflow.sql from src/content/sampleRecords.js.
// Run from the project root after changing the samples:  node scripts/build-project-seed.mjs
import fs from 'node:fs';
import { SAMPLE_PROJECTS, SAMPLE_CASE_STUDIES } from '../src/content/sampleRecords.js';

const FILE = 'supabase/migrations/002_project_workflow.sql';
let sql = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n');
for (const [name, rows] of [['projects', SAMPLE_PROJECTS], ['cases', SAMPLE_CASE_STUDIES]]) {
  const start = `-- <${name}>`;
  const end = `-- </${name}>`;
  const a = sql.indexOf(start);
  const b = sql.indexOf(end);
  if (a < 0 || b < 0) throw new Error(`${name} markers not found`);
  const body = rows.map((r) => ' ' + JSON.stringify(r)).join(',\n');
  sql = `${sql.slice(0, a)}${start}\n$seed$[\n${body}\n]$seed$\n        ${sql.slice(b)}`;
}
fs.writeFileSync(FILE, sql);
console.log(`seeded ${SAMPLE_PROJECTS.length} projects and ${SAMPLE_CASE_STUDIES.length} case studies`);
