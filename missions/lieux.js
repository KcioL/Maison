// Lieux : type de commerce d'après le titre de la mission, recherche du plus proche (OpenStreetMap)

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
      filtres: ['nwr["leisure"="fitness_centre"]'], recompense: 150 },
    { id: "parc", nom: "Parc", emoji: "🌳", mots: ["parc", "balade", "promenade", "jardin", "pique-nique", "picnic"],
      filtres: ['nwr["leisure"="park"]["name"]'], recompense: 100 },
    { id: "marche", nom: "Marché", emoji: "🧺", mots: ["marche", "marché"],
      filtres: ['nwr["amenity"="marketplace"]'], recompense: 150 },
    { id: "dechetterie", nom: "Déchèterie", emoji: "♻️", mots: ["dechetterie", "déchetterie", "dechet", "déchèterie", "encombrant", "verre", "recyclage"],
      filtres: ['nwr["amenity"="recycling"]["recycling_type"="centre"]', 'nwr["amenity"="recycling"]["recycling:glass_bottles"="yes"]'], recompense: 150 }
];
// mot utilisé par la recherche de secours (Nominatim)
const MOTS_RECHERCHE = {"courses": "supermarché", "pain": "boulangerie", "patisserie": "pâtisserie", "cafe": "café", "pharmacie": "pharmacie", "pressing": "pressing", "laverie": "laverie", "poste": "bureau de poste", "essence": "station-service", "fleurs": "fleuriste", "boucherie": "boucherie", "fromage": "fromagerie", "primeur": "primeur", "alcool": "caviste", "tabac": "bureau de tabac", "banque": "distributeur de billets", "pizza": "pizzeria", "kebab": "kebab", "burger": "fast food", "sushi": "restaurant japonais", "restaurant": "restaurant", "glace": "glacier", "bricolage": "magasin de bricolage", "animaux": "animalerie", "veto": "vétérinaire", "medecin": "médecin", "coiffeur": "coiffeur", "livres": "librairie", "sport": "salle de sport", "parc": "parc", "marche": "marché", "dechetterie": "déchetterie"};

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

// Overpass ne sert plus que de secours : il est souvent saturé et peut mettre 15 s à répondre
const OVERPASS = ["https://overpass-api.de/api/interpreter"];
const memoire = new Map();

async function overpass(requete) {
    let derniere;
    for (const url of OVERPASS) {
        const arret = new AbortController(), minuteur = setTimeout(() => arret.abort(), 12000);
        try {
            const r = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(requete), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: arret.signal });
            if (!r.ok) throw new Error("Overpass " + r.status);
            const texte = await r.text();
            if (!texte.trim().startsWith("{")) throw new Error("Overpass : réponse inattendue");
            return JSON.parse(texte).elements || [];
        } catch (e) { derniere = e; console.warn("Overpass", url, e); }
        finally { clearTimeout(minuteur); }
    }
    throw derniere;
}

const adresseDe = (tags) => [[tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "), tags["addr:city"]].filter(Boolean).join(", ");

// les lieux de ce type les plus proches de « depuis » ({ lat, lng }), du plus proche au plus loin
// résultats gardés une semaine sur l'appareil : la deuxième fois, c'est instantané
const CLE_STOCKAGE = "missions-lieux";
const SEMAINE = 7 * 24 * 3600 * 1000;
function lireStock() { try { return JSON.parse(localStorage.getItem(CLE_STOCKAGE) || "{}"); } catch { return {}; } }
function ecrireStock(cle, liste) {
    try {
        const stock = lireStock(), maintenant = Date.now();
        for (const k of Object.keys(stock)) if (maintenant - stock[k].le > SEMAINE) delete stock[k];
        stock[cle] = { le: maintenant, liste };
        localStorage.setItem(CLE_STOCKAGE, JSON.stringify(stock));
    } catch { }
}

export async function chercherProches(type, depuis, nombre = 5) {
    const cle = `${type.id}|${depuis.lat.toFixed(4)}|${depuis.lng.toFixed(4)}`;
    if (memoire.has(cle)) return memoire.get(cle);
    const garde = lireStock()[cle];
    if (garde && Date.now() - garde.le < SEMAINE && garde.liste.length) { memoire.set(cle, garde.liste); return garde.liste; }
    // Nominatim d'abord (répond en 1 s), Overpass seulement s'il ne trouve rien
    let liste = [];
    try { liste = await parNominatim(type, depuis); } catch (e) { console.warn("Nominatim", e); }
    if (!liste.length) {
        try { liste = await parOverpass(type, depuis); }
        catch (e) { if (!liste.length) throw e; }
    }
    // un même magasin peut être noté deux fois (point et bâtiment)
    const vus = new Set();
    liste = liste.sort((a, b) => a.d - b.d)
        .filter(l => { const k = `${l.nom}|${Math.round(l.lat * 2000)}|${Math.round(l.lng * 2000)}`; if (vus.has(k)) return false; vus.add(k); return true; })
        .slice(0, nombre);
    memoire.set(cle, liste);
    if (liste.length) ecrireStock(cle, liste);
    return liste;
}

// une seule requête, assez large pour la campagne
async function parOverpass(type, depuis) {
    for (const rayon of [8000, 25000]) {
        const q = `[out:json][timeout:25];(${type.filtres.map(f => `${f}(around:${rayon},${depuis.lat},${depuis.lng});`).join("")});out tags center 80;`;
        const liste = (await overpass(q)).map(e => {
            const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
            if (lat == null || lng == null) return null;
            const tags = e.tags || {};
            return { nom: tags.name || tags.brand || type.nom, lat, lng, adresse: adresseDe(tags), type: type.id, d: distance(depuis, { lat, lng }) };
        }).filter(Boolean);
        if (liste.length) return liste;
    }
    return [];
}

// recherche « boulangerie » dans un carré autour de la maison (les rues « de la Boulangerie » sont écartées)
const PAS_UN_LIEU = ["highway", "place", "boundary", "landuse", "natural", "waterway", "railway", "route"];
async function parNominatim(type, depuis) {
    const mot = MOTS_RECHERCHE[type.id] || type.nom;
    for (const km of [6, 20]) {
        const dLat = km / 111, dLng = km / (111 * Math.cos(depuis.lat * Math.PI / 180));
        const boite = [depuis.lng - dLng, depuis.lat + dLat, depuis.lng + dLng, depuis.lat - dLat].map(v => v.toFixed(5)).join(",");
        const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=40&accept-language=fr&bounded=1&viewbox=${boite}&q=${encodeURIComponent(mot)}`);
        if (!r.ok) throw new Error("Nominatim " + r.status);
        const liste = (await r.json()).filter(x => !PAS_UN_LIEU.includes(x.category)).map(x => {
            const a = x.address || {}, lat = +x.lat, lng = +x.lon;
            const rue = [a.house_number, a.road].filter(Boolean).join(" ");
            return { nom: x.name || type.nom, lat, lng, adresse: [rue, a.city || a.town || a.village].filter(Boolean).join(", "), type: type.id, d: distance(depuis, { lat, lng }) };
        });
        if (liste.length) return liste;
        await new Promise(ok => setTimeout(ok, 1100));   // Nominatim : une requête par seconde
    }
    return [];
}

// adresse -> positions possibles (Nominatim)
export async function chercherAdresse(texte) {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=fr&q=${encodeURIComponent(texte)}`);
    if (!r.ok) throw new Error("Nominatim " + r.status);
    return (await r.json()).map(x => ({ lat: +x.lat, lng: +x.lon, adresse: x.display_name }));
}
// position -> adresse lisible
export async function adresseDuPoint(lat, lng) {
    try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=fr&lat=${lat}&lon=${lng}`);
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
