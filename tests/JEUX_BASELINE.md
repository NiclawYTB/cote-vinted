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

## Banc d'essai v45 (`t_banc_jeux.js`)

90 jeux, 1 498 titres étiquetés à la main (`banc_jeux_data.js`). **Titres et prix simulés** : aucun accès à Vinted. Ces taux comparent deux versions du moteur sur les mêmes titres, ils ne mesurent pas la précision sur le vrai marché.

- Groupe de travail : 52 jeux, dont les erreurs ont été lues pour corriger.
- Groupe mis de côté : 26 jeux (un sur trois), écrits avant toute correction ; seuls leurs totaux ont été lus.
- Groupe tardif : 12 jeux écrits une fois le moteur corrigé, mesurés une fois, puis utilisés pour corriger à leur tour.

Écart de cote : médiane rendue par `strictStats` contre la médiane des seuls titres valables.

| Mesure | Travail avant → après | Mis de côté avant → après | Tardif avant → première mesure → après |
|---|---|---|---|
| Titres bien classés | 88,7 % → 99,1 % | 87,7 % → 97,9 % | 81,0 % → 92,3 % → 97,6 % |
| Faux acceptés | 14,3 % → 0 % | 16,2 % → 1,8 % | 19,6 % → 4,3 % → 1,1 % |
| Bons rejetés | 7,5 % → 1,9 % | 7,5 % → 2,5 % | 15,8 % → 9,2 % → 3,9 % |
| Écart de cote moyen | 1,9 % → 0,6 % | 5,3 % → 0,6 % | 2,6 % → 0,8 % → 1,3 % |
| Écart de cote maximal | 17,2 % → 4,0 % | 110,5 % → 4,8 % | 6,7 % → 2,9 % → 6,7 % |

Le chiffre le plus proche de ce qu'on peut attendre sur un jeu jamais vu est la première mesure du groupe tardif (92,3 %). Un seul auteur a écrit les trois groupes : la vraie vie sera moins bonne.

L'écart de 110,5 % venait d'un seul jeu du groupe mis de côté, sur Game Gear (cartouche cotée au prix du complet). La cause a été déduite du total et vérifiée sur un autre jeu (Columns), mais cette correction-là n'est pas indépendante du groupe : sans elle, l'écart moyen y reste à 4,8 %.

### Résultats changés par rapport à la v44

| Cas | v45 |
|---|---|
| « Doom Eternal » pour « Doom » : mot inconnu collé au nom | écarté si au moins 3 autres annonces n'ont pas ce mot (`L.sift`, motif « autre jeu ou édition ») ; sinon gardé, comme avant (recherche raccourcie « Detective Conan Wii ») |
| Un mot du nom remplacé par un autre (« Shinobi World » / « Miracle World ») | écarté (avant : 75 % des mots suffisaient) |
| « 1 et 2 », « 1 2 3 », « 2020 et 2021 », « A / B » | lot |
| Console citée en tête avec un modèle, une couleur, « édition » ou « pack » | console, toutes marques |
| Code, clé, compte, monnaie du jeu, démo, version PC, version modifiée, notice seule | écarté |
| « FIFA 2023 » et « FIFA 23 », « EldenRing », « Breth », « Kid / Kidd », « RE4 » | reconnus |
| Game Boy et Game Boy Color écrits l'un pour l'autre | même cartouche si le jeu ne laisse pas de doute |
| « avec livret » | complet (avant : incomplet, donc écarté) |
| Game Gear sans précision | cartouche seule, comme les autres consoles à boîte en carton (par analogie, sans relevé de prix) |

Essai abandonné : traiter aussi comme douteux un titre où il manque un mot du nom. Un mauvais titre de plus écarté, mais 7 bons perdus, dont « Mario Kart 8 switch ».
