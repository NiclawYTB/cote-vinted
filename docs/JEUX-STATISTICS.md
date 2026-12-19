# Moteur statistique des cotes jeux

## Périmètre et précautions

Ce benchmark utilise exclusivement des fixtures artificielles et reproductibles. Il ne contient aucune donnée Vinted, aucune observation de ventes réelles et aucune preuve d'amélioration de la cote sur le marché. Les références sont des vérités de test choisies explicitement selon l'objectif statistique du scénario.

## Scénarios couverts

Le test `tests/t_statistics.js` compare moyenne, médiane, moyenne pondérée et sélection adaptative sur :
- tailles d'échantillons 3, 5, 10, 25 et 100 ;
- niveaux de référence 12,50 €, 30 €, 75 € et 120 € ;
- distributions symétriques, asymétriques positives et négatives, et bimodales ;
- valeurs extrêmes isolées, groupées et présentes aux deux extrémités ;
- faible volume (0, 1 et 2 annonces) ;
- cible « prix typique » (médiane) et cible « moyenne arithmétique ».

La MAE est calculée séparément selon l'objectif de référence. Cela évite de comparer les estimateurs à une vérité unique qui favoriserait artificiellement un seul type de méthode. Le script affiche les résultats détaillés et les MAE par objectif ; aucune valeur n'est présentée comme une performance réelle.

## Interprétation

La moyenne est pertinente lorsque la question posée porte réellement sur la moyenne arithmétique (par exemple une valeur attendue sur un ensemble complet de transactions). La médiane vise plutôt le prix central / typique et résiste mieux à quelques valeurs extrêmes. Une distribution asymétrique ne suffit pas, à elle seule, à déterminer quel objectif métier est le bon : il faut définir la référence attendue.

La sélection actuelle reste une règle déterministe fondée sur la dispersion. Ce benchmark vérifie les comportements et rend visibles les cas où les estimateurs divergent ; il ne valide pas une supériorité générale de la méthode adaptative.

## Valeurs extrêmes et comparabilité

`robustStats()` signale les valeurs au-delà des bornes de Tukey mais conserve toutes les observations dans `n` et dans les estimateurs. Une annonce ne peut être écartée qu'en amont par les règles de comparabilité (jeu, plateforme, état, lot / accessoire), pas simplement parce que son prix est atypique.

## Compatibilité

Le contrat historique de `stats()` reste `{ med, q1, q3, n }`. `robustStats()` conserve ces quatre champs et ajoute des métadonnées optionnelles. Le test vérifie également les clés utilisées par `strictStats()` dans le calcul des cotes.

## Exécution

```sh
node tests/t_statistics.js
npm test
``

Les tests n'effectuent aucune requête réseau. Aucune clé localStorage ni aucun fichier `android/` n'est modifié.
