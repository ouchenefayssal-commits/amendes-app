// Note chaque action dans .claude/journal.log (sans le détail des commandes, qui peut contenir des secrets).
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const { tool_name, tool_input = {}, cwd } = JSON.parse(readFileSync(0, "utf8"));
const racine = process.env.CLAUDE_PROJECT_DIR ?? cwd;
const detail = tool_input.file_path ?? tool_input.description ?? "";

appendFileSync(join(racine, ".claude", "journal.log"), `${new Date().toISOString()}  ${tool_name}  ${detail}\n`);
