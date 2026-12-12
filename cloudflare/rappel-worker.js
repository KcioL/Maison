// SERVICE DE LA MAISON (Cloudflare Workers, offre gratuite) : rappels d'agenda, recherche de lieux, notifications
const deux = (n) => String(n).padStart(2, "0");
const utc = (d) => `${d.getUTCFullYear()}${deux(d.getUTCMonth() + 1)}${deux(d.getUTCDate())}T${deux(d.getUTCHours())}${deux(d.getUTCMinutes())}${deux(d.getUTCSeconds())}Z`;
const echapper = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// lignes de 75 octets au plus (règle du format)
function plier(l) {
    const enc = new TextEncoder(), out = [];
    let ligne = "", taille = 0;
    for (const c of l) {
        const n = enc.encode(c).length;
        if (taille + n > 73) { out.push(ligne); ligne = " "; taille = 1; }
        ligne += c; taille += n;
    }
    out.push(ligne);
    return out.join("\r\n");
}

// RECHERCHE DE LIEUX : relais vers Overpass (le site seul se fait souvent refuser)
// par groupes : les serveurs d'un groupe sont interrogés en même temps, le premier qui répond gagne
const SERVEURS_OVERPASS = [
    ["https://overpass.openstreetmap.fr/api/interpreter", "https://overpass-api.de/api/interpreter"],
    ["https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
];
const ORIGINES = ["https://kciol.github.io"];
const origineAutorisee = (o) => ORIGINES.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o || "");
function enTetesCors(request) {
    const o = request.headers.get("Origin");
    return origineAutorisee(o) ? { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" } : {};
}
async function lieux(request) {
    const cors = enTetesCors(request);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const reponse = (corps, status, type = "text/plain; charset=utf-8") => new Response(corps, { status, headers: { ...cors, "Content-Type": type, "Cache-Control": "no-store" } });
    if (!cors["Access-Control-Allow-Origin"]) return reponse("Origine non autorisée.", 403);
    if (request.method !== "POST") return reponse("POST attendu.", 405);
    const requete = (await request.text()).slice(0, 20000);
    if (!requete.includes("[out:json]")) return reponse("Requête Overpass attendue.", 400);
    const erreurs = [];
    for (const groupe of SERVEURS_OVERPASS) {
        const arrets = groupe.map(() => new AbortController());
        const essais = groupe.map(async (url, i) => {
            const minuteur = setTimeout(() => arrets[i].abort(), 40000);
            try {
                const r = await fetch(url, {
                    method: "POST",
                    body: "data=" + encodeURIComponent(requete),
                    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "Maison-site-perso/1.0", "Accept": "application/json" },
                    signal: arrets[i].signal
                });
                const texte = await r.text();
                // certains serveurs répondent 200 avec une page d'erreur : seul un JSON compte
                // (ou un JSON avec une remarque « runtime error » : réponse incomplète)
                if (r.ok && texte.trim().startsWith("{") && !/"remark"\s*:\s*"[^"]*error/i.test(texte)) return texte;
                throw new Error(`${new URL(url).host} ${r.status}`);
            } catch (e) {
                const msg = e.message.startsWith(new URL(url).host) ? e.message : `${new URL(url).host} ${e.name}`;
                erreurs.push(msg); throw e;
            } finally { clearTimeout(minuteur); }
        });
        try {
            const texte = await Promise.any(essais);
            arrets.forEach(a => a.abort());
            return reponse(texte, 200, "application/json; charset=utf-8");
        } catch { }
    }
    return reponse("Overpass indisponible : " + erreurs.join(", "), 502);
}

// ------------------------------------------------------------------
// NOTIFICATIONS (Web Push, sans service payant)
// Secret à ajouter dans Cloudflare : FIREBASE_COMPTE = le fichier JSON du compte de service Firebase.
// Tâche programmée (Cron) : une fois par jour, pour les rappels du garage.
// ------------------------------------------------------------------
const PROJET = "dash-board-maison";
const FIRESTORE = `https://firestore.googleapis.com/v1/projects/${PROJET}/databases/(default)/documents/`;
const SITE = "https://kciol.github.io/Maison/";

const texteVersOctets = (s) => new TextEncoder().encode(s);
function b64u(octets) {
    let s = ""; for (const o of new Uint8Array(octets)) s += String.fromCharCode(o);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function deB64u(s) {
    const b = atob(String(s).replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(String(s).length / 4) * 4, "="));
    return Uint8Array.from(b, c => c.charCodeAt(0));
}
function coller(...morceaux) {
    const t = morceaux.reduce((n, m) => n + m.length, 0), r = new Uint8Array(t);
    let i = 0; for (const m of morceaux) { r.set(m, i); i += m.length; }
    return r;
}
const json = (d, status = 200, cors = {}) => new Response(JSON.stringify(d), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

// Jeton d'accès Google du compte de service (gardé une heure)
let jetonGoogle = null;
async function accesGoogle(env) {
    if (jetonGoogle && jetonGoogle.fin > Date.now() + 60000) return jetonGoogle.valeur;
    if (!env.FIREBASE_COMPTE) throw new Error("Secret FIREBASE_COMPTE absent");
    const compte = JSON.parse(env.FIREBASE_COMPTE);
    const der = deB64u(compte.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""));
    const cle = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
    const maintenant = Math.floor(Date.now() / 1000);
    const corps = b64u(texteVersOctets(JSON.stringify({ alg: "RS256", typ: "JWT" }))) + "." + b64u(texteVersOctets(JSON.stringify({
        iss: compte.client_email, scope: "https://www.googleapis.com/auth/datastore",
        aud: "https://oauth2.googleapis.com/token", iat: maintenant, exp: maintenant + 3600
    })));
    const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cle, texteVersOctets(corps));
    const r = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + corps + "." + b64u(signature)
    });
    const d = await r.json();
    if (!d.access_token) throw new Error("Jeton Google refusé : " + JSON.stringify(d).slice(0, 200));
    jetonGoogle = { valeur: d.access_token, fin: Date.now() + (d.expires_in || 3600) * 1000 };
    return jetonGoogle.valeur;
}

// Firestore (le compte de service n'est pas soumis aux règles)
function versJs(v) {
    if (!v) return null;
    if ("stringValue" in v) return v.stringValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("doubleValue" in v) return v.doubleValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("nullValue" in v) return null;
    if ("timestampValue" in v) return v.timestampValue;
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(versJs);
    if ("mapValue" in v) return champsVersJs(v.mapValue.fields);
    return null;
}
const champsVersJs = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, versJs(v)]));
function versFirestore(v) {
    if (v == null) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === "string") return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(versFirestore) } };
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, versFirestore(x)])) } };
}
async function fs(env, chemin, options = {}) {
    const r = await fetch(FIRESTORE + chemin, { ...options, headers: { Authorization: "Bearer " + await accesGoogle(env), "Content-Type": "application/json", ...(options.headers || {}) } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`Firestore ${r.status} ${chemin} : ${(await r.text()).slice(0, 200)}`);
    return r.json();
}
const lireDoc = async (env, chemin) => { const d = await fs(env, chemin); return d ? champsVersJs(d.fields) : null; };
async function lireCollection(env, chemin) {
    const d = await fs(env, chemin + "?pageSize=300");
    return (d?.documents || []).map(x => ({ id: x.name.split("/").pop(), ...champsVersJs(x.fields) }));
}
const ecrireDoc = (env, chemin, donnees) => fs(env, chemin, { method: "PATCH", body: JSON.stringify({ fields: Object.fromEntries(Object.entries(donnees).map(([k, v]) => [k, versFirestore(v)])) }) });
const supprimerDoc = (env, chemin) => fs(env, chemin, { method: "DELETE" });

// Vérifie la connexion Firebase de la personne qui appelle (jeton envoyé par le site)
let clesFirebase = null;
async function qui(request) {
    const jeton = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const [h, c, s] = jeton.split(".");
    if (!s) return null;
    const entete = JSON.parse(new TextDecoder().decode(deB64u(h))), infos = JSON.parse(new TextDecoder().decode(deB64u(c)));
    if (!clesFirebase || clesFirebase.fin < Date.now()) {
        const r = await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
        clesFirebase = { cles: (await r.json()).keys || [], fin: Date.now() + 3600000 };
    }
    const jwk = clesFirebase.cles.find(k => k.kid === entete.kid);
    if (!jwk || entete.alg !== "RS256") return null;
    const cle = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const bon = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", cle, deB64u(s), texteVersOctets(h + "." + c));
    const maintenant = Date.now() / 1000;
    if (!bon || infos.aud !== PROJET || infos.iss !== "https://securetoken.google.com/" + PROJET || infos.exp < maintenant || !infos.sub) return null;
    return { uid: infos.sub, boitier: infos.firebase?.sign_in_provider === "anonymous" };
}

// Clés VAPID : créées une seule fois par le Worker et gardées dans Firestore (systeme/vapid, illisible par le site)
let vapid = null;
async function clesVapid(env) {
    if (vapid) return vapid;
    let d = await lireDoc(env, "systeme/vapid");
    if (!d?.prive) {
        const paire = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
        d = { prive: JSON.stringify(await crypto.subtle.exportKey("jwk", paire.privateKey)), public: b64u(await crypto.subtle.exportKey("raw", paire.publicKey)) };
        await ecrireDoc(env, "systeme/vapid", d);
    }
    vapid = { public: d.public, prive: await crypto.subtle.importKey("jwk", JSON.parse(d.prive), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) };
    return vapid;
}

// Chiffrement du message pour le téléphone (norme aes128gcm)
async function hkdf(sel, ikm, info, taille) {
    const cle = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sel, info }, cle, taille * 8));
}
async function chiffrer(appareil, message) {
    const publicTel = deB64u(appareil.p256dh), secret = deB64u(appareil.auth);
    const paire = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    const publicServeur = new Uint8Array(await crypto.subtle.exportKey("raw", paire.publicKey));
    const cleTel = await crypto.subtle.importKey("raw", publicTel, { name: "ECDH", namedCurve: "P-256" }, false, []);
    const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: cleTel }, paire.privateKey, 256));
    const ikm = await hkdf(secret, partage, coller(texteVersOctets("WebPush: info\0"), publicTel, publicServeur), 32);
    const sel = crypto.getRandomValues(new Uint8Array(16));
    const cek = await hkdf(sel, ikm, texteVersOctets("Content-Encoding: aes128gcm\0"), 16);
    const nonce = await hkdf(sel, ikm, texteVersOctets("Content-Encoding: nonce\0"), 12);
    const cle = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
    const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, cle, coller(texteVersOctets(message), new Uint8Array([2]))));
    return coller(sel, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), publicServeur, chiffre);
}

// Envoie un message à tous les appareils d'une personne ; les appareils abandonnés sont oubliés
async function envoyerA(env, uid, message) {
    const appareils = await lireCollection(env, `notifs/${uid}/appareils`);
    const { public: clePublique, prive } = await clesVapid(env);
    const texte = JSON.stringify(message).slice(0, 3000);
    let n = 0;
    await Promise.all(appareils.map(async (a) => {
        try {
            const origine = new URL(a.endpoint).origin;
            const corps = b64u(texteVersOctets(JSON.stringify({ typ: "JWT", alg: "ES256" }))) + "." + b64u(texteVersOctets(JSON.stringify({ aud: origine, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })));
            const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, prive, texteVersOctets(corps));
            const r = await fetch(a.endpoint, {
                method: "POST", body: await chiffrer(a, texte),
                headers: { Authorization: `vapid t=${corps}.${b64u(signature)}, k=${clePublique}`, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "normal" }
            });
            if (r.status === 404 || r.status === 410) await supprimerDoc(env, `notifs/${uid}/appareils/${a.id}`);
            else if (r.ok) n++;
            else console.warn("push", r.status, await r.text());
        } catch (e) { console.warn("push", e.message); }
    }));
    return n;
}

// Les documents partagés dont un membre peut prévenir les autres
const PARTAGES = /^(listes|missions|vehicules|stocks|carnets|menus|meubles|abonnements|foyers|programmes)\/[A-Za-z0-9_-]{1,60}$/;
const court = (s, n) => String(s || "").slice(0, n);

async function notifs(request, env, chemin) {
    const cors = { ...enTetesCors(request), "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!cors["Access-Control-Allow-Origin"]) return json({ erreur: "origine" }, 403, cors);
    try {
        if (chemin === "/notifs/cle") return json({ cle: (await clesVapid(env)).public }, 200, cors);
        const qu = await qui(request);
        // les comptes anonymes sont ceux des boîtiers GPS : ils passent par /boitier/km
        if (!qu || qu.boitier) return json({ erreur: "connexion" }, 401, cors);
        const uid = qu.uid;
        const d = await request.json().catch(() => ({}));
        const message = { titre: court(d.titre, 80) || "Maison", texte: court(d.texte, 300), url: court(d.url, 200) || "#/", tag: court(d.tag, 80) || undefined };
        if (chemin === "/notifs/test") return json({ envoyes: await envoyerA(env, uid, { titre: "Notifications activées", texte: "Tu seras prévenu ici. 🔔", url: "#/" }) }, 200, cors);
        if (chemin === "/notifs/envoyer") {
            if (!PARTAGES.test(d.chemin || "")) return json({ erreur: "chemin" }, 400, cors);
            const partage = await lireDoc(env, d.chemin);
            const membres = partage?.memberIds || [];
            if (!membres.includes(uid)) return json({ erreur: "membre" }, 403, cors);
            const pour = (Array.isArray(d.pour) ? d.pour.filter(u => membres.includes(u)) : membres).filter(u => u !== uid);
            let n = 0; for (const u of pour) n += await envoyerA(env, u, message);
            return json({ envoyes: n }, 200, cors);
        }
        if (chemin === "/garage/verifier") {
            const v = court(d.vehicule, 60);
            const vehicule = /^[A-Za-z0-9_-]+$/.test(v) ? await lireDoc(env, "vehicules/" + v) : null;
            if (!vehicule?.memberIds?.includes(uid)) return json({ erreur: "membre" }, 403, cors);
            return json({ envoyes: await verifierVehicule(env, v, vehicule) }, 200, cors);
        }
        return json({ erreur: "inconnu" }, 404, cors);
    } catch (e) { console.error(e); return json({ erreur: e.message }, 500, cors); }
}

// Boîtier GPS du garage, après un envoi de km (pas de navigateur, donc pas d'Origin)
async function boitierKm(request, env) {
    try {
        if (request.method !== "POST") return json({ erreur: "methode" }, 405);
        const qu = await qui(request);
        if (!qu?.boitier) return json({ erreur: "connexion" }, 401);
        const d = await request.json().catch(() => ({}));
        const v = court(d.vehicule, 60);
        const vehicule = /^[A-Za-z0-9_-]+$/.test(v) ? await lireDoc(env, "vehicules/" + v) : null;
        if (!vehicule?.memberIds?.includes(qu.uid)) return json({ erreur: "membre" }, 403);
        return json({ envoyes: await verifierVehicule(env, v, vehicule) }, 200);
    } catch (e) { console.error(e); return json({ erreur: e.message }, 500); }
}

// GARAGE : paliers de 100 km avant l'échéance, rappels à date, puis une fois par jour une fois dépassée
const ALERTE_KM = 1000;
const kmTexte = (n) => n.toLocaleString("fr-FR") + " km";
const jourParis = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);
function plusMois(s, n) {
    const d = new Date(s + "T00:00:00Z"); if (isNaN(d)) return null;
    const jour = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
    d.setUTCDate(Math.min(jour, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
    return d;
}
const dateTexte = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

async function verifierVehicule(env, vid, vehicule) {
    vehicule = vehicule || await lireDoc(env, "vehicules/" + vid);
    if (!vehicule?.memberIds?.length) return 0;
    const fiche = await lireDoc(env, `vehicules/${vid}/donnees/fiche`) || {};
    const entretiens = await lireCollection(env, `vehicules/${vid}/entretiens`);
    const sauve = await lireDoc(env, "systeme/garage-" + vid);
    const etat = sauve?.etat ? JSON.parse(sauve.etat) : {};
    const avant = JSON.stringify(etat), aujourdhui = jourParis(), lignes = [];
    for (const e of entretiens) {
        if (e.dernierKm == null && !e.derniereDate) continue;
        // l'entretien refait (nouveau dernier km ou nouvelle date) : on repart de zéro
        const cle = `${e.dernierKm}|${e.derniereDate}`;
        const st = etat[e.id]?.cle === cle ? etat[e.id] : (etat[e.id] = { cle });
        const morceaux = [];
        let depasse = false;
        if (e.intervalleKm && e.dernierKm != null && fiche.km != null) {
            const reste = e.dernierKm + e.intervalleKm - fiche.km;
            if (reste <= 0) { depasse = true; morceaux.push(`dépassé de ${kmTexte(-reste)}`); }
            else if (reste <= ALERTE_KM) {
                const palier = Math.ceil(reste / 100);
                if (st.palier == null || palier < st.palier) { st.palier = palier; morceaux.push(`dans ${kmTexte(reste)}`); }
            }
        }
        if (e.intervalleMois && e.derniereDate) {
            const echeance = plusMois(e.derniereDate, e.intervalleMois);
            const jours = echeance ? Math.round((echeance - new Date(aujourdhui + "T00:00:00Z")) / 864e5) : null;
            if (jours != null && jours < 0) { depasse = true; morceaux.push(`date dépassée (${dateTexte(echeance)})`); }
            else if (jours != null && jours <= 7 && !st.semaine) { st.semaine = st.mois = true; morceaux.push(jours === 0 ? "aujourd'hui" : `dans ${jours} jour${jours > 1 ? "s" : ""} (${dateTexte(echeance)})`); }
            else if (jours != null && jours <= 30 && !st.mois) { st.mois = true; morceaux.push(`dans ${jours} jours (${dateTexte(echeance)})`); }
        }
        // une fois dépassé : un rappel par jour au plus
        if (depasse) { if (st.depasseLe === aujourdhui) continue; st.depasseLe = aujourdhui; }
        if (morceaux.length) lignes.push(`${e.nom} : ${morceaux.join(" · ")} ${depasse ? "⚠️" : "🔧"}`);
    }
    for (const id of Object.keys(etat)) if (!entretiens.some(e => e.id === id)) delete etat[id];
    if (JSON.stringify(etat) !== avant) await ecrireDoc(env, "systeme/garage-" + vid, { etat: JSON.stringify(etat), modifieLe: Date.now() });
    if (!lignes.length) return 0;
    const message = { titre: `${vehicule.name || "Garage"}${fiche.km != null ? ` · ${kmTexte(fiche.km)}` : ""}`, texte: lignes.join("\n"), url: "#/garage", tag: "garage-" + vid };
    let n = 0; for (const u of vehicule.memberIds) n += await envoyerA(env, u, message);
    return n;
}

// tous les véhicules, chaque jour
async function rappelsDuJour(env) {
    for (const v of await lireCollection(env, "vehicules")) {
        try { await verifierVehicule(env, v.id, v); } catch (e) { console.error("garage", v.id, e.message); }
    }
}

export default {
    async fetch(request, env) {
        const chemin = new URL(request.url).pathname;
        if (chemin === "/lieux") return lieux(request);
        if (chemin === "/boitier/km") return boitierKm(request, env);
        if (chemin.startsWith("/notifs/") || chemin.startsWith("/garage/")) return notifs(request, env, chemin);
        const p = new URL(request.url).searchParams;
        const debut = new Date(p.get("debut") || "");
        if (isNaN(debut)) return new Response("Il manque la date du rappel (debut).", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        const titre = (p.get("titre") || "Rappel").slice(0, 200);
        const description = (p.get("description") || "").slice(0, 1500);
        const duree = Math.min(Math.max(parseInt(p.get("duree") || "30", 10) || 30, 5), 1440);
        const fin = new Date(debut.getTime() + duree * 60000);
        const ics = [
            "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Maison//Rappels//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
            "BEGIN:VEVENT",
            `UID:${crypto.randomUUID()}@maison`,
            `DTSTAMP:${utc(new Date())}`,
            `DTSTART:${utc(debut)}`,
            `DTEND:${utc(fin)}`,
            plier(`SUMMARY:${echapper(titre)}`),
            plier(`DESCRIPTION:${echapper(description)}`),
            "BEGIN:VALARM", "ACTION:DISPLAY", plier(`DESCRIPTION:${echapper(titre)}`), "TRIGGER;VALUE=DURATION:PT0S", "END:VALARM",
            "END:VEVENT", "END:VCALENDAR", ""
        ].join("\r\n");
        return new Response(ics, {
            headers: {
                "Content-Type": "text/calendar; charset=utf-8",
                "Content-Disposition": 'attachment; filename="rappel.ics"',
                "Cache-Control": "no-store"
            }
        });
    },
    // tâche programmée (Cron) : rappels du garage
    async scheduled(evenement, env, ctx) {
        ctx.waitUntil(rappelsDuJour(env));
    }
};
