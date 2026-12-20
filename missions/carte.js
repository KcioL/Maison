// Carte (Leaflet + OpenStreetMap), chargée seulement quand on en a besoin
// Leaflet 1.9.4 hébergé sur le site
const LEAFLET = new URL("./leaflet/", import.meta.url).href;
let chargement = null;

export function chargerLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (chargement) return chargement;
    chargement = new Promise((ok, ko) => {
        const css = document.createElement("link");
        css.rel = "stylesheet"; css.href = LEAFLET + "leaflet.css";
        document.head.appendChild(css);
        const js = document.createElement("script");
        js.src = LEAFLET + "leaflet.js";
        js.onload = () => ok(window.L);
        js.onerror = () => { chargement = null; ko(new Error("Carte indisponible")); };
        document.head.appendChild(js);
    });
    return chargement;
}

// épingle ronde avec un emoji
export function epingle(L, emoji, classe = "") {
    return L.divIcon({
        className: "ms-epingle-boite",
        html: `<div class="ms-epingle ${classe}"><span>${emoji}</span></div>`,
        iconSize: [44, 52], iconAnchor: [22, 50], popupAnchor: [0, -46]
    });
}

export async function creerCarte(element, { centre, zoom = 15, auClic } = {}) {
    const L = await chargerLeaflet();
    const carte = L.map(element, { zoomControl: false, attributionControl: true }).setView([centre.lat, centre.lng], zoom);
    // carte OpenStreetMap (gratuite, sans clé), passée en sombre et violet par le CSS pour le côté arcade
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(carte);
    L.control.zoom({ position: "bottomright" }).addTo(carte);
    carte.attributionControl.setPrefix(false);
    if (auClic) carte.on("click", (e) => auClic(e.latlng));
    // la carte se recalcule si sa boîte change de taille
    if (window.ResizeObserver) {
        const obs = new ResizeObserver(() => carte.invalidateSize());
        obs.observe(element);
        carte.on("unload", () => obs.disconnect());
    }
    return { L, carte };
}
