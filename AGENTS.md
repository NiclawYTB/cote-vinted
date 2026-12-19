# Consignes pour les agents qui travaillent sur Cote

Lis `README.md` d'abord : il décrit chaque fichier.

## Règles absolues

1. **Ne jamais casser les données de l'utilisateur.** Tout est dans le `localStorage` de la WebView. Ne renomme pas, ne vide pas et ne change pas le format de ces clés : `cotes`, `mescotes`, `stock`, `flash`, `cotesV`, ni les préfixes `ct:`, `vt:`, `vg:`. Les nouvelles fonctions utilisent de nouvelles clés. Les tests vérifient que ces clés restent identiques.
2. **Ne jamais committer de clé de signature ni de clé d'API** (`*.pem`, `*.p12`, `*.der`, clés Gemini/Claude). Le `.gitignore` les bloque, ne le contourne pas.
3. **Pas de nouvelles requêtes automatiques vers Vinted.** Le compte Vinted de l'utilisateur a reçu un avertissement pour activité automatisée. N'ajoute pas de recherches en arrière-plan, de pages supplémentaires ou de radar plus fréquent, et ne cherche pas à rendre les requêtes indétectables. Tout ce qui réduit le nombre de requêtes est bienvenu.
4. **Ne pas toucher à `android/`** sauf demande explicite : l'APK est refabriquée en remplaçant seulement `app/assets/`. Une modification du smali ou du manifeste n'est pas prise en compte par `tools/build_apk.py`.
5. Le JS tourne dans une WebView Android : pas de modules ES, pas de dépendances externes, pas de build. Les fichiers sont chargés par des `<script>` dans `index.html`, dans un ordre qui compte (`brands.js` avant `estim.js`, `calib.js` avant `estimapp.js`).
6. Les textes affichés sont en français, simples, sans jargon.

## Tester

```
npm install
npm test
```

Chaque test doit afficher `tout est bon`. Les tests simulent les annonces Vinted et l'IA (aucun accès réseau). Ajoute un test dans `tests/` pour chaque nouvelle fonction.

## Travailler à plusieurs

- Une branche par tâche (`feat/mots-exclus`, `fix/...`), une pull request vers `main`, tests au vert avant de fusionner.
- Garde les changements petits et limités à leur sujet : plusieurs agents modifient souvent les mêmes gros fichiers (`estim.js`, `estimapp.js`, `app.js`).
- Dans la description de la PR, dis ce qui change pour l'utilisateur et quels fichiers sont touchés.

## Tâches ouvertes

- **Mots exclus** : un champ « Mots exclus » dans l'onglet Prix (Jeux vidéo et Tout Vinted). Les annonces dont le titre contient un de ces mots, ou un mot qui commence par lui (« cassé » écarte aussi « cassée »), sont retirées du calcul. Les mots sont séparés par des virgules, enregistrés dans la clé `excl`, et l'appli affiche « n annonces écartées ». Quand on change les mots, le calcul se refait sans nouvelle requête.
