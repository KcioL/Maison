// MISSIONS : des missions de la vie de tous les jours, sur la vraie carte, avec de l'argent fictif à dépenser en vraies récompenses
import { db } from "../commun/firebase.js";
import { compte, nomDe } from "../commun/compte.js";
import { selecteurPartage, ecouterAvecReessai } from "../commun/selecteur.js";
import { esc, toast, ouvrirFeuille, confirmer } from "../commun/ui.js";
import {
    collection, doc, onSnapshot, addDoc, setDoc, updateDoc, deleteDoc, getDocs, writeBatch, query, orderBy, increment
} from "../commun/firestore.js";
import { TYPES, typeParId, deviner, distance, texteDistance, chercherProches, chercherAdresse, adresseDuPoint, liensItineraire } from "./lieux.js";
import { pluriel, RAYON_DEFAUT, surMiseAJour } from "./lieux.js";
import { prevenir } from "../commun/notifications.js";
import { creerCarte, epingle } from "./carte.js";
import { vuAvant, surNouveautes } from "../commun/nouveautes.js";

let racine, outils, zone, sel;
const S = {
    gid: null, vue: "carte", ouvert: null,
    missions: [], joueurs: {}, profils: {}, boutique: [], bons: [], maison: null,
    charges: { missions: false, maison: false },
    arrets: [], form: null, carte: null,
    points: [], lieuxFiche: []   // lieux affichés (carte et fiche) pour « Y aller »
};

const refPartie = (g = S.gid) => doc(db, "missions", g);
const refMissions = (g = S.gid) => collection(refPartie(g), "liste");
const refMission = (id) => doc(refMissions(), id);
const refJoueur = (uid) => doc(refPartie(), "joueurs", uid);
const refBoutique = (g = S.gid) => collection(refPartie(g), "boutique");
const refBons = (g = S.gid) => collection(refPartie(g), "bons");
const refMaison = (g = S.gid) => doc(refPartie(g), "reglages", "maison");
const SOUS_COLLECTIONS = ["liste", "joueurs", "profils", "boutique", "bons", "reglages"];
const refProfil = (uid) => doc(refPartie(), "profils", uid);

// argent et niveaux
const argent = (n) => `${Math.round(n || 0).toLocaleString("fr-FR")} $`;
const TITRES = ["Débutant", "Coursier", "Livreur express", "Agent de terrain", "As du quartier", "Légende de la maison"];
const seuil = (n) => 50 * n * (n - 1);           // xp pour atteindre le niveau n : 0, 100, 300, 600, 1000…
function niveauDe(xp = 0) {
    let n = 1;
    while (seuil(n + 1) <= xp) n++;
    const titre = TITRES[Math.min(n, TITRES.length) - 1] + (n > TITRES.length ? ` ${"★".repeat(Math.min(n - TITRES.length, 5))}` : "");
    return { n, titre, depuis: xp - seuil(n), pour: seuil(n + 1) - seuil(n) };
}
const joueur = (uid) => ({ argent: 0, xp: 0, faites: 0, ...(S.joueurs[uid] || {}) });

const partie = () => sel?.courant() || null;
const membres = () => partie()?.memberIds || [];
// le profil de la partie (nom et photo) passe avant le prénom du compte
const nom = (uid) => S.profils[uid]?.nom || (uid === compte.uid ? (compte.nom || "Moi") : nomDe(uid, partie()?.members?.[uid], () => rendre()));
function avatar(uid, classe = "") {
    const p = S.profils[uid];
    return p?.photo ? `<img class="ms-avatar ${classe}" src="${esc(p.photo)}" alt="">`
        : `<span class="ms-avatar ${classe}" aria-hidden="true">${esc((nom(uid) || "?").charAt(0).toUpperCase())}</span>`;
}
const autres = () => membres().filter(u => u !== compte.uid);
const emojiDe = (m) => typeParId(m.lieu?.type)?.emoji || deviner(m.titre)?.emoji || (m.lieu ? "📍" : "⭐");
const dateCourte = (t) => t ? new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "";
// mission donnée par l'autre depuis ma dernière visite, et pas encore ouverte
const ouvertes = new Set();
const estNouvelle = (m) => m.statut === "active" && m.de !== compte.uid && !ouvertes.has(m.id) && (m.creeLe || 0) > vuAvant("missions", S.gid);
const SUGGESTIONS = ["Faire les courses", "Acheter du pain", "Lui apporter un café", "Récupérer le pressing", "Passer à la pharmacie", "Poster un colis", "Faire le plein", "Acheter des fleurs"];
const EMOJIS_RECOMPENSE = ["🎁", "💆", "🍽️", "🎬", "🍕", "🛁", "😴", "🧽", "🍰", "💋", "🎮", "☕"];

// Rendu
function rendre() {
    if (!zone) return;
    const entete = `<header><h1 class="titre-logo"><img src="commun/logos/missions-192.png" alt="" width="48" height="48"> Missions</h1></header>`;
    if (!sel.charge()) { zone.innerHTML = entete + `<p class="ms-vide chargement">Chargement…</p>`; return; }
    if (!partie()) {
        outils.titre("Missions · Maison");
        zone.innerHTML = entete + `<div class="widget ms-vide-carte">
            <p class="ms-grand">Des missions pour la vraie vie</p>
            <p class="muet">Donne des missions à l'autre (« acheter du pain », « faire les courses »…) : le point se place tout seul sur le magasin le plus proche de la maison.
            Chaque mission réussie rapporte de l'argent fictif, à dépenser en vraies récompenses.</p>
            <button type="button" class="ms-bouton principal" data-action="creer">Commencer</button>
            <p class="muet petit">Tu pourras ensuite la partager avec ton ou ta partenaire.</p></div>`;
        return;
    }
    // le formulaire en cours ne se redessine pas à chaque changement de la base
    if (S.vue === "nouvelle" && zone.querySelector(".ms-form-mission")) return;
    if (S.vue === "mission") return rendreMission(entete);
    if (S.vue === "nouvelle") return rendreNouvelle(entete);
    outils.titre(`${partie().name} · Missions`);
    const onglets = [["", "🗺️ Carte"], ["liste", "📋 Missions"], ["boutique", "🎁 Boutique"]];
    const actif = S.vue === "carte" ? "" : S.vue;
    zone.innerHTML = entete + sel.barre() + scores() + `
        <nav class="ms-onglets" aria-label="Sections">${onglets.map(([c, t]) => `<a class="ms-onglet ${c === actif ? "actif" : ""}" href="${outils.lien(c)}">${t}</a>`).join("")}</nav>
        ${S.vue === "liste" ? pageListe() : S.vue === "boutique" ? pageBoutique() : pageCarte()}`;
    sel.brancher(zone);
    if (S.vue === "carte" && S.maison) placerCarte();
    if (S.vue === "carte" && !S.maison && S.charges.maison) brancherMaison(zone.querySelector(".ms-maison-form"));
}

function scores() {
    const liste = [compte.uid, ...autres()];
    return `<section class="ms-scores">${liste.map(u => {
        const j = joueur(u), nv = niveauDe(j.xp);
        const sansProfil = u === compte.uid && !S.profils[u];
        return `<button type="button" class="widget ms-score ${u === compte.uid ? "moi" : ""}" data-profil="${esc(u)}" title="Modifier le profil">
            <div class="ms-score-haut">${avatar(u)}
                <div><b>${esc(nom(u))}${u === compte.uid ? ` <small class="muet">(toi)</small>` : ""}</b><span class="muet petit">Niv. ${nv.n} · ${esc(nv.titre)}</span></div>
                <span class="ms-argent">${argent(j.argent)}</span></div>
            <div class="ms-jauge" title="${nv.depuis} / ${nv.pour} XP"><span style="width:${Math.min(100, Math.round(nv.depuis / nv.pour * 100))}%"></span></div>
            ${sansProfil ? `<span class="ms-profil-invite">📷 Touche pour mettre ta photo et ton nom</span>` : ""}
        </button>`;
    }).join("")}</section>`;
}

function carteMission(m, { court = false } = {}) {
    const pourMoi = m.pour === compte.uid;
    const t = typeParId(typeMission(m));
    const d = m.lieu && S.maison ? texteDistance(distance(S.maison, m.lieu)) : "";
    const ou = m.lieu?.choisi ? `⭐ ${esc(m.lieu.nom)}${d ? ` · ${d}` : ""} · ou ailleurs` : t ? `📍 ${esc(pluriel(t.nom))} les plus proches · au choix` : m.lieu ? `📍 ${esc(m.lieu.nom)}${d ? ` · ${d}` : ""}` : "";
    return `<a class="ms-mission ${m.statut}" href="${outils.lien(`m/${m.id}`)}">
        <span class="ms-mission-emoji" aria-hidden="true">${emojiDe(m)}</span>
        <span class="ms-mission-txt">
            ${estNouvelle(m) ? `<span class="ms-nouvelle">Nouvelle</span>` : ""}
            <b>${esc(m.titre)}</b>
            <span class="ms-mission-qui">${m.statut === "faite" ? `✅ Réussie par ${esc(pourMoi ? "toi" : nom(m.pour))} · ${dateCourte(m.faiteLe)}`
                : pourMoi && m.de === compte.uid ? "🎯 Mission perso" : pourMoi ? `${avatar(m.de, "mini")} ${esc(nom(m.de))} appréciera ça 💗` : `Pour ${avatar(m.pour, "mini")} ${esc(nom(m.pour))}`}</span>
            ${!court && m.message ? `<span class="ms-mission-msg">${esc(m.message)}</span>` : ""}
            ${ou && m.statut === "active" ? `<span class="muet petit">${ou}</span>` : ""}
        </span>
        <span class="ms-mission-gain">+${argent(m.recompense)}</span>
    </a>`;
}

function pageCarte() {
    if (!S.charges.maison) return `<p class="ms-vide chargement">Chargement…</p>`;
    if (!S.maison) return `<section class="widget ms-bloc">
        <h2 class="widget-title">📍 D'abord, où est la maison ?</h2>
        <p class="muet petit">Les missions iront au magasin le plus proche de cette adresse. Elle reste privée, entre vous.</p>
        ${formMaison()}</section>`;
    const pourMoi = S.missions.filter(m => m.statut === "active" && m.pour === compte.uid);
    return `<div class="ms-carte-zone"><div id="ms-carte-place"></div>
            <button type="button" class="ms-carte-btn" data-action="maison" title="Changer l'adresse de la maison">🏠 Maison</button></div>
        <div class="ms-rayon-zone">${curseurRayon()}</div>
        <div class="ms-actions"><a class="ms-bouton principal" href="${outils.lien("nouvelle")}">+ Nouvelle mission</a></div>
        <section class="widget ms-section">
            <h2 class="ms-titre-section">Tes missions <span class="muet">${pourMoi.length || ""}</span></h2>
            ${pourMoi.length ? `<div class="ms-missions">${pourMoi.map(m => carteMission(m)).join("")}</div>`
                : `<p class="ms-vide">Aucune mission pour toi pour l'instant. 😌</p>`}
        </section>`;
}

function pageListe() {
    if (!S.charges.missions) return `<p class="ms-vide chargement">Chargement…</p>`;
    const actives = S.missions.filter(m => m.statut === "active");
    const pourMoi = actives.filter(m => m.pour === compte.uid);
    const donnees = actives.filter(m => m.de === compte.uid && m.pour !== compte.uid);
    const faites = S.missions.filter(m => m.statut === "faite").sort((a, b) => (b.faiteLe || 0) - (a.faiteLe || 0)).slice(0, 30);
    const bloc = (titre, l, vide) => `<section class="widget ms-section"><h2 class="ms-titre-section">${titre} <span class="muet">${l.length || ""}</span></h2>
        ${l.length ? `<div class="ms-missions">${l.map(m => carteMission(m)).join("")}</div>` : `<p class="ms-vide">${vide}</p>`}</section>`;
    return `<div class="ms-actions"><a class="ms-bouton principal" href="${outils.lien("nouvelle")}">+ Nouvelle mission</a></div>`
        + bloc("Pour toi", pourMoi, "Rien à faire. Profite !")
        + bloc("Que tu as données", donnees, "Tu n'as donné aucune mission en cours.")
        + bloc("Réussies", faites, "Aucune mission réussie pour l'instant.");
}

function pageBoutique() {
    const moi = joueur(compte.uid);
    const aGagner = S.boutique.filter(r => r.offertPar !== compte.uid);
    const mesOffres = S.boutique.filter(r => r.offertPar === compte.uid);
    const mesBons = S.bons.filter(b => b.acheteur === compte.uid && b.statut === "a_offrir");
    const aOffrir = S.bons.filter(b => b.offertPar === compte.uid && b.statut === "a_offrir");
    const historique = S.bons.filter(b => b.statut === "offert").sort((a, b) => (b.offertLe || 0) - (a.offertLe || 0)).slice(0, 20);
    const solo = !autres().length;
    return `
        ${aOffrir.length ? `<section class="widget ms-section"><h2 class="ms-titre-section">🎀 À offrir de ta part</h2><div class="ms-bons">
            ${aOffrir.map(b => `<div class="ms-bon a-offrir"><span class="ms-bon-emoji">${esc(b.emoji || "🎁")}</span>
                <span class="ms-bon-txt"><b>${esc(b.titre)}</b><span class="muet petit">Acheté par ${esc(nom(b.acheteur))} · ${dateCourte(b.creeLe)}</span></span>
                <button type="button" class="ms-bouton petit principal" data-offert="${esc(b.id)}">C'est fait ✓</button></div>`).join("")}
        </div></section>` : ""}
        <section class="widget ms-section"><h2 class="ms-titre-section">🛍️ Récompenses à gagner <span class="muet petit">Tu as ${argent(moi.argent)}</span></h2>
            ${aGagner.length ? `<div class="ms-boutique">${aGagner.map(r => {
                const manque = r.prix - moi.argent;
                return `<div class="ms-article"><span class="ms-article-emoji">${esc(r.emoji || "🎁")}</span>
                    <b>${esc(r.titre)}</b><span class="muet petit">offert par ${esc(nom(r.offertPar))}</span>
                    <button type="button" class="ms-bouton petit ${manque > 0 ? "" : "principal"}" data-acheter="${esc(r.id)}" ${manque > 0 ? "disabled" : ""}>
                        ${manque > 0 ? `Encore ${argent(manque)}` : `Acheter · ${argent(r.prix)}`}</button></div>`;
            }).join("")}</div>`
            : `<p class="ms-vide">${solo ? "Partage les missions avec ton ou ta partenaire : ses récompenses apparaîtront ici." : `${esc(nom(autres()[0]))} n'a encore proposé aucune récompense.`}</p>`}
        </section>
        ${mesBons.length ? `<section class="widget ms-section"><h2 class="ms-titre-section">🎟️ Tes bons</h2><div class="ms-bons">
            ${mesBons.map(b => `<div class="ms-bon"><span class="ms-bon-emoji">${esc(b.emoji || "🎁")}</span>
                <span class="ms-bon-txt"><b>${esc(b.titre)}</b><span class="muet petit">${esc(nom(b.offertPar))} te le doit · acheté le ${dateCourte(b.creeLe)}</span></span></div>`).join("")}
        </div></section>` : ""}
        <section class="widget ms-section"><h2 class="ms-titre-section">💝 Ce que tu proposes</h2>
            <p class="muet petit">Ce que l'autre peut s'offrir avec l'argent gagné en faisant tes missions.</p>
            ${mesOffres.length ? `<div class="ms-boutique">${mesOffres.map(r => `<button type="button" class="ms-article mien" data-modifier-recompense="${esc(r.id)}">
                <span class="ms-article-emoji">${esc(r.emoji || "🎁")}</span><b>${esc(r.titre)}</b><span class="ms-prix">${argent(r.prix)}</span><span class="muet petit">Modifier</span></button>`).join("")}</div>` : ""}
            <div class="ms-actions"><button type="button" class="ms-bouton" data-action="recompense">+ Proposer une récompense</button></div>
        </section>
        ${historique.length ? `<section class="widget ms-section"><h2 class="ms-titre-section">Déjà offert</h2><ul class="ms-historique">
            ${historique.map(b => `<li>${esc(b.emoji || "🎁")} <b>${esc(b.titre)}</b> <span class="muet petit">pour ${esc(b.acheteur === compte.uid ? "toi" : nom(b.acheteur))} · ${dateCourte(b.offertLe)}</span></li>`).join("")}
        </ul></section>` : ""}`;
}

function rendreMission(entete) {
    const m = S.missions.find(x => x.id === S.ouvert);
    if (!m) {
        zone.innerHTML = entete + `<p class="ms-vide">${S.charges.missions ? `Cette mission n'existe plus. <a href="${outils.lien("")}">Retour</a>` : "Chargement…"}</p>`;
        return;
    }
    outils.titre(`${m.titre} · Missions`);
    const pourMoi = m.pour === compte.uid, deMoi = m.de === compte.uid;
    const lieux = m.statut === "active" ? lieuxMission(m) : [];
    S.lieuxFiche = lieux;
    zone.innerHTML = entete + `
        <a class="ms-retour" href="${outils.lien("")}">‹ Missions</a>
        <article class="ms-fiche">
            ${lieux.length || attenteLieux(m) ? `<div class="ms-carte-zone fiche"><div id="ms-carte-place"></div></div>` : ""}
            <section class="widget ms-fiche-carte ${m.statut}">
                ${m.statut === "faite" ? `<span class="ms-etiquette faite">✅ Mission réussie · ${dateCourte(m.faiteLe)}</span>` : `<span class="ms-etiquette">Mission en cours</span>`}
                <h2 class="ms-fiche-titre"><span aria-hidden="true">${emojiDe(m)}</span> ${esc(m.titre)}</h2>
                <p class="ms-mission-qui">${pourMoi && deMoi ? "🎯 Mission perso" : pourMoi ? `${avatar(m.de, "mini")} ${esc(nom(m.de))} appréciera ça 💗` : `De toi, pour ${avatar(m.pour, "mini")} ${esc(nom(m.pour))}`}</p>
                ${m.message ? `<p class="ms-fiche-msg">« ${esc(m.message)} »</p>` : ""}
                ${listeLieux(m, lieux)}
                <p class="ms-gain">Récompense : <b>+${argent(m.recompense)}</b> <span class="muet petit">et +${m.recompense} XP</span></p>
                <div class="ms-fiche-actions">
                    ${pourMoi && m.statut === "active" ? `<button type="button" class="ms-bouton principal" data-action="accomplir">✅ Mission accomplie</button>` : ""}
                </div>
                ${deMoi ? `<button type="button" class="ms-lien danger" data-action="supprimer-mission">${m.statut === "active" ? "Annuler la mission" : "Supprimer de l'historique"}</button>` : ""}
            </section>
        </article>`;
    if (lieux.length || attenteLieux(m)) placerCarte();
}

// Lieux d'une mission : les 5 commerces du bon type les plus proches de la maison (les autres du rayon
// sur demande) ; c'est celui qui fait la mission qui choisit où aller. Un point placé à la main reste seul.
const proches = {};
const PREMIERS = 5, MAX_LIEUX = 30;
const tousLieux = new Set();   // missions dont on montre tous les lieux du rayon
const rayon = () => S.maison?.rayon || RAYON_DEFAUT;
// curseur du rayon de recherche (gardé avec l'adresse de la maison, pour vous deux)
const curseurRayon = () => `<div class="ms-rayon">
    <label for="ms-rayon">📏 Chercher les lieux à moins de</label>
    <input type="range" id="ms-rayon" min="2" max="50" step="1" value="${rayon()}">
    <b class="ms-rayon-val">${rayon()} km</b></div>`;
async function changerRayon(km) {
    if (!S.maison || km === rayon()) return;
    S.maison = { ...S.maison, rayon: km };
    if (S.carte) S.carte.cle = "";
    if (S.vue === "nouvelle" && S.form) chercherLieu(); else rendre();
    try { await setDoc(refMaison(), { rayon: km, modifieLe: Date.now(), modifiePar: compte.uid }, { merge: true }); }
    catch (e) { console.error(e); toast("Le rayon n'a pas pu être enregistré. Réessaie."); }
}
const typeMission = (m) => m.lieu ? m.lieu.type : deviner(m.titre)?.id || null;
function prochesDe(typeId) {
    const t = typeParId(typeId);
    if (!t || !S.maison) return null;
    const k = `${typeId}|${S.maison.lat},${S.maison.lng}|${rayon()}`;
    if (proches[k]) return proches[k];
    const e = proches[k] = { etat: "recherche", liste: [] };
    chercherProches(t, S.maison, MAX_LIEUX)
        .then(l => { e.liste = l; e.etat = ""; })
        .catch(() => { e.etat = "erreur"; })
        .finally(() => { if (S.carte) S.carte.cle = ""; apresChangement(); });
    return e;
}
// même endroit (un lieu peut être noté deux fois à quelques mètres)
const memeLieu = (a, b) => !!a && !!b && distance(a, b) < 40;
// les autres lieux du rayon, sans le lieu conseillé
function autresLieux(m) {
    const choisi = m.lieu?.choisi ? m.lieu : null;
    return (prochesDe(typeMission(m))?.liste || []).filter(l => !memeLieu(l, choisi));
}
function lieuxMission(m) {
    const autres = autresLieux(m), voir = tousLieux.has(m.id) ? autres : autres.slice(0, PREMIERS);
    if (m.lieu?.choisi) return [m.lieu, ...voir];
    if (voir.length) return voir;
    return m.lieu ? [m.lieu] : [];
}
const attenteLieux = (m) => m.statut === "active" && prochesDe(typeMission(m))?.etat === "recherche";
function listeLieux(m, lieux) {
    if (m.statut !== "active") return m.lieu ? `<p class="muet petit">📍 ${esc(m.lieu.nom)}</p>` : "";
    const t = typeParId(typeMission(m)), p = prochesDe(typeMission(m));
    if (p?.etat === "recherche" && !lieux.length) return `<p class="muet petit">Recherche des ${esc(pluriel(t.nom))} les plus proches…</p>`;
    if (p?.etat === "erreur" && !lieux.length) return `<p class="muet petit">⚠️ La recherche des lieux n'a pas marché. <button type="button" class="ms-lien" data-action="relancer-lieux">Réessayer</button></p>`;
    if (!lieux.length) return t ? `<p class="muet petit">Aucun lieu de ce type trouvé près de la maison.</p>` : "";
    const choisi = !!m.lieu?.choisi, autres = autresLieux(m);
    const conseil = m.de === compte.uid ? "Ton conseil" : `Conseillé par ${esc(nom(m.de))}`;
    return `<div class="ms-lieux">
        <p class="ms-lieux-titre">${lieux.length > 1 ? `Choisis où aller <span class="muet petit">(touche un point sur la carte ou ci-dessous)</span>` : "Où aller"}</p>
        ${choisi && lieux.length > 1 ? `<p class="muet petit">${m.pour === compte.uid ? `${esc(nom(m.de))} conseille le premier, mais tu peux aller ailleurs.` : `${esc(nom(m.pour))} verra ton conseil en premier, mais peut aller ailleurs.`}</p>` : ""}
        ${lieux.map((l, i) => `<button type="button" class="ms-lieu-choix ${choisi && i === 0 ? "conseille" : ""}" data-lieu="${i}">
            <span class="ms-lieu-emoji">${typeParId(l.type)?.emoji || "📍"}</span>
            <span class="ms-lieu-txt">${choisi && i === 0 ? `<span class="ms-conseil">⭐ ${conseil}</span>` : ""}<b>${esc(l.nom)}</b><span class="muet petit">${esc(l.adresse || "")}${l.adresse && S.maison ? " · " : ""}${S.maison ? `${texteDistance(distance(S.maison, l))} de la maison` : ""}</span></span>
            <span class="ms-lieu-go">🧭 Y aller</span></button>`).join("")}
        ${autres.length > PREMIERS ? `<button type="button" class="ms-lien" data-action="plus-lieux">${tousLieux.has(m.id) ? "Voir moins" : `Voir les ${autres.length - PREMIERS} autres ${esc(pluriel(t?.nom || "lieu"))} à moins de ${rayon()} km`}</button>` : ""}
    </div>`;
}
function relancerLieux(m) {
    const k = `${typeMission(m)}|${S.maison?.lat},${S.maison?.lng}|${rayon()}`;
    delete proches[k]; rendre();
}

// choisir l'appli pour l'itinéraire
function ficheItineraire(lieu) {
    const f = ouvrirFeuille({ titre: "Y aller avec…" });
    f.corps.innerHTML = `<div class="ms-itineraire">
        <p class="muet petit"><b>${esc(lieu.nom)}</b>${lieu.adresse ? ` · ${esc(lieu.adresse)}` : ""}<br>L'itinéraire part de là où tu es.</p>
        ${liensItineraire(lieu).map(l => `<a class="ms-appli-gps" href="${esc(l.url)}" target="_blank" rel="noopener"><span>${l.emoji}</span> ${esc(l.nom)}</a>`).join("")}
    </div>`;
    f.corps.querySelectorAll("a").forEach(a => a.addEventListener("click", () => setTimeout(() => f.fermer(), 300)));
}

// Nouvelle mission
function nouveauFormulaire() {
    const pour = autres()[0] || compte.uid;
    S.form = { pour, titre: "", message: "", choixType: "auto", type: null, lieu: null, choisi: null, candidats: [], etat: "", recompense: 100, recompenseTouchee: false, attente: null, demande: 0 };
}
function rendreNouvelle(entete) {
    outils.titre("Nouvelle mission · Missions");
    if (!S.form) nouveauFormulaire();
    const f = S.form;
    const pourQui = [...autres(), compte.uid];
    zone.innerHTML = entete + `
        <a class="ms-retour" href="${outils.lien("")}">‹ Missions</a>
        <form class="widget ms-form-mission" autocomplete="off">
            <h2 class="widget-title">Nouvelle mission</h2>
            <label class="champ"><span>Pour qui ?</span><select name="pour">
                ${pourQui.map(u => `<option value="${esc(u)}" ${u === f.pour ? "selected" : ""}>${esc(u === compte.uid ? "Moi" : nom(u))}</option>`).join("")}</select></label>
            ${!autres().length ? `<p class="muet petit">Partage d'abord les missions (bouton 👥 Partager) pour en donner à quelqu'un.</p>` : ""}
            <label class="champ"><span>Mission</span><input name="titre" maxlength="80" required value="${esc(f.titre)}" placeholder="Ex. Acheter du pain"></label>
            <div class="ms-puces">${SUGGESTIONS.map(s => `<button type="button" class="ms-puce" data-suggestion="${esc(s)}">${esc(s)}</button>`).join("")}</div>
            <label class="champ"><span>Petit message (facultatif)</span><textarea name="message" maxlength="300" rows="2" placeholder="Ex. Un americano glacé, s'il te plaît. Je suis tellement fatiguée.">${esc(f.message)}</textarea></label>
            <label class="champ"><span>Lieu</span><select name="type">
                <option value="auto" ${f.choixType === "auto" ? "selected" : ""}>🔎 Automatique, d'après la mission</option>
                ${TYPES.map(t => `<option value="${t.id}" ${f.choixType === t.id ? "selected" : ""}>${t.emoji} ${esc(t.nom)} le plus proche</option>`).join("")}
                <option value="carte" ${f.choixType === "carte" ? "selected" : ""}>📍 Choisir sur la carte</option>
                <option value="aucun" ${f.choixType === "aucun" ? "selected" : ""}>🚫 Pas de lieu</option>
            </select></label>
            ${S.maison ? curseurRayon() : ""}
            <div class="ms-lieu-choisi" id="ms-lieu-choisi"></div>
            <div class="ms-carte-zone form" id="ms-carte-form" hidden><div id="ms-carte-place"></div></div>
            <div class="champ"><span>Récompense</span>
                <div class="ms-puces" id="ms-recompenses">${[50, 100, 200, 500, 1000].map(v => `<button type="button" class="ms-puce ${f.recompense === v ? "actif" : ""}" data-recompense="${v}">${argent(v)}</button>`).join("")}
                    <input name="recompense" class="ms-recompense-libre" inputmode="numeric" maxlength="6" value="${f.recompense}" aria-label="Autre montant"></div></div>
            <button class="ms-bouton principal large" type="submit">Envoyer la mission</button>
        </form>`;
    brancherFormulaire();
    majLieuFormulaire();
}

function majLieuFormulaire() {
    const f = S.form, boite = zone.querySelector("#ms-lieu-choisi"), boiteCarte = zone.querySelector("#ms-carte-form");
    if (!boite) return;
    const t = f.choixType === "auto" ? f.type : null;
    let html = "";
    if (f.choixType === "aucun") html = `<p class="muet petit">La mission n'aura pas de point sur la carte.</p>`;
    else if (!S.maison) html = `<p class="muet petit">Indique d'abord l'adresse de la maison dans l'onglet Carte.</p>`;
    else if (f.choixType === "carte") html = f.lieu ? lieuHtml(f.lieu) : `<p class="muet petit">Touche la carte pour placer le point.</p>`;
    else if (f.choixType === "auto" && !t) html = `<p class="muet petit">${f.titre.trim() ? "Pas de magasin trouvé pour cette mission : choisis un type de lieu ou place le point sur la carte." : "Écris la mission : le lieu se trouve tout seul."}</p>`;
    else if (f.etat === "recherche") html = `<p class="muet petit">Recherche des ${esc(pluriel((t || typeParId(f.choixType))?.nom || "lieu"))} les plus proches…</p>`;
    else if (f.etat === "erreur") html = `<p class="muet petit">⚠️ La recherche n'a pas marché. <button type="button" class="ms-lien" data-action="relancer">Réessayer</button></p>`;
    else if (f.etat === "vide") html = `<p class="muet petit">Aucun lieu de ce type trouvé près de la maison.</p>`;
    else if (f.lieu && f.choixType !== "carte") {
        const t = typeParId(f.lieu.type);
        const n = f.candidats.length, autres = n - PREMIERS;
        html = `<div class="ms-lieu"><b>${t?.emoji || "📍"} ${n > 1 ? `${n} ${esc(pluriel(t?.nom || "lieu"))} à moins de ${rayon()} km` : esc(f.lieu.nom)}</b>
            <span class="muet petit">${f.candidats.slice(0, PREMIERS).map(c => `${esc(c.nom)} (${texteDistance(c.d)})`).join(" · ")}${autres > 0 ? ` · et ${autres} autre${autres > 1 ? "s" : ""} un peu plus loin` : ""}</span>
            <span class="muet petit">${f.choisi ? `${f.pour === compte.uid ? "Tu verras" : `${esc(nom(f.pour))} verra`} ton conseil en premier, avec les autres autour.` : `Ils s'afficheront sur la carte : ${f.pour === compte.uid ? "tu choisiras" : `${esc(nom(f.pour))} choisira`} où aller.`}</span></div>
            <label class="champ ms-conseil-champ"><span>Conseiller un lieu (facultatif)</span><select name="conseil">
                <option value="">🎲 Pas de conseil, au choix</option>
                ${f.candidats.map((c, i) => `<option value="${i}" ${memeLieu(c, f.choisi) ? "selected" : ""}>⭐ ${esc(c.nom)} · ${texteDistance(c.d)}</option>`).join("")}
            </select></label>
            <p class="muet petit">Tu peux aussi toucher un point sur la carte.</p>`;
    }
    boite.innerHTML = html;
    const voirCarte = !!S.maison && f.choixType !== "aucun" && (f.choixType === "carte" || !!f.lieu);
    boiteCarte.hidden = !voirCarte;
    if (voirCarte) placerCarte();
}
const lieuHtml = (l) => `<div class="ms-lieu"><b>${typeParId(l.type)?.emoji || "📍"} ${esc(l.nom)}</b>
    ${l.adresse ? `<span class="muet petit">${esc(l.adresse)}</span>` : ""}
    ${S.maison ? `<span class="muet petit">${texteDistance(distance(S.maison, l))} de la maison</span>` : ""}</div>`;

async function chercherLieu() {
    const f = S.form;
    const type = f.choixType === "auto" ? f.type : typeParId(f.choixType);
    f.lieu = null; f.choisi = null; f.candidats = []; f.etat = "";
    if (!type || !S.maison) return majLieuFormulaire();
    if (!f.recompenseTouchee) majRecompense(type.recompense);
    f.etat = "recherche"; majLieuFormulaire();
    const demande = ++f.demande;
    let fin; f.recherche = new Promise(r => fin = r);
    try {
        const liste = await chercherProches(type, S.maison, MAX_LIEUX);
        if (demande !== f.demande || S.form !== f) return fin();
        f.candidats = liste; f.lieu = liste[0] || null; f.etat = liste.length ? "" : "vide";
    } catch (e) {
        console.warn(e);
        if (demande !== f.demande || S.form !== f) return fin();
        f.etat = "erreur";
    }
    majLieuFormulaire();
    f.recherche = null; fin();
}
function majRecompense(v) {
    const f = S.form; f.recompense = v;
    const champ = zone.querySelector(".ms-form-mission [name=recompense]"); if (champ) champ.value = v;
    zone.querySelectorAll("[data-recompense]").forEach(b => b.classList.toggle("actif", +b.dataset.recompense === v));
}

function brancherFormulaire() {
    const form = zone.querySelector(".ms-form-mission"), f = S.form;
    const quandTitre = () => {
        clearTimeout(f.attente);
        f.attente = setTimeout(() => {
            if (f.choixType !== "auto") return;
            const t = deviner(f.titre);
            if (t?.id === f.type?.id && (f.lieu || f.etat)) return;
            f.type = t; chercherLieu();
        }, 600);
    };
    form.addEventListener("input", (e) => {
        const n = e.target.name;
        if (n === "titre") { f.titre = e.target.value; quandTitre(); }
        else if (n === "message") f.message = e.target.value;
        else if (n === "recompense") {
            const v = parseInt(e.target.value.replace(/\D/g, ""), 10);
            f.recompense = Number.isFinite(v) ? Math.min(100000, v) : 0; f.recompenseTouchee = true;
            zone.querySelectorAll("[data-recompense]").forEach(b => b.classList.toggle("actif", +b.dataset.recompense === f.recompense));
        }
    });
    form.addEventListener("change", (e) => {
        if (e.target.name === "pour") { f.pour = e.target.value; majLieuFormulaire(); }
        if (e.target.name === "conseil") { f.choisi = e.target.value === "" ? null : f.candidats[+e.target.value] || null; majLieuFormulaire(); }
        if (e.target.name === "type") {
            f.choixType = e.target.value; f.lieu = null; f.choisi = null; f.candidats = []; f.etat = "";
            if (f.choixType === "auto") f.type = deviner(f.titre);
            if (f.choixType === "carte" || f.choixType === "aucun") majLieuFormulaire(); else chercherLieu();
        }
    });
    form.addEventListener("click", (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.suggestion) { form.titre.value = f.titre = b.dataset.suggestion; clearTimeout(f.attente); if (f.choixType === "auto") { f.type = deviner(f.titre); chercherLieu(); } }
        else if (b.dataset.recompense) { f.recompenseTouchee = true; majRecompense(+b.dataset.recompense); }
        else if (b.dataset.action === "relancer") chercherLieu();
        else if (b.dataset.conseil != null) {
            const l = f.candidats[+b.dataset.conseil];
            f.choisi = memeLieu(l, f.choisi) ? null : l || null;
            S.carte?.carte?.closePopup(); majLieuFormulaire();
        }
    });
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const titre = f.titre.trim();
        if (!titre) { toast("Écris la mission."); return; }
        if (!(f.recompense >= 0)) { toast("Indique une récompense."); return; }
        if (f.choixType === "carte" && !f.lieu) { toast("Touche la carte pour placer le point."); return; }
        const bouton = form.querySelector("[type=submit]"); bouton.disabled = true;
        // la recherche du lieu n'est peut-être pas finie (mission tapée puis envoyée tout de suite)
        if (f.choixType !== "aucun" && f.choixType !== "carte" && !f.lieu && S.maison) {
            clearTimeout(f.attente);
            if (f.choixType === "auto") f.type = deviner(f.titre);
            const type = f.choixType === "auto" ? f.type : typeParId(f.choixType);
            if (type) {
                bouton.textContent = "Recherche du lieu…";
                if (f.recherche) { while (f.recherche) await f.recherche; } else await chercherLieu();
                bouton.textContent = "Envoyer la mission";
                if (!f.lieu && !await confirmer({ titre: "Aucun lieu trouvé", message: f.etat === "erreur" ? "La recherche du magasin n'a pas marché (connexion ?). Envoyer la mission sans point sur la carte ?" : "Pas de magasin de ce type trouvé près de la maison. Envoyer la mission sans point sur la carte ?", bouton: "Envoyer quand même" })) { bouton.disabled = false; return; }
            }
        }
        const lieu = f.choixType === "aucun" ? null : f.choisi && f.choixType !== "carte" ? { ...f.choisi, choisi: true } : f.lieu;
        try {
            const nouvelle = await addDoc(refMissions(), {
                titre: titre.slice(0, 80), message: f.message.trim().slice(0, 300) || null,
                de: compte.uid, pour: f.pour, statut: "active", recompense: Math.round(f.recompense),
                lieu: lieu ? { nom: String(lieu.nom).slice(0, 120), lat: lieu.lat, lng: lieu.lng, adresse: (lieu.adresse || "").slice(0, 200) || null, type: lieu.type || null, ...(lieu.choisi ? { choisi: true } : {}) } : null,
                creeLe: Date.now(), faiteLe: null
            });
            toast(f.pour === compte.uid ? "Mission ajoutée." : `Mission envoyée à ${nom(f.pour)} !`);
            if (f.pour !== compte.uid) prevenir({ chemin: "missions/" + S.gid, pour: [f.pour], titre: "Maison",
                texte: `Nouvelle mission de ${nom(compte.uid)} : ${titre.slice(0, 80)} · +${argent(Math.round(f.recompense))}${lieu?.choisi ? ` · conseil : ${lieu.nom}` : ""} 🎯`, url: `#/missions/m/${nouvelle.id}`, tag: "mission-" + nouvelle.id });
            S.form = null;
            outils.aller("");
        } catch (err) { console.error(err); toast("Envoi impossible. Réessaie."); bouton.disabled = false; }
    });
}

// Carte : une seule carte Leaflet, déplacée d'une page à l'autre
function placerCarte() {
    const place = zone.querySelector("#ms-carte-place");
    // carte déjà en place (ex. formulaire) : on met seulement les points à jour
    if (!place) { if (S.carte?.carte && zone.contains(S.carte.boite)) { S.carte.carte.invalidateSize(); majCarte(); } return; }
    if (!S.maison) return;
    if (!S.carte) {
        const boite = document.createElement("div");
        boite.className = "ms-carte";
        S.carte = { boite, pret: null, calque: null, cle: "" };
        S.carte.pret = creerCarte(boite, { centre: S.maison, zoom: 15, auClic: (p) => clicCarte(p) })
            .then(({ L, carte }) => { S.carte.L = L; S.carte.carte = carte; S.carte.calque = L.layerGroup().addTo(carte); majCarte(); })
            .catch(() => { boite.innerHTML = `<p class="ms-vide">La carte n'a pas pu se charger. Vérifie ta connexion.</p>`; });
    }
    place.replaceWith(S.carte.boite);
    if (S.carte.carte) { S.carte.carte.invalidateSize(); majCarte(); }
}

function majCarte() {
    const c = S.carte; if (!c?.carte) return;
    const { L, carte, calque } = c;
    calque.clearLayers();
    const points = [];
    S.points = [];
    const ajouter = (p, emoji, classe, popup) => {
        // le lieu conseillé passe au-dessus des autres
        const mk = L.marker([p.lat, p.lng], { icon: epingle(L, emoji, classe), zIndexOffset: classe.includes("conseille") ? 1000 : 0 }).addTo(calque);
        if (popup) mk.bindPopup(popup, { className: "ms-popup", maxWidth: 260 });
        points.push([p.lat, p.lng]);
        return mk;
    };
    if (S.maison && S.vue !== "mission") L.circle([S.maison.lat, S.maison.lng], { radius: rayon() * 1000, color: "#39d5ff", weight: 1.5, opacity: 0.8, fillColor: "#39d5ff", fillOpacity: 0.06, dashArray: "6 6", interactive: false }).addTo(calque);
    if (S.maison) ajouter(S.maison, "🏠", "maison", `<b>La maison</b>${S.maison.adresse ? `<br><span class="muet">${esc(S.maison.adresse)}</span>` : ""}`);
    if (S.vue === "carte") {
        // un même magasin pour deux missions : un seul point (les miennes d'abord)
        const deja = new Set();
        S.missions.filter(m => m.statut === "active").sort((a, b) => (b.pour === compte.uid) - (a.pour === compte.uid)).forEach(m => lieuxMission(m).forEach(l => {
            const k = `${l.lat.toFixed(5)},${l.lng.toFixed(5)}`;
            if (deja.has(k)) return;
            deja.add(k);
            const i = S.points.push(l) - 1;
            ajouter(l, emojiDe(m), (m.pour === compte.uid ? "pour-moi" : "") + (l.choisi ? " conseille" : ""),
                `<div class="ms-popup-mission">${estNouvelle(m) ? `<span class="ms-popup-ruban">Nouvelle mission</span>` : ""}
                <div class="ms-popup-titre">${avatar(m.de)}<b>${esc(m.titre)}</b></div>
                <span class="ms-popup-coeur">${m.pour === compte.uid && m.de === compte.uid ? "🎯 Mission perso" : m.pour === compte.uid ? `+💗 ${esc(nom(m.de))} appréciera ça` : `Pour ${esc(nom(m.pour))}`}</span>
                ${m.message ? `<em>${esc(m.message)}</em>` : ""}
                <span class="muet">${l.choisi ? "⭐" : "📍"} ${esc(l.nom)}${S.maison ? ` · ${texteDistance(distance(S.maison, l))}` : ""}${l.choisi ? " · conseillé" : ""}</span>
                <div class="ms-popup-actions"><button type="button" data-point="${i}">🧭 Y aller</button><a href="${outils.lien(`m/${m.id}`)}">Voir ›</a></div></div>`);
        }));
    } else if (S.vue === "mission") {
        const m = S.missions.find(x => x.id === S.ouvert);
        if (m) S.lieuxFiche.forEach(l => {
            const i = S.points.push(l) - 1;
            ajouter(l, typeParId(l.type)?.emoji || emojiDe(m), (m.pour === compte.uid ? "pour-moi" : "") + (l.choisi ? " conseille" : ""),
                `<div class="ms-popup-mission">${l.choisi ? `<span class="ms-popup-ruban">⭐ ${m.de === compte.uid ? "Ton conseil" : `Conseillé par ${esc(nom(m.de))}`}</span>` : ""}<b>${esc(l.nom)}</b>
                ${l.adresse ? `<span class="muet">${esc(l.adresse)}</span>` : ""}
                ${S.maison ? `<span class="muet">${texteDistance(distance(S.maison, l))} de la maison</span>` : ""}
                <div class="ms-popup-actions"><button type="button" data-point="${i}">🧭 Y aller</button></div></div>`);
        });
    } else if (S.vue === "nouvelle" && S.form) {
        const f = S.form;
        if (f.choixType === "carte") { if (f.lieu) ajouter(f.lieu, "📍", "pour-moi", `<b>${esc(f.lieu.nom)}</b>`); }
        else f.candidats.forEach((x, i) => {
            const choisi = memeLieu(x, f.choisi);
            ajouter(x, typeParId(x.type)?.emoji || "📍", choisi ? "pour-moi conseille" : "", `<div class="ms-popup-mission"><b>${esc(x.nom)}</b>
                ${S.maison ? `<span class="muet">${texteDistance(distance(S.maison, x))} de la maison</span>` : ""}
                <div class="ms-popup-actions"><button type="button" data-conseil="${i}">${choisi ? "Retirer le conseil" : "⭐ Conseiller ce lieu"}</button></div></div>`);
        });
    }
    // recadrer seulement quand ce qu'on montre change
    const cle = S.vue + "|" + rayon() + "|" + points.map(p => p.join(",")).join(";");
    if (cle !== c.cle) {
        c.cle = cle;
        if (points.length > 1) carte.fitBounds(points, { padding: [40, 40], maxZoom: 16 });
        else if (points.length) carte.setView(points[0], 15);
    }
}

async function clicCarte(p) {
    const f = S.form;
    if (S.vue !== "nouvelle" || !f || f.choixType !== "carte") return;
    f.lieu = { nom: f.titre.trim() || "Point choisi", lat: p.lat, lng: p.lng, adresse: "", type: null };
    majLieuFormulaire();
    const lieu = f.lieu, adresse = await adresseDuPoint(p.lat, p.lng);
    if (f.lieu === lieu && adresse) { lieu.adresse = adresse; majLieuFormulaire(); }
}

// Maison
function formMaison() {
    return `<form class="ms-maison-form">
        <div class="ms-ligne"><input name="adresse" placeholder="Adresse, ex. 12 rue de la Paix, Paris" maxlength="200" required>
            <button type="submit" class="ms-bouton principal">Chercher</button></div>
        <button type="button" class="ms-bouton" data-ici>📍 Utiliser ma position actuelle</button>
        <div class="ms-resultats"></div></form>`;
}
function brancherMaison(form, apres) {
    if (!form) return;
    const res = form.querySelector(".ms-resultats");
    let trouves = [];
    const enregistrer = async (p) => {
        try {
            await setDoc(refMaison(), { lat: p.lat, lng: p.lng, adresse: (p.adresse || "").slice(0, 200) || null, modifieLe: Date.now(), modifiePar: compte.uid });
            if (S.carte) S.carte.cle = "";
            toast("Adresse de la maison enregistrée.");
            apres?.();
        } catch (e) { console.error(e); toast("Enregistrement impossible. Réessaie."); }
    };
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const q = form.adresse.value.trim(); if (!q) return;
        res.innerHTML = `<p class="muet petit">Recherche…</p>`;
        try {
            trouves = await chercherAdresse(q);
            res.innerHTML = trouves.length ? trouves.map((t, i) => `<button type="button" class="ms-resultat" data-i="${i}">${esc(t.adresse)}</button>`).join("")
                : `<p class="muet petit">Adresse introuvable. Essaie avec la ville.</p>`;
        } catch { res.innerHTML = `<p class="muet petit">La recherche n'a pas marché. Réessaie.</p>`; }
    });
    form.addEventListener("click", (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.i != null) enregistrer(trouves[+b.dataset.i]);
        else if (b.hasAttribute("data-ici")) {
            if (!navigator.geolocation) { toast("Ton appareil ne donne pas sa position."); return; }
            b.disabled = true; res.innerHTML = `<p class="muet petit">Localisation…</p>`;
            navigator.geolocation.getCurrentPosition(async (pos) => {
                const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                p.adresse = await adresseDuPoint(p.lat, p.lng);
                b.disabled = false; enregistrer(p);
            }, () => { b.disabled = false; res.innerHTML = `<p class="muet petit">Position refusée ou indisponible. Tape l'adresse à la place.</p>`; },
            { enableHighAccuracy: true, timeout: 15000 });
        }
    });
}
function ficheMaison() {
    const f = ouvrirFeuille({ titre: "Adresse de la maison" });
    f.corps.innerHTML = `${S.maison?.adresse ? `<p class="muet petit">Actuellement : ${esc(S.maison.adresse)}</p>` : ""}${formMaison()}`;
    brancherMaison(f.corps.querySelector("form"), () => f.fermer());
}

// Profils : un nom et une photo par personne, dans cette partie
function lireImage(fichier) {
    return new Promise((ok, ko) => {
        const img = new Image(), url = URL.createObjectURL(fichier);
        img.onload = () => { URL.revokeObjectURL(url); ok(img); };
        img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("illisible")); };
        img.src = url;
    });
}
// photo carrée de 320 px, recadrée au centre
function photoCarree(img, taille = 320) {
    const c = document.createElement("canvas"); c.width = c.height = taille;
    const cote = Math.min(img.naturalWidth, img.naturalHeight);
    c.getContext("2d").drawImage(img, (img.naturalWidth - cote) / 2, (img.naturalHeight - cote) / 2, cote, cote, 0, 0, taille, taille);
    return c.toDataURL("image/jpeg", 0.82);
}
function ficheProfil(uid) {
    const p = S.profils[uid] || {};
    const moi = uid === compte.uid;
    const f = ouvrirFeuille({ titre: moi ? "Ton profil" : `Profil de ${nom(uid)}` });
    let photo = p.photo || null;
    f.corps.innerHTML = `<form class="ms-form ms-form-profil" autocomplete="off">
        <div class="ms-profil-photo">
            <div class="ms-profil-apercu"></div>
            <div class="ms-profil-boutons">
                <label class="ms-bouton principal">📷 ${photo ? "Changer la photo" : "Choisir une photo"}<input type="file" accept="image/*" hidden></label>
                <button type="button" class="ms-bouton" data-retirer ${photo ? "" : "hidden"}>Retirer la photo</button>
            </div>
        </div>
        <label class="champ"><span>Nom</span><input name="nom" maxlength="30" required value="${esc(p.nom || nom(uid))}" placeholder="Ex. Jess"></label>
        ${!moi ? `<p>Ce profil est celui de ${esc(nom(uid))} : il ou elle le verra aussi.</p>` : ""}
        <button class="bouton principal large" type="submit">Enregistrer</button>
    </form>`;
    const form = f.corps.querySelector("form"), apercu = form.querySelector(".ms-profil-apercu"), retirer = form.querySelector("[data-retirer]");
    const montrer = () => {
        apercu.innerHTML = photo ? `<img src="${esc(photo)}" alt="">` : `<span>${esc((form.nom.value || "?").charAt(0).toUpperCase())}</span>`;
        retirer.hidden = !photo;
    };
    montrer();
    form.nom.addEventListener("input", () => { if (!photo) montrer(); });
    form.querySelector("input[type=file]").addEventListener("change", async (e) => {
        const fichier = e.target.files[0]; e.target.value = "";
        if (!fichier) return;
        try { photo = photoCarree(await lireImage(fichier)); montrer(); }
        catch { toast("Cette photo n'a pas pu être lue. Essaie en JPEG ou PNG."); }
    });
    retirer.addEventListener("click", () => { photo = null; montrer(); });
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const n = form.nom.value.trim().slice(0, 30);
        if (!n) { toast("Indique un nom."); return; }
        f.fermer();
        try {
            await setDoc(refProfil(uid), { nom: n, photo, modifieLe: Date.now(), modifiePar: compte.uid });
            toast("Profil enregistré.");
        } catch (err) { console.error(err); toast("Enregistrement impossible. Réessaie."); }
    });
}

// Actions
async function accomplir(m) {
    try {
        const lot = writeBatch(db);
        lot.update(refMission(m.id), { statut: "faite", faiteLe: Date.now() });
        lot.set(refJoueur(compte.uid), { argent: increment(m.recompense), xp: increment(m.recompense), faites: increment(1), modifieLe: Date.now() }, { merge: true });
        const xp = joueur(compte.uid).xp, avant = niveauDe(xp).n, apres = niveauDe(xp + m.recompense).n;
        await lot.commit();
        celebrer(m, apres > avant ? apres : null);
        if (m.de !== compte.uid) prevenir({ chemin: "missions/" + S.gid, pour: [m.de], titre: "Maison", texte: `${nom(compte.uid)} a réussi sa mission : ${m.titre} ✅`, url: `#/missions/m/${m.id}`, tag: "mission-" + m.id });
    } catch (e) { console.error(e); toast("Impossible de valider. Réessaie."); }
}
function celebrer(m, nouveauNiveau) {
    const el = document.createElement("div");
    el.className = "ms-reussite";
    el.innerHTML = `<div><p class="ms-reussite-titre">Mission réussie</p><p class="ms-reussite-gain">+${argent(m.recompense)}</p>
        ${nouveauNiveau ? `<p class="ms-reussite-niveau">Niveau ${nouveauNiveau} · ${esc(niveauDe(seuil(nouveauNiveau)).titre)} !</p>` : ""}</div>`;
    document.body.appendChild(el);
    const fermer = () => el.remove();
    el.addEventListener("click", fermer);
    setTimeout(fermer, 2600);
}

async function supprimerMission(m) {
    const active = m.statut === "active";
    if (!await confirmer({ titre: active ? "Annuler cette mission ?" : "Supprimer de l'historique ?", bouton: active ? "Annuler la mission" : "Supprimer", danger: true })) return;
    try { await deleteDoc(refMission(m.id)); outils.aller(""); toast(active ? "Mission annulée." : "Supprimée."); }
    catch (e) { console.error(e); toast("Impossible. Réessaie."); }
}

function ficheRecompense(r = null) {
    const f = ouvrirFeuille({ titre: r ? "Modifier la récompense" : "Proposer une récompense" });
    let emoji = r?.emoji || "🎁";
    f.corps.innerHTML = `<form class="ms-form" autocomplete="off">
        <div class="ms-emojis">${EMOJIS_RECOMPENSE.map(e => `<button type="button" class="ms-emoji ${e === emoji ? "actif" : ""}" data-emoji="${e}">${e}</button>`).join("")}</div>
        <label class="champ"><span>Récompense</span><input name="titre" maxlength="80" required value="${esc(r?.titre || "")}" placeholder="Ex. Un massage de 20 min"></label>
        <label class="champ"><span>Prix</span><input name="prix" inputmode="numeric" maxlength="7" required value="${r?.prix ?? ""}" placeholder="Ex. 1000"></label>
        <p class="muet petit">Repère : une mission rapporte souvent 50 à 200 $.</p>
        <button class="bouton principal large" type="submit">Enregistrer</button>
        ${r ? `<button class="bouton danger large" type="button" data-supprimer>Retirer de la boutique</button>` : ""}
    </form>`;
    const form = f.corps.querySelector("form");
    form.addEventListener("click", async (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.emoji) { emoji = b.dataset.emoji; form.querySelectorAll(".ms-emoji").forEach(x => x.classList.toggle("actif", x === b)); }
        else if (b.hasAttribute("data-supprimer")) {
            f.fermer();
            try { await deleteDoc(doc(refBoutique(), r.id)); toast("Récompense retirée."); } catch (err) { console.error(err); toast("Impossible. Réessaie."); }
        }
    });
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const prix = parseInt(form.prix.value.replace(/\D/g, ""), 10);
        if (!(prix >= 1 && prix <= 1000000)) { toast("Indique un prix, par exemple 1000."); return; }
        const donnees = { titre: form.titre.value.trim().slice(0, 80), prix, emoji, offertPar: compte.uid, creeLe: r?.creeLe || Date.now() };
        f.fermer();
        try {
            if (r) await setDoc(doc(refBoutique(), r.id), donnees);
            else await addDoc(refBoutique(), donnees);
            toast(r ? "Récompense modifiée." : "Récompense ajoutée à la boutique.");
        } catch (err) { console.error(err); toast("Enregistrement impossible. Réessaie."); }
    });
}

async function acheter(r) {
    const moi = joueur(compte.uid);
    if (moi.argent < r.prix) { toast("Pas assez d'argent. Fais encore quelques missions !"); return; }
    if (!await confirmer({ titre: `Acheter « ${r.titre} » ?`, message: `${argent(r.prix)} seront retirés de ton argent. ${nom(r.offertPar)} te devra cette récompense.`, bouton: `Acheter · ${argent(r.prix)}` })) return;
    try {
        const lot = writeBatch(db);
        lot.set(refJoueur(compte.uid), { argent: increment(-r.prix), modifieLe: Date.now() }, { merge: true });
        lot.set(doc(refBons()), { titre: r.titre, emoji: r.emoji || "🎁", prix: r.prix, acheteur: compte.uid, offertPar: r.offertPar, statut: "a_offrir", creeLe: Date.now(), offertLe: null });
        await lot.commit();
        toast(`🎉 Acheté ! ${nom(r.offertPar)} te doit « ${r.titre} ».`);
    } catch (e) { console.error(e); toast("Achat impossible. Réessaie."); }
}

async function marquerOffert(b) {
    try { await updateDoc(doc(refBons(), b.id), { statut: "offert", offertLe: Date.now() }); toast("Récompense offerte. 💝"); }
    catch (e) { console.error(e); toast("Impossible. Réessaie."); }
}

// Données
function ecouter() {
    S.arrets.forEach(a => a?.()); S.arrets = [];
    S.missions = []; S.joueurs = {}; S.profils = {}; S.boutique = []; S.bons = []; S.maison = null;
    S.charges = { missions: false, maison: false };
    if (S.carte) S.carte.cle = "";
    if (!S.gid) return;
    const g = S.gid, valable = () => g === S.gid;
    const suivre = (ref, quand) => S.arrets.push(ecouterAvecReessai((ko) => onSnapshot(ref, (snap) => { if (valable()) { quand(snap); apresChangement(); } }, ko), valable));
    suivre(query(refMissions(g), orderBy("creeLe", "desc")), (snap) => { S.missions = snap.docs.map(d => ({ id: d.id, ...d.data() })); S.charges.missions = true; });
    suivre(collection(refPartie(g), "joueurs"), (snap) => { S.joueurs = Object.fromEntries(snap.docs.map(d => [d.id, d.data()])); });
    suivre(collection(refPartie(g), "profils"), (snap) => { S.profils = Object.fromEntries(snap.docs.map(d => [d.id, d.data()])); });
    suivre(query(refBoutique(g), orderBy("prix")), (snap) => { S.boutique = snap.docs.map(d => ({ id: d.id, ...d.data() })); });
    suivre(query(refBons(g), orderBy("creeLe", "desc")), (snap) => { S.bons = snap.docs.map(d => ({ id: d.id, ...d.data() })); });
    suivre(refMaison(g), (snap) => {
        const m = snap.exists() ? snap.data() : null;
        if (m && S.carte?.carte && (!S.maison || m.lat !== S.maison.lat || m.lng !== S.maison.lng)) S.carte.cle = "";
        S.maison = m; S.charges.maison = true;
    });
}
const saisieEnCours = () => zone?.contains(document.activeElement) && document.activeElement.matches("input, textarea, select");
function apresChangement() {
    if (S.vue === "nouvelle" && zone.querySelector(".ms-form-mission")) return;
    if (saisieEnCours()) { if (S.carte?.carte) majCarte(); return; }
    rendre();
}

async function viderPartie(g) {
    for (const nomCol of SOUS_COLLECTIONS) {
        const snap = await getDocs(collection(refPartie(g), nomCol));
        for (let i = 0; i < snap.docs.length; i += 400) {
            const lot = writeBatch(db);
            snap.docs.slice(i, i + 400).forEach(d => lot.delete(d.ref));
            await lot.commit();
        }
    }
}

function brancher() {
    zone.addEventListener("input", (ev) => {
        if (ev.target.id !== "ms-rayon") return;
        ev.target.closest(".ms-rayon").querySelector(".ms-rayon-val").textContent = `${ev.target.value} km`;
    });
    zone.addEventListener("change", (ev) => { if (ev.target.id === "ms-rayon") changerRayon(+ev.target.value); });
    zone.addEventListener("click", async (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        if (b.closest(".ms-form-mission, .ms-maison-form")) return;
        if (b.dataset.profil) return ficheProfil(b.dataset.profil);
        const action = b.dataset.action;
        const m = S.missions.find(x => x.id === S.ouvert);
        if (action === "creer") { b.disabled = true; await sel.creer("Nos missions"); b.disabled = false; }
        else if (action === "maison") ficheMaison();
        else if (action === "recompense") ficheRecompense();
        else if (b.dataset.modifierRecompense) ficheRecompense(S.boutique.find(r => r.id === b.dataset.modifierRecompense));
        else if (b.dataset.acheter) { const r = S.boutique.find(x => x.id === b.dataset.acheter); if (r) acheter(r); }
        else if (b.dataset.offert) { const x = S.bons.find(y => y.id === b.dataset.offert); if (x) marquerOffert(x); }
        else if (action === "accomplir" && m) { b.disabled = true; await accomplir(m); }
        else if (b.dataset.point != null) { const l = S.points[+b.dataset.point]; if (l) ficheItineraire(l); }
        else if (b.dataset.lieu != null) { const l = S.lieuxFiche[+b.dataset.lieu]; if (l) ficheItineraire(l); }
        else if (action === "relancer-lieux" && m) relancerLieux(m);
        else if (action === "plus-lieux" && m) { tousLieux.has(m.id) ? tousLieux.delete(m.id) : tousLieux.add(m.id); if (S.carte) S.carte.cle = ""; rendre(); }
        else if (action === "supprimer-mission" && m) supprimerMission(m);
    });
}

export function demarrer(conteneur, outilsCoquille) {
    racine = conteneur; outils = outilsCoquille;
    zone = racine.querySelector("#ms-app");
    sel = selecteurPartage({
        collection: "missions", quoi: "ces missions", nomNouveau: "Nouveau groupe de missions",
        etiquette: "Nom", exemple: "Ex. Nos missions", memo: "missions-courant",
        supprimerContenu: viderPartie,
        quandChange: (p) => {
            const id = p?.id || null;
            if (id !== S.gid) { S.gid = id; S.form = null; ecouter(); }
            rendre();
        },
        quandErreur: () => { zone.innerHTML = `<p class="ms-vide">Les missions n'ont pas pu se charger. Vérifie ta connexion puis recharge la page.</p>`; }
    });
    brancher();
    rendre();
    // une liste de lieux plus complète arrive après coup (Overpass est lent) : on la montre
    surMiseAJour((typeId, depuis, liste) => {
        if (!S.maison || depuis.lat !== S.maison.lat || depuis.lng !== S.maison.lng || (depuis.rayon || RAYON_DEFAUT) !== rayon()) return;
        const p = proches[`${typeId}|${S.maison.lat},${S.maison.lng}|${rayon()}`];
        if (p) p.liste = liste;
        const f = S.form;
        if (f && S.vue === "nouvelle" && f.choixType !== "carte" && f.choixType !== "aucun"
            && (f.choixType === "auto" ? f.type?.id : f.choixType) === typeId) {
            f.candidats = liste; f.lieu = liste[0] || null; f.etat = liste.length ? "" : "vide";
            // le lieu conseillé reste dans la liste, même s'il n'est plus parmi les premiers
            if (f.choisi && !liste.some(l => memeLieu(l, f.choisi))) f.candidats = [...liste, f.choisi];
            if (S.carte) S.carte.cle = "";
            majLieuFormulaire();
        }
        if (S.carte) S.carte.cle = "";
        apresChangement();
    });
    // le petit rond de l'appli vient de s'effacer : on redessine pour marquer les nouvelles missions
    surNouveautes(() => { if (S.gid && zone.isConnected) apresChangement(); });
}

export function afficher(chemin = "") {
    const m = chemin.match(/^m\/([\w-]+)$/);
    const avant = S.vue;
    S.vue = m ? "mission" : ["liste", "boutique", "nouvelle"].includes(chemin) ? chemin : "carte";
    S.ouvert = m ? m[1] : null;
    if (S.ouvert) ouvertes.add(S.ouvert);
    if (S.vue !== "nouvelle" || avant !== "nouvelle") S.form = null;
    if (zone) { zone.querySelector(".ms-form-mission")?.remove(); rendre(); outils.defiler?.(0); }
}
