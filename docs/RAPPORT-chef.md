# Rapport du chef de projet — cote jeux vidéo

Date : 19 décembre 2026

## PR relues

- Aucune PR ouverte détectée sur `NiclawYTB/cote-vinted` lors de cette session. Aucune fusion ni aucun refus effectué.

## Améliorations faites

- Audit initial de `README.md`, `AGENTS.md`, `app/assets/app.js`, `app/assets/lot.js`, `app/assets/parse.js`, `app/assets/vparse.js`, `app/assets/stats.js`, `app/assets/cotes.js` et des tests existants.
- Aucun changement du moteur de cote et aucun gain chiffré revendiqué.

## Constats et incertitudes

- Le suivi des annonces Vinted disparues existe déjà dans `app/assets/app.js` via `vt:` et `vg:`. Il faut le réutiliser plutôt que créer une seconde mécanique.
- `app/assets/vparse.js` extrait `at` depuis `photo.high_resolution.timestamp`, `created_at_ts` ou `created_at`. Le format et la fiabilité de ces champs n'ont pas été vérifiés sur de vraies annonces Vinted.
- Le dépôt ne contient pas encore `tests/t_jeux.js`. `npm test` n'inclut actuellement que `t_estim.js`, `t_ai.js` et `t_tout.js`.
- L'exécution locale de `npm test` n'a pas été possible pendant cette session via l'accès GitHub disponible. Aucun test n'est donc déclaré vert sur la base de cette session.
- Les PR ouvertes n'ont pas pu être soumises à une revue de diff puisqu'aucune PR ouverte n'a été retournée par la recherche GitHub.

## Prochaine étape obligatoire

Créer `tests/t_jeux.js` en photographiant les résultats actuels avant toute modification du calcul, l'ajouter à `npm test`, puis exécuter toute la suite. Ne pas modifier la pondération temporelle tant que le test de référence n'est pas en place et que `at` n'est pas validé sur des données réelles.
