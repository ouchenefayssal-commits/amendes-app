# Ton équipe Claude Code

Déjà installée dans ce projet. Node.js est nécessaire pour les scripts de surveillance.

## Utiliser

Ouvre un terminal dans le projet, tape `claude`, puis :

- `/equipe ajouter un rappel avant la date limite`
- `/bug le bouton Enregistrer ne fait rien sur Android`
- `/publier`

Pour étudier un marché : « Demande à l'analyste de marché de comparer les applis de suivi d'entretien auto ».

Pour parler à un seul agent : « Demande au relecteur de vérifier mes derniers changements ».

Sur Mac, Linux ou WSL, `bash run.sh "ton idée"` fait la même chose que `/equipe`.

## Ce que contient le dossier

| Élément | Rôle | Fonction de Claude Code ? |
| - | - | - |
| `CLAUDE.md` | Règles lues à chaque session | Oui |
| `.claude/settings.json` | Autorisations et déclenchement des scripts | Oui |
| `.claude/hooks/` | Scripts qui surveillent les actions | Oui |
| `.claude/agents/` | Les 6 agents | Oui |
| `.claude/skills/` | Les commandes `/equipe`, `/bug`, `/publier` | Oui |
| `playbooks/` | Les marches à suivre | Non, simple rangement |
| `memoire/` | Décisions et leçons, chargées par `CLAUDE.md` | Non, simple rangement |
| `run.sh` | Raccourci de lancement | Non, simple rangement |

Les scripts de surveillance bloquent les erreurs courantes, pas tout. Relis ce que Claude te demande d'autoriser.
