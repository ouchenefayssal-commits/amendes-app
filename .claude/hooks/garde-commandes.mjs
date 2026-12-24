// Bloque les commandes difficiles à annuler. Filet de sécurité, pas une protection absolue.
import { readFileSync } from "node:fs";

const { tool_input = {} } = JSON.parse(readFileSync(0, "utf8"));
const commande = tool_input.command ?? "";

const interdits = [
  [/\brm\s+(?=([^;&|]*\s)?(-\w*r|--recursive))(?=([^;&|]*\s)?(-\w*f|--force))/i, "suppression forcée d'un dossier"],
  [/\bgit\s+push\b[^;&|]*\s(--force\S*|-f)(\s|$)/, "écrasement de l'historique en ligne"],
  [/\bgit\s+reset\b[^;&|]*--hard/, "perte des changements non enregistrés"],
  [/\bgit\s+clean\b[^;&|]*\s-\w*f/, "suppression des fichiers non suivis"],
  [/\b(curl|wget)\b[^;&]*\|\s*(sudo\s+)?(ba|z)?sh\b/, "exécution d'un script téléchargé"],
  [/\bdrop\s+(table|database)\b/i, "suppression de données"],
];

for (const [motif, raison] of interdits) {
  if (motif.test(commande)) {
    console.error(`Commande bloquée : ${raison}. Propose une solution réversible, ou demande à Fayçal de la lancer lui-même.`);
    process.exit(2);
  }
}
