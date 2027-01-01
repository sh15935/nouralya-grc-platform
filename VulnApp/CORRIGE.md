# Corrigé : les 6 failles volontaires

À lire après le pentest, ou pour préparer les corrections. Dans le code, chaque faille est marquée par un commentaire `VULN-0x`.

| N° | Faille | Contrôle ISO 27001 | Gravité indicative | Fichier (server/src) | Piste de correction |
|---|---|---|---|---|---|
| 1 | Un patient peut lire le dossier d'un autre (IDOR) | A.8.3 | Haute | routes/records.js | Vérifier que le dossier appartient au patient connecté |
| 2 | Injection SQL dans la recherche de médecin | A.8.28 | Critique | routes/public.js | Requête paramétrée |
| 3 | Connexion sans limite d'essais, verrouillage ni MFA | A.8.5 | Haute | routes/session.js | Limiter les essais, ajouter un second facteur pour l'admin |
| 4 | Mots de passe en MD5 sans sel | A.8.24 | Haute | passwords.js | Argon2id, bcrypt ou scrypt avec sel |
| 5 | Échecs de connexion et actions admin non journalisés | A.8.15 | Moyenne | routes/session.js, routes/admin.js | Appeler logEvent et surveiller le journal |
| 6 | Sauvegarde téléchargeable depuis le site | A.8.13 | Critique | backup.js | Écrire la sauvegarde hors du dossier public, la chiffrer, supprimer l'ancienne |

Après vos corrections : `docker compose up -d --build`, puis `docker compose exec app npm run verify`.
