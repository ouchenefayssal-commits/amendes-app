#!/usr/bin/env bash
# ./run.sh              ouvre une session avec l'équipe
# ./run.sh "mon idée"   lance directement l'équipe sur cette idée
set -euo pipefail
cd "$(dirname "$0")"

command -v claude >/dev/null || { echo "Claude Code n'est pas installé : https://code.claude.com/docs"; exit 1; }
command -v node >/dev/null || { echo "Node.js est nécessaire pour les scripts de surveillance : https://nodejs.org"; exit 1; }

if [ $# -eq 0 ]; then
  exec claude
fi
exec claude "/equipe $*"
