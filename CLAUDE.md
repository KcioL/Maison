# Maison : notes pour Claude Code

Ce fichier reprend tout le contexte d'une longue conversation avec Claude (claude.ai) qui a construit ce site. Lis-le en entier avant de toucher au code.

## Qui, quoi

- **Propriétaire** : Loïck, francophone. **Réponds toujours en français**, simplement, sans jargon inutile. Il teste surtout sur iPhone, parfois sur PC (Chrome, avec la console ouverte).
- **Le site** : « Maison », un site perso en une seule page, avec plusieurs petites applis pour lui, sa copine (« jenigger »/Jess) et sa famille.
  - En ligne : https://kciol.github.io/Maison/ (GitHub Pages, compte GitHub `kciol`).
- **Firebase** : projet `dash-board-maison`, offre gratuite **Spark**.
  - Firestore et Auth (e-mail/mot de passe) seulement.
  - **Pas de Cloud Storage** : les photos sont stockées en data URL (JPEG réduit) dans Firestore.
- Pas de build, pas de npm : du **JavaScript natif (modules ES)**, HTML et CSS. Le SDK Firebase 10.7.1 se charge depuis `https://www.gstatic.com/firebasejs/10.7.1/...`.
- **RGPD** : polices (Inter, Atkinson Hyperlegible, Caveat, Oswald) hébergées dans `commun/polices/` (plus de Google Fonts : ne pas en remettre), Leaflet aussi. Page `mentions-legales/index.html` (éditeur particulier non publié, hébergeur GitHub, données, services tiers, suppression du compte), liée depuis l'écran de connexion et « Mon compte » : la mettre à jour si une appli ajoute des données ou un service extérieur.

## Règles à respecter absolument

1. **`firestore.rules` : ne jamais modifier le bloc « COMPTES DE POTES »**.
   - C'est la fin du fichier, à partir de la ligne `// ------` située juste au-dessus de `// COMPTES DE POTES`. Il sert à un autre site du même projet Firebase.
   - Après chaque modification des règles, vérifie que ce bloc est identique octet pour octet à la version précédente, par exemple :
     `python3 -c "import subprocess;k='// COMPTES DE POTES';a=subprocess.run(['git','show','HEAD:firestore.rules'],capture_output=True,text=True).stdout;b=open('firestore.rules').read();print('identique' if a.split(k)[1]==b.split(k)[1] else 'MODIFIÉ !')"`
   - Ajoute les nouvelles règles du site Maison **avant** ce bloc.
2. **Limite de complexité des règles** : Firebase refuse au-delà d'un certain point (« Ruleset is too complex to compile »), ce que l'émulateur ne détecte pas. Le fichier en est tout près : ajouter le moins de fonctions possible, et dans le bloc `match` qui les utilise.
3. **Les règles ne se publient pas toutes seules.** Après un changement de `firestore.rules`, dis à Loïck de les copier dans Firebase → Firestore → Règles → Publier.
4. **Une appli = un dossier**, et le dépôt reste rangé.
5. **Pensé d'abord pour le téléphone** (iPhone, environ 390 px de large), puis vérifié sur PC. Il y a un thème clair et un thème sombre : `data-theme="sombre"` sur `<html>`.
6. **Commentaires du code : courts, en français, sans emojis, sans mention d'IA.** Loïck a demandé que le code ne laisse pas voir qu'il a été écrit avec une IA. Pas de mention d'IA non plus dans les messages de commit.
7. Ne commit ou ne push que si Loïck le demande.
8. **Ne pas lister les détails à Loïck** : il veut le résultat, ce qu'il doit faire (publier les règles, redéployer le Worker), et ce qui n'a pas pu être vérifié.

## Architecture

```
index.html            page unique
commun/
  coquille.js/.css    barre des applis (dock), routage #/<appli>/<chemin>, chargement des applis,
                      lance aussi nouveautes.js et missions/prechargement.js à la connexion
  apps.js             liste des applis (id, nom, logo, desc, dossier, couleur)
  firebase.js         initialisation (cache local persistant multi-onglets)
  firestore.js        ENVELOPPE de firebase-firestore : chaque écriture signale une « activité »
                      sur le document partagé parent (pour le petit point « nouveau »).
                      Toutes les applis importent Firestore DEPUIS CE FICHIER, jamais directement.
  nouveautes.js       petits points sur les icônes du dock ; vuAvant(col, id) pour marquer « nouveau » dans une appli
  partage.js          modèle de partage : creerPartage, ecouterMesPartages, panneau « Partager » (par e-mail via annuaire)
  selecteur.js        selecteurPartage() : sélecteur de liste/carnet/groupe + boutons partager, renommer, supprimer ;
                      ecouterAvecReessai()
  compte.js           compte connecté (compte.uid, compte.nom), nomDe(uid, …)
  ui.js               esc, toast, ouvrirFeuille (fenêtre du bas, s'adapte au clavier iOS via visualViewport), confirmer
  theme.js, base.css, maison.css
  rappel.js           rappels d'agenda (.ics) ; SERVICE_RAPPELS = URL du Worker Cloudflare
  suppression-compte.js  suppression du compte et de son contenu (liste CONTENU par collection)
  logos/              <appli>-192.png et -32.png (style « kawaii », fond rond vert pâle)
  notifications.js    notifications sur le téléphone : activer(), prevenir({ chemin, pour, titre, texte, url, tag }),
                      regrouper() (changements rapprochés en une seule notification), verifierGarage(vid)
sw.js                 service worker des notifications, à la racine (obligatoire pour couvrir tout le site) ; aucun cache
cloudflare/rappel-worker.js   Worker Cloudflare (voir plus bas)
<appli>/index.html  (redirige vers #/<appli>), vue.html, style.css (règles préfixées .vue-<appli>), app.js
```

Chaque `app.js` exporte `demarrer(conteneur, outils)` et `afficher(chemin)`. `outils` donne `titre()`, `lien()`, `aller()` et `defiler()`.

**Modèle de partage** : chaque document partagé de premier niveau a `name`, `ownerId`, `memberIds`, `members`, `createdAt`, plus `activite: { le, par }`. Les règles s'appuient sur des fonctions communes en tête de `firestore.rules` : `lirePartage`, `creerPartage(champs)`, `modifierPartage(champs)`, `supprimerPartage`. Un membre peut toujours mettre à jour `activite` seul.

**Pour ajouter une appli** :
1. Créer le dossier.
2. L'ajouter dans `commun/apps.js`.
3. Ajouter sa collection dans `COLLECTIONS` de `commun/nouveautes.js`.
4. L'ajouter dans `CONTENU` et `NOMS` de `commun/suppression-compte.js`.
5. Écrire ses règles avant le bloc COMPTES DE POTES.
6. Créer ses logos.

## Les applis

| Dossier | Collection | Ce qu'elle fait |
|---|---|---|
| menu | – | accueil, tuiles des applis |
| dashboard | listes | horloge, météo (OpenWeatherMap), roue, listes partagées |
| stock | stocks | stocks de la maison |
| recettes | carnets | carnets de recettes : intercalaires, import par photo/capture (OCR, `recettes/import.js`), traduction (`traduction.js`, MyMemory), copie vers un autre carnet, nombre de personnes (`portions`) |
| menus | menus | menus de la semaine et liste de courses (`menus/quantites.js` additionne les quantités, c. à s. = 15 ml, c. à c. = 5 ml) ; copie de la recette dans chaque repas pour les membres du menu |
| convertisseur | – | portions (prend une recette et son nombre de personnes), mesures, moule, **devises** (taux Frankfurter `api.frankfurter.dev/v2/rates`, secours open.er-api.com, gardés 6 h dans localStorage) |
| muscu | programmes, exercicesPerso | programmes et séances |
| abonnements | abonnements | abonnements |
| loyer | foyers | loyer et charges |
| garage | vehicules | carnet d'entretien, plans, photo, rappels, historique lié aux entretiens |
| meubles | meubles | meubles repérés |
| missions | missions | voir ci-dessous |

## Appli Missions (la plus récente, encore en rodage)

Inspirée d'une appli « façon GTA » : on se donne des missions de la vraie vie sur une carte.

- **Données**, sous `missions/{groupe}` :
  - `liste/{id}` : titre, message, de, pour, statut `active`/`faite`, recompense, lieu, creeLe, faiteLe.
    - `lieu.choisi: true` : lieu conseillé par celui qui donne la mission (en surbrillance dorée, en premier, les autres lieux du rayon restent proposés). Sans `choisi`, c'est juste le plus proche.
  - `joueurs/{uid}` : argent, xp, faites. Chacun ne modifie que le sien, avec `increment()`. Les règles interdisent un argent négatif.
  - `profils/{uid}` : nom, photo en data URL 320 px. N'importe quel membre peut les modifier.
  - `boutique/{id}` : vraies récompenses (titre, prix, emoji, offertPar).
  - `bons/{id}` : récompenses achetées, statut `a_offrir`/`offert`.
  - `reglages/maison` : lat, lng, adresse, `rayon` en km.
- **Niveaux** : seuil(n) = 50·n·(n−1) XP. Les titres vont de Débutant à Légende de la maison.
- **Carte** :
  - Leaflet 1.9.4 (hébergé dans `missions/leaflet/`), chargée à la demande (`missions/carte.js`), sur les tuiles OpenStreetMap standard.
  - Le style « arcade » vient d'un filtre CSS sur `.leaflet-tile-pane` (violet, rues claires) et d'épingles néon. Police Oswald.
  - CARTO a été abandonné : il demande désormais une clé.
- **Lieux** (`missions/lieux.js`) :
  - Le type de lieu est deviné d'après le titre (`TYPES`, `deviner()`).
  - Une mission affiche **les 5 lieux de ce type les plus proches de la maison, dans le rayon choisi**, et un bouton « Voir les N autres » (jusqu'à 30) (curseur de 2 à 50 km, enregistré dans `reglages/maison.rayon`, cercle sur la carte). C'est celui qui fait la mission qui choisit où aller.
  - « Y aller » propose Waze, Google Maps ou Plans (sur iOS).
  - Un point placé à la main (`type: null`) reste seul.
- **Recherche des lieux** : c'est le point délicat.
  - **Nominatim** (rapide, incomplet) :
    - mot-clé spécial entre crochets, ex. `[fitness centre]`, plus le mot français ;
    - résultats filtrés sur la catégorie et le type attendus ;
    - file d'attente d'une requête par seconde, l'affichage passe avant l'arrière-plan ;
    - pause de 5 minutes après une erreur 429 ou 503.
  - **Overpass** (complet, souvent saturé : erreurs 502/504/429, ou trop lent) :
    - passe **d'abord par le Worker Cloudflare** (`/lieux`), puis en direct en secours ;
    - pause de 3 minutes après une erreur 502, 503, 504 ou 429 en direct.
  - Les résultats de Nominatim s'affichent d'abord. Quand Overpass répond, `surMiseAJour()` remplace la liste à l'écran.
  - Overpass cherche toujours dans le rayon maximal (50 km) : bouger le curseur ne relance aucune recherche, la liste est filtrée sur place.
  - Cache dans localStorage `missions-lieux-7` pendant 7 jours, clé `type|lat|lng|50`, les 40 lieux les plus proches.
  - Salles de sport : celles sans nom ou au nom passe-partout (« Salle de musculation », « Gymnase »…) sont écartées (`generique` dans `TYPES`), ainsi que les coachs, le yoga, les arts martiaux, la danse et les équipements en plein air (`exclure`).
  - **Préchargement** (`missions/prechargement.js`, lancé par la coquille 4 s après la connexion) :
    - Overpass uniquement, par paquets de 3 types, 4 s entre deux paquets, enregistrement au fur et à mesure ;
    - une fois par jour si le préchargement est allé au bout, sinon nouvel essai une heure plus tard ;
    - suivi dans localStorage `missions-prechargement-3`.
- **Nouveautés** : étiquette « Nouvelle » sur les missions données par l'autre depuis la dernière visite (`vuAvant`), en plus du point sur le dock.

## Worker Cloudflare (`cloudflare/rappel-worker.js`)

Déployé à `https://rappel-maison.gardien64.workers.dev` (offre gratuite). Loïck le met à jour à la main : tableau de bord Cloudflare → Workers & Pages → rappel-maison → Modifier le code → coller → Déployer.

- `/` : fabrique un rappel d'agenda `.ics`. Sur iPhone, un fichier .ics créé par la page elle-même ne s'ouvre pas, d'où ce service.
- `/lieux` (POST, corps = requête Overpass QL) :
  - relais vers 5 serveurs Overpass en deux groupes (d'abord openstreetmap.fr et overpass-api.de, puis kumi.systems, private.coffee et mail.ru) ; dans un groupe, tous en même temps, le premier JSON valide gagne ; 40 s d'attente par groupe ;
  - une réponse 200 qui n'est pas du JSON, ou un JSON avec une remarque « runtime error », compte comme un échec (ne pas garder une liste vide une semaine) ;
  - CORS limité à `https://kciol.github.io` et localhost.
  - Le cache `caches.default` ne marche pas sur une adresse workers.dev.
- `/boitier/km` (POST `{vehicule}`) : appelé par le boîtier GPS après un envoi de km, avec son jeton anonyme ; vérifie qu'il est membre du véhicule puis lance `verifierVehicule`. Les comptes anonymes sont refusés sur `/notifs/...` et `/garage/...`.
- `/notifs/cle` (clé publique VAPID), `/notifs/test`, `/notifs/envoyer`, `/garage/verifier` : appelés par le site avec le jeton Firebase (`Authorization: Bearer`), vérifié par le Worker.
- **Secret** `FIREBASE_COMPTE` : le fichier JSON du compte de service Firebase (Firestore en REST, sans les règles).
- **Tâche programmée** (Cron) une fois par jour : `scheduled()` → `rappelsDuJour()` pour tous les véhicules.
- Web Push fait à la main (chiffrement aes128gcm et signature VAPID avec WebCrypto), testé contre la bibliothèque `http_ece`.

## Notifications (Web Push)

- **Côté site** : bouton dans « Mon compte » (`blocNotifications` dans `coquille.js`). Sur iPhone, seulement depuis l'icône de l'écran d'accueil (iOS 16.4 ou plus) ; sur Android, aussi dans Chrome.
- Chaque appareil est enregistré dans `notifs/{uid}/appareils/{id}` (endpoint, p256dh, auth, appareil, creeLe), lisible seulement par son compte. Supprimé avec le compte.
- **Envois** : on ne se prévient jamais soi-même ; le Worker vérifie que l'expéditeur est membre du document partagé.
  - listes du dashboard : ajouts et articles cochés, regroupés (envoi après 60 s sans changement, ou en quittant la page), tag `liste-<id>` ;
  - missions : nouvelle mission (à `pour`), mission réussie (à `de`) ;
  - garage : après chaque nouveau kilométrage, `verifierGarage(vid)`.
- **Garage, dans le Worker** (`verifierVehicule`) : à moins de 1 000 km de l'échéance, une notification à chaque palier de 100 km ; à date : 1 mois puis 1 semaine avant ; une fois dépassé : une par jour au plus. Suivi dans `systeme/garage-<vid>` (champ `etat` en JSON), remis à zéro quand l'entretien est refait.
- `systeme/...` (clés VAPID créées par le Worker, suivi du garage) : aucune règle, donc illisible par le site ; seul le Worker y accède avec le compte de service.

## Boîtier GPS kilométrage

Le programme Arduino (`boitier_km/` : `boitier_km.ino`, `config.h`, `partitions.csv`) n'est pas dans le dépôt : Loïck le garde chez lui. Il appelle le Worker (`WORKER_URL` dans `config.h`, route `/boitier/km`).

Un boîtier par véhicule (XIAO ESP32-C6, GPS L76K, accéléromètre LIS3DH) compte les km au GPS et les ajoute au compteur du Garage en Wi-Fi. Il n'envoie jamais de position.

- **Compte** : chaque boîtier crée son propre compte Firebase **anonyme** (à activer dans Firebase → Authentication). Dans les règles, seul le Garage les distingue (`sign_in_provider == 'anonymous'`) : `membreVehicule()` les exclut, `boitierFiche()` et `ceBoitier()` leur donnent leurs seuls droits.
- **Association** : Garage → Fiche → « Boîtier GPS » → code de 6 caractères dans `appairages/{code}` (15 min). Le boîtier y écrit son uid depuis son portail Wi-Fi `Kilometrage-XXXX` ; le site l'ajoute alors à `memberIds` avec `members[uid] = "boitier-gps"`, crée `vehicules/{id}/boitiers/{uid}` et efface le code (repris au chargement si la page a été fermée).
- **Envoi** : un seul commit Firestore qui augmente `seq` de la fiche du boîtier et `km` de la fiche du véhicule (précondition `updateTime`) ; les règles exigent `seq + 1`, km strictement croissant, +3000 au plus. Puis `POST /boitier/km` au Worker pour les rappels d'entretien.
- Les membres `boitier-gps` sont cachés du panneau « Partager » et ne comptent pas comme des personnes dans la suppression de compte.
- **Arduino** : core esp32 3.x, carte XIAO_ESP32C6, USB CDC On Boot activé, Partition Scheme « Huge APP » ; bibliothèques TinyGPSPlus, WiFiManager (tzapu), ArduinoJson 7. Compilé ici à 1,30 Mo avec le core 3.3.5. Réglages dans `config.h`.
- Mise à jour par Wi-Fi : document `config/boitier` {version, url}, modifié à la main dans la console.
- Version 3 (24 décembre 2026) : voir « Où on en était ».
- Version 2 (13 décembre 2026) : GPS allumé dès le réveil ; au premier point du trajet, ajout de la distance à vol d'oiseau depuis la dernière position connue (gardée dans le boîtier, jamais envoyée). `GPS_VEILLE_D0` dans `config.h` : 0 si la soudure de D0 touche le bouton RESET (boucle de redémarrage). `SEUIL_MOUVEMENT` passé à 8.
- Programmer la carte avec « Erase All Flash » désactivé, sinon le boîtier perd son compte et doit être réassocié.

## Où on en était (12 décembre 2026)

- Boîtier GPS : boîtier n°1 (voiture) en service et associé ; premier trajet : 4 km de moins sur 30 (départ à froid), d'où la version 2 (rattrapage au démarrage), qui marche.
  - Calibrage en cours : Loïck envoie ses relevés (compteur et site, début et fin) ; à cumuler ici, sans correction manuelle du site entre deux relevés. Une fois 200 à 300 km cumulés, proposer un coefficient de correction dans le firmware (reflasher avec « Erase All Flash » sur Disabled).
  - Relevés (compteur / site) :
    - 62 km / 61 km (aller-retour 2 × 31 km).
    - 210 544 → 210 614 = 70 km / 68 km (3 trajets dans la journée).
    - 210 614 → 210 700 = 86 km / 81 km (site 210 612 → 210 693, en supposant aucune correction manuelle entre les deux) : trajets de 2 × 11 km et 2 × 31 km (+ 0,5 km), plus environ 1,5 km non détaillés.
    - Cumul : 218 km / 210 km, soit environ 3,7 % de moins sur le site. L'écart semble grandir avec le nombre de trajets (pertes au démarrage ?) : 1 km pour 2 trajets, 2 km pour 3, 5 km pour 4.
  - Loïck ne se souvient pas d'avoir corrigé le site à la main entre 210 612 et 210 693 (probablement pas).
  - 21 décembre 2026 : Loïck a remis le site à 210 700 km, égal au compteur. Les prochains relevés partent de 210 700 / 210 700.
  - Relevés depuis la remise à niveau (210 700 / 210 700) :
    - 22 décembre 2026 : 210 763 / 210 762 = 63 km / 62 km (un aller-retour, 2 trajets).
    - 23-24 décembre 2026 : deux allers-retours d'environ 62 km (4 trajets) ; site 210 762 → 210 825 (compteur non relevé) → 210 886 ; compteur 210 889. Soit 126 km / 124 km.
    - Depuis la remise à niveau : 189 km / 186 km (1,6 %), environ 0,5 km perdu par trajet.
  - Cumul de tous les relevés : 407 km / 396 km, soit environ 2,7 % de moins sur le site.
  - Version 3 envoyée le 24 décembre 2026 (à flasher par Loïck) : `gareDepuis` (RTC_DATA_ATTR, heure de l'arrêt, posée en fin de trajet seulement) sert au contrôle de vitesse du rattrapage ; rattrapage majoré par `MAJORATION_RATTRAPAGE` 1.2 ; `CORRECTION_DISTANCE` 1.00 dans `config.h` (à régler plus tard) ; message « Rattrapage refusé » sur le moniteur série. Relevés à refaire après la mise à jour.
  - Idées de la version 3 (faites) :
    - Défaut trouvé dans `trajet()` : le contrôle du rattrapage (`d / millis() < 70 m/s`) calcule la vitesse depuis le réveil et non depuis la mise en veille ; si le boîtier se réveille tard (peu de secousses au départ), tout le rattrapage est jeté. Corriger avec l'heure de mise en veille (horloge RTC conservée en veille profonde, enregistrée dans `dormir()`).
    - Rattrapage mesuré à vol d'oiseau : le majorer d'environ 20 % pour les virages.
    - Ensuite seulement, un coefficient général (environ 2 %) d'après de nouveaux relevés faits avec la version 3.
    - Reflasher avec « Erase All Flash » sur Disabled.
  - Boîtier n°2 (moto) pas commencé : même montage que la voiture mais sur batterie seule, sans mesure de tension (Loïck ne veut pas de composant en plus). Prévu quand il sera fabriqué : réveil quotidien « je suis vivant » quand il capte le Wi-Fi, alerte « le boîtier ne répond plus » après 2 jours de silence (cron du Worker), affichage sur le site.

- Recherche des lieux de Missions : réglée et validée par Loïck (salles de sport trouvées). On Air (Lons) manque dans OpenStreetMap.
- Lieu conseillé par celui qui donne la mission : en ligne et validé.
- Notifications : écrites et testées avec des simulations (Worker contre de faux serveurs Google, site dans Playwright). À vérifier sur les vrais téléphones une fois le secret `FIREBASE_COMPTE` et la tâche programmée ajoutés dans Cloudflare.
- Idée en attente : type de lieu « Kiné / ostéo » (et dentiste, opticien…) pour Missions.
- Les autres fonctions de Missions (profils, boutique, niveaux, rayon, préchargement, itinéraire) ont été testées avec des simulations, pas avec les vrais serveurs.
- **Remarques de l'audit de sécurité, non traitées** (Loïck n'a rien demandé) :
  - la clé OpenWeatherMap est visible dans `dashboard/app.js` (elle pourrait passer par le Worker) ;
  - les exercices perso de Muscu sont visibles par tous les comptes connectés ;
  - à régler côté Firebase et Google Cloud : protection contre l'énumération des e-mails, restriction de la clé API.

## Tests

Les tests précédents tournaient avec Playwright dans un autre environnement. Ils ne sont pas dans le dépôt. Ils utilisaient de faux modules Firebase, servis à la place des URL gstatic, avec des données en mémoire (`__D`, `__prevenir()`) et l'utilisateur `u1`. Les serveurs externes étaient simulés : Overpass, Nominatim, tuiles, Leaflet. Pour tester localement : `python3 -m http.server`, puis ouvrir `http://localhost:8000/`.
