#!/bin/sh
# L'application se connecte avec un compte sans privilège superutilisateur :
# l'injection SQL donne accès aux données de la clinique, pas au serveur.
set -e
psql -v ON_ERROR_STOP=1 -v pw="$APP_DB_PASSWORD" --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
CREATE ROLE nouralya_app LOGIN PASSWORD :'pw' NOSUPERUSER NOCREATEDB NOCREATEROLE;
GRANT CREATE, USAGE ON SCHEMA public TO nouralya_app;
SQL
