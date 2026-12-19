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

La MAE est calculée séparément selon l'objectif de référence. Sur les fixtures actuelles, les résultats arrondis sont :

| Objectif de la référence | Moyenne | Médiane | Pondérée | Adaptative |
|---|---:|---:|---:|---:|
| Moyenne arithmétique (24 cas) | 0,000 € | 0,158 € | 0,110 € | 0,170 € |
| Prix typique / médiane (7 cas) | 72,400 € | 0,000 € | 0,389 € | 0,013 € |

Ces chiffres décrivent uniquement les fixtures choisies. Ils ne constituent ni un benchmark de marché ni une preuve de gain réel. Ils montrent surtout que le meilleur estimateur dépend de la définition de la référence : la moyenne est optimale par construction pour une cible définie comme moyenne arithmétique ; la médiane l'est pour une cible définie comme prix typique. La méthode adaptative actuelle est une heuristique de dispersion, pas un modèle qui connaît l'objectif métier.

Le script affiche également les résultats détaillés par fixture et les MAE par objectif ; aucune valeur n'est présentée comme une performance réelle.

## Interprétation

La moyenne est pertinente lorsque la question porte réellement sur la moyenne arithmétique (par exemple une valeur attendue sur un ensemble complet de transactions). La médiane vise plutôt le prix central / typique et résiste mieux à quelques valeurs extrêmes. Une distribution asymétrique ne suffit pas, à elle seule, à déterminer quel objectif métier est le bon : il faut définir la référence attendue.

La sélection actuelle reste une règle déterministe fondée sur la dispersion. Ce benchmark vérifie les comportements et rend visibles les cas où les estimateurs divergent ; il ne valide pas une supériorité générale de la méthode adaptative.

## Valeurs extrêmes et comparabilité

`robustStats()` signale les valeurs au-delà des bornes de Tukey et complète cette détection par le MAD (écart absolu médian), qui permet de signaler certains groupes d'extrêmes susceptibles d'élargir l'IQR. Le signalement ne retire aucune observation : toutes les annonces comparables restent dans `n` et dans les estimateurs.

Une annonce ne peut être écartée qu'en amont par les règles de comparabilité (jeu, plateforme, état, lot / accessoire), pas simplement parce que son prix est atypique.

## Compatibilité

Le contrat historique de `stats()` reste `{ med, q1, q3, n }`. `robustStats()` conserve ces quatre champs et ajoute des métadonnées optionnelles. Les tests vérifient que les champs historiques sont toujours présents et numériques dans le résultat robuste.

## Exécution

```sh
node tests/t_statistics.js
npm test
``

Les tests n'effectuent aucune requête réseau. Aucune clé localStorage ni aucun fichier `android/` n'est modifié.

## Décision à la fusion (19/12/2026)

Le prix reste calculé comme en v38 : médiane après retrait des valeurs aberrantes (`S.stats`). `S.robustStats` signale les valeurs aberrantes sans les retirer : branché tel quel, il gardait les annonces à 1 € et 999 € dans la fourchette (régression détectée par `tests/t_jeux.js`). Son propre benchmark (`MAE_PAR_OBJECTIF`) donne aussi la médiane gagnante sur l'objectif « prix typique ». Les mesures du moteur adaptatif sont jointes au résultat de `strictStats` dans le champ `robust`, pour pouvoir comparer sur de vraies annonces avant toute bascule.
