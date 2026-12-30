# PLAN D’AUDIT IT — Clinique Nouralya
**Groupe 8 | Aya SERSAR | ENSA Tanger | Encadrant : Pr Anasse CHAFIK**  
**Version 1.0 — état initial, revue du groupe à effectuer**

## 1. Contexte et objectif
Le projet relie le pentest d’une application de clinique fictive à la gestion des risques et à un audit ciblé des contrôles de sécurité. L’objectif est d’évaluer des critères de contrôle précis, de documenter les écarts et de suivre les corrections à travers une plateforme GRC indépendante.

## 2. Périmètre et limites
Portail patient, recherche publique de médecins, API, comptes/authentification, journaux et sauvegardes du laboratoire. La base et les informations sont fictives. Aucun système réel ou public ne fait partie de l’audit. Il ne s’agit ni d’un audit de certification ISO 27001, ni d’une évaluation intégrale du SMSI, ni d’une conclusion juridique. La revue concerne l’archive fournie (SHA-256 : `327d4ab4a80849c89a19449190d86edd1345b101538e6270730af7ff3678b833`) ; demander à Mossaab l’identifiant de la version effectivement testée. Le rapport de Yousra (28 décembre 2026) est la source des observations dynamiques ; cette revue ne les reproduit pas.

## 3. Critères et méthodes
Référentiel : contrôles sélectionnés de l’annexe A d’ISO/IEC 27001:2022, selon le workflow du groupe. Les titres et critères ci-dessous sont des formulations de travail ; contrôler la formulation normative et l'applicabilité avec la copie autorisée de la norme. La gestion du risque selon ISO/IEC 27005 est menée par Safae. Étapes : scoper → collecter les preuves → comparer attendu/observé → conclure sur les critères → enregistrer l’écart → lier risque et action → retest et revue indépendante.

## 4. Programme et responsabilités
| Jour | Mission Aya | Preuves/livrable | Dépendance |
|---|---|---|---|
| D1 | Programme, périmètre, critères | Plan + catalogue + checklist | Safae valide méthode |
| D2 | Mapping et formulaire GRC | Mapping + module contrôles | CSV Yousra |
| D3 | Revue des résultats et du code | Preuves + évaluations | Workpapers Mossaab |
| D4 | Gap analysis, actions et contrôle croisé | Constats + plan d’actions | Registre Safae |
| D5–D6 | Revue des corrections et retests | Mise à jour de statuts | Mossaab corrige ; Yousra reteste |
| D7 | Rapport et démonstration | Dossier final + intégration | App GRC commune |

## 5. Contrôles retenus
- **A.8.3 — Restriction de l’accès à l’information** : Les dossiers médicaux ne sont accessibles qu’aux utilisateurs autorisés pour le dossier demandé.
- **A.8.28 — Codage sécurisé** : Les entrées externes ne peuvent pas modifier la structure d’une requête SQL.
- **A.8.5 — Authentification sécurisée** : Les tentatives répétées sont limitées selon une règle définie et les accès sensibles sont renforcés.
- **A.8.24 — Utilisation de la cryptographie** : Les mots de passe sont stockés avec un mécanisme de dérivation adapté, un sel unique et un coût documenté.
- **A.8.15 — Journalisation** : Les événements de sécurité pertinents sont journalisés, avec accès aux journaux limité et conservation définie.
- **A.8.13 — Sauvegarde de l’information** : Les sauvegardes ne sont accessibles qu’aux personnes autorisées et leur protection est démontrée.
- **A.5.34 — Vie privée et protection des données personnelles** : Les données personnelles sont protégées conformément aux exigences applicables identifiées.
- **A.8.26 — Exigences de sécurité des applications** : Les exigences de sécurité pertinentes sont définies et validées avant l’acceptation.
- **A.5.17 — Informations d’authentification** : La gestion des informations d’authentification est encadrée et protège contre divulgation et mauvaise utilisation.
- **A.8.16 — Activités de surveillance** : Les événements pertinents sont surveillés et font l’objet d’une réponse appropriée.
- **A.8.8 — Gestion des vulnérabilités techniques** : Les vulnérabilités sont enregistrées, évaluées, attribuées et suivies jusqu’à validation.
- **A.8.29 — Tests de sécurité en développement et acceptation** : Les essais de sécurité et critères de retest sont documentés et vérifiés.
## 6. Règles de décision
- Conforme : preuve suffisante que le critère étudié est satisfait.
- Partiellement conforme : certains sous-critères sont satisfaits, écart précis documenté.
- Non conforme : écart établi par preuve, limité au critère et au périmètre.
- Non évalué : preuve/test insuffisant ; ne pas confondre avec non-conformité.
- Non applicable : justification documentée et validée.
L'action est proposée, ouverte, en cours, à retester ou clôturée. Clôture uniquement après correction, preuve de version, retest vérifié et revue documentée. Le risque résiduel est réévalué par Safae, pas inféré automatiquement.

## 7. Demandes de preuves à transmettre
Yousra : rapport et captures d'origine, date/version testée, CSV enrichi et retest. Mossaab : baseline/commit et workpapers, politique/configuration, change log, preuves avant/après. Safae : identifiants des actifs et risques, critères de risque, validation indépendante, échéances. Zakaria : preuve d’isolation et d’accès autorisé pour scope.

## 8. Livrables et critères d’acceptation
Catalogue, mapping, checklist, registre de preuves, constats, actions, rapport et modules GRC. Tous les identifiants source sont conservés. Pas de statut final ni de fermeture sans preuve. Les conclusions seront revues par Safae.
