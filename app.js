// Χάρτης φαραγγιών Ελλάδας. Τα δεδομένα είναι στο data/canyons.geojson.
const HEX = { 1: "#2e9e5b", 2: "#8bbf3c", 3: "#f0b429", 4: "#e8702a", 5: "#c62f3a", 6: "#c62f3a", 7: "#c62f3a" };
const colorOf = (p) => HEX[p.vertical] || "#7a8a90";

const map = L.map("map", { zoomControl: true }).setView([38.6, 23.5], 6);
const topo = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
  maxZoom: 17, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM | © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)'
});
const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
});
const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
  maxZoom: 19, attribution: "Tiles © Esri"
});
topo.addTo(map);
L.control.layers({ "Τοπογραφικός": topo, "Δρόμοι (OSM)": osm, "Δορυφορικός": sat }).addTo(map);
L.control.scale({ imperial: false }).addTo(map);

const legend = L.control({ position: "bottomright" });
legend.onAdd = () => {
  const d = L.DomUtil.create("div", "legend");
  d.innerHTML = "<b>Κάθετη δυσκολία</b><br>" +
    [[1, "v1 πολύ εύκολο"], [2, "v2 εύκολο"], [3, "v3 μέτριο"], [4, "v4 δύσκολο"], [5, "v5+ πολύ δύσκολο"]]
      .map(([k, t]) => `<span class="dot" style="background:${HEX[k]}"></span>${t}`).join("<br>") +
    `<br><span class="dot" style="background:#7a8a90"></span>άγνωστο`;
  return d;
};
legend.addTo(map);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const gmaps = (ll) => `https://www.google.com/maps/dir/?api=1&destination=${ll[0]},${ll[1]}`;
const fmtTimes = (p) => [p.time_approach && `προσέγγιση ${p.time_approach}`, p.time_descent && `κατάβαση ${p.time_descent}`, p.time_return && `επιστροφή ${p.time_return}`].filter(Boolean).join(" · ");

function popupHtml(p) {
  const rows = [
    ["Δυσκολία", p.grade ? `<span class="badge" style="background:${colorOf(p)}">${esc(p.grade)}</span>` : "δεν έχει βαθμολογηθεί"],
    ["Ραπέλ", p.rappels],
    ["Μέγιστο ραπέλ", p.max_rappel_m && `${p.max_rappel_m} m`],
    ["Σχοινί", p.rope],
    ["Μήκος", p.length_m && `${p.length_m} m`],
    ["Χρόνοι", fmtTimes(p)],
    ["Shuttle", p.shuttle_km && `${p.shuttle_km} km μεταξύ εισόδου και εξόδου`],
    ["Νερό", p.water],
    ["Εποχή", p.season],
    ["Βαθμός (OpenCanyon)", p.rating != null && `${p.rating}/5`],
  ].filter(([, v]) => v != null && v !== "");
  const links = [];
  if (p.parking_entry) links.push(`<a href="${gmaps(p.parking_entry)}" target="_blank" rel="noopener">🚗 Πάρκινγκ εισόδου</a>`);
  if (p.parking_exit && String(p.parking_exit) !== String(p.parking_entry)) links.push(`<a href="${gmaps(p.parking_exit)}" target="_blank" rel="noopener">🚗 Πάρκινγκ εξόδου</a>`);
  links.push(`<button data-share="${esc(p.id)}">🔗 Κοινοποίηση</button>`);
  const src = (p.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(", ");
  return `<div class="popup">
    <h3>${esc(p.name_el || p.name)}</h3>
    <div class="sub">${p.name_el ? esc(p.name) + " · " : ""}${esc(p.area)}</div>
    <table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${typeof v === "string" && v.startsWith("<") ? v : esc(v)}</td></tr>`).join("")}</table>
    ${p.notes ? `<div class="notes">${esc(p.notes)}</div>` : ""}
    <div class="links">${links.join("")}</div>
    <div class="src">Πηγή: ${src}${p.verified ? "" : " · μη επαληθευμένο"}</div>
  </div>`;
}

const items = [];
const routeLayer = L.layerGroup().addTo(map);
let activeId = null;

function select(id, { fly = true } = {}) {
  const it = items.find((x) => x.p.id === id);
  if (!it) return;
  activeId = id;
  routeLayer.clearLayers();
  const p = it.p;
  if (p.end) L.polyline([p.start, p.end], { color: colorOf(p), weight: 4, dashArray: "6 6" }).addTo(routeLayer);
  if (p.end) L.circleMarker(p.end, { radius: 5, color: "#fff", weight: 2, fillColor: "#333", fillOpacity: 1 }).bindTooltip("Τέλος").addTo(routeLayer);
  [["parking_entry", "Π είσοδος"], ["parking_exit", "Π έξοδος"]].forEach(([k, t]) => {
    if (p[k]) L.marker(p[k], { icon: L.divIcon({ className: "", html: '<div style="background:#1d4ed8;color:#fff;font-weight:700;border-radius:4px;width:20px;height:20px;text-align:center;line-height:20px;border:2px solid #fff">P</div>', iconSize: [24, 24] }) }).bindTooltip(t).addTo(routeLayer);
  });
  if (fly) {
    map.once("moveend", () => it.marker.openPopup());
    map.flyTo(p.start, Math.max(map.getZoom(), 14), { duration: 0.8 });
  } else it.marker.openPopup();
  history.replaceState(null, "", "#" + id);
  document.querySelectorAll("#list li").forEach((li) => li.classList.toggle("active", li.dataset.id === id));
  document.getElementById("panel").classList.remove("open");
  tb.textContent = "Λίστα"; tb.setAttribute("aria-expanded", false);
}

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 1800);
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-share]");
  if (!b) return;
  const url = location.origin + location.pathname + "#" + b.dataset.share;
  try {
    if (navigator.share) await navigator.share({ title: document.title, url });
    else { await navigator.clipboard.writeText(url); toast("Ο σύνδεσμος αντιγράφηκε"); }
  } catch { /* ο χρήστης ακύρωσε */ }
});

function render() {
  const q = document.getElementById("q").value.trim().toLowerCase();
  const area = document.getElementById("area").value;
  const vmax = +document.getElementById("vmax").value;
  const list = document.getElementById("list");
  list.innerHTML = "";
  let n = 0;
  items.forEach(({ p, marker }) => {
    const hay = [p.name, p.name_el, p.area].join(" ").toLowerCase();
    const ok = (!q || hay.includes(q)) && (!area || p.area === area) && (vmax >= 7 || (p.vertical && p.vertical <= vmax));
    if (ok) {
      n++;
      marker.addTo(map);
      const li = document.createElement("li");
      li.dataset.id = p.id;
      if (p.id === activeId) li.classList.add("active");
      li.innerHTML = `<span class="dot" style="background:${colorOf(p)}"></span><div><div class="name">${esc(p.name_el || p.name)}</div><div class="meta">${esc(p.area)}${p.grade ? " · " + esc(p.grade) : ""}${p.rappels ? " · " + p.rappels + " ραπέλ" : ""}${p.max_rappel_m ? " · max " + p.max_rappel_m + " m" : ""}</div></div>`;
      li.onclick = () => select(p.id);
      list.appendChild(li);
    } else marker.remove();
  });
  document.getElementById("count").textContent = `${n} από ${items.length} φαράγγια`;
}

fetch("data/canyons.geojson")
  .then((r) => r.json())
  .then((fc) => {
    fc.features
      .sort((a, b) => (a.properties.name_el || a.properties.name).localeCompare(b.properties.name_el || b.properties.name, "el"))
      .forEach((f) => {
        const p = f.properties;
        p.start = [f.geometry.coordinates[1], f.geometry.coordinates[0]];
        const marker = L.circleMarker(p.start, { radius: 8, color: "#fff", weight: 2, fillColor: colorOf(p), fillOpacity: 0.95 })
          .bindPopup(popupHtml(p), { maxWidth: 320, autoPanPaddingTopLeft: [50, 70], autoPanPaddingBottomRight: [20, 20] })
          .bindTooltip(p.name_el || p.name);
        marker.on("click", () => select(p.id, { fly: false }));
        items.push({ p, marker });
      });
    const areas = [...new Set(items.map((x) => x.p.area))].sort((a, b) => a.localeCompare(b, "el"));
    const sel = document.getElementById("area");
    areas.forEach((a) => sel.insertAdjacentHTML("beforeend", `<option>${esc(a)}</option>`));
    ["q", "area", "vmax"].forEach((id) => document.getElementById(id).addEventListener("input", render));
    render();
    const h = decodeURIComponent(location.hash.slice(1));
    if (h) select(h);
    window.addEventListener("hashchange", () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (id && id !== activeId) select(id);
    });
  })
  .catch(() => toast("Δεν φορτώθηκαν τα δεδομένα"));

const tb = document.getElementById("toggle-list");
tb.onclick = () => {
  const open = document.getElementById("panel").classList.toggle("open");
  tb.setAttribute("aria-expanded", open);
  tb.textContent = open ? "Χάρτης" : "Λίστα";
};
