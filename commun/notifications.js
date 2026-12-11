// NOTIFICATIONS sur le téléphone (Web Push, envoyées par le Worker Cloudflare)
import { db } from "./firebase.js";
import { compte } from "./compte.js";
import { doc, setDoc, deleteDoc } from "./firestore.js";
import { SERVICE_RAPPELS } from "./rappel.js";

const SERVICE = SERVICE_RAPPELS.replace(/\/+$/, "");
export const estIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const installe = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const possible = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

let enregistrement = null, erreurTravailleur = "";
function travailleur() {
    if (!possible()) return Promise.resolve(null);
    if (!enregistrement) enregistrement = navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready)
        .catch(e => { console.warn("Notifications", e); erreurTravailleur = e.message || e.name; enregistrement = null; return null; });
    return enregistrement;
}
// chaque étape dit ce qui a échoué (affiché à l'écran, pour comprendre sur le téléphone)
async function etape(nom, fn) {
    try { return await fn(); }
    catch (e) { throw new Error(`${nom} : ${e.message || e.name || e}`); }
}

// identifiant stable d'un abonnement (pour ne pas l'enregistrer deux fois)
async function idAppareil(endpoint) {
    const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
    return [...new Uint8Array(h)].slice(0, 12).map(o => o.toString(16).padStart(2, "0")).join("");
}
const nomAppareil = () => (estIOS() ? "iPhone / iPad" : /Android/.test(navigator.userAgent) ? "Android" : "Ordinateur") + (installe() ? "" : " (navigateur)");
const versB64u = (b) => b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "";
const deB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), c => c.charCodeAt(0));

async function garder(abo) {
    await setDoc(doc(db, "notifs", compte.uid, "appareils", await idAppareil(abo.endpoint)), {
        endpoint: abo.endpoint, p256dh: versB64u(abo.getKey("p256dh")), auth: versB64u(abo.getKey("auth")),
        appareil: nomAppareil(), creeLe: Date.now()
    });
}

// état sur cet appareil : "impossible", "installer" (iPhone hors écran d'accueil), "refuse", "actif", "inactif"
export async function etat() {
    if (estIOS() && !installe()) return "installer";
    if (!possible()) return "impossible";
    if (Notification.permission === "denied") return "refuse";
    const sw = await travailleur();
    const abo = await sw?.pushManager.getSubscription();
    return abo && Notification.permission === "granted" ? "actif" : "inactif";
}

// à appeler depuis un toucher (exigé par l'iPhone)
export async function activer() {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return false;
    const sw = await travailleur();
    if (!sw) throw new Error("service du site : " + (erreurTravailleur || "indisponible"));
    let abo = await etape("abonnement existant", () => sw.pushManager.getSubscription());
    if (!abo) {
        const cle = await etape("clé du serveur", async () => {
            const r = await fetch(SERVICE + "/notifs/cle");
            const d = await r.json().catch(() => ({}));
            if (!r.ok || !d.cle) throw new Error(d.erreur || "réponse " + r.status);
            return d.cle;
        });
        abo = await etape("abonnement", () => sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64u(cle) }));
    }
    await etape("enregistrement", () => garder(abo));
    return true;
}

export async function desactiver() {
    const sw = await travailleur();
    const abo = await sw?.pushManager.getSubscription();
    if (!abo) return;
    await deleteDoc(doc(db, "notifs", compte.uid, "appareils", await idAppareil(abo.endpoint))).catch(() => { });
    await abo.unsubscribe();
}

async function appeler(chemin, corps) {
    if (!compte.user) return null;
    const jeton = await compte.user.getIdToken();
    const r = await fetch(SERVICE + chemin, {
        method: "POST", keepalive: true,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + jeton },
        body: JSON.stringify(corps)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erreur || "réponse " + r.status);
    return d;
}
export const tester = () => appeler("/notifs/test", {});

// prévient les autres membres d'un élément partagé (jamais soi-même) ; « pour » limite à certains membres
export function prevenir({ chemin, pour, titre, texte, url, tag }) {
    return appeler("/notifs/envoyer", { chemin, pour, titre, texte, url, tag }).catch(e => console.warn("Notification non envoyée", e.message));
}
// le garage vérifie les échéances après un nouveau kilométrage
export function verifierGarage(vehicule) {
    return appeler("/garage/verifier", { vehicule }).catch(e => console.warn("Rappels du garage", e.message));
}

// Regroupe plusieurs changements rapprochés en une seule notification (envoyée après un temps calme,
// ou quand on quitte la page)
const enAttente = new Map();
export function regrouper(cle, ajouter, envoyer, delai = 60000) {
    const g = enAttente.get(cle) || { donnees: {}, minuteur: null };
    ajouter(g.donnees);
    clearTimeout(g.minuteur);
    g.envoyer = () => { enAttente.delete(cle); clearTimeout(g.minuteur); envoyer(g.donnees); };
    g.minuteur = setTimeout(g.envoyer, delai);
    enAttente.set(cle, g);
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") [...enAttente.values()].forEach(g => g.envoyer()); });

// au lancement : l'abonnement de cet appareil est remis à jour (il peut changer)
export async function demarrer() {
    if (!possible() || Notification.permission !== "granted" || !compte.uid) return;
    try {
        const sw = await travailleur();
        const abo = await sw?.pushManager.getSubscription();
        if (abo) await garder(abo);
    } catch (e) { console.warn("Notifications", e); }
}
// la notification touchée demande d'aller à une page
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => { if (e.data?.aller) location.href = e.data.aller; });
