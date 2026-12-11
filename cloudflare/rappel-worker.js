// SERVICE DE RAPPELS (Cloudflare Workers, offre gratuite)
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
const SERVEURS_OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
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
    // un serveur après l'autre : le premier qui répond correctement gagne
    for (const url of SERVEURS_OVERPASS) {
        try {
            const r = await fetch(url, {
                method: "POST",
                body: "data=" + encodeURIComponent(requete),
                headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "Maison-site-perso/1.0", "Accept": "application/json" },
                signal: AbortSignal.timeout(55000)
            });
            const texte = await r.text();
            if (r.ok && texte.trim().startsWith("{")) return reponse(texte, 200, "application/json; charset=utf-8");
            erreurs.push(`${new URL(url).host} ${r.status}`);
        } catch (e) { erreurs.push(`${new URL(url).host} ${e.name}`); }
    }
    return reponse("Overpass indisponible : " + erreurs.join(", "), 502);
}

export default {
    async fetch(request) {
        if (new URL(request.url).pathname === "/lieux") return lieux(request);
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
    }
};
