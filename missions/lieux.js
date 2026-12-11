// Lieux : type de commerce d'après le titre de la mission, recherche du plus proche (OpenStreetMap)
import { SERVICE_RAPPELS } from "../commun/rappel.js";

// filtres OpenStreetMap (Overpass) pour chaque type
export const TYPES = [
    { id: "courses", nom: "Supermarché", emoji: "🛒", mots: ["courses", "supermarche", "supermarché", "superette", "epicerie", "épicerie", "carrefour", "lidl", "leclerc", "auchan", "intermarche", "monoprix", "franprix", "lait", "oeufs", "œufs", "papier toilette", "pq"],
      filtres: ['nwr["shop"="supermarket"]', 'nwr["shop"="convenience"]'], recompense: 200 },
    { id: "pain", nom: "Boulangerie", emoji: "🥖", mots: ["pain", "baguette", "boulangerie", "croissant", "viennoiserie", "pain au chocolat", "chocolatine", "brioche"],
      filtres: ['nwr["shop"="bakery"]'], recompense: 50 },
    { id: "patisserie", nom: "Pâtisserie", emoji: "🍰", mots: ["patisserie", "pâtisserie", "gateau", "gâteau", "eclair", "éclair", "macaron", "tarte"],
      filtres: ['nwr["shop"="pastry"]', 'nwr["shop"="bakery"]'], recompense: 100 },
    { id: "cafe", nom: "Café", emoji: "☕", mots: ["cafe", "café", "americano", "latte", "cappuccino", "starbucks", "the ", "thé", "chocolat chaud"],
      filtres: ['nwr["amenity"="cafe"]'], recompense: 80 },
    { id: "pharmacie", nom: "Pharmacie", emoji: "💊", mots: ["pharmacie", "medicament", "médicament", "doliprane", "ordonnance", "pansement"],
      filtres: ['nwr["amenity"="pharmacy"]'], recompense: 100 },
    { id: "pressing", nom: "Pressing", emoji: "👔", mots: ["pressing", "nettoyage a sec", "nettoyage à sec", "costume", "chemise"],
      filtres: ['nwr["shop"="dry_cleaning"]', 'nwr["shop"="laundry"]'], recompense: 100 },
    { id: "laverie", nom: "Laverie", emoji: "🧺", mots: ["laverie", "lessive", "machine a laver", "linge"],
      filtres: ['nwr["shop"="laundry"]'], recompense: 100 },
    { id: "poste", nom: "Bureau de poste", emoji: "📮", mots: ["poste", "colis", "lettre", "recommande", "recommandé", "timbre", "courrier"],
      filtres: ['nwr["amenity"="post_office"]'], recompense: 100 },
    { id: "essence", nom: "Station-service", emoji: "⛽", mots: ["essence", "plein", "carburant", "gasoil", "gazole", "diesel", "station"],
      filtres: ['nwr["amenity"="fuel"]'], recompense: 100 },
    { id: "fleurs", nom: "Fleuriste", emoji: "💐", mots: ["fleur", "bouquet", "rose", "fleuriste"],
      filtres: ['nwr["shop"="florist"]'], recompense: 150 },
    { id: "boucherie", nom: "Boucherie", emoji: "🥩", mots: ["boucherie", "boucher", "viande", "steak", "poulet", "saucisse"],
      filtres: ['nwr["shop"="butcher"]'], recompense: 100 },
    { id: "fromage", nom: "Fromagerie", emoji: "🧀", mots: ["fromage", "fromagerie"],
      filtres: ['nwr["shop"="cheese"]'], recompense: 100 },
    { id: "primeur", nom: "Primeur", emoji: "🍎", mots: ["primeur", "fruit", "legume", "légume", "salade", "tomate", "banane", "pomme"],
      filtres: ['nwr["shop"="greengrocer"]'], recompense: 80 },
    { id: "alcool", nom: "Cave", emoji: "🍷", mots: ["vin", "biere", "bière", "cave", "champagne", "apero", "apéro", "alcool", "rhum", "whisky"],
      filtres: ['nwr["shop"="alcohol"]', 'nwr["shop"="wine"]', 'nwr["shop"="beverages"]'], recompense: 100 },
    { id: "tabac", nom: "Tabac / presse", emoji: "🗞️", mots: ["tabac", "cigarette", "clope", "journal", "magazine", "presse", "loto", "jeu a gratter", "jeu à gratter"],
      filtres: ['nwr["shop"="tobacco"]', 'nwr["shop"="newsagent"]'], recompense: 50 },
    { id: "banque", nom: "Distributeur", emoji: "🏧", mots: ["retirer", "liquide", "especes", "espèces", "distributeur", "banque", "cash"],
      filtres: ['nwr["amenity"="atm"]', 'nwr["amenity"="bank"]'], recompense: 50 },
    { id: "pizza", nom: "Pizzeria", emoji: "🍕", mots: ["pizza", "pizzeria"],
      filtres: ['nwr["cuisine"~"pizza"]["amenity"~"restaurant|fast_food"]'], recompense: 150 },
    { id: "kebab", nom: "Kebab", emoji: "🥙", mots: ["kebab", "tacos", "durum"],
      filtres: ['nwr["cuisine"~"kebab|tacos"]["amenity"~"restaurant|fast_food"]'], recompense: 150 },
    { id: "burger", nom: "Burger", emoji: "🍔", mots: ["burger", "mcdo", "mcdonald", "burger king", "frites"],
      filtres: ['nwr["cuisine"~"burger"]["amenity"~"restaurant|fast_food"]'], recompense: 150 },
    { id: "sushi", nom: "Sushi", emoji: "🍣", mots: ["sushi", "japonais", "maki", "ramen"],
      filtres: ['nwr["cuisine"~"sushi|japanese"]["amenity"~"restaurant|fast_food"]'], recompense: 150 },
    { id: "restaurant", nom: "Restaurant", emoji: "🍽️", mots: ["resto", "restaurant", "diner", "dîner", "a emporter", "à emporter"],
      filtres: ['nwr["amenity"="restaurant"]'], recompense: 150 },
    { id: "glace", nom: "Glacier", emoji: "🍦", mots: ["glace", "glacier", "sorbet"],
      filtres: ['nwr["amenity"="ice_cream"]', 'nwr["shop"="ice_cream"]'], recompense: 80 },
    { id: "bricolage", nom: "Bricolage", emoji: "🔨", mots: ["bricolage", "vis", "ampoule", "peinture", "leroy merlin", "castorama", "outil", "quincaillerie"],
      filtres: ['nwr["shop"="doityourself"]', 'nwr["shop"="hardware"]'], recompense: 150 },
    { id: "animaux", nom: "Animalerie", emoji: "🐾", mots: ["croquette", "litiere", "litière", "animalerie", "patee", "pâtée"],
      filtres: ['nwr["shop"="pet"]'], recompense: 100 },
    { id: "veto", nom: "Vétérinaire", emoji: "🐶", mots: ["veto", "véto", "veterinaire", "vétérinaire", "vaccin du chat", "vaccin du chien"],
      filtres: ['nwr["amenity"="veterinary"]'], recompense: 150 },
    { id: "medecin", nom: "Médecin", emoji: "🩺", mots: ["medecin", "médecin", "docteur", "generaliste", "généraliste"],
      filtres: ['nwr["amenity"="doctors"]'], recompense: 150 },
    { id: "coiffeur", nom: "Coiffeur", emoji: "💇", mots: ["coiffeur", "coupe de cheveux", "barbier", "cheveux"],
      filtres: ['nwr["shop"="hairdresser"]'], recompense: 150 },
    { id: "livres", nom: "Librairie", emoji: "📚", mots: ["livre", "librairie", "bd", "manga", "roman"],
      filtres: ['nwr["shop"="books"]'], recompense: 100 },
    { id: "sport", nom: "Salle de sport", emoji: "🏋️", mots: ["salle de sport", "muscu", "seance", "séance", "fitness"],
      filtres: ['nwr["leisure"="fitness_centre"]', 'nwr["amenity"="gym"]', 'nwr["leisure"="sports_centre"]["sport"~"fitness|bodybuilding|crossfit|weightlifting"]'], recompense: 150,
      // salles sans nom ou au nom passe-partout (souvent celles des gymnases et des campings) : écartées
      generique: /^(salle (de |d')?(musculation|muscu|sport|fitness|remise en forme|cardio)|musculation|fitness|gym|gymnase|espace (fitness|forme))$/i,
      // coachs, yoga, arts martiaux, danse et équipements en plein air : écartés
      exclure: (nom, tags) => /coach|coaching|personal.?train|kin[ée]|ost[ée]o|yoga|dojo|pilates|judo|karat|a[iï]kido|ju.?jitsu|taekwondo|ta[iï].?chi|qi.?gong|danse|dance|m[ée]ditation|ext[ée]rieur|plein air|street.?workout|calisthenics|city.?stade|parcours (sant[ée]|sportif)|^(centre|complexe|espace|plateau|terrain|aire|parc|stade) (sportif|multisports?|de sports?|des sports|de fitness)/i.test(nom || "")
        || /^(yoga|martial_arts|judo|karate|aikido|taekwondo|dance|pilates|boules|soccer|tennis|basketball|multi)(;|$)/.test(tags.sport || "") && !/fitness|bodybuilding|crossfit|weightlifting/.test(tags.sport || "")
        || tags.indoor === "no" || tags.outdoor === "yes" || tags.covered === "no" },
    { id: "parc", nom: "Parc", emoji: "🌳", mots: ["parc", "balade", "promenade", "jardin", "pique-nique", "picnic"],
      filtres: ['nwr["leisure"="park"]["name"]'], recompense: 100 },
    { id: "marche", nom: "Marché", emoji: "🧺", mots: ["marche", "marché"],
      filtres: ['nwr["amenity"="marketplace"]'], recompense: 150 },
    { id: "dechetterie", nom: "Déchèterie", emoji: "♻️", mots: ["dechetterie", "déchetterie", "dechet", "déchèterie", "encombrant", "verre", "recyclage"],
      filtres: ['nwr["amenity"="recycling"]["recycling_type"="centre"]', 'nwr["amenity"="recycling"]["recycling:glass_bottles"="yes"]'], recompense: 150 }
];
// mot utilisé par la recherche de secours (Nominatim)
const MOTS_RECHERCHE = {"courses": "supermarché", "pain": "boulangerie", "patisserie": "pâtisserie", "cafe": "café", "pharmacie": "pharmacie", "pressing": "pressing", "laverie": "laverie", "poste": "bureau de poste", "essence": "station-service", "fleurs": "fleuriste", "boucherie": "boucherie", "fromage": "fromagerie", "primeur": "primeur", "alcool": "caviste", "tabac": "bureau de tabac", "banque": "distributeur de billets", "restaurant": "restaurant", "glace": "glacier", "bricolage": "magasin de bricolage", "animaux": "animalerie", "veto": "vétérinaire", "medecin": "médecin", "coiffeur": "coiffeur", "livres": "librairie", "sport": "salle de sport", "parc": "parc", "marche": "marché", "dechetterie": "déchetterie"};

// mot-clé spécial de Nominatim, entre crochets : tous les lieux de ce type, quel que soit leur nom
const CLES_NOMINATIM = {"courses": "supermarket", "pain": "bakery", "patisserie": "pastry shop", "cafe": "cafe", "pharmacie": "pharmacy", "pressing": "dry cleaning", "laverie": "laundry", "poste": "post office", "essence": "fuel", "fleurs": "florist", "boucherie": "butcher", "fromage": "cheese shop", "primeur": "greengrocer", "alcool": "wine shop", "tabac": "tobacco shop", "banque": "atm", "pizza": "pizzeria", "kebab": "fast food", "burger": "fast food", "sushi": "restaurant", "restaurant": "restaurant", "glace": "ice cream", "bricolage": "doityourself", "animaux": "pet shop", "veto": "veterinary", "medecin": "doctors", "coiffeur": "hairdresser", "livres": "bookshop", "sport": "fitness centre", "parc": "park", "marche": "marketplace", "dechetterie": "recycling centre"};

// « Salle de sport » -> « salles de sport », « Bureau de poste » -> « bureaux de poste »
export function pluriel(nom) {
    return String(nom).toLowerCase().replace(/^([^ \-/]+)/, (m) => /[sxz]$/.test(m) ? m : /eau$/.test(m) ? m + "x" : m + "s");
}
export const typeParId = (id) => TYPES.find(t => t.id === id) || null;

const simple = (s) => " " + String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9œ]+/g, " ") + " ";

// devine le type de lieu d'après le titre : le mot le plus long qui correspond gagne
export function deviner(texte) {
    const t = simple(texte);
    let meilleur = null, long = 0;
    for (const type of TYPES) for (const mot of type.mots) {
        const m = simple(mot);
        // « pain » ne doit pas trouver « painting » : mots entiers (avec un pluriel possible)
        const trouve = t.includes(m) || t.includes(m.replace(/ $/, "s "));
        if (trouve && m.length > long) { meilleur = type; long = m.length; }
    }
    return meilleur;
}

export function distance(a, b) {
    const R = 6371000, rad = (x) => x * Math.PI / 180;
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}
export const texteDistance = (m) => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toLocaleString("fr-FR", { maximumFractionDigits: m < 10000 ? 2 : 1 })} km`;

// Overpass : d'abord par le Worker (plusieurs serveurs, moins souvent refusé), puis en direct en secours
const RELAIS = SERVICE_RAPPELS ? SERVICE_RAPPELS.replace(/\/+$/, "") + "/lieux" : null;
const OVERPASS = ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass-api.de/api/interpreter"];
const memoire = new Map();

async function appel(url, options, delai) {
    const arret = new AbortController(), minuteur = setTimeout(() => arret.abort(), delai);
    try {
        const r = await fetch(url, { ...options, signal: arret.signal });
        const texte = await r.text();
        // le début de la réponse aide à comprendre un refus (le Worker y liste les serveurs essayés)
        const extrait = texte.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
        if (!r.ok) { const e = new Error(`Overpass ${r.status} : ${extrait}`); e.status = r.status; throw e; }
        if (!texte.trim().startsWith("{")) throw new Error("Overpass : réponse inattendue : " + extrait);
        const json = JSON.parse(texte);
        // réponse incomplète (délai dépassé, base en panne) : ne pas la garder comme « aucun lieu »
        if (/error/i.test(json.remark || "")) throw new Error("Overpass : " + json.remark.slice(0, 200));
        return json.elements || [];
    } finally { clearTimeout(minuteur); }
}

let overpassEnPause = 0;
async function overpass(requete, delai = 12000) {
    let derniere;
    if (RELAIS) {
        // text/plain : pas de requête préalable CORS ; le Worker essaie ses serveurs l'un après l'autre
        try { return await appel(RELAIS, { method: "POST", body: requete, headers: { "Content-Type": "text/plain" } }, Math.max(delai, 100000)); }
        catch (e) { derniere = e; console.warn("Overpass (Worker)", e.message); }
    }
    if (Date.now() < overpassEnPause) throw derniere || new Error("Overpass en pause");
    for (const url of OVERPASS) {
        try { return await appel(url, { method: "POST", body: "data=" + encodeURIComponent(requete), headers: { "Content-Type": "application/x-www-form-urlencoded" } }, delai); }
        catch (e) {
            derniere = e; console.warn("Overpass", url, e.message);
            // 429 : trop de demandes ; 502/503/504 : serveur saturé
            if ([429, 502, 503, 504].includes(e.status)) overpassEnPause = Date.now() + 3 * 60 * 1000;
        }
    }
    throw derniere;
}

// Nominatim demande une requête par seconde au plus : toutes passent par cette file.
// Ce que l'on attend à l'écran passe devant le préchargement en arrière-plan.
const fileNominatim = [];
let fileOccupee = false;
function nominatim(url, { fond = false } = {}) {
    return new Promise((ok, ko) => {
        const tache = { url, ok, ko, fond };
        if (fond) fileNominatim.push(tache);
        else fileNominatim.splice(fileNominatim.findIndex(t => t.fond) >>> 0, 0, tache);
        if (!fileOccupee) avancer();
    });
}
// quand Nominatim répond « trop de demandes » (429 / 503), on le laisse tranquille quelques minutes ;
// sa page d'erreur n'a pas l'en-tête CORS, d'où l'erreur « blocked by CORS policy » dans la console
let nominatimEnPause = 0;
const PAUSE = 5 * 60 * 1000;
async function avancer() {
    const tache = fileNominatim.shift();
    if (!tache) { fileOccupee = false; return; }
    fileOccupee = true;
    if (Date.now() < nominatimEnPause) tache.ko(new Error("Nominatim en pause"));
    else fetch(tache.url).then(r => {
        if (r.status === 429 || r.status === 503) nominatimEnPause = Date.now() + PAUSE;
        tache.ok(r);
    }, (e) => { nominatimEnPause = Date.now() + PAUSE; tache.ko(e); });
    setTimeout(avancer, 1100);
}

const adresseDe = (tags) => [[tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "), tags["addr:city"]].filter(Boolean).join(", ");

// les lieux de ce type les plus proches de « depuis » ({ lat, lng }), du plus proche au plus loin.
// Overpass cherche toujours dans le rayon maximal : changer le curseur ne relance aucune recherche.
// Résultats gardés une semaine sur l'appareil.
const CLE_STOCKAGE = "missions-lieux-7";
const SEMAINE = 7 * 24 * 3600 * 1000;
// ancienne version du cache, remplacée
try { localStorage.removeItem("missions-lieux-3"); localStorage.removeItem("missions-lieux-4"); localStorage.removeItem("missions-lieux-5"); localStorage.removeItem("missions-lieux-6"); localStorage.removeItem("missions-prechargement-2"); } catch { }
function lireStock() { try { return JSON.parse(localStorage.getItem(CLE_STOCKAGE) || "{}"); } catch { return {}; } }
function ecrireStock(cle, liste) {
    try {
        const stock = lireStock(), maintenant = Date.now();
        for (const k of Object.keys(stock)) if (maintenant - stock[k].le > SEMAINE) delete stock[k];
        stock[cle] = { le: maintenant, liste };
        localStorage.setItem(CLE_STOCKAGE, JSON.stringify(stock));
    } catch { }
}

// rayon de recherche autour de la maison, en km (réglé par le curseur, de 2 à 50 km)
export const RAYON_DEFAUT = 8;
const RAYON_MAX = 50;
const GARDES = 40;   // lieux gardés par type, du plus proche au plus loin
const rayonDe = (depuis) => Math.max(1, Math.min(100, Math.round(depuis.rayon || RAYON_DEFAUT)));
const rayonOverpass = (depuis) => Math.max(RAYON_MAX, rayonDe(depuis));
const cleLieux = (typeId, depuis) => `${typeId}|${depuis.lat.toFixed(4)}|${depuis.lng.toFixed(4)}|${rayonDe(depuis)}`;
const cleComplete = (typeId, depuis) => `${typeId}|${depuis.lat.toFixed(4)}|${depuis.lng.toFixed(4)}|${rayonOverpass(depuis)}`;

// liste complète d'Overpass pour ce type, si on l'a déjà cette semaine
const completes = new Map();
function listeComplete(typeId, depuis) {
    const k = cleComplete(typeId, depuis);
    if (completes.has(k)) return completes.get(k);
    const g = lireStock()[k];
    if (!g || Date.now() - g.le > SEMAINE) return null;
    completes.set(k, g.liste);
    return g.liste;
}
function garderComplete(typeId, depuis, liste) {
    const k = cleComplete(typeId, depuis), tout = ranger(liste, GARDES, depuis, rayonOverpass(depuis));
    completes.set(k, tout);
    ecrireStock(k, tout);   // Overpass a tout vu : même vide, c'est la réponse
    return tout;
}
// une seule recherche Overpass à la fois pour un même type
const overpassEnCours = new Map();
function overpassType(type, depuis) {
    const k = cleComplete(type.id, depuis);
    if (!overpassEnCours.has(k)) overpassEnCours.set(k, parOverpass(type, depuis)
        .then(l => garderComplete(type.id, depuis, l))
        .finally(() => overpassEnCours.delete(k)));
    return overpassEnCours.get(k);
}

// prévient l'appli quand une liste arrive plus complète après coup
const ecouteursMaj = new Set();
export function surMiseAJour(fn) { ecouteursMaj.add(fn); return () => ecouteursMaj.delete(fn); }

export async function chercherProches(type, depuis, nombre = 5) {
    const complete = listeComplete(type.id, depuis);
    if (complete) return ranger(complete.slice(), nombre, depuis);
    const cle = cleLieux(type.id, depuis);
    if (memoire.has(cle)) return memoire.get(cle);
    // les deux services en même temps : Nominatim répond vite mais en oublie, Overpass est complet mais lent
    const parO = overpassType(type, depuis).catch(e => { console.warn("Overpass", e.message); return null; });
    let liste = await parNominatim(type, depuis).catch(e => { console.warn("Nominatim", e.message); return []; });
    // Nominatim a trouvé quelque chose : on l'affiche après 4 s au plus ; sinon on attend Overpass
    const o = liste.length ? await Promise.race([parO, new Promise(ok => setTimeout(() => ok(null), 4000))]) : await parO;
    if (o) return ranger(o.slice(), nombre, depuis);
    if (!liste.length) throw new Error("Recherche des lieux impossible");
    liste = ranger(liste, nombre, depuis);
    memoire.set(cle, liste);
    // Overpass arrivé après coup : la liste complète remplace la première, à l'écran aussi
    parO.then(r => {
        memoire.delete(cle);
        if (!r) return;
        ecouteursMaj.forEach(fn => fn(type.id, depuis, ranger(r.slice(), nombre, depuis)));
    });
    return liste;
}

// du plus proche au plus loin, sans doublons (un même magasin peut être noté comme point et comme bâtiment)
function ranger(liste, nombre, depuis, km = rayonDe(depuis)) {
    const garde = [], max = km * 1000;
    for (const l of liste.sort((a, b) => a.d - b.d)) {
        if (l.d > max) break;                       // hors du rayon choisi
        if (garde.some(g => distance(g, l) < 40 || (g.nom === l.nom && distance(g, l) < 150))) continue;
        garde.push(l);
    }
    return garde.slice(0, nombre);
}

// un lieu sans vrai nom, ou hors sujet, pour les types où il y en a trop
const sansVraiNom = (type, nom, tags = {}) => (!!type.generique && (!nom || type.generique.test(nom.trim()))) || !!type.exclure?.(nom, tags);
const versLieu = (e, type, depuis) => {
    const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    if (lat == null || lng == null) return null;
    const tags = e.tags || {};
    if (sansVraiNom(type, tags.name || tags.brand, tags)) return null;
    return { nom: tags.name || tags.brand || type.nom, lat, lng, adresse: adresseDe(tags), type: type.id, d: distance(depuis, { lat, lng }) };
};

// une seule requête, dans le rayon maximal
async function parOverpass(type, depuis) {
    const rayon = rayonOverpass(depuis) * 1000;
    const q = `[out:json][timeout:40];(${type.filtres.map(f => `${f}(around:${rayon},${depuis.lat},${depuis.lng});`).join("")});out tags center;`;
    return (await overpass(q, 45000)).map(e => versLieu(e, type, depuis)).filter(Boolean);
}

// recherche « boulangerie » dans un carré autour de la maison (les rues « de la Boulangerie » sont écartées)
const PAS_UN_LIEU = ["highway", "place", "boundary", "landuse", "natural", "waterway", "railway", "route"];
// paires clé = valeur attendues pour ce type (ex. leisure = fitness_centre), pour trier les réponses de Nominatim
const pairesDe = (type) => type.filtres.map(f => [...f.matchAll(/\["([^"]+)"(?:(=|~)"([^"]*)")?\]/g)])
    .filter(c => c.length === 1 && c[0][2] === "=").map(c => [c[0][1], c[0][3]]);
async function parNominatim(type, depuis, { fond = false } = {}) {
    const paires = pairesDe(type);
    const bonType = (x) => !paires.length || paires.some(([k, v]) => x.category === k && x.type === v);
    const requetes = [CLES_NOMINATIM[type.id] && `[${CLES_NOMINATIM[type.id]}]`, MOTS_RECHERCHE[type.id] || type.nom].filter(Boolean);
    let tout = [];
    for (const km of [rayonDe(depuis)]) {
        const dLat = km / 111, dLng = km / (111 * Math.cos(depuis.lat * Math.PI / 180));
        const boite = [depuis.lng - dLng, depuis.lat + dLat, depuis.lng + dLng, depuis.lat - dLat].map(v => v.toFixed(5)).join(",");
        for (const [i, q] of requetes.entries()) {
            const r = await nominatim(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=50&accept-language=fr&bounded=1&viewbox=${boite}&q=${encodeURIComponent(q)}`, { fond });
            if (!r.ok) throw new Error("Nominatim " + r.status);
            tout = tout.concat((await r.json()).filter(x => !PAS_UN_LIEU.includes(x.category) && bonType(x) && !sansVraiNom(type, x.name)).map(x => {
                const a = x.address || {}, lat = +x.lat, lng = +x.lon;
                const rue = [a.house_number, a.road].filter(Boolean).join(" ");
                return { nom: x.name || type.nom, lat, lng, adresse: [rue, a.city || a.town || a.village].filter(Boolean).join(", "), type: type.id, d: distance(depuis, { lat, lng }) };
            }));
        }
        if (tout.length >= 3) return tout;
    }
    return tout;
}

// adresse -> positions possibles (Nominatim)
export async function chercherAdresse(texte) {
    const r = await nominatim(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=fr&q=${encodeURIComponent(texte)}`);
    if (!r.ok) throw new Error("Nominatim " + r.status);
    return (await r.json()).map(x => ({ lat: +x.lat, lng: +x.lon, adresse: x.display_name }));
}
// position -> adresse lisible
export async function adresseDuPoint(lat, lng) {
    try {
        const r = await nominatim(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=fr&lat=${lat}&lon=${lng}`);
        const d = await r.json();
        const a = d.address || {};
        const rue = [a.house_number, a.road].filter(Boolean).join(" ");
        return [rue, a.city || a.town || a.village].filter(Boolean).join(", ") || d.display_name || "";
    } catch { return ""; }
}

// applis de guidage : l'itinéraire part de la position actuelle
export const estIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export function liensItineraire(l) {
    const liens = [
        { nom: "Waze", emoji: "🚙", url: `https://waze.com/ul?ll=${l.lat},${l.lng}&navigate=yes` },
        { nom: "Google Maps", emoji: "🗺️", url: `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}` }
    ];
    if (estIOS()) liens.push({ nom: "Plans", emoji: "🍎", url: `https://maps.apple.com/?daddr=${l.lat},${l.lng}&dirflg=d` });
    return liens;
}

// Préchargement en arrière-plan : tous les types de lieux autour de la maison, gardés une semaine.
const filtreVersTest = (f) => {
    const conditions = [...f.matchAll(/\["([^"]+)"(?:(=|~)"([^"]*)")?\]/g)].map(([, k, op, v]) =>
        (tags) => op === "=" ? tags[k] === v : op === "~" ? new RegExp(v).test(tags[k] || "") : tags[k] != null);
    return (tags) => conditions.every(c => c(tags));
};
const prechargements = new Map();

export function prechargerTout(depuis, { quandFini } = {}) {
    const k = `${depuis.lat.toFixed(4)},${depuis.lng.toFixed(4)},${rayonOverpass(depuis)}`;
    if (prechargements.has(k)) return prechargements.get(k);
    const travail = (async () => {
        const restants = TYPES.filter(t => !listeComplete(t.id, depuis));
        // Overpass seulement, par paquets de 3 types (une grosse requête le sature : erreur 502),
        // avec une pause entre deux ; chaque paquet est enregistré dès qu'il arrive.
        // Nominatim n'est pas utilisé ici : trop de requêtes d'affilée et il bloque l'adresse (erreur 503).
        const rayon = rayonOverpass(depuis) * 1000;
        for (let i = 0; i < restants.length; i += 3) {
            const paquet = restants.slice(i, i + 3).filter(t => !listeComplete(t.id, depuis));
            if (!paquet.length) continue;
            const filtres = paquet.flatMap(t => t.filtres.map(f => `${f}(around:${rayon},${depuis.lat},${depuis.lng});`)).join("");
            let elements;
            try { elements = await overpass(`[out:json][timeout:45];(${filtres});out tags center;`, 50000); }
            catch (e) { console.warn("Préchargement interrompu (on reprendra plus tard)", e.message); return false; }
            for (const t of paquet) {
                const tests = t.filtres.map(filtreVersTest);
                garderComplete(t.id, depuis, elements.filter(e => tests.some(f => f(e.tags || {}))).map(e => versLieu(e, t, depuis)).filter(Boolean));
            }
            await new Promise(ok => setTimeout(ok, 4000));
        }
        return true;
    })().finally(() => { prechargements.delete(k); quandFini?.(); });
    prechargements.set(k, travail);
    return travail;
}
