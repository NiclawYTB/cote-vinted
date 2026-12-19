# Score de fiabilité de la cote jeux

Le score est un indicateur de qualité des éléments disponibles, pas une probabilité statistique de vendre au prix affiché. Il ne modifie ni la médiane ni le moteur d'estimation.

## Facteurs

| Facteur | Poids | Mesure |
|---|---:|---|
| Volume | 25 | Nombre d'annonces comparables Vinted, Leboncoin et eBay |
| Dispersion | 15 | Écart interquartile relatif à la médiane |
| Valeurs aberrantes | 15 | Part des prix hors bornes IQR et garde-fous du moteur |
| Plateformes | 10 | Cohérence des consoles reconnues dans les titres |
| État | 10 | Part des annonces dont l'état est explicitement reconnu |
| Ancienneté | 10 | Couverture des dates et âge médian, si les dates existent |
| Comparabilité | 10 | Part des annonces brutes retenues comme réellement comparables |
| Accord des sources | 5 | Écart entre médianes des sources, PriceCharting compris comme référence et non comme annonce |

Les dates absentes ne sont jamais inventées : elles diminuent la note et sont signalées. PriceCharting ne gonfle pas le nombre d'annonces, car il s'agit d'une fiche de référence et non d'une série d'annonces comparables.

## Niveaux et garde-fous

- Faible : 0–44.
- Moyen : 45–69.
- Élevé : 70–100.
- Moins de 5 annonces comparables : avertissement « données insuffisantes ».
- Moins de 3 annonces : score plafonné à 24 ; 3–4 annonces : 44 ; 5–7 : 59 ; 8–11 : 69.

Le score est recalculé en mémoire à partir des réponses déjà chargées. Aucune nouvelle requête Vinted, aucune nouvelle clé localStorage.

## Exemples synthétiques avant / après

Ces exemples illustrent le signal de confiance, pas une modification du prix calculé.

| Scénario | Cote moteur (inchangée) | Données | Affichage avant | Affichage après |
|---|---:|---:|---|---|
| Petit échantillon | 31 € | 3 annonces proches | Confiance moyenne possible | Faible, score plafonné |
| Échantillon solide | 30 € | 40 annonces cohérentes | Confiance élevée | Élevé, volume confirmé |
| Prix dispersés | 30 € | 8 prix très éloignés | Peu explicite | Pénalité « prix dispersés » |
| Valeur aberrante | 30 € | 9 prix proches + 1 extrême | Retrait statistique | Pénalité si l'extrême est détecté |
| Données anciennes | 30 € | Dates de 300 jours | Non pris en compte | Pénalité d'ancienneté |

Les scénarios automatisés sont dans `tests/t_confidence.js`.
