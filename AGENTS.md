# Consignes pour les agents qui travaillent sur Cote

Lis `README.md` d'abord : il décrit chaque fichier.

## Règles absolues

1. **Ne jamais casser les données de l'utilisateur.** Tout est dans le `localStorage` de la WebView. Ne renomme pas, ne vide pas et ne change pas le format de ces clés : `cotes`, `mescotes`, `stock`, `flash`, `cotesV`, ni les préfixes `ct:`, `vt:`, `vg:`. Les nouvelles fonctions utilisent de nouvelles clés. Les tests vérifient que ces clés restent identiques.
2. **Ne jamais committer de clé de signature ni de clé d'API** (`*.pem`, `*.p12`, `*.der`, clés Gemini/Claude). Le `.gitignore` les bloque, ne le contourne pas.
3. **Pas de nouvelles requêtes automatiques vers Vinted.** Le compte Vinted de l'utilisateur a reçu un avertissement pour activité automatisée. N'ajoute pas de recherches en arrière-plan, de pages supplémentaires ou de radar plus fréquent, et ne cherche pas à rendre les requêtes indétectables. Tout ce qui réduit le nombre de requêtes est bienvenu. Depuis la v41 : radar seulement à la main (1 recherche par minute au plus, aucun service en arrière-plan), une requête Vinted à la fois espacée de 1,5 s, cote d'un jeu gardée 24 h, Tout Vinted limité à la page 1 et une recherche élargie. `tests/t_requests.js` vérifie ces limites : ne les relâche pas.
4. **Ne pas toucher à `android/`** sauf demande explicite : l'APK est refabriquée en remplaçant seulement `app/assets/`. Une modification du smali ou du manifeste n'est pas prise en compte par `tools/build_apk.py`.
5. Le JS tourne dans une WebView Android : pas de modules ES, pas de dépendances externes, pas de build. Les fichiers sont chargés par des `<script>` dans `index.html`, dans un ordre qui compte (`brands.js` avant `estim.js`, `calib.js` avant `estimapp.js`).
6. Les textes affichés sont en français, simples, sans jargon.

## Tester

```
npm install
npm test
```

`npm test` lance automatiquement tous les fichiers `tests/t_*.js` (voir `tests/run.js`) : pour ajouter un test, crée `tests/t_xxx.js`, **ne modifie pas `package.json`**. Tout doit finir par `tout est bon`. Les tests simulent les annonces Vinted et l'IA (aucun accès réseau). Ajoute un test pour chaque nouvelle fonction.

**Lance `npm test` avant d'ouvrir ou de mettre à jour une PR, et colle le résultat dans sa description.** Une PR dont les tests n'ont pas été lancés n'est pas relue. `tests/t_jeux.js` et `tests/JEUX_BASELINE.md` sont la référence de la cote jeux : si ta PR change un résultat, mets à jour la référence et explique pourquoi c'est mieux.

## Travailler à plusieurs

- Une branche par tâche (`feat/mots-exclus`, `fix/...`), une pull request vers `main`, tests au vert avant de fusionner.
- Garde les changements petits et limités à leur sujet : plusieurs agents modifient souvent les mêmes gros fichiers (`estim.js`, `estimapp.js`, `app.js`).
- Dans la description de la PR, dis ce qui change pour l'utilisateur et quels fichiers sont touchés.

## Tâches ouvertes

- **Mots exclus en Tout Vinted** : les mots exclus existent pour la cote jeux (`exclusions.js`, clé `excl`, PR #5). Les appliquer aussi à l'estimateur Tout Vinted (`estimapp.js`), avec le même champ et la même clé.
- **Âge des annonces** : branché dans le prix depuis la v41 (`ageAdjust` dans `lot.js` : demi-vie 45 jours, au moins 60 % d'annonces datées, résultat borné entre Q1 et Q3, médiane simple gardée dans `medRaw` et affichée). Les dates viennent du timestamp des photos Vinted : à confirmer sur de vraies annonces.
- **Moteur statistique** : `strictStats` joint les mesures de `S.robustStats` dans le champ `robust` (PR #7), sans changer le prix. Ne basculer le prix vers une autre méthode qu'avec une comparaison chiffrée sur de vraies annonces.
- **Ventes détectées** : un seul suivi, `vt:` / `vg:` dans `app.js`. Ne pas créer de second système (voir PR #1, fermée).
- **Précision sur les ventes réelles** : `gamecalib.js` (v41) compare la cote jeux au prix de vente des jeux du stock, affiche la précision dans l'onglet Stock et corrige la cote à partir de 5 ventes (facteur borné 0,8–1,2, historique `gc:hist`). Le prix de vente est prérempli avec la cote dans le formulaire « Vendu » : une piste serait de distinguer un prix saisi d'un prix laissé tel quel.
