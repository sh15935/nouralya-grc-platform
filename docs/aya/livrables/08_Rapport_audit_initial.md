# RAPPORT D’AUDIT IT ET CONFORMITÉ — état initial
**Clinique Nouralya | Groupe 8 | Aya SERSAR**  
**Destinataire : Pr Anasse CHAFIK | Version 1.0 — projet soumis à revue**

## Résumé exécutif
Les six constats techniques de Yousra sont corroborés par une revue statique de l'archive source fournie. Six critères principaux évalués présentent un écart de sécurité (non conformes au niveau de ces critères). Six contrôles complémentaires restent non évalués ; aucun pourcentage de conformité ISO global n’est calculable. Les six actions sont ouvertes ; aucune version corrigée, aucun retest ni validation indépendante n'ont été fournis. La priorité proposée est d'éliminer l'injection SQL (V02) et l'exposition de la sauvegarde (V06), puis de traiter les autres écarts selon le risque métier établi par Safae.

| Indicateur | État initial |
|---|---:|
| Findings confirmés dans le rapport Yousra | 6 |
| Contrôles catalogue | 12 |
| Critères principaux non conformes | 6 |
| Contrôles complémentaires non évalués | 6 |
| Constats d’audit | 6 |
| Actions ouvertes | 6 |
| Actions clôturées | 0 |
| Retests vérifiés | 0 |

## Contexte, référentiel et méthode
Périmètre : application académique volontairement vulnérable, données fictives, environnement isolé et autorisé. Revue ciblée de contrôles sélectionnés de l'annexe A ISO/IEC 27001:2022, sans certification ni assurance globale. Critères de travail paraphrasés ; vérifier leur adéquation avec la copie autorisée. Sources : le rapport de pentest daté du 28/12/2026, le CSV, l'index de captures et le code archive (SHA-256 327d4ab4a80849c89a19449190d86edd1345b101538e6270730af7ff3678b833). Les tests dynamiques sont rapportés par Yousra, pas rejoués dans cette revue ; les captures ne sont pas toutes revalidées visuellement. Les références de code constituent la corroboration statique. La correspondance de l'archive à la version du déploiement reste à confirmer.

## Résultats détaillés
### AUD-01 — V01 / A.8.3 : Restriction de l’accès à l’information
- **Critère attendu :** Les dossiers médicaux ne sont accessibles qu’aux utilisateurs autorisés pour le dossier demandé.
- **Constat :** Un patient peut consulter les dossiers d’autres patients. Le contrôle de propriété est absent dans la branche patient.
- **Preuves :** EV-01-P;EV-01-C (voir registre ; server/src/routes/records.js:13–29).
- **Conclusion :** non conforme sur le critère testé ; sévérité source indicative : Élevée.
- **Enjeu métier :** Divulgation de données médicales.
- **Recommandation :** Ajouter une autorisation objet par objet côté serveur. Empêcher tout accès patient à un dossier d’autrui.
- **Action :** ACT-01, ouverte ; Mossaab proposé ; risque et date à renseigner avec Safae.
- **Critère de retest :** Compte patient : propre dossier accessible ; autre dossier refusé ; droits médecin préservés.

### AUD-02 — V02 / A.8.28 : Codage sécurisé
- **Critère attendu :** Les entrées externes ne peuvent pas modifier la structure d’une requête SQL.
- **Constat :** La recherche de médecins construit une requête à partir de l’entrée utilisateur sans paramétrage. Le rapport confirme une extraction non autorisée.
- **Preuves :** EV-02-P;EV-02-C (voir registre ; server/src/routes/public.js:8–13).
- **Conclusion :** non conforme sur le critère testé ; sévérité source indicative : Critique.
- **Enjeu métier :** Divulgation et risque de compromission des comptes.
- **Recommandation :** Remplacer la concaténation par une requête paramétrée ; valider les entrées ; écrire des tests de régression.
- **Action :** ACT-02, ouverte ; Mossaab proposé ; risque et date à renseigner avec Safae.
- **Critère de retest :** Recherche normale fonctionnelle ; entrées de test traitées comme données ; aucune extraction non autorisée.

### AUD-03 — V03 / A.8.5 : Authentification sécurisée
- **Critère attendu :** Les tentatives répétées sont limitées selon une règle définie et les accès sensibles sont renforcés.
- **Constat :** Le code de connexion ne comporte ni limitation d’essais, ni verrouillage, ni second facteur.
- **Preuves :** EV-03-P;EV-03-C (voir registre ; server/src/routes/session.js:11–25).
- **Conclusion :** non conforme sur le critère testé ; sévérité source indicative : Élevée.
- **Enjeu métier :** Risque de compromission de comptes.
- **Recommandation :** Implémenter limitation d’essais et délais/lockout adaptés ; définir MFA pour administrateurs selon le risque ; journaliser les échecs.
- **Action :** ACT-03, ouverte ; Mossaab proposé ; risque et date à renseigner avec Safae.
- **Critère de retest :** Essais répétés limités ; récupération légitime fonctionnelle ; contrôle MFA admin démontré si retenu.

### AUD-04 — V04 / A.8.24 : Utilisation de la cryptographie
- **Critère attendu :** Les mots de passe sont stockés avec un mécanisme de dérivation adapté, un sel unique et un coût documenté.
- **Constat :** Le code calcule des empreintes MD5 sans sel. Le rapport documente la récupération de mots de passe de test.
- **Preuves :** EV-04-P;EV-04-C (voir registre ; server/src/passwords.js:1–5).
- **Conclusion :** non conforme sur le critère testé ; sévérité source indicative : Élevée.
- **Enjeu métier :** Compromission des comptes si les empreintes sont exposées.
- **Recommandation :** Migrer vers Argon2id/bcrypt/scrypt avec sel unique et coût adapté ; organiser migration et réinitialisation des comptes.
- **Action :** ACT-04, ouverte ; Mossaab proposé ; risque et date à renseigner avec Safae.
- **Critère de retest :** Revue du code et du stockage : algorithmie moderne, sels distincts ; connexion/migration testées ; aucune valeur secrète dans les preuves.

### AUD-05 — V05 / A.8.15 : Journalisation
- **Critère attendu :** Les événements de sécurité pertinents sont journalisés, avec accès aux journaux limité et conservation définie.
- **Constat :** Les échecs d’authentification et certaines actions administrateur ne sont pas journalisés ; le rapport confirme une couverture insuffisante.
- **Preuves :** EV-05-P;EV-05-C (voir registre ; server/src/routes/session.js:16–24 ; routes/admin.js:10,69 ; audit.js:3–6).
- **Conclusion :** non conforme sur le critère testé ; sévérité source indicative : Moyenne.
- **Enjeu métier :** Détection et investigation des incidents insuffisantes.
- **Recommandation :** Journaliser échecs, opérations administratives et événements de sécurité pertinents, sans secrets ; protéger journaux et politique de conservation.
- **Action :** ACT-05, ouverte ; Mossaab proposé ; risque et date à renseigner avec Safae.
- **Critère de retest :** Les événements simulés attendus apparaissent avec horodatage et type ; accès aux journaux restreint ; aucun secret.

### AUD-06 — V06 / A.8.13 : Sauvegarde de l’information
- **Critère attendu :** Les sauvegardes ne sont accessibles qu’aux personnes autorisées et leur protection est démontrée.
- **Constat :** La sauvegarde est produite sous un répertoire servi publiquement. Le rapport confirme son accès sans authentification.
- **Preuves :** EV-06-P;EV-06-C (voir registre ; server/src/backup.js:6–9,17–27 ; index.js:18,29,63).
- **Conclusion :** non conforme sur le critère testé ; sévérité source indicative : Critique (rapport).
- **Enjeu métier :** Exposition de la base et des données sensibles.
- **Recommandation :** Sortir les sauvegardes du répertoire servi ; contrôler accès et protection au repos ; supprimer les copies exposées et tester restauration.
- **Action :** ACT-06, ouverte ; Mossaab proposé ; risque et date à renseigner avec Safae.
- **Critère de retest :** Sauvegarde inaccessible aux utilisateurs non autorisés ; accès autorisé et restauration contrôlée démontrés ; protection documentée.
## Contrôles complémentaires non évalués
- A.5.34 — Évaluation complémentaire requise. Examiner politiques, exigences applicables et accès ; aucune conclusion juridique globale.
- A.8.26 — Évaluation complémentaire requise. Demander spécifications et critères de sécurité approuvés.
- A.5.17 — Évaluation complémentaire requise. Demander politique, cycle de vie, réinitialisation, stockage et responsabilités.
- A.8.16 — Évaluation complémentaire requise. Demander règles de détection, preuves d’alertes et processus de réponse.
- A.8.8 — Évaluation complémentaire requise. Examiner registre, priorités, responsables et historique de traitement.
- A.8.29 — Évaluation complémentaire requise. Examiner plan de tests, versions, rapport et retest.
## Incohérences et qualité des données
Le CSV source n’inclut pas les asset_id, risk_id, date de test ni baseline_version demandés dans le workflow. V04 n'a pas de fichier de capture explicite ; le rapport §3.5 et le code constituent les références disponibles. Les vecteurs CVSS pour V03 et V05 indiquent C:N/I:N/A:N alors que les scores renseignés sont non nuls ; V06 est étiquetée critique pour un score de 7,5. Demander à Yousra de clarifier la méthode et la sévérité métier. V02 et V01 nécessitent également une vérification du calcul CVSS plutôt que de modifier les valeurs de la source. L'identifiant d'endpoint du CSV peut désigner une page front-end ou différer de la route API ; les routes de code sont référencées dans le registre. Conserver sans modification les scores et IDs d'origine jusqu'à clarification.

## Conclusion et suivi
Il existe des écarts sur les critères étudiés. Les contrôles complémentaires restent non évalués. Aucun écart n’est clôturé. Une fois les corrections sélectionnées (D5), les retests (D6) permettront de renseigner version, résultat, preuve, reviewer, date et justification. Safae réévaluera séparément les risques résiduels ; le groupe vérifiera les liens entre findings, risques, contrôles, constats et actions. Ce rapport initial doit être soumis à revue, puis actualisé avant remise finale.
