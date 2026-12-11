// DASHBOARD : horloge, météo, roue du destin
import { affiche } from "../commun/nouveautes.js";
import {
    collection, addDoc, onSnapshot, doc, updateDoc, deleteDoc, getDocs, query, orderBy, writeBatch
} from "../commun/firestore.js";
import { db } from "../commun/firebase.js";
import { compte, nomDe } from "../commun/compte.js";
import { ecouterMesPartages, creerPartage, ouvrirAcces, supprimerOuQuitter, renommerPartage } from "../commun/partage.js";
import { esc, toast, ouvrirFeuille } from "../commun/ui.js";
import { prevenir, regrouper } from "../commun/notifications.js";

// Réglages de chaque sorte de liste
const SORTES = {
    courses: {
        nomDefaut: "Courses", placeholder: "Ajouter un article…",
        vide: "La liste est vide. Ajoute ce qu'il faut acheter.",
        aucune: "Tu n'as pas encore de liste de courses.", creer: "Créer ma liste de courses",
        cle: "liste-courses"
    },
    taches: {
        nomDefaut: "À faire", placeholder: "Ajouter une chose à faire…",
        vide: "Rien à faire pour l'instant 🎉",
        aucune: "Tu n'as pas encore de liste de choses à faire.", creer: "Créer ma liste à faire",
        cle: "liste-taches"
    }
};
const lireMemoire = k => { try { return localStorage.getItem(k); } catch { return null; } };
const ecrireMemoire = (k, v) => { try { localStorage.setItem(k, v); } catch { } };

// Supprime tous les articles d'une liste
async function viderListe(idListe) {
    const snap = await getDocs(collection(db, "listes", idListe, "articles"));
    for (let i = 0; i < snap.docs.length; i += 400) {
        const lot = writeBatch(db);
        snap.docs.slice(i, i + 400).forEach(d => lot.delete(d.ref));
        await lot.commit();
    }
}

// Un bloc de liste (courses ou à faire)
function widgetListe(el) {
    const type = el.dataset.type, sorte = SORTES[type];
    const choix = el.querySelector(".liste-choix");
    const ul = el.querySelector(".liste-articles");
    const vide = el.querySelector(".liste-vide");
    const form = el.querySelector(".liste-ajout");
    const champ = form.querySelector("input");
    const boutonSuppr = el.querySelector('[data-action="supprimer"]');
    let listes = [], id = null, arreterArticles = null, articles = [], charge = false;
    let voulue = null;

    const liste = () => listes.find(l => l.id === id);
    // prévient les autres membres de la liste (changements regroupés)
    function signaler(changement) {
        const l = liste();
        if (!l || (l.memberIds || []).length < 2) return;
        const lid = l.id;
        regrouper("liste-" + lid, (d) => {
            d.nom = l.name;
            if (changement.ajout) (d.ajouts ||= []).push(changement.ajout);
            if (changement.coche) d.coches = (d.coches || 0) + 1;
        }, (d) => {
            const morceaux = [];
            if (d.ajouts?.length) morceaux.push(`a ajouté ${d.ajouts.slice(0, 8).join(", ")}${d.ajouts.length > 8 ? ` et ${d.ajouts.length - 8} autres` : ""}`);
            if (d.coches) morceaux.push(`${type === "courses" ? "a pris" : "a fait"} ${d.coches} ${type === "courses" ? "article" : "chose"}${d.coches > 1 ? "s" : ""}`);
            if (!morceaux.length) return;
            prevenir({ chemin: "listes/" + lid, titre: "Maison", texte: `${type === "courses" ? "🛒" : "✅"} ${d.nom} · ${compte.nom} ${morceaux.join(" et ")}`, url: "#/dashboard", tag: "liste-" + lid });
        });
    }
    const articlesCol = () => collection(db, "listes", id, "articles");

    function majListes(nouvelles) {
        listes = nouvelles; charge = true;
        let cible = id;
        if (voulue && listes.some(l => l.id === voulue)) { cible = voulue; voulue = null; }
        else if (!cible || !listes.some(l => l.id === cible)) {
            const memo = lireMemoire(sorte.cle);
            cible = listes.some(l => l.id === memo) ? memo : (listes[0]?.id || null);
        }
        dessinerChoix();
        if (cible !== id) ouvrir(cible); else dessiner();
    }

    function dessinerChoix() {
        choix.innerHTML = listes.map(l => `<option value="${esc(l.id)}" ${l.id === id ? "selected" : ""}>${esc(l.name)}${l.ownerId !== compte.uid ? " (partagée)" : ""}</option>`).join("")
            + `<option value="__nouvelle">+ Nouvelle liste…</option>`;
        if (id) choix.value = id;
        el.querySelector(".liste-outils").hidden = !listes.length;
        const l = liste(), mienne = l && l.ownerId === compte.uid;
        boutonSuppr.textContent = mienne ? "🗑️" : "🚪";
        boutonSuppr.title = mienne ? "Supprimer cette liste" : "Quitter cette liste (elle est partagée avec toi)";
        boutonSuppr.setAttribute("aria-label", boutonSuppr.title);
        el.querySelector('[data-action="renommer"]').hidden = !mienne; // seul le propriétaire renomme
        form.hidden = !listes.length;
    }

    function ouvrir(nouvelId) {
        arreterArticles?.(); arreterArticles = null;
        id = nouvelId; articles = [];
        affiche("listes", id, type); // pour le petit rond "nouveau" du dock
        if (id) ecrireMemoire(sorte.cle, id);
        dessinerChoix();
        dessiner();
        if (!id) return;
        ecouterArticles(id, 0);
    }

    function ecouterArticles(pour, essai) {
        arreterArticles = onSnapshot(query(collection(db, "listes", pour, "articles"), orderBy("creeLe", "asc")), snap => {
            if (pour !== id) return;
            articles = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            dessiner();
        }, err => {
            // juste après une création ou un partage
            if (err.code === "permission-denied" && essai < 4 && pour === id) {
                setTimeout(() => { if (pour === id) ecouterArticles(pour, essai + 1); }, 800 * (essai + 1));
            } else console.error("articles", err);
        });
    }

    function dessiner() {
        if (!charge) { ul.innerHTML = ""; vide.hidden = true; return; }
        if (!listes.length) {
            ul.innerHTML = "";
            vide.hidden = false;
            vide.innerHTML = `<p>${esc(sorte.aucune)}</p><button type="button" class="liste-bouton principal" data-action="creer">${esc(sorte.creer)}</button>`;
            return;
        }
        // les articles cochés passent à la fin
        const tries = [...articles].sort((a, b) => (a.coche === b.coche ? 0 : a.coche ? 1 : -1));
        ul.innerHTML = tries.map(a => `
            <li class="liste-article ${a.coche ? "coche" : ""}" data-id="${esc(a.id)}">
                <label class="liste-label"><input type="checkbox" ${a.coche ? "checked" : ""}><span>${esc(a.texte)}</span></label>
                <button type="button" class="liste-suppr" aria-label="Supprimer">×</button>
            </li>`).join("");
        vide.innerHTML = (articles.length ? "" : `<p>${esc(sorte.vide)}</p>`)
            + (articles.some(a => a.coche) ? `<button type="button" class="liste-bouton petit" data-action="vider-coches">Retirer les éléments cochés</button>` : "");
        vide.hidden = !vide.innerHTML;
    }

    async function nouvelleListe() {
        const f = ouvrirFeuille({ titre: type === "courses" ? "Nouvelle liste de courses" : "Nouvelle liste à faire" });
        f.corps.innerHTML = `<form class="ligne-form" autocomplete="off">
            <label class="champ"><span>Nom</span><input name="nom" maxlength="60" required placeholder="Ex. Courses avec mes parents"></label>
            <button class="bouton principal" type="submit">Créer</button></form>
            <p class="muet petit">Ensuite, « Partager » pour choisir qui peut la voir et la modifier.</p>`;
        const input = f.corps.querySelector("input"); input.focus();
        f.corps.querySelector("form").addEventListener("submit", async e => {
            e.preventDefault();
            const nom = input.value.trim(); if (!nom) return;
            f.fermer();
            await creer(nom);
        });
    }
    async function creer(nom) {
        try {
            const nouvel = await creerPartage("listes", { name: nom, type });
            ecrireMemoire(sorte.cle, nouvel);
            if (listes.some(l => l.id === nouvel)) ouvrir(nouvel);
            else voulue = nouvel;
            toast(`Liste « ${nom} » créée.`);
        } catch (e) { console.error(e); toast("Création impossible. Réessaie."); }
    }

    // actions
    choix.addEventListener("change", () => {
        if (choix.value === "__nouvelle") { choix.value = id || ""; nouvelleListe(); return; }
        ouvrir(choix.value);
    });
    form.addEventListener("submit", async e => {
        e.preventDefault();
        const texte = champ.value.trim().slice(0, 200);
        if (!texte || !id) return;
        champ.value = "";
        try { await addDoc(articlesCol(), { texte, coche: false, creeLe: Date.now(), creePar: compte.uid }); signaler({ ajout: texte }); }
        catch (err) { console.error(err); toast("Ajout impossible. Réessaie."); champ.value = texte; }
    });
    ul.addEventListener("change", e => {
        const li = e.target.closest(".liste-article"); if (!li) return;
        updateDoc(doc(articlesCol(), li.dataset.id), { coche: e.target.checked }).catch(() => toast("Modification impossible."));
        if (e.target.checked) signaler({ coche: true });
    });
    el.addEventListener("click", async e => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.classList.contains("liste-suppr")) {
            const li = b.closest(".liste-article");
            deleteDoc(doc(articlesCol(), li.dataset.id)).catch(() => toast("Suppression impossible."));
        } else if (b.dataset.action === "creer") creer(sorte.nomDefaut);
        else if (b.dataset.action === "partager" && id) {
            ouvrirAcces({ collection: "listes", id, quoi: "cette liste", supprimerContenu: viderListe });
        } else if (b.dataset.action === "vider-coches") {
            const lot = writeBatch(db);
            articles.filter(a => a.coche).forEach(a => lot.delete(doc(articlesCol(), a.id)));
            lot.commit().catch(() => toast("Suppression impossible."));
        } else if (b.dataset.action === "renommer" && id) {
            renommerPartage({ collection: "listes", partage: liste(), quoi: "cette liste" });
        } else if (b.dataset.action === "supprimer" && id) {
            supprimerOuQuitter({ collection: "listes", partage: liste(), quoi: "cette liste", supprimerContenu: viderListe });
        }
    });
    champ.placeholder = sorte.placeholder;

    return {
        type,
        majListes,
        erreur: () => { vide.hidden = false; vide.innerHTML = `<p>Les listes n'ont pas pu se charger. Vérifie ta connexion puis recharge la page.</p>`; }
    };
}

let fermerMeteo = () => {};

export async function demarrer(racine) {
    // éléments cherchés uniquement dans la vue du dashboard
    const $id = (id) => racine.querySelector("#" + id);

    // 1. LISTES PARTAGÉES (courses et choses à faire)
    const widgets = [...racine.querySelectorAll(".liste-widget")].map(el => widgetListe(el));
    ecouterMesPartages("listes", (listes) => {
        widgets.forEach(w => w.majListes(listes.filter(l => l.type === w.type)));
    }, () => widgets.forEach(w => w.erreur()));

    // 2. gestion heure & date
    function updateClock() {
        const now = new Date();
        $id('clock').textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        let dateStr = now.toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        $id('date').textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
    }
    setInterval(updateClock, 1000); 
    updateClock(); 

    // 4. GESTION MÉTÉO (OpenWeatherMap)
    const OWM_API_KEY = '47c727b5e192b4fc5c837bc25007c07e';
    let currentCityQuery = 'Pau'; 

    async function fetchCurrentWeather(cityQuery) {
        const urlCurrent = `https://api.openweathermap.org/data/2.5/weather?q=${cityQuery}&appid=${OWM_API_KEY}&units=metric&lang=fr`;
        const urlForecast = `https://api.openweathermap.org/data/2.5/forecast?q=${cityQuery}&appid=${OWM_API_KEY}&units=metric&lang=fr`;

        try {
            // 1. Récupérer la météo actuelle
            const resCurrent = await fetch(urlCurrent);
            if(!resCurrent.ok) throw new Error("Ville introuvable");
            const dataCurrent = await resCurrent.json();
        
            const resForecast = await fetch(urlForecast);
            const dataForecast = await resForecast.json();
        
            // Créer la date d'aujourd'hui au format "YYYY-MM-DD"
            const today = new Date();
            const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        
            // Filtrer pour ne garder que les relevés d'aujourd'hui
            const todayEntries = dataForecast.list.filter(item => item.dt_txt.startsWith(todayString));
        
            // Valeur de secours par défaut
            let realMin = dataCurrent.main.temp_min;
            let realMax = dataCurrent.main.temp_max;
        
            // Si on trouve des données pour aujourd'hui
            if (todayEntries.length > 0) {
                realMin = Math.min(...todayEntries.map(item => item.main.temp_min));
                realMax = Math.max(...todayEntries.map(item => item.main.temp_max));
            }
        
            // 3. Mettre à jour l'affichage sur le Dashboard
            $id('current-city-name').textContent = dataCurrent.name;
            $id('weather-temp').textContent = `${Math.round(dataCurrent.main.temp)}°C`;
            $id('weather-desc').textContent = dataCurrent.weather[0].description;
        
            // Affichage des vraies valeurs calculées
            $id('weather-minmax').textContent = `Min: ${Math.round(realMin)}° Max: ${Math.round(realMax)}°`;

        } catch (e) {
            console.error("Erreur météo actuelle:", e);
            $id('weather-desc').textContent = "Erreur de chargement";
        }
    }

    fetchCurrentWeather(currentCityQuery);
    setInterval(() => fetchCurrentWeather(currentCityQuery), 3600000);
    // 5. GESTION DE LA MODALE MÉTÉO (Recherche libre & Détails)
    const weatherWidget = $id('weather-widget');
    const weatherModal = $id('weather-modal');
    const closeModalBtn = $id('close-modal');

    const cityInput = $id('city-input');
    const searchCityBtn = $id('search-city-btn');

    const forecastContainer = $id('forecast-container');
    const forecastLoader = $id('forecast-loader');

    // Nouveaux éléments pour les détails par tranche de 3h
    const hourlyContainer = $id('hourly-container');
    const hourlyForecastList = $id('hourly-forecast-list');
    const hourlyTitle = $id('hourly-title');

    let fullForecastData = []; // Va stocker toutes les données de l'API

    weatherWidget.addEventListener('click', () => {
        weatherModal.style.display = 'flex';
        cityInput.value = currentCityQuery;
        hourlyContainer.style.display = 'none'; // On cache les détails à l'ouverture
        fetchForecast(currentCityQuery);
    });

    closeModalBtn.addEventListener('click', () => { weatherModal.style.display = 'none'; });
    // ferme seulement si le clic a commencé sur le fond
    let appuiSurFond = false;
    window.addEventListener('pointerdown', (e) => { appuiSurFond = e.target === weatherModal; });
    window.addEventListener('click', (e) => {
        if (e.target === weatherModal && appuiSurFond) weatherModal.style.display = 'none';
        appuiSurFond = false;
    });

    function handleCitySearch() {
        const selectedCity = cityInput.value.trim();
        if (selectedCity !== '') {
            fetchForecast(selectedCity);
            currentCityQuery = selectedCity;
            fetchCurrentWeather(selectedCity);
            hourlyContainer.style.display = 'none'; // Cacher les détails de l'ancienne ville
        }
    }

    searchCityBtn.addEventListener('click', handleCitySearch);
    cityInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleCitySearch();
    });

    async function fetchForecast(cityQuery) {
        forecastLoader.style.display = 'block';
        forecastContainer.innerHTML = '';
    
        const url = `https://api.openweathermap.org/data/2.5/forecast?q=${cityQuery}&appid=${OWM_API_KEY}&units=metric&lang=fr`;
    
        try {
            const res = await fetch(url);
            if(!res.ok) throw new Error("Erreur prévisions");
            const data = await res.json();
        
            // Sauvegarde des 40 prévisions renvoyées par l'API
            fullForecastData = data.list; 
        
            // NOUVELLE LOGIQUE : Chercher la température MAX par jour
            const dailyMax = {};
        
            fullForecastData.forEach(item => {
                // On isole la date (ex: "2026-06-22") sans l'heure
                const dateString = item.dt_txt.split(' ')[0]; 
            
                // Si on n'a pas encore enregistré ce jour
                if (!dailyMax[dateString] || item.main.temp > dailyMax[dateString].main.temp) {
                    dailyMax[dateString] = item;
                }
            });
        
            const dailyForecasts = Object.values(dailyMax).slice(0, 5);
        
            forecastLoader.style.display = 'none';
        
            dailyForecasts.forEach(day => {
                const dateObj = new Date(day.dt * 1000);
                const dayName = dateObj.toLocaleDateString('fr-FR', { weekday: 'short' });
                const dayNum = dateObj.getDate();
                const dateDisplay = `${dayName.charAt(0).toUpperCase() + dayName.slice(1)} ${dayNum}`;
            
                const dateString = day.dt_txt.split(' ')[0]; 
            
                const iconCode = day.weather[0].icon;
                const iconUrl = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
            
                const card = document.createElement('div');
                card.className = 'forecast-day';
                card.innerHTML = `
                    <div class="forecast-date">${dateDisplay}</div>
                    <img class="forecast-icon" src="${iconUrl}" alt="icone météo">
                    <div class="forecast-temp">${Math.round(day.main.temp)}°C</div>
                    <div class="forecast-desc">${day.weather[0].description}</div>
                `;
            
                // Événement Clic : Affiche toujours les détails horaires pour ce jour
                card.addEventListener('click', () => showHourlyForecast(dateString, dateDisplay));
            
                forecastContainer.appendChild(card);
            });
        } catch (e) {
            console.error("Erreur prévisions:", e);
            forecastLoader.textContent = "Ville introuvable. Vérifiez l'orthographe !";
        }
    }

    function showHourlyForecast(targetDateString, dateDisplay) {
        hourlyContainer.style.display = 'block';
        hourlyTitle.textContent = `Détails pour le ${dateDisplay}`;
        hourlyForecastList.innerHTML = '';
    
        // On filtre toutes nos données pour ne garder que celles du jour cliqué
        const dayData = fullForecastData.filter(item => item.dt_txt.startsWith(targetDateString));
    
        dayData.forEach(item => {
            const timeString = item.dt_txt.split(' ')[1].substring(0, 5); // "15:00"
            const iconCode = item.weather[0].icon;
            const iconUrl = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
        
            const hourlyCard = document.createElement('div');
            hourlyCard.className = 'hourly-item';
            hourlyCard.innerHTML = `
                <div class="hourly-time">${timeString}</div>
                <img class="hourly-icon" src="${iconUrl}" alt="icone">
                <div class="hourly-temp">${Math.round(item.main.temp)}°C</div>
            `;
            hourlyForecastList.appendChild(hourlyCard);
        });
    }
    // 6. gestion de la roue du destin
    const spinBtn = $id('spin-btn');
    const wheelResult = $id('wheel-result');

    // La liste des idées d'activités
    const wheelOptions = [
        "Soirée canapé & Animés 🍿",
        "resto 🍽️",
        "Balade moto 🏍️",
        "Jeu coop 🎮",
        "On commande des pizzas ! 🍕",
        "Bowling 🎳",
        "Ciné ou film à la maison 🎬",
        "Soirée jeux de société 🎲",
        "rando 👟"
    ];

    let isSpinning = false;

    spinBtn.addEventListener('click', () => {
        // Si la roue tourne déjà, on empêche de recliquer
        if (isSpinning) return;
    
        isSpinning = true;
        spinBtn.textContent = "Ça tourne... ⏳";
        wheelResult.classList.add('spinning');
    
        let spins = 0;
        const maxSpins = 20;
    
        // Intervalle pour créer l'effet "machine à sous"
        const spinInterval = setInterval(() => {
            // Choix aléatoire pour l'animation
            const randomTempIndex = Math.floor(Math.random() * wheelOptions.length);
            wheelResult.textContent = wheelOptions[randomTempIndex];
            spins++;
        
            // Quand on atteint le max, on arrête la roue sur un choix final
            if (spins >= maxSpins) {
                clearInterval(spinInterval);
            
                // Le vrai choix final
                const finalIndex = Math.floor(Math.random() * wheelOptions.length);
            
                wheelResult.classList.remove('spinning');
                wheelResult.textContent = wheelOptions[finalIndex];
            
                spinBtn.textContent = "Relancer !";
                isSpinning = false;
            }
        }, 100);
    });

    fermerMeteo = () => { weatherModal.style.display = 'none'; };
}

// en quittant le dashboard, on referme la fenêtre météo
export function masquer() { fermerMeteo(); }
