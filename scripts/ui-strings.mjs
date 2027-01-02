// Collects every piece of interface text the app shows through t(), so the backend can have Sarvam translate it.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { GUIDES, JOBS, PRODUCTS, RECIPES } from "../lib/content.ts";

const file = "backend/app/ui_strings.json";
const found = new Set(JSON.parse(readFileSync(file, "utf8")));
const quoted = (text) => [...text.matchAll(/"([^"]+)"/g)].map((m) => m[1]).filter((x) => !x.startsWith("text-"));
for (const dir of ["components", "features"])
  for (const name of readdirSync(dir))
    for (const [, text] of readFileSync(`${dir}/${name}`, "utf8").matchAll(/\bt\("([^"]+)"\)/g)) found.add(text);
quoted(readFileSync("features/tasks.tsx", "utf8").match(/const STARTERS = \[[^]*?\n\];/)[0]).forEach((x) => found.add(x));
quoted(readFileSync("features/workspace.tsx", "utf8").match(/const LEGEND = .*\n/)[0]).forEach((x) => found.add(x));
for (const g of Object.values(GUIDES)) [g.title, ...g.items.flat()].forEach((x) => found.add(x));
for (const j of JOBS) [j.name, j.about, ...j.get, ...j.checks].forEach((x) => found.add(x));
for (const r of RECIPES) [r.name, r.text].forEach((x) => found.add(x));
for (const p of PRODUCTS) [p.job, p.text].forEach((x) => found.add(x));
for (const x of ["You get", "I will check", "Worked", "Average", "Tasks created", "Tasks completed", "Files made", "Automation runs", "Jobs that failed", "Language", "Work", "Permissions", "Your data", "Business", "Privacy", "Conversations", "Pieces of work", "Files", "Documents read", "Voice notes and research", "Reminders", "Needs a decision", "Worth knowing", "Passed"]) found.add(x);
writeFileSync(file, `${JSON.stringify([...found], null, 1)}\n`);
console.log(`${found.size} strings, ${[...found].join("").length} characters`);
