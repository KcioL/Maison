// Petits outils d'interface communs

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let zoneToast, minuteur;
export function toast(message) {
    if (!zoneToast) {
        zoneToast = document.createElement("div");
        zoneToast.className = "toast-site";
        zoneToast.setAttribute("role", "status");
        document.body.appendChild(zoneToast);
    }
    zoneToast.textContent = message;
    zoneToast.classList.add("visible");
    clearTimeout(minuteur);
    minuteur = setTimeout(() => zoneToast.classList.remove("visible"), 3500);
}

export function ouvrirFeuille({ titre, quandFerme } = {}) {
    const fond = document.createElement("div");
    fond.className = "feuille-fond";
    fond.innerHTML = `<section class="feuille" role="dialog" aria-modal="true">
        <div class="feuille-tete"><h2></h2><button type="button" class="feuille-fermer" aria-label="Fermer">✕</button></div>
        <div class="feuille-corps"></div></section>`;
    fond.querySelector("h2").textContent = titre || "";
    const feuille = fond.querySelector(".feuille");
    const corps = fond.querySelector(".feuille-corps");

    // Téléphone : quand le clavier s'ouvre
    const vv = window.visualViewport;
    const ajuster = () => {
        if (!vv) return;
        const clavier = window.innerHeight - vv.height > 80;
        fond.style.top = clavier ? `${vv.offsetTop}px` : "";
        fond.style.height = clavier ? `${vv.height}px` : "";
        fond.style.bottom = clavier ? "auto" : "";
        feuille.style.maxHeight = clavier ? `${Math.round(vv.height - 12)}px` : "";
    };
    vv?.addEventListener("resize", ajuster);
    vv?.addEventListener("scroll", ajuster);
    // le champ où l'on écrit reste visible dans la fenêtre
    feuille.addEventListener("focusin", (e) => {
        if (e.target.matches("input, textarea, select")) setTimeout(() => e.target.scrollIntoView({ block: "nearest" }), 350);
    });

    const fermer = () => {
        if (!fond.isConnected) return;
        vv?.removeEventListener("resize", ajuster);
        vv?.removeEventListener("scroll", ajuster);
        document.removeEventListener("keydown", surTouche);
        fond.classList.add("sortie");
        setTimeout(() => fond.remove(), 180);
        quandFerme?.();
    };
    const surTouche = (e) => { if (e.key === "Escape") fermer(); };
    let appuiSurFond = false;
    fond.addEventListener("pointerdown", (e) => { appuiSurFond = e.target === fond; });
    fond.addEventListener("click", (e) => { if (e.target === fond && appuiSurFond) fermer(); appuiSurFond = false; });
    fond.querySelector(".feuille-fermer").addEventListener("click", fermer);
    document.addEventListener("keydown", surTouche);
    document.body.appendChild(fond);
    return { fond, feuille, corps, fermer, titre: (t) => { fond.querySelector("h2").textContent = t; } };
}

// Fenêtre de confirmation : renvoie une promesse
export function confirmer({ titre, message, bouton = "Confirmer", danger = false }) {
    return new Promise(resolve => {
        let reponse = false;
        const f = ouvrirFeuille({ titre, quandFerme: () => resolve(reponse) });
        f.corps.innerHTML = `<p></p>
            <div class="boutons-fin">
                <button type="button" class="bouton" data-r="non">Annuler</button>
                <button type="button" class="bouton ${danger ? "danger plein" : "principal"}" data-r="oui"></button>
            </div>`;
        f.corps.querySelector("p").textContent = message;
        f.corps.querySelector('[data-r="oui"]').textContent = bouton;
        f.corps.querySelector('[data-r="non"]').addEventListener("click", () => f.fermer());
        f.corps.querySelector('[data-r="oui"]').addEventListener("click", () => { reponse = true; f.fermer(); });
        f.corps.querySelector('[data-r="non"]').focus();
    });
}

// Petite fenêtre pour saisir un nom
export function demanderTexte({ titre, etiquette = "Nom", valeur = "", exemple = "", bouton = "Valider", max = 60 }) {
    return new Promise(resolve => {
        let texte = null;
        const f = ouvrirFeuille({ titre, quandFerme: () => resolve(texte) });
        f.corps.innerHTML = `<form class="ligne-form" autocomplete="off">
            <label class="champ"><span></span><input name="t" required></label>
            <button class="bouton principal" type="submit"></button></form>`;
        const input = f.corps.querySelector("input");
        f.corps.querySelector(".champ span").textContent = etiquette;
        f.corps.querySelector("button").textContent = bouton;
        input.maxLength = max; input.placeholder = exemple; input.value = valeur;
        input.focus(); input.select();
        f.corps.querySelector("form").addEventListener("submit", e => {
            e.preventDefault();
            texte = input.value.trim() || null;
            f.fermer();
        });
    });
}

// Bouton "en deux temps" : un premier appui arme, un second confirme
export function boutonConfirmation(bouton, texteConfirmer, action) {
    const texte = bouton.textContent;
    let arme = false, t;
    bouton.addEventListener("click", () => {
        if (!arme) {
            arme = true; bouton.classList.add("arme"); bouton.textContent = texteConfirmer;
            t = setTimeout(() => { arme = false; bouton.classList.remove("arme"); bouton.textContent = texte; }, 4000);
            return;
        }
        clearTimeout(t); arme = false; bouton.classList.remove("arme"); bouton.textContent = texte;
        action();
    });
}
