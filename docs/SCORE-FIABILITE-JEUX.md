# Score de fiabilité de la cote jeux

Le score mesure la qualité des annonces disponibles. Il ne représente pas une probabilité de vente et ne modifie pas le prix calculé.

## Définitions des volumes

- Annonces brutes (rawCount) : annonces de marché avec titre et prix valides, après déduplication inter-sources.
- Annonces comparables (comparableCount) : sous-ensemble brut correspondant au jeu et à l'état demandé.
- Ratio comparable : comparableCount / rawCount. Les statistiques agrégées par source et leur champ n ne sont jamais utilisés dans les volumes.

Les doublons sont reconnus par identifiant, URL normalisée, puis titre normalisé + prix en dernier recours. PriceCharting reste une référence d'accord entre sources, jamais une annonce de marché.

## Facteurs

Volume (25), dispersion (15), valeurs aberrantes (15), plateforme reconnue et cohérente (10), état explicite (10), ancienneté (10), part comparable (10), accord des sources (5). Une plateforme non reconnue est un signal négatif, pas une preuve de cohérence. Un état inconnu peut rester comparable pour l'état complet si le moteur l'autorise, mais il n'est pas compté comme état confirmé.

## Garde-fous et tests

Score borné entre 0 et 100. Plafonds : moins de 3 annonces comparables = 24 ; 3–4 = 44 ; 5–7 = 59 ; 8–11 = 69. Moins de 5 annonces comparables déclenche l'avertissement de données insuffisantes.

Les tests couvrent 3, 10, 40 et 100 annonces, des volumes statistiques incohérents, les doublons inter-sources, les plateformes inconnues, les états inconnus, la dispersion, les valeurs aberrantes et les annonces anciennes. Fixtures synthétiques uniquement.
