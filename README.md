# Maison

Site perso de la maison : un menu et plusieurs petites applis dans une seule page (GitHub Pages + Firebase).

## Dossiers

```
index.html        page unique du site
firestore.rules   règles Firestore (à publier dans la console Firebase)
commun/           code partagé : connexion, barre des applis, partage, thème, logos
cloudflare/       petit worker pour les rappels d'agenda sur iPhone

menu/             accueil
dashboard/        horloge, météo, roue, listes de courses et de tâches
stock/            stocks
recettes/         carnets de recettes (import depuis une capture, traduction)
menus/            menus de la semaine et liste de courses
convertisseur/    portions, mesures, moule, devises
abonnements/      abonnements
loyer/            partage du loyer et des charges
garage/           entretien des véhicules
meubles/          meubles repérés et prix
muscu/            programmes et séances
missions/         missions sur la carte, argent fictif et récompenses
```

Chaque appli a son dossier avec `vue.html`, `style.css` (règles préfixées par `.vue-<appli>`) et `app.js`, qui exporte `demarrer(racine, outils)` et `afficher(chemin)`.

## Ajouter une appli

1. Copier un dossier existant (par exemple `dashboard/`) et le renommer.
2. Préfixer le CSS par `.vue-<nom>`.
3. L'ajouter dans `commun/apps.js`.
4. Si elle utilise la base : ajouter ses règles dans `firestore.rules` et les publier.

## Partage

Les éléments partagés (listes, stocks, carnets…) ont tous la même forme : `name`, `ownerId`, `memberIds`, `members`, `createdAt`. Le panneau « Partager » est dans `commun/partage.js`. Pour être trouvé par e-mail, il faut avoir vérifié son adresse.

## Rappels iPhone

L'iPhone n'ouvre pas un fichier d'agenda créé par la page. `cloudflare/rappel-worker.js` se colle dans un Worker Cloudflare (gratuit), et son adresse se met dans `SERVICE_RAPPELS` (`commun/rappel.js`).
