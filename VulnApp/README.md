# Clinique Nouralya : portail de rendez-vous (laboratoire)

**Application vulnérable exprès.** À lancer uniquement sur votre machine, avec les données fictives fournies. Ne la déployez pas sur Internet.

## Lancer
Il faut Docker Desktop (ou Docker Engine avec Compose).

    docker compose up -d --build

Ouvrez http://localhost:8080 (administration : http://localhost:8080/admin/connexion).

- Arrêter : `docker compose down`
- Repartir d'une base neuve : `docker compose down -v` puis relancer
- Vérifier l'état des 6 failles : `docker compose exec app npm run verify`

Les rendez-vous sont générés autour de la date du premier lancement.

## Comptes de test
| Rôle | E-mail | Mot de passe |
|---|---|---|
| Patient | yasmine.tazi@nouralya.test | butterfly |
| Patient | omar.berrahal@nouralya.test | princess1 |
| Médecin | karim.lahlimi@nouralya.test | welcome1 |
| Secrétaire | imane.belkadi@nouralya.test | chocolate1 |
| Admin | admin@nouralya.test | sunshine1 |

## Technique
React, Vite et Tailwind (interface), Node.js et Express (API), PostgreSQL (base).

- `web/` : interface
- `server/` : API et données fictives (`server/src/seed.js`)
- `db/` : compte PostgreSQL limité de l'application
- `CORRIGE.md` : où se trouvent les failles. **À ne pas lire avant le pentest.**
