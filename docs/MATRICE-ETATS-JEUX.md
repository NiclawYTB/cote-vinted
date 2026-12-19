# Matrice de classification des états des jeux

La classification détaillée est exposée par `VH.lot.classifyCondition(titre, statut)`. L'estimateur garde son contrat historique (`cib`, `loose`, `neuf`, `null`) via `condOf`.

| État détaillé | Exemples FR / EN | Catégorie historique | Traitement de la cote |
|---|---|---|---|
| `complete_with_manual` | complet avec boîte et notice / boxed with manual | `cib` | gardé en complet |
| `complete_no_manual` | complet sans notice / complete without manual | `cib` | gardé en complet |
| `box_only` | boîte seule / box only | aucune | exclu |
| `box_empty` | boîte vide / empty box | aucune | exclu |
| `game_only` | jeu seul / game only | `loose` | jeu seul uniquement |
| `cartridge_only` | cartouche seule / cartridge only | `loose` | jeu seul uniquement |
| `disc_only` | disque seul / disc only | `loose` | jeu seul uniquement |
| `sealed` | neuf sous blister / factory sealed | `neuf` | neuf uniquement |
| `damaged` | cassé, HS, pour pièces / broken, faulty, for parts | aucune | exclu |
| `incomplete` | incomplet / incomplete, missing parts | aucune | exclu |
| `unknown` | état non précisé, vendu seul / sold separately | `null` | comportement historique conservé |

## Correction des regex (PR #3)

Les expressions ajoutées dans `classifyCondition()` utilisaient deux antislashs dans les littéraux regex (`/\\b/`, `/\\s+/`). Elles sont corrigées en `\b` et `\s+` : les frontières de mots et les espaces sont maintenant interprétés par le moteur regex JavaScript. Le motif générique `complet` a aussi été retiré de la détection de boîte pour qu'un titre simplement qualifié de « complet » ne soit pas automatiquement promu en complet sans notice. Les titres connus « The Complete Saga », « Broken Sword » et « La Boîte de Pandore » sont couverts par des tests de faux positifs.

## Règles importantes

- « boîte vide » et « boîte seule » sont détectées avant les états plus généraux et ne deviennent jamais un jeu complet.
- « vendu seul » / « sold separately » décrit une vente à l'unité, pas l'absence de boîte : l'état reste inconnu.
- « complet sans notice » reste un état complet distinct de « complet avec notice ».
- Les annonces endommagées et incomplètes sont écartées avant le calcul des statistiques.
- Les variantes françaises et anglaises sont couvertes par des tests automatisés.
- Les cas de nom demandés sont testés : Mario Kart 8 Deluxe, Pokémon Noir / Black DS, Zelda Twilight Princess Wii et FIFA PS4.

## Mesure synthétique avant / après

Jeu témoin : Mario Kart 8 Deluxe Switch. Le scénario de régression utilise des formulations anglaises « box only », « case only », « incomplete » et « missing parts », qui n'étaient pas reconnues par l'ancien classificateur et pouvaient rester dans la cote complète. Prix synthétiques (pas des prix de marché) :

| Groupe | Prix utilisés | Nombre |
|---|---:|---:|
| Jeux complets valides | 40 €, 42 €, 44 € | 3 |
| Boîte seule (box / case only) | 4 €, 3 € | 2 |
| Incomplet / pièces manquantes | 2 €, 5 € | 2 |

- Avant filtrage dédié des états : médiane des 7 annonces mélangées = **5 €**.
- Après filtrage : médiane des 3 jeux complets = **42 €**.
- Écart absolu sur cette cote témoin : **37 €** ; erreur relative de la médiane mélangée face à la référence propre : **88,1 %**.
- Après filtrage : erreur sur ce jeu témoin = **0 %**.

Ce jeu de données est volontairement synthétique et sert à vérifier l'effet du filtre, pas à prétendre mesurer l'erreur moyenne sur le marché Vinted réel.
