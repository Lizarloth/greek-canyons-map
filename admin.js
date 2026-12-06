{
const R = window.CanyonReports;
const sb = R.client;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let names = {};
let tab = "pending";

async function start() {
  if (!R.enabled) { $("app").textContent = "Το Supabase δεν έχει ρυθμιστεί ακόμα στο config.js."; return; }
  try {
    const fc = await fetch("data/canyons.geojson").then((r) => r.json());
    fc.features.forEach((f) => { names[f.properties.id] = f.properties.name_el || f.properties.name; });
  } catch { /* */ }
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return login();
  $("who").innerHTML = `${esc(session.user.email)} · <button class="linkbtn" id="lo">Αποσύνδεση</button>`;
  $("lo").onclick = async () => { await sb.auth.signOut(); location.reload(); };
  const { data: isAdmin } = await sb.rpc("is_admin");
  if (!isAdmin) { $("app").innerHTML = `Ο λογαριασμός σου δεν είναι admin. Ζήτα από τον διαχειριστή να σε προσθέσει (ο κωδικός χρήστη σου: <code>${esc(session.user.id)}</code>).`; return; }
  render();
}

async function render() {
  const q = sb.from("checkins").select("*").order("created_at", { ascending: false }).limit(100);
  const { data, error } = await (tab === "pending" ? q.eq("status", "pending") : q.neq("status", "pending"));
  if (error) { $("app").textContent = error.message; return; }
  $("app").innerHTML = `<div class="tabs"><button class="chip${tab === "pending" ? " on" : ""}" data-tab="pending">Σε αναμονή</button><button class="chip${tab === "done" ? " on" : ""}" data-tab="done">Εγκεκριμένες / απορριφθείσες</button></div>
    ${data.length ? "" : '<div class="muted">Καμία αναφορά.</div>'}
    ${data.map((r) => {
      const ph = (r.photos || []).map((p) => { const u = sb.storage.from("checkin-photos").getPublicUrl(p).data.publicUrl; return `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt=""></a>`; }).join("");
      return `<div class="card">
        <div class="cn"><a href="./#${esc(r.canyon_id)}" target="_blank" rel="noopener">${esc(names[r.canyon_id] || r.canyon_id)}</a> · ${esc(r.display_name)} · ${esc(r.descent_date)}</div>
        <div class="muted">Στάλθηκε ${new Date(r.created_at).toLocaleString("el-GR")} · κατάσταση: ${r.status === "approved" ? "εγκεκριμένη" : r.status === "rejected" ? "απορρίφθηκε" : "σε αναμονή"}</div>
        <div class="rchips"><span>Νερό: ${esc(R.WATER[r.water_level])}</span><span>Αγκυρώσεις: ${esc(R.ANCH[r.anchors])}</span><span>${r.completed ? "Ολοκληρώθηκε" : "Δεν ολοκληρώθηκε"}</span></div>
        ${r.obstacles ? `<div class="robs"><b>Εμπόδια:</b> ${esc(r.obstacles)}</div>` : ""}
        ${r.comment ? `<div class="rcom">${esc(r.comment)}</div>` : ""}
        ${ph ? `<div class="rph">${ph}</div>` : ""}
        <div class="acts">
          ${r.status !== "approved" ? `<button class="cta" data-set="approved" data-id="${r.id}">Έγκριση</button>` : ""}
          ${r.status !== "rejected" ? `<button class="rej" data-set="rejected" data-id="${r.id}">${r.status === "approved" ? "Απόκρυψη" : "Απόρριψη"}</button>` : ""}
          <button class="ghost" data-del="${r.id}">Διαγραφή</button>
        </div></div>`;
    }).join("")}`;
}

document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-tab]"), s = e.target.closest("[data-set]"), d = e.target.closest("[data-del]");
  if (t) { tab = t.dataset.tab; render(); }
  if (s) {
    const { data: { session } } = await sb.auth.getSession();
    const { error } = await sb.from("checkins").update({ status: s.dataset.set, reviewed_at: new Date().toISOString(), reviewed_by: session.user.id }).eq("id", s.dataset.id);
    if (error) alert(error.message); else render();
  }
  if (d) {
    if (!confirm("Οριστική διαγραφή της αναφοράς; Δεν αναιρείται.")) return;
    const { data: row } = await sb.from("checkins").select("photos").eq("id", d.dataset.del).single();
    if (row && row.photos && row.photos.length) await sb.storage.from("checkin-photos").remove(row.photos);
    const { error } = await sb.from("checkins").delete().eq("id", d.dataset.del);
    if (error) alert(error.message); else render();
  }
});

function login() {
  $("app").innerHTML = `<div class="mbody"><h2>Σύνδεση διαχειριστή</h2><p class="muted">Σύνδεση με τον λογαριασμό Google που έχει δηλωθεί ως admin.</p><div class="mact" style="justify-content:flex-start"><button class="gbtn" id="g">Σύνδεση με Google</button></div><div class="err" id="e1"></div></div>`;
  $("g").onclick = async () => {
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
    if (error) $("e1").textContent = error.message;
  };
}

start();
}
