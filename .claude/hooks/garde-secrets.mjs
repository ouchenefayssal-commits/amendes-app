// Empêche d'écrire une clé ou un mot de passe évident dans un fichier.
import { readFileSync } from "node:fs";

const { tool_input = {} } = JSON.parse(readFileSync(0, "utf8"));
const texte = tool_input.content ?? tool_input.new_string ?? "";

const secrets = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bgithub_pat_[A-Za-z0-9_]{30,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\b[sr]k_live_[A-Za-z0-9]{16,}/,
];

if (secrets.some((motif) => motif.test(texte))) {
  console.error("Écriture bloquée : ce contenu ressemble à une clé secrète. Utilise une variable d'environnement.");
  process.exit(2);
}
