// Check-in / αναφορές κατάστασης (Supabase). Αν δεν έχει ρυθμιστεί το config.js, δείχνει «σύντομα».
window.CanyonReports = (() => {
  const cfg = window.CANYON_CONFIG || {};
  const on = !!(cfg.supabaseUrl && cfg.supabaseKey && window.supabase);
  const sb = on ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } }) : null;
  const BUCKET = "checkin-photos";
  const WATER = { dry: "Ξερό", low: "Χαμηλή ροή", normal: "Κανονική ροή", high: "Υψηλή ροή", dangerous: "Επικίνδυνη ροή" };
  const ANCH = { good: "Καλές", worn: "Φθαρμένες", missing: "Λείπουν ή θέλουν αλλαγή", unknown: "Δεν ξέρω" };
  const WCLS = { dry: "w-ok", low: "w-ok", normal: "w-ok", high: "w-mid", dangerous: "w-bad" };
  const ACLS = { good: "w-ok", worn: "w-mid", missing: "w-bad", unknown: "" };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (id) => document.getElementById(id);
  const daysAgo = (d) => Math.round((Date.now() - new Date(d + "T12:00:00").getTime()) / 864e5);
  const ago = (n) => (n <= 0 ? "σήμερα" : n === 1 ? "χθες" : n < 30 ? `πριν ${n} μέρες` : n < 365 ? `πριν ${Math.round(n / 30)} μήνες` : `πριν ${Math.round(n / 365)} χρόνια`);
  const photoUrl = (path) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  let current = null;

  function card(r) {
    const ph = (r.photos || []).map((p) => `<a href="${esc(photoUrl(p))}" target="_blank" rel="noopener"><img src="${esc(photoUrl(p))}" alt="Φωτογραφία από ${esc(r.display_name)}" loading="lazy"></a>`).join("");
    return `<div class="rep">
      <div class="rh"><b>${esc(r.display_name)}</b><span>${esc(r.descent_date)} · ${ago(daysAgo(r.descent_date))}</span></div>
      <div class="rchips"><span class="${WCLS[r.water_level] || ""}">Νερό: ${esc(WATER[r.water_level])}</span><span class="${ACLS[r.anchors] || ""}">Αγκυρώσεις: ${esc(ANCH[r.anchors])}</span>${r.completed ? "" : '<span class="w-bad">Δεν ολοκληρώθηκε</span>'}</div>
      ${r.obstacles ? `<div class="robs"><b>Εμπόδια:</b> ${esc(r.obstacles)}</div>` : ""}
      ${r.comment ? `<div class="rcom">${esc(r.comment)}</div>` : ""}
      ${ph ? `<div class="rph">${ph}</div>` : ""}
    </div>`;
  }

  async function load(p) {
    current = p;
    const box = $("reports");
    if (!box) return;
    if (!on) {
      box.innerHTML = `<h3>Αναφορές από την κοινότητα</h3><div class="empty">Σύντομα: όσοι το κατέβηκαν πρόσφατα θα γράφουν εδώ πώς το βρήκαν (νερό, αγκυρώσεις, εμπόδια, φωτογραφίες).</div>`;
      return;
    }
    box.innerHTML = `<h3>Αναφορές από την κοινότητα</h3><div class="empty">Φόρτωση…</div>`;
    const { data, error } = await sb.from("checkins").select("id,display_name,descent_date,completed,water_level,anchors,obstacles,comment,photos,status")
      .eq("canyon_id", p.id).eq("status", "approved").order("descent_date", { ascending: false }).limit(20);
    if (current !== p) return;
    if (error) { box.innerHTML = `<h3>Αναφορές από την κοινότητα</h3><div class="empty">Δεν φορτώθηκαν οι αναφορές.</div>`; return; }
    const last = data[0];
    const n = last ? daysAgo(last.descent_date) : null;
    const fresh = !last ? "" : n <= 30 ? "f-new" : n <= 180 ? "f-mid" : "f-old";
    box.innerHTML = `<h3>Αναφορές από την κοινότητα</h3>
      ${last ? `<div class="fresh ${fresh}"><b>Τελευταία αναφορά ${ago(n)}</b><div>Νερό: ${esc(WATER[last.water_level])} · Αγκυρώσεις: ${esc(ANCH[last.anchors])}${last.completed ? "" : " · δεν ολοκληρώθηκε"}</div></div>`
        : `<div class="empty">Δεν υπάρχει ακόμα αναφορά. Αν το κατέβηκες, γράψε πώς το βρήκες.</div>`}
      <button class="cta" id="ckbtn">Το κατέβηκα: κάνε check-in</button>
      <div class="reps">${data.map(card).join("")}</div>
      <div class="wxnote">Οι αναφορές είναι προσωπικές εμπειρίες και δεν σημαίνουν ότι το φαράγγι είναι ασφαλές. Οι συνθήκες αλλάζουν από μέρα σε μέρα.</div>`;
    $("ckbtn").onclick = () => openForm(p);
  }

  // ---------- Φόρμα ----------
  function modal(html) {
    let m = $("ckmodal");
    if (!m) {
      m = document.createElement("dialog");
      m.id = "ckmodal";
      document.body.appendChild(m);
      m.addEventListener("click", (e) => { if (e.target === m || e.target.closest("[data-close]")) m.close(); });
    }
    m.innerHTML = `<div class="mbody"><button class="iconbtn mclose" data-close aria-label="Κλείσιμο"><svg viewBox="0 0 24 24"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg></button>${html}</div>`;
    if (!m.open) m.showModal();
    return m;
  }

  async function openForm(p) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return loginStep(p);
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    let saved = "";
    try { saved = localStorage.getItem("ckname") || ""; } catch { /* */ }
    const m = modal(`<h2>Check-in: ${esc(p.name_el || p.name)}</h2>
      <form id="ckform">
        <label>Όνομα που θα φαίνεται<input name="display_name" required minlength="2" maxlength="40" value="${esc(saved)}"></label>
        <label>Ημερομηνία κατάβασης<input type="date" name="descent_date" required max="${iso}" value="${iso}"></label>
        <label>Ολοκληρώσατε την κατάβαση;<select name="completed"><option value="true">Ναι</option><option value="false">Όχι, γυρίσαμε πίσω ή βγήκαμε από διαφυγή</option></select></label>
        <label>Νερό<select name="water_level" required>${Object.entries(WATER).map(([k, v]) => `<option value="${k}"${k === "normal" ? " selected" : ""}>${v}</option>`).join("")}</select></label>
        <label>Αγκυρώσεις<select name="anchors" required>${Object.entries(ANCH).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
        <label>Εμπόδια ή αλλαγές (κορμοί, κατολισθήσεις, βαθιά νερά…)<textarea name="obstacles" maxlength="500" rows="2"></textarea></label>
        <label>Σχόλιο<textarea name="comment" maxlength="1000" rows="3" placeholder="Πώς το βρήκατε; Χρήσιμες πληροφορίες για όσους πάνε μετά."></textarea></label>
        <label>Φωτογραφίες (έως 4)<input type="file" name="photos" accept="image/*" multiple></label>
        <label class="chk"><input type="checkbox" name="own"> Οι φωτογραφίες είναι δικές μου και δέχομαι να δημοσιευτούν</label>
        <p class="small">Η αναφορά εμφανίζεται μετά από έγκριση από τους διαχειριστές. Δημοσιεύεται το όνομα που γράφεις, όχι το email σου.</p>
        <div class="err" id="ckerr"></div>
        <div class="mact"><button type="button" class="ghost" data-close>Άκυρο</button><button class="cta" id="cksub">Αποστολή</button></div>
      </form>
      <p class="small">Συνδεδεμένος ως ${esc(session.user.email)} · <button class="linkbtn" id="cklogout">Αποσύνδεση</button></p>`);
    m.querySelector("#cklogout").onclick = async () => { await sb.auth.signOut(); m.close(); };
    m.querySelector("#ckform").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, err = m.querySelector("#ckerr"), btn = m.querySelector("#cksub");
      const files = [...f.photos.files].slice(0, 4);
      if (files.length && !f.own.checked) { err.textContent = "Επιβεβαίωσε ότι οι φωτογραφίες είναι δικές σου."; return; }
      btn.disabled = true; err.textContent = "";
      try {
        const uid = session.user.id;
        const paths = [];
        for (const [i, file] of files.entries()) {
          btn.textContent = `Ανέβασμα φωτογραφίας ${i + 1}/${files.length}…`;
          const blob = await shrink(file);
          const path = `${uid}/${crypto.randomUUID()}.jpg`;
          const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
          if (error) throw error;
          paths.push(path);
        }
        btn.textContent = "Αποστολή…";
        const row = { canyon_id: p.id, display_name: f.display_name.value.trim(), descent_date: f.descent_date.value, completed: f.completed.value === "true",
          water_level: f.water_level.value, anchors: f.anchors.value, obstacles: f.obstacles.value.trim() || null, comment: f.comment.value.trim() || null, photos: paths };
        const { error } = await sb.from("checkins").insert(row);
        if (error) throw error;
        try { localStorage.setItem("ckname", row.display_name); } catch { /* */ }
        modal(`<h2>Ευχαριστούμε!</h2><p>Η αναφορά σου στάλθηκε και θα εμφανιστεί μόλις την εγκρίνει κάποιος διαχειριστής.</p><div class="mact"><button class="cta" data-close>Κλείσιμο</button></div>`);
      } catch (x) {
        err.textContent = "Δεν στάλθηκε: " + (x.message || x);
        btn.disabled = false; btn.textContent = "Αποστολή";
      }
    };
  }

  // Σύνδεση: Google (δεν χρειάζεται email server). Με emailLogin: true στο config.js ενεργοποιείται και σύνδεση με κωδικό στο email (θέλει δικό σας SMTP).
  function loginStep(p) {
    const redirect = location.origin + location.pathname + "?c=" + encodeURIComponent(p.id);
    const m = modal(`<h2>Σύνδεση για check-in</h2>
      <p class="small">Για να αποφεύγουμε τις ψεύτικες αναφορές, χρειάζεται σύνδεση. Δημοσιεύεται μόνο το όνομα που θα γράψεις στη φόρμα, όχι το email σου.</p>
      <div class="mact" style="justify-content:flex-start"><button class="gbtn" id="glogin"><svg viewBox="0 0 48 48" width="18" height="18"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Σύνδεση με Google</button></div>
      ${cfg.emailLogin ? `<p class="small" style="margin-top:14px">ή με κωδικό στο email:</p><form id="lgform"><label>Email<input type="email" name="email" required autocomplete="email"></label><div class="mact"><button class="ghost">Στείλε μου κωδικό</button></div></form>` : ""}
      <div class="err" id="lgerr"></div>`);
    m.querySelector("#glogin").onclick = async () => {
      const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirect } });
      if (error) m.querySelector("#lgerr").textContent = error.message;
    };
    const lf = m.querySelector("#lgform");
    if (lf) lf.onsubmit = async (e) => {
      e.preventDefault();
      const email = e.target.email.value.trim();
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect, shouldCreateUser: true } });
      if (error) { m.querySelector("#lgerr").textContent = error.message; return; }
      const m2 = modal(`<h2>Έλεγξε το email σου</h2><p class="small">Στείλαμε μήνυμα στο ${esc(email)}. Πάτα το link ή γράψε εδώ τον κωδικό.</p>
        <form id="otpform"><label>Κωδικός<input name="code" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6,8}"></label>
        <div class="err" id="otperr"></div><div class="mact"><button class="cta">Σύνδεση</button></div></form>`);
      m2.querySelector("#otpform").onsubmit = async (ev) => {
        ev.preventDefault();
        const { error: e2 } = await sb.auth.verifyOtp({ email, token: ev.target.code.value.trim(), type: "email" });
        if (e2) { m2.querySelector("#otperr").textContent = "Λάθος ή ληγμένος κωδικός."; return; }
        openForm(p);
      };
    };
  }

  async function shrink(file, max = 1600) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res) => c.toBlob(res, "image/jpeg", 0.82));
  }

  // Επιστροφή από το link σύνδεσης: άνοιξε τη φόρμα αυτόματα.
  async function resume(select) {
    if (!on) return;
    const q = new URLSearchParams(location.search);
    const c = q.get("c");
    if (!c) return;
    await sb.auth.getSession();
    history.replaceState(null, "", location.pathname + "#" + c);
    select(c);
    const { data: { session } } = await sb.auth.getSession();
    if (session && current) openForm(current);
  }

  return { load, resume, client: sb, enabled: on, WATER, ANCH };
})();
