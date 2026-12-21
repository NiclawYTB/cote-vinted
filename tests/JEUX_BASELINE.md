# Référence initiale — cote jeux

Ces valeurs décrivent le comportement du moteur présent sur `main` au moment de la création de la branche `feat/jeux-regression-tests`. Elles servent de point de comparaison, pas de validation métier des prix.

## Fonctions exercées

- `lot.js` : `gameMatch`, `matchWhy`, `condOf`, `strictStats`, `estimateWant`, `totals`, `parseLine`.
- `stats.js` : statistiques robustes utilisées par `strictStats`.
- `query.js` : analyse des titres, plateformes, versions, lots et annonces hors sujet.
- `cotes.js` : lecture du cache et contrôle de non-régression des clés de stockage.

## Références déterministes des fixtures

| Cas | Résultat actuel figé |
|---|---|
| Mario Kart 8 Deluxe Switch / même plateforme | reconnu |
| Boîte vide | écartée comme annonce du jeu |
| Lot de plusieurs jeux | écarté |
| Console vendue avec le jeu | écartée |
| Version japonaise pour une recherche française | écartée |
| Mario Kart 8 Deluxe PS4 | écarté pour mauvaise console |
| Zelda Twilight Princess Wii | reconnu |
| Pokémon Noir / Noire DS | reconnu |
| Cartouche seule | état `loose` |
| Boîte + notice | état `cib` |
| Boîte seule | `condOf` renvoyait `loose` en v38 (étiquette trompeuse), `null` depuis la PR #3 ; `strictStats` l'écarte du calcul en complet comme en jeu seul (motif « boîte seule ») : aucun effet sur le prix |
| FIFA 23 PS4, prix 1, 12, 13, 14, 15, 16, 17, 999 € | 1 € et 999 € exclus du calcul statistique ; 6 prix retenus ; médiane 14,50 €. Attention : la liste détaillée `items` renvoie encore les 8 annonces, dont les deux aberrantes. |
| Annonce de recherche contenant le nom exact | écartée (motif « annonce de recherche ») : son prix est celui que l'acheteur aimerait payer. Conservée avant. |
| « … complet », « … avec boîte », « … + boîtier » | état `cib` (avant : `null` ou « incomplet », donc écartée) ; « … loose », « … sans notice ni boîte » : état `loose` (avant : comptées en complet) |
| Game Boy, GBC, GBA, NES, Super Nintendo, N64 : titre sans précision | état `loose` pour la cote (avant : compté en complet). Pokémon Émeraude, vraies annonces : complet 92 € → 315 € (demandé 350 €), sans boîte 55 € → 92 € (demandé 110 €) |
| 25 annonces ou plus d'un même jeu | n'abaisse plus la cote sous le bas du marché (avant : −3 € d'un coup sur Mario Kart 8 Deluxe) ; toujours appliqué aux accessoires |
| Titre absent | motif `sans titre` |
| Liste vide ou source `null` | aucun résultat, sans erreur |
| Élément `null` dans une liste | exception TypeError : limite actuelle mise en évidence |

## Stockage

Le test prend une photographie des valeurs des clés `cotes`, `mescotes`, `stock`, `flash`, `cotesV` et des entrées préfixées `ct:`, `vt:`, `vg:`, puis vérifie leur identité après les calculs. Le test ne déclenche volontairement aucune écriture de cote.

## Exécution

```sh
npm test
```

Les lignes « référence FIFA PS4 » et « référence annonces inexploitables » affichent aussi les comparables retenus pour faciliter la comparaison lors des futures modifications.
