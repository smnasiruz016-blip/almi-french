// RR-423 · `npm run gate:rr423`: every RR-423 gate (scripts/rr423/gates.mts). Pure: no database, no network. Exit 1 on any problem.
import { GATES } from "./gates";

let bad = 0;
for (const [name, gate] of Object.entries(GATES)) {
  const p = gate();
  console.log(`${p.length ? "FAIL" : "PASS"}  ${name}${p.length ? ` (${p.length})` : ""}`);
  for (const x of p.slice(0, 15)) console.log(`        ${x}`);
  if (p.length > 15) console.log(`        … ${p.length - 15} more`);
  bad += p.length;
}
console.log(bad ? `RR-423 gate: ${bad} problem(s)` : "RR-423 gate: all PASS");
process.exit(bad ? 1 : 0);
