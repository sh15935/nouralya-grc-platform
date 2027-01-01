# Audit technique : Clinique Nouralya

1 janv. 2027 · @Nigo

## Synthèse

Sur 6 critères testés, 1 est respecté, 1 l’est en partie et 4 ne le sont pas. Ces résultats sont proposés par Mossaab. Aya et Safae décident de la conclusion.

| Fiche | Contrôle | Critère | Résultat proposé |
| --- | --- | --- | --- |
| AT-01a | A.8.3 | Un patient lit uniquement son dossier | Non conforme |
| AT-01b | A.8.3 | Un patient n’accède pas aux fonctions admin | Conforme |
| AT-02 | A.8.5 | Les essais de connexion sont limités | Non conforme |
| AT-03 | A.8.5 | Le cookie de session est protégé | Partiellement conforme |
| AT-04 | A.8.28 | Les entrées ne modifient pas la requête SQL | Non conforme |
| AT-05 | A.8.15 | Les échecs et les actions admin sont journalisés | Non conforme |

## Périmètre et méthode

- **Application :** portail Clinique Nouralya, données fictives, labo local en HTTP.
- **Version :** `baseline-v1`, commit 21a658b.
- **Tests :** 1er janvier 2027, de 21:38 à 21:53 (UTC), sur `http://localhost:8080`.
- **Comptes :** un patient (Yasmine Tazi) et l’administrateur.
- **Méthode :** une requête de test par critère, puis lecture du code concerné.
- **Indépendance :** Mossaab est aussi responsable de l’application. Une autre personne doit donc relire chaque fiche.
- **Critères :** ce sont des critères du projet, à valider par Aya. Ils ne remplacent pas le texte de la norme ISO/IEC 27001.

Le pentest a été fait sur la machine du labo, par le VPN (`10.8.0.2:8080`). Cette machine était éteinte pendant l’audit, qui a donc été fait sur une copie locale. Selon l’équipe, les deux utilisent la même version de l’application.

## Fiches d’audit

Les fichiers de code sont dans `server/src`.

### AT-01 : accès aux dossiers et aux fonctions (A.8.3)

| Champ | Contenu |
| --- | --- |
| Attendu | Un patient lit seulement son dossier et n’accède pas à l’administration |
| Observé (a) | Le patient n° 1 obtient le dossier n° 2 : HTTP 200, avec allergies, diagnostics et ordonnances |
| Observé (b) | La liste des comptes admin est refusée au patient : HTTP 403 |
| Code | `routes/records.js`, lignes 15 à 19 : le contrôle existe pour le médecin, pas pour le patient. `auth.js`, lignes 17 à 19 : le rôle est vérifié |
| Preuves | EV-001, EV-001b |
| Écart | Le propriétaire du dossier n’est pas vérifié |
| Recommandation | Refuser la demande si le dossier n’est pas celui du patient connecté |
| Limites | Un seul compte patient et un seul dossier testés |

### AT-02 : essais de connexion (A.8.5)

| Champ | Contenu |
| --- | --- |
| Attendu | Blocage ou ralentissement après plusieurs échecs, et second facteur pour l’admin |
| Observé | 20 mots de passe faux de suite donnent 20 réponses HTTP 401, sans blocage. L’admin se connecte ensuite avec son seul mot de passe |
| Code | `routes/session.js`, ligne 13 et suivantes : aucune limite ni second facteur |
| Preuves | EV-002, EV-003 |
| Écart | Un attaquant peut essayer des mots de passe sans limite visible |
| Recommandation | Limiter les essais par compte et par adresse IP, puis ajouter un second facteur pour l’admin |
| Limites | 20 essais seulement, sur le compte admin |

### AT-03 : cookie de session (A.8.5)

| Champ | Contenu |
| --- | --- |
| Attendu | Cookie avec `HttpOnly`, `SameSite` et `Secure`, et session renouvelée à la connexion |
| Observé | `HttpOnly` et `SameSite=Lax` présents, durée de 8 heures. `Secure` absent |
| Code | `index.js`, ligne 40 : réglage du cookie. `routes/session.js`, ligne 20 : la session est renouvelée |
| Preuve | EV-003 |
| Écart | Sans `Secure`, le cookie peut circuler en HTTP |
| Recommandation | Activer HTTPS et `Secure` avant tout usage réel |
| Limites | Le labo fonctionne en HTTP, donc `Secure` n’y est pas utilisable tel quel. Le renouvellement est vu dans le code, pas testé |

### AT-04 : recherche de médecin (A.8.28)

| Champ | Contenu |
| --- | --- |
| Attendu | Le texte saisi est traité comme une donnée, jamais comme du SQL |
| Observé | Une apostrophe ajoutée à la recherche provoque une erreur HTTP 500. Le serveur enregistre une erreur de syntaxe SQL : « unterminated quoted string at or near ‘ ORDER BY 3 ». L’utilisateur ne voit aucun détail technique |
| Code | `routes/public.js`, ligne 11 : le texte est collé directement dans la requête SQL |
| Preuve | EV-004, EV-004b |
| Écart | La recherche est exposée à l’injection SQL, sans connexion |
| Recommandation | Utiliser une requête paramétrée |
| Limites | L’erreur prouve que l’apostrophe modifie la requête, mais pas l’extraction de données. C’est le pentest qui doit le montrer |

### AT-05 : journalisation (A.8.15)

| Champ | Contenu |
| --- | --- |
| Attendu | Les échecs de connexion et les actions admin sont enregistrés |
| Observé | Après une sauvegarde lancée par l’admin à 21:53:23, le journal contient 8 événements, numérotés sans trou. Il montre la connexion de l’admin, mais pas la sauvegarde. Aucun des 20 échecs du test AT-02 n’y figure |
| Code | `routes/session.js`, ligne 18 : l’échec n’est pas enregistré. `routes/admin.js`, lignes 31, 51 et 69 : création de compte, modification de compte et sauvegarde sans journal |
| Preuves | EV-002, EV-005, EV-005b |
| Écart | Une attaque sur les mots de passe ou un abus du compte admin ne laisse pas de trace dans ce journal |
| Recommandation | Enregistrer ces événements avec `logEvent`, puis surveiller le journal |
| Limites | Seule la sauvegarde a été testée. Pour la création et la modification de compte, la preuve est le code |

## Rapprochement avec le pentest

Le rapport de Yousra (28 décembre 2026) confirme 6 failles. Quatre correspondent aux écarts de cet audit. Les deux autres n’étaient pas dans son périmètre, mais le code les confirme.

| Faille | Gravité du rapport | Fiche d’audit | Code concerné |
| --- | --- | --- | --- |
| V02 Injection SQL | Critique | AT-04 | `routes/public.js`, ligne 11 |
| V06 Sauvegarde exposée | Critique | Aucune (A.8.13) | `backup.js`, ligne 8 |
| V01 Accès au dossier d’un autre patient | Haute | AT-01a | `routes/records.js`, ligne 19 |
| V03 Connexion sans limite | Haute | AT-02 | `routes/session.js`, ligne 13 |
| V04 Mots de passe en MD5 sans sel | Haute | Aucune (A.8.24) | `passwords.js`, ligne 4 |
| V05 Journal incomplet | Moyenne | AT-05 | `routes/session.js`, ligne 18, et `routes/admin.js` |

Deux constats viennent seulement de l’audit : l’attribut `Secure` absent (AT-03) et les actions admin non journalisées (AT-05).

## Corrections proposées

V02 et V06 sont à corriger ensemble. Elles donnent toutes les deux accès aux comptes sans connexion, donc en corriger une seule laisse l’autre chemin ouvert. V01 vient ensuite, car elle expose des données de santé.

| Ordre | Faille | Correction | Effort |
| --- | --- | --- | --- |
| 1 | V02 | Passer la recherche en paramètre SQL | 2 lignes |
| 2 | V06 | Écrire la sauvegarde hors du dossier public | 2 lignes |
| 3 | V01 | Vérifier que le dossier appartient au patient | 3 lignes |

V03, V04 et V05 demandent plus de travail. Si elles ne sont pas corrigées, elles restent ouvertes dans le registre des risques. L’équipe valide ce choix avant toute modification.

## Registre des preuves

| Preuve | Contenu | Fiche |
| --- | --- | --- |
| EV-001 | Réponse à la demande du dossier n° 2 par le patient n° 1 | AT-01a |
| EV-001b | Réponse à la demande de la liste des comptes par un patient | AT-01b |
| EV-002 | Codes HTTP des 20 essais de connexion | AT-02, AT-05 |
| EV-003 | En-tête `Set-Cookie`, identifiant de session masqué | AT-02, AT-03 |
| EV-004 | Réponse à la recherche avec une apostrophe | AT-04 |
| EV-004b | Erreur SQL dans les logs du serveur | AT-04 |
| EV-005 | Journal de l’application après les tests | AT-05 |
| EV-005b | Sauvegarde admin, puis journal juste après | AT-05 |

## À compléter

- [ ] Écrire l’identifiant du commit `baseline-v1` dans le périmètre
- [ ] Ajouter les captures du code cité
- [ ] Faire relire par Aya ou Safae : nom, date et conclusion
- [ ] Relier chaque écart aux failles du rapport de pentest
