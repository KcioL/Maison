// Au lancement du site, quelle que soit l'appli ouverte : recherche en arrière-plan des lieux
// (boulangeries, salles de sport…) autour de la maison de chaque groupe de missions.
import { db } from "../commun/firebase.js";
import { ecouterMesPartages } from "../commun/partage.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { prechargerTout } from "./lieux.js";

const CLE = "missions-prechargement-2";
const JOUR = 24 * 3600 * 1000, HEURE = 3600 * 1000;
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE) || "{}"); } catch { return {}; } };
const noter = (k, fini) => { try { const v = lire(); v[k] = { le: Date.now(), fini: !!fini }; localStorage.setItem(CLE, JSON.stringify(v)); } catch { } };

let arret = null, enCours = false;

export function demarrer() {
    arreter();
    // on laisse le site s'afficher avant de lancer quoi que ce soit
    const minuteur = setTimeout(() => {
        let fait = false;
        arret = ecouterMesPartages("missions", async (groupes) => {
            if (fait || enCours || !groupes.length) return;
            fait = true;
            enCours = true;
            try {
                const vus = new Set();
                for (const g of groupes) {
                    const snap = await getDoc(doc(db, "missions", g.id, "reglages", "maison")).catch(() => null);
                    const m = snap?.exists() ? snap.data() : null;
                    if (!m) continue;
                    const k = `${m.lat.toFixed(4)},${m.lng.toFixed(4)},${m.rayon || 8}`;
                    // fini : une fois par jour suffit ; interrompu (serveur saturé) : on réessaie une heure plus tard
                    const v = lire()[k];
                    if (vus.has(k) || (v && Date.now() - v.le < (v.fini ? JOUR : HEURE))) continue;
                    vus.add(k);
                    const fini = await prechargerTout({ lat: m.lat, lng: m.lng, rayon: m.rayon });
                    noter(k, fini);
                }
            } catch (e) { console.warn("Préchargement des lieux", e); }
            enCours = false;
            arret?.(); arret = null;
        }, () => { });
    }, 4000);
    arret = () => clearTimeout(minuteur);
}

export function arreter() { arret?.(); arret = null; }
