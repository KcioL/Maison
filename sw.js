// Notifications du site (rien n'est mis en cache : le site se charge toujours en ligne)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
    let d = {};
    try { d = e.data ? e.data.json() : {}; } catch { d = { texte: e.data ? e.data.text() : "" }; }
    const options = {
        body: d.texte || "",
        tag: d.tag || undefined,
        renotify: !!d.tag,
        icon: "commun/logos/maison-192.png",
        badge: "commun/logos/maison-192.png",
        data: { url: d.url || "#/" }
    };
    // titre vide : l'iPhone affiche déjà « from Maison » ; titre normal en secours
    const titre = d.titre && d.titre !== "Maison" ? d.titre : "";
    e.waitUntil(self.registration.showNotification(titre, options)
        .catch(() => self.registration.showNotification(titre || "Maison", options)));
});

// toucher la notification ouvre le site au bon endroit
self.addEventListener("notificationclick", (e) => {
    e.notification.close();
    const url = new URL(e.notification.data?.url || "#/", self.registration.scope).href;
    e.waitUntil((async () => {
        const fenetres = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        const f = fenetres.find(c => c.url.startsWith(self.registration.scope));
        if (f) {
            await f.focus();
            try { await f.navigate(url); } catch { f.postMessage({ aller: url }); }
            return;
        }
        await self.clients.openWindow(url);
    })());
});
