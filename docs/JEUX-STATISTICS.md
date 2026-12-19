# Moteur statistique des cotes jeux

## Méthode

Le moteur reçoit uniquement les annonces déjà validées par `strictStats` : correspondance du jeu, console, état et règles métier. Il ne lance aucune recherche.

Il calcule trois estimateurs sur **toutes** les annonces comparables :
- moyenne classique ;
- médiane ;
- moyenne pondérée par la proximité à la médiane (poids (1 / (1 + (écart / échelle)^2)), avec une échelle fondée sur l'IQR).

La sélection est déterministe :
- moyenne si le coefficient de variation est ≤ 12 % et l'IQR / médiane ≤ 20 % ;
- moyenne pondérée si le coefficient de variation est ≤ 30 % et l'IQR / médiane ≤ 55 % ;
- médiane dans les autres cas.

L'écart interquartile, le coefficient de variation, les bornes de Tukey, les valeurs signalées comme aberrantes et une distribution en cinq classes sont exposés dans les statistiques retournées.

**Une valeur aberrante n'est jamais retirée par ce moteur.** Les prix inhabituels restent dans l'échantillon et sont signalés. Une annonce n'est écartée qu'en amont par les règles de comparabilité (jeu, console, état, lot/accessoire, etc.). Avec moins de trois annonces, le moteur robuste renvoie `null` et le repli historique est conservé.

## Benchmark synthétique reproductible

Référence de chaque scénario : **30 €**. Les jeux de données sont artificiels et servent à vérifier le comportement attendu, pas à prétendre mesurer les prix réels du marché. Les erreurs sont calculées sur les six scénarios ; pour deux annonces, le mode adaptatif utilise le repli historique par médiane.

| Scénario | Moyenne | Médiane | Pondérée | Adaptative |
|---|---:|---:|---:|---:|
| 10 annonces cohérentes | 30 € | 30 € | 30 € | 30 € |
| 8 normales + 2 à 1 € | 24,20 € | 30 € | 29,94 € | 30 € |
| 8 normales + 2 à 999 € | 223,80 € | 30 € | 30 € | 30 € |
| Peu d'annonces (28 €, 32 €) | 30 € | 30 € | 30 € | 30 € |
| Forte dispersion | 30 € | 30 € | 30 € | 30 € |
| Annonces presque identiques | 30 € | 30 € | 30 € | 30 € |
| **MAE sur les 6 scénarios** | **33,27 €** | **0 €** | **0,01 €** | **0 €** |

La MAE est la moyenne des erreurs absolues par rapport à la référence. Ces scénarios ciblent volontairement les extrêmes ; ils favorisent donc la médiane. Le choix adaptatif ne prétend pas être universellement supérieur : il évite surtout de laisser quelques prix extrêmes dominer une distribution asymétrique, tout en utilisant la moyenne quand les prix sont homogènes.

## Tests

```sh
node tests/t_statistics.js
npm test
```

Le test dédié vérifie les six scénarios, la MAE, la conservation des valeurs extrêmes, le repli avec moins de trois annonces et le filtrage préalable d'une annonce d'un autre jeu. Aucune fixture n'effectue de requête réseau.
