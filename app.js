// Χάρτης φαραγγιών Ελλάδας. Όλα τα δεδομένα: data/canyons.geojson
{
// Ρυθμίσεις προειδοποίησης βροχής (mm). Άλλαξέ τες ελεύθερα.
const RAIN = {
  pastDays: 3,        // πόσες προηγούμενες μέρες μετράμε
  pastCaution: 10,    // σύνολο mm τις προηγούμενες μέρες για «Προσοχή»
  pastWarn: 25,       // σύνολο mm τις προηγούμενες μέρες για «Υψηλός κίνδυνος»
  aheadDays: 3,       // πόσες μέρες μπροστά (σήμερα + 2)
  dayCaution: 5,      // mm σε μία μέρα πρόγνωσης για «Προσοχή»
  dayWarn: 20,        // mm σε μία μέρα πρόγνωσης για «Υψηλός κίνδυνος»
};
const HEX = { 1: "#1e8e3e", 2: "#7cb342", 3: "#f9ab00", 4: "#e8710a", 5: "#d93025", 6: "#d93025", 7: "#d93025" };
const VLABEL = { 1: "Πολύ εύκολο", 2: "Εύκολο", 3: "Μέτριο", 4: "Δύσκολο", 5: "Πολύ δύσκολο", 6: "Ακραίο", 7: "Ακραίο" };
const V_TXT = { 1: "ελάχιστα ή καθόλου ραπέλ", 2: "λίγα, μικρά ραπέλ (έως ~10 m)", 3: "ραπέλ έως ~30 m, απαιτεί τεχνική", 4: "πολλά ή μεγάλα ραπέλ, καλή τεχνική", 5: "ραπέλ άνω των 30 m, σύνθετες στάσεις" };
const A_TXT = { 1: "χωρίς ή με ελάχιστο κολύμπι", 2: "λίγο κολύμπι, ήρεμα νερά", 3: "κολύμπι, άλματα, ροή", 4: "ισχυρή ροή, ρεύματα", 5: "πολύ ισχυρή ροή" };
const C_TXT = { I: "σύντομο, εύκολη διαφυγή", II: "μισή μέρα, διαφυγή συνήθως εφικτή", III: "σχεδόν όλη μέρα, περιορισμένη διαφυγή", IV: "ολοήμερο, δύσκολη διαφυγή", V: "πολύ μακρύ, σχεδόν χωρίς διαφυγή", VI: "πολυήμερο" };
const colorOf = (p) => HEX[p.vertical] || "#80868b";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mins = (t) => { if (!t) return 0; const h = /(\d+)h/.exec(t), m = /h(\d+)|(\d+)min/.exec(t); return (h ? +h[1] * 60 : 0) + (m ? +(m[1] || m[2]) : 0); };
const fmtMin = (n) => (n >= 60 ? Math.floor(n / 60) + "ώ" + (n % 60 ? " " + (n % 60) + "λ" : "") : n + "λ");
const gmaps = (ll) => `https://www.google.com/maps/dir/?api=1&destination=${ll[0]},${ll[1]}`;
const I = {
  dir: '<path d="M21.7 11.3l-9-9a1 1 0 0 0-1.4 0l-9 9a1 1 0 0 0 0 1.4l9 9a1 1 0 0 0 1.4 0l9-9a1 1 0 0 0 0-1.4zM14 14.5V12h-4v3H8v-4a1 1 0 0 1 1-1h5V7.5l3.5 3.5-3.5 3.5z"/>',
  share: '<path d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8a3 3 0 1 0-3-3c0 .2 0 .5.1.7L8 9.8A3 3 0 1 0 8 14.2l7.1 4.2c-.1.2-.1.4-.1.6a2.9 2.9 0 1 0 3-2.9z"/>',
  zoom: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm8.9 3A9 9 0 0 0 13 3.1V1h-2v2.1A9 9 0 0 0 3.1 11H1v2h2.1a9 9 0 0 0 7.9 7.9V23h2v-2.1a9 9 0 0 0 7.9-7.9H23v-2h-2.1zM12 19a7 7 0 1 1 0-14 7 7 0 0 1 0 14z"/>',
  web: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-3a15.7 15.7 0 0 0-1.3-3.6A8 8 0 0 1 18.9 8zM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.4 1.1-2.8 1.9-4zM4.3 14a8.2 8.2 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4H4.3zm.8 2h3c.3 1.3.8 2.5 1.3 3.6A8 8 0 0 1 5.1 16zm3-8h-3a8 8 0 0 1 4.3-3.6C8.9 5.5 8.4 6.7 8.1 8zM12 20c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.4-1.1 2.8-1.9 4zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4zm.3 5.6c.5-1.1 1-2.3 1.3-3.6h3a8 8 0 0 1-4.3 3.6zm1.8-5.6a16.5 16.5 0 0 0 0-4h3.4a8.2 8.2 0 0 1 0 4h-3.4z"/>',
  park: '<path d="M13 3H6v18h4v-6h3a6 6 0 0 0 0-12zm.2 8H10V7h3.2a2 2 0 0 1 0 4z"/>',
  flag: '<path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6z"/>',
  rope: '<path d="M12 2a3 3 0 0 0-1 5.8V22h2V7.8A3 3 0 0 0 12 2zm0 4a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/>',
  water: '<path d="M12 2s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z"/>',
  cal: '<path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14v11z"/>',
  car: '<path d="M18.9 6a1.5 1.5 0 0 0-1.4-1h-11c-.7 0-1.2.4-1.4 1L3 12v8a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h12v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-8l-2.1-6zM6.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm11 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM5 11l1.5-4.5h11L19 11H5z"/>',
  info: '<path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16z"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24">${I[k]}</svg>`;
const pinSvg = (c, cls = "") => `<svg class="${cls}" viewBox="0 0 28 36" width="28" height="36"><path d="M14 1C7 1 1.5 6.4 1.5 13.3 1.5 22.6 14 35 14 35s12.5-12.4 12.5-21.7C26.5 6.4 21 1 14 1z" fill="${c}" stroke="#fff" stroke-width="1.5"/><circle cx="14" cy="13" r="4.6" fill="#fff"/></svg>`;

// Χάρτης
const map = L.map("map", { zoomControl: false, attributionControl: true }).setView([38.4, 23.6], 7);
// Κύριο υπόβαθρο: OpenFreeMap (δωρεάν, χωρίς κλειδί). Αν δεν υποστηρίζεται WebGL, πέφτουμε σε OSM.
const ATTR = '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';
let voyager;
try {
  const gl = document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl");
  if (!window.maplibregl || !L.maplibreGL || !gl) throw 0;
  voyager = L.maplibreGL({ style: "https://tiles.openfreemap.org/styles/liberty", attribution: ATTR });
} catch {
  voyager = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
}
const topo = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
  maxZoom: 17, attribution: '© OpenStreetMap, SRTM | © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' });
const sat = L.layerGroup([
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imagery © Esri" }),
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19 }),
]);
L.control.zoom({ position: "bottomright" }).addTo(map);
// Επιλογή χάρτη (θυμάται την τελευταία επιλογή)
const BASES = [
  { id: "map", label: "Χάρτης", layer: voyager, thumb: "https://tile.openstreetmap.org/7/71/49.png" },
  { id: "terrain", label: "Ανάγλυφο", layer: topo, thumb: "https://a.tile.opentopomap.org/7/71/49.png" },
  { id: "sat", label: "Δορυφόρος", layer: sat, thumb: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/7/49/71" },
];
let baseNow = null;
function setBase(id) {
  const b = BASES.find((x) => x.id === id) || BASES[0];
  if (baseNow) map.removeLayer(baseNow.layer);
  b.layer.addTo(map);
  baseNow = b;
  try { localStorage.setItem("base", b.id); } catch { /* ιδιωτική περιήγηση */ }
  document.querySelectorAll(".bases button").forEach((x) => x.classList.toggle("on", x.dataset.base === b.id));
}
const baseCtl = L.control({ position: "topright" });
baseCtl.onAdd = () => {
  const d = L.DomUtil.create("div", "bases");
  d.innerHTML = BASES.map((b) => `<button data-base="${b.id}" title="${b.label}"><img src="${b.thumb}" alt=""><span>${b.label}</span></button>`).join("");
  L.DomEvent.disableClickPropagation(d);
  d.addEventListener("click", (e) => { const b = e.target.closest("[data-base]"); if (b) setBase(b.dataset.base); });
  return d;
};
baseCtl.addTo(map);
let savedBase = null;
try { savedBase = localStorage.getItem("base"); } catch { /* */ }
setBase(savedBase || "map");
L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
const legend = L.control({ position: "bottomright" });
legend.onAdd = () => {
  const d = L.DomUtil.create("div", "legend");
  d.innerHTML = [1, 2, 3, 4, 5].map((k) => `<i style="background:${HEX[k]}"></i>v${k} ${VLABEL[k].toLowerCase()}`).join("<br>");
  return d;
};
legend.addTo(map);

const items = [];
const route = L.layerGroup().addTo(map);
let active = null;
const filt = { level: null, ops: false };
const isMobile = () => matchMedia("(max-width: 720px)").matches;
const side = $("side");
const setSheet = (s) => { side.classList.remove("peek", "half"); if (s) side.classList.add(s); };

function iconFor(p, sel) {
  return L.divIcon({ className: "", html: pinSvg(colorOf(p), "pin" + (sel ? " sel" : "")), iconSize: [28, 36], iconAnchor: [14, 35], tooltipAnchor: [12, -20] });
}

function hero(p) {
  const c = colorOf(p);
  return `<div class="hero" style="background:linear-gradient(180deg,${c}33,${c}11)"><svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice">
    <path d="M0 120V30l60 20 40-35 50 40 30-25v90z" fill="${c}" opacity=".35"/>
    <path d="M400 120V20l-50 30-40-30-60 45-30-20v75z" fill="${c}" opacity=".35"/>
    <path d="M0 120V60l50 15 40-25 45 40 15 30z" fill="${c}" opacity=".6"/>
    <path d="M400 120V55l-40 20-45-30-40 45-25 30z" fill="${c}" opacity=".6"/>
    <path d="M180 120c5-25 15-45 20-70 5 25 15 45 20 70z" fill="#4fa3e0" opacity=".7"/>
  </svg></div>`;
}

function detailHtml(p) {
  const tot = mins(p.time_approach) + mins(p.time_descent) + mins(p.time_return);
  const stars = p.rating != null ? "★★★★★".slice(0, Math.round(p.rating)) + "☆☆☆☆☆".slice(0, 5 - Math.round(p.rating)) : "";
  const dest = p.parking_entry || p.start;
  const src = (p.sources || [])[0];
  const stat = (v, l) => `<div><b>${v ?? "–"}</b><span>${l}</span></div>`;
  const row = (ic, k, v) => (v == null || v === "" || v === false || v === 0 ? "" : `<div class="row">${svg(ic)}<div><div class="k">${k}</div><div>${v}</div></div></div>`);
  const ll = (a) => `${a[0].toFixed(5)}, ${a[1].toFixed(5)}`;
  const gradeTxt = p.grade ? [p.vertical && `v${p.vertical}: ${V_TXT[p.vertical] || ""}`, p.aquatic && `a${p.aquatic}: ${A_TXT[p.aquatic] || ""}`, p.commitment && `${p.commitment}: ${C_TXT[p.commitment] || ""}`].filter(Boolean).map(esc).join("<br>") : null;
  const ops = (p.operators || []).map((o) => `<div class="op">
      <div class="n">${esc(o.name)}</div>
      ${o.offer ? `<div class="o">${esc(o.offer)}</div>` : ""}
      <div class="facts">${[o.season, o.duration, o.min_age && "Ηλικία " + o.min_age, o.price_from && "Από " + o.price_from].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("")}</div>
      ${o.details ? `<p>${esc(o.details)}</p>` : ""}
      <div class="lk">${(o.links || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)} ↗</a>`).join("")}</div>
    </div>`).join("");
  return `${hero(p)}
  <div class="dhead">
    <h2>${esc(p.name_el || p.name)}</h2>
    <div class="sub">${p.name_el ? esc(p.name) + " · " : ""}${esc(p.area)}</div>
    <div class="rating">${p.grade ? `<span class="grade" style="background:${colorOf(p)}">${esc(p.grade)}</span> ${esc(VLABEL[p.vertical] || "")}` : "Χωρίς βαθμολογία δυσκολίας"}
      ${p.rating != null ? ` · <span>${p.rating}</span><span class="stars">${stars}</span>` : ""}</div>
  </div>
  <div class="actions">
    <a class="act primary" href="${gmaps(dest)}" target="_blank" rel="noopener"><span class="c">${svg("dir")}</span>Οδηγίες</a>
    <button class="act" data-share="${esc(p.id)}"><span class="c">${svg("share")}</span>Κοινοποίηση</button>
    <button class="act" data-zoom="${esc(p.id)}"><span class="c">${svg("zoom")}</span>Εστίαση</button>
    ${src ? `<a class="act" href="${esc(src.url)}" target="_blank" rel="noopener"><span class="c">${svg("web")}</span>Πηγή</a>` : ""}
  </div>
  <div class="stats">${stat(p.rappels, "ραπέλ")}${stat(p.max_rappel_m && p.max_rappel_m + " m", "μέγ. ραπέλ")}${stat(p.length_m && (p.length_m >= 1000 ? (p.length_m / 1000).toFixed(1) + " km" : p.length_m + " m"), "μήκος")}${stat(tot ? fmtMin(tot) : null, "συνολικά")}</div>
  <div class="sec" id="wx"><h3>Καιρός και βροχή</h3><div class="empty">Φόρτωση πρόγνωσης…</div></div>
  <div class="sec" id="reports"></div>
  ${(p.time_approach || p.time_descent || p.time_return) ? `<div class="sec"><h3>Χρόνοι</h3><div class="timeline">
    <div><b>${esc(p.time_approach || "–")}</b><span>προσέγγιση</span></div><div><b>${esc(p.time_descent || "–")}</b><span>κατάβαση</span></div><div><b>${esc(p.time_return || "–")}</b><span>επιστροφή</span></div></div></div>` : ""}
  <div class="sec"><h3>Τεχνικά στοιχεία</h3>
    ${row("info", "Βαθμολογία", gradeTxt)}
    ${row("rope", "Σχοινί", p.rope && esc(p.rope))}
    ${row("water", "Νερό", p.water && esc(p.water))}
    ${row("cal", "Εποχή", p.season && esc(p.season))}
    ${row("rope", "Αγκυρώσεις", p.anchors && esc(p.anchors))}
    ${row("cal", "Τελευταία γνωστή κατάβαση", p.last_descent && esc(p.last_descent))}
    ${row("car", "Shuttle", p.shuttle_km && `${p.shuttle_km} km με αυτοκίνητο από την έξοδο στην είσοδο`)}
  </div>
  <div class="sec"><h3>Πρόσβαση</h3>
    ${row("park", "Πάρκινγκ εισόδου", p.parking_entry && `<a href="${gmaps(p.parking_entry)}" target="_blank" rel="noopener">${ll(p.parking_entry)}</a>`)}
    ${row("park", "Πάρκινγκ εξόδου", p.parking_exit && String(p.parking_exit) !== String(p.parking_entry) && `<a href="${gmaps(p.parking_exit)}" target="_blank" rel="noopener">${ll(p.parking_exit)}</a>`)}
    ${row("flag", "Αρχή φαραγγιού", ll(p.start))}
    ${row("flag", "Τέλος φαραγγιού", p.end && ll(p.end))}
  </div>
  <div class="sec"><h3>Οργανωμένες εκδρομές</h3>${ops || '<div class="empty">Δεν έχουμε καταγράψει ακόμα εταιρεία που να το κάνει. Αν ξέρεις κάποια, πρόσθεσέ τη στο <a href="https://github.com/Lizarloth/greek-canyons-map" target="_blank" rel="noopener">GitHub</a> ή γράψε στο group.</div>'}</div>
  ${p.notes ? `<div class="sec"><h3>Σημειώσεις</h3><div class="note">${esc(p.notes)}</div></div>` : ""}
  <div class="sec"><h3>Πηγές</h3><ul class="src">${(p.sources || []).map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a></li>`).join("")}</ul></div>
  <div class="disclaimer">${p.verified ? "Επαληθευμένο από την ομάδα." : "Μη επαληθευμένο από την ομάδα."} Οι πληροφορίες είναι ενδεικτικές και δεν αποτελούν οδηγό ασφαλείας. Τιμές και προγράμματα εταιρειών αλλάζουν, έλεγξε στη σελίδα τους.</div>`;
}

// Καιρός: Open-Meteo (δωρεάν, χωρίς κλειδί, CC BY 4.0)
const wxCache = {};
const WMO = (c) => (c === 0 ? ["☀️", "Αίθριος"] : c <= 2 ? ["🌤️", "Λίγα σύννεφα"] : c === 3 ? ["☁️", "Συννεφιά"] : c <= 48 ? ["🌫️", "Ομίχλη"]
  : c <= 57 ? ["🌦️", "Ψιχάλα"] : c <= 67 ? ["🌧️", "Βροχή"] : c <= 77 ? ["🌨️", "Χιόνι"] : c <= 82 ? ["🌧️", "Μπόρες"] : c <= 86 ? ["🌨️", "Χιονόπτωση"] : ["⛈️", "Καταιγίδα"]);
const DAYS = ["Κυρ", "Δευ", "Τρί", "Τετ", "Πέμ", "Παρ", "Σάβ"];
const r1 = (x) => Math.round(x * 10) / 10;

function rainRisk(d) {
  const today = d.time.indexOf(d.today);
  const past = d.precipitation_sum.slice(Math.max(0, today - RAIN.pastDays), today).reduce((s, x) => s + (x || 0), 0);
  const ahead = d.precipitation_sum.slice(today, today + RAIN.aheadDays).map((x) => x || 0);
  const aheadMax = Math.max(0, ...ahead);
  const why = [];
  let level = 0;
  if (past >= RAIN.pastWarn) { level = 2; why.push(`Έπεσαν ${r1(past)} mm βροχής τις τελευταίες ${RAIN.pastDays} ημέρες. Το φαράγγι μπορεί να έχει ακόμα αυξημένη ροή.`); }
  else if (past >= RAIN.pastCaution) { level = 1; why.push(`Έπεσαν ${r1(past)} mm βροχής τις τελευταίες ${RAIN.pastDays} ημέρες. Η ροή μπορεί να είναι αυξημένη.`); }
  if (aheadMax >= RAIN.dayWarn) { level = 2; why.push(`Προβλέπονται έως ${r1(aheadMax)} mm σε μία μέρα τις επόμενες ${RAIN.aheadDays} ημέρες. Κίνδυνος απότομης αύξησης νερού.`); }
  else if (aheadMax >= RAIN.dayCaution) { level = Math.max(level, 1); why.push(`Προβλέπεται βροχή έως ${r1(aheadMax)} mm σε μία μέρα τις επόμενες ${RAIN.aheadDays} ημέρες.`); }
  if (!why.length) why.push(`Χωρίς σημαντική βροχή τις τελευταίες ${RAIN.pastDays} ημέρες (${r1(past)} mm) ούτε στην πρόγνωση.`);
  return { level, why, past, today };
}

function wxHtml(p, data) {
  const d = data.daily;
  d.today = d.time[RAIN.pastDays];
  const risk = rainRisk(d);
  const L = [["ok", "Χαμηλός κίνδυνος από βροχή"], ["caution", "Προσοχή: βροχή"], ["warn", "Υψηλός κίνδυνος: νερό"]][risk.level];
  const days = d.time.map((t, i) => {
    const dt = new Date(t + "T12:00:00");
    const [ic, txt] = WMO(d.weather_code[i]);
    const rain = d.precipitation_sum[i] || 0;
    return `<div class="wd${i < risk.today ? " past" : ""}${i === risk.today ? " now" : ""}" title="${txt}">
      <span class="dn">${i === risk.today ? "Σήμερα" : DAYS[dt.getDay()]}</span><span class="wi">${ic}</span>
      <span class="tt">${Math.round(d.temperature_2m_max[i])}° <small>${Math.round(d.temperature_2m_min[i])}°</small></span>
      <span class="rr${rain >= RAIN.dayWarn ? " hi" : rain >= RAIN.dayCaution ? " mid" : ""}">${rain ? r1(rain) + " mm" : "–"}</span></div>`;
  }).join("");
  const [lat, lon] = p.start;
  return `<h3>Καιρός και βροχή</h3>
    <div class="risk ${L[0]}"><b>${L[1]}</b>${risk.why.map((w) => `<div>${esc(w)}</div>`).join("")}</div>
    <div class="wdays">${days}</div>
    <div class="wxnote">Οι γκρι μέρες είναι οι προηγούμενες ${RAIN.pastDays}. Η βροχή μετριέται στο σημείο εισόδου· σε μεγάλη λεκάνη απορροής μπορεί να έχει βρέξει πιο ψηλά ενώ εδώ όχι. Ενδεικτική εκτίμηση, όχι εγγύηση ασφάλειας: ρώτα ντόπιους ή εταιρείες για την τρέχουσα ροή.</div>
    <div class="wxlinks">
      <a href="https://www.windy.com/?rain,${lat},${lon},11,m:${lat.toFixed(3)},${lon.toFixed(3)}" target="_blank" rel="noopener">Windy ↗</a>
      <a href="https://poseidon.hcmr.gr/map?model=meteo&param=custom" target="_blank" rel="noopener">Poseidon (ΕΛΚΕΘΕ) ↗</a>
      <a href="https://open-meteo.com/en/docs?latitude=${lat}&longitude=${lon}" target="_blank" rel="noopener">Open-Meteo ↗</a>
      <button class="linkbtn" data-windy="${lat},${lon}">Χάρτης βροχής εδώ</button>
    </div>
    <div id="windybox"></div>
    <div class="wxsrc">Πρόγνωση: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0)</div>`;
}

// Μία κλήση για όλα τα φαράγγια, για τη σήμανση στη λίστα
const riskOf = {};
async function loadAllRisks() {
  try {
    const la = items.map((x) => x.p.start[0]).join(","), lo = items.map((x) => x.p.start[1]).join(",");
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&daily=precipitation_sum&past_days=${RAIN.pastDays}&forecast_days=${RAIN.aheadDays}&timezone=Europe%2FAthens`);
    if (!r.ok) return;
    const arr = [].concat(await r.json());
    arr.forEach((x, i) => { const d = x.daily; d.today = d.time[RAIN.pastDays]; riskOf[items[i].p.id] = rainRisk(d).level; });
    render();
  } catch { /* χωρίς σήμανση */ }
}

async function loadWeather(p) {
  const box = () => $("wx");
  try {
    if (!wxCache[p.id] || Date.now() - wxCache[p.id].at > 30 * 60e3) {
      const [lat, lon] = p.start;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&past_days=${RAIN.pastDays}&forecast_days=4&timezone=Europe%2FAthens`;
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      wxCache[p.id] = { at: Date.now(), data: await r.json() };
    }
    if (active && active.p.id === p.id && box()) box().innerHTML = wxHtml(p, wxCache[p.id].data);
  } catch {
    if (box()) box().innerHTML = `<h3>Καιρός και βροχή</h3><div class="empty">Δεν φορτώθηκε η πρόγνωση. Δες στο <a href="https://www.windy.com/?rain,${p.start[0]},${p.start[1]},11" target="_blank" rel="noopener">Windy</a>.</div>`;
  }
}

function select(id, { fly = true, animate = true } = {}) {
  const it = items.find((x) => x.p.id === id);
  if (!it) return;
  if (active) active.marker.setIcon(iconFor(active.p, false)).setZIndexOffset(0);
  active = it;
  it.marker.setIcon(iconFor(it.p, true)).setZIndexOffset(1000);
  const p = it.p;
  route.clearLayers();
  if (p.end) {
    L.polyline([p.start, p.end], { color: "#fff", weight: 8, opacity: 0.9 }).addTo(route);
    L.polyline([p.start, p.end], { color: "#1a73e8", weight: 5 }).addTo(route);
    L.circleMarker(p.end, { radius: 6, color: "#1a73e8", weight: 3, fillColor: "#fff", fillOpacity: 1 }).bindTooltip("Τέλος").addTo(route);
  }
  [["parking_entry", "Πάρκινγκ εισόδου"], ["parking_exit", "Πάρκινγκ εξόδου"]].forEach(([k, t]) => {
    if (p[k]) L.marker(p[k], { icon: L.divIcon({ className: "", html: '<div style="width:20px;height:20px;border-radius:5px;background:#1a73e8;color:#fff;font:700 12px/20px Roboto,sans-serif;text-align:center;border:2px solid #fff;box-shadow:0 1px 3px #0005">P</div>', iconSize: [24, 24] }) }).bindTooltip(t).addTo(route);
  });
  $("detail").innerHTML = detailHtml(p);
  $("detail").hidden = false; $("detail").scrollTop = 0;
  loadWeather(p);
  if (window.CanyonReports) CanyonReports.load(p);
  $("listview").hidden = true; $("chips").hidden = true;
  $("back").hidden = false; $("searchico").style.display = "none";
  $("q").value = p.name_el || p.name;
  if (isMobile()) setSheet("half");
  if (fly) focus(p, animate);
  history.replaceState(null, "", "#" + id);
}

function focus(p, animate = true) {
  const pts = [p.start, p.end, p.parking_entry, p.parking_exit].filter(Boolean);
  const pad = isMobile() ? { paddingTopLeft: [30, 30], paddingBottomRight: [30, innerHeight * 0.6] } : { paddingTopLeft: [440, 60], paddingBottomRight: [60, 60] };
  const b = L.latLngBounds(pts);
  if (animate) map.flyToBounds(b, { ...pad, maxZoom: 15, duration: 0.8 });
  else map.fitBounds(b, { ...pad, maxZoom: 15, animate: false });
}

function back() {
  if (active) active.marker.setIcon(iconFor(active.p, false)).setZIndexOffset(0);
  active = null; route.clearLayers();
  $("detail").hidden = true; $("listview").hidden = false; $("chips").hidden = false;
  $("back").hidden = true; $("searchico").style.display = "";
  $("q").value = ""; render();
  history.replaceState(null, "", location.pathname);
  if (isMobile()) setSheet("peek");
}

function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 1800); }

document.addEventListener("click", async (e) => {
  const w = e.target.closest("[data-windy]");
  if (w) {
    const [la, lo] = w.dataset.windy.split(",");
    $("windybox").innerHTML = `<iframe title="Windy" loading="lazy" src="https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=%C2%B0C&metricWind=km%2Fh&zoom=9&overlay=rain&product=ecmwf&level=surface&lat=${la}&lon=${lo}&detailLat=${la}&detailLon=${lo}&marker=true&message=true"></iframe>`;
    w.remove();
  }
  const s = e.target.closest("[data-share]"), z = e.target.closest("[data-zoom]");
  if (z && active) focus(active.p);
  if (!s) return;
  const url = location.origin + location.pathname + "#" + s.dataset.share;
  try {
    if (navigator.share && isMobile()) await navigator.share({ title: document.title, url });
    else { await navigator.clipboard.writeText(url); toast("Ο σύνδεσμος αντιγράφηκε"); }
  } catch { /* ακύρωση */ }
});

function matches(p) {
  const q = $("q").value.trim().toLowerCase();
  const area = $("area").value;
  const v = p.vertical || 0;
  const lv = filt.level === "easy" ? v && v <= 2 : filt.level === "mid" ? v === 3 : filt.level === "hard" ? v >= 4 : true;
  return (!q || [p.name, p.name_el, p.area].join(" ").toLowerCase().includes(q)) && (!area || p.area === area) && lv && (!filt.ops || (p.operators || []).length);
}

function render(fit) {
  const list = $("list");
  list.innerHTML = "";
  const shown = [];
  items.forEach(({ p, marker }) => {
    if (!matches(p)) { marker.remove(); return; }
    marker.addTo(map); shown.push(p.start);
    const li = document.createElement("li");
    li.innerHTML = `${pinSvg(colorOf(p), "pinico")}<div><div class="name">${esc(p.name_el || p.name)}</div>
      <div class="meta">${p.grade ? esc(p.grade) + " · " : ""}${esc(p.area)}</div>
      <div class="meta">${[p.rappels && p.rappels + " ραπέλ", p.max_rappel_m && "μέγ. " + p.max_rappel_m + " m", p.time_descent && "κατάβαση " + p.time_descent].filter(Boolean).map(esc).join(" · ")}</div>
      ${riskOf[p.id] ? `<div class="rtag ${riskOf[p.id] === 2 ? "r2" : "r1"}">⚠ ${riskOf[p.id] === 2 ? "Υψηλός κίνδυνος: πολλή βροχή" : "Προσοχή: βροχή"}</div>` : ""}
      ${(p.operators || []).length ? `<div class="tag">Οργανωμένες εκδρομές · ${esc(p.operators.map((o) => o.name).filter((n) => !n.startsWith("Διάφοροι")).join(", "))}</div>` : ""}</div>`;
    li.onclick = () => select(p.id);
    list.appendChild(li);
  });
  $("count").textContent = `${shown.length} φαράγγια`;
  if (fit && shown.length) map.flyToBounds(L.latLngBounds(shown), { paddingTopLeft: [isMobile() ? 30 : 440, 40], paddingBottomRight: [40, isMobile() ? 200 : 40], maxZoom: 12, duration: 0.6 });
}

$("q").addEventListener("input", () => { if (active) { active.marker.setIcon(iconFor(active.p, false)); active = null; route.clearLayers(); $("detail").hidden = true; $("listview").hidden = false; $("chips").hidden = false; $("back").hidden = true; $("searchico").style.display = ""; } render(); });
$("q").addEventListener("focus", () => { if (isMobile() && side.classList.contains("peek")) setSheet(null); });
$("area").addEventListener("change", () => { $("area").classList.toggle("on", !!$("area").value); render(true); });
document.querySelectorAll("[data-level]").forEach((b) => b.addEventListener("click", () => {
  filt.level = filt.level === b.dataset.level ? null : b.dataset.level;
  document.querySelectorAll("[data-level]").forEach((x) => x.classList.toggle("on", x.dataset.level === filt.level));
  render(true);
}));
document.querySelector("[data-ops]").addEventListener("click", (e) => { filt.ops = !filt.ops; e.currentTarget.classList.toggle("on", filt.ops); render(true); });
$("back").addEventListener("click", back);
$("handle").addEventListener("click", () => setSheet(side.classList.contains("peek") ? "half" : side.classList.contains("half") ? null : "peek"));
map.on("click", () => { if (isMobile() && !active) setSheet("peek"); });

const labels = () => {
  const show = map.getZoom() >= 9;
  items.forEach(({ marker }) => (show ? marker.openTooltip() : marker.closeTooltip()));
};
map.on("zoomend", labels);

fetch("data/canyons.geojson")
  .then((r) => r.json())
  .then((fc) => {
    fc.features
      .sort((a, b) => (a.properties.name_el || a.properties.name).localeCompare(b.properties.name_el || b.properties.name, "el"))
      .forEach((f) => {
        const p = f.properties;
        p.start = [f.geometry.coordinates[1], f.geometry.coordinates[0]];
        const marker = L.marker(p.start, { icon: iconFor(p, false), title: p.name_el || p.name, riseOnHover: true })
          .bindTooltip(esc(p.name_el || p.name), { permanent: true, direction: "right", className: "lbl", offset: [2, 0] });
        marker.on("click", () => select(p.id));
        items.push({ p, marker });
      });
    [...new Set(items.map((x) => x.p.area))].sort((a, b) => a.localeCompare(b, "el"))
      .forEach((a) => $("area").insertAdjacentHTML("beforeend", `<option>${esc(a)}</option>`));
    render();
    map.fitBounds(L.latLngBounds(items.map((x) => x.p.start)), { paddingTopLeft: [isMobile() ? 20 : 430, 20], paddingBottomRight: [20, isMobile() ? 190 : 20] });
    labels();
    loadAllRisks();
    const h = decodeURIComponent(location.hash.slice(1));
    if (new URLSearchParams(location.search).get("c") && window.CanyonReports) CanyonReports.resume((id) => select(id, { animate: false }));
    else if (h) select(h, { animate: false });
    addEventListener("hashchange", () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && (!active || id !== active.p.id)) select(id); });
  })
  .catch(() => toast("Δεν φορτώθηκαν τα δεδομένα"));
}
