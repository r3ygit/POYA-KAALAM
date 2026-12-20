/* poya.kaalam — interactions.
   Edit your details in config.js and your text in i18n.js, not here. */
(function () {
  "use strict";

  const CONFIG = window.SITE_CONFIG;
  const I18N = window.I18N;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------------- storage helpers (safe if blocked) ---------------- */
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } }
  };

  /* ---------------- language ---------------- */
  let lang = "en";
  const stored = store.get("pk-lang");
  if (stored === "ml" || stored === "en") lang = stored;
  else if ((navigator.language || "").toLowerCase().startsWith("ml")) lang = "ml";

  function t(key, vars) {
    let s = (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
    if (vars) for (const k in vars) s = s.replace(`{${k}}`, vars[k]);
    return s;
  }

  function applyLanguage() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    document.title = t("meta.title");
    const md = $('meta[name="description"]');
    if (md) md.content = t("meta.desc");
    // re-translate any visible form errors
    $$(".error[data-key]").forEach((el) => { el.textContent = t(el.dataset.key); });
    renderReelText();
    updateStepUI();
    if (currentStep === 3) renderPreview();
  }

  /* ---------------- config wiring ---------------- */
  const waBase = `https://wa.me/${CONFIG.WHATSAPP_NUMBER}`;
  $("#footInsta").href = CONFIG.INSTAGRAM_URL;
  $("#footWa").href = waBase;
  $("#waFloat").href = `${waBase}?text=${encodeURIComponent(t("wa.hello"))}`;
  $("#year").textContent = new Date().getFullYear();

  /* ---------------- reels ---------------- */
  const reelGrid = $("#reelGrid");
  const pad = (n) => String(n).padStart(2, "0");

  CONFIG.REELS.forEach((reel, i) => {
    const card = document.createElement("article");
    card.className = "reel reveal";
    card.innerHTML = `
      <div class="reel-frame">
        <video preload="metadata" playsinline></video>
        <button type="button" class="reel-play"><span><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg></span></button>
        <div class="reel-empty" aria-hidden="true"><div class="big">${pad(i + 1)}</div><div class="soon"></div></div>
      </div>
      <div class="reel-meta"><span class="reel-no">${pad(i + 1)}</span><div><h3></h3><p></p></div></div>`;
    const video = $("video", card);
    video.poster = reel.poster || "";
    video.src = reel.file + "#t=0.001";
    video.addEventListener("error", () => card.classList.add("is-empty"));
    video.addEventListener("play", () => {
      card.classList.add("is-playing");
      $$("video", reelGrid).forEach((v) => { if (v !== video) v.pause(); });
    });
    video.addEventListener("ended", () => { card.classList.remove("is-playing"); video.controls = false; });
    $(".reel-play", card).addEventListener("click", () => {
      video.controls = true;
      video.play().catch(() => { card.classList.remove("is-playing"); });
    });
    card._reel = reel;
    reelGrid.appendChild(card);
  });

  function renderReelText() {
    $$(".reel", reelGrid).forEach((card) => {
      const r = card._reel;
      const title = (r.title && (r.title[lang] || r.title.en)) || "";
      $("h3", card).textContent = title;
      $("p", card).textContent = (r.tag && (r.tag[lang] || r.tag.en)) || "";
      $(".soon", card).textContent = t("reel.soon");
      $(".reel-play", card).setAttribute("aria-label", `${t("reel.play")}: ${title}`);
      $("video", card).setAttribute("aria-label", title);
    });
  }

  /* ---------------- hero timecode ---------------- */
  const tc = $("#tcTime");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (tc && !reduceMotion) {
    const start = performance.now();
    setInterval(() => {
      if (document.hidden) return;
      const ms = performance.now() - start;
      const f = Math.floor((ms % 1000) / 40);
      const s = Math.floor(ms / 1000) % 60;
      const m = Math.floor(ms / 60000) % 60;
      tc.textContent = `00:${pad(m)}:${pad(s)}:${pad(f)}`;
    }, 80);
  }

  /* ---------------- reveal on scroll ---------------- */
  const reveals = $$(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("in"));
  }

  /* hide the floating WhatsApp button while the booking form is on screen */
  const waFloat = $("#waFloat");
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((e) => waFloat.classList.toggle("is-hidden", e.isIntersecting));
    }, { threshold: 0.05 }).observe($("#booking"));
  }

  /* ---------------- booking form ---------------- */
  const form = $("#bookingForm");
  const success = $("#success");
  const dateInput = $("#date");
  const flexible = $("#flexible");
  const nextBtn = $("#nextBtn");
  const backBtn = $("#backBtn");
  const sendBtn = $("#sendBtn");
  let currentStep = 1;
  let lastWhatsAppURL = "";
  let lastMessage = "";

  const now = new Date();
  const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  dateInput.min = localToday;

  function setError(field, key) {
    const el = $(`#${field}Error`);
    if (!el) return;
    if (key) { el.dataset.key = key; el.textContent = t(key); }
    else { delete el.dataset.key; el.textContent = ""; }
  }
  function clearErrors() { $$(".error").forEach((el) => { delete el.dataset.key; el.textContent = ""; }); }

  const val = (id) => document.getElementById(id).value.trim();

  function validateStep(step) {
    clearErrors();
    let ok = true;
    if (step === 1) {
      if (!val("name")) { setError("name", "e.name"); ok = false; }
      if (!val("brand")) { setError("brand", "e.brand"); ok = false; }
      const phone = val("phone");
      if (!/^\+?[0-9\s()-]{8,20}$/.test(phone) || phone.replace(/\D/g, "").length < 8) { setError("phone", "e.phone"); ok = false; }
    }
    if (step === 2) {
      if (!$$('input[name="mood"]:checked').length) { setError("mood", "e.mood"); ok = false; }
      if (!$('input[name="assets"]:checked')) { setError("assets", "e.assets"); ok = false; }
      const ref = val("reference");
      if (ref) {
        try {
          const u = new URL(ref);
          if (!["http:", "https:"].includes(u.protocol)) throw new Error("protocol");
        } catch { setError("reference", "e.ref"); ok = false; }
      }
      if (!flexible.checked) {
        if (!dateInput.value) { setError("date", "e.date"); ok = false; }
        else if (dateInput.value < localToday) { setError("date", "e.datePast"); ok = false; }
      }
    }
    if (step === 3) {
      if (!$("#consent").checked) { setError("consent", "e.consent"); ok = false; }
    }
    if (!ok) {
      const first = $(".error:not(:empty)");
      if (first) {
        first.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        const input = first.closest(".field")?.querySelector("input, textarea");
        if (input && input.type !== "checkbox" && input.type !== "radio") input.focus({ preventScroll: true });
      }
    }
    return ok;
  }

  function updateStepUI() {
    $$(".step-panel").forEach((p) => { p.hidden = Number(p.dataset.step) !== currentStep; });
    $$("#stepper li").forEach((li) => {
      const s = Number(li.dataset.s);
      li.classList.toggle("is-active", s === currentStep);
      li.classList.toggle("is-done", s < currentStep);
      if (s === currentStep) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    $("#stepCount").textContent = t("step.of", { n: currentStep });
    backBtn.hidden = currentStep === 1;
    nextBtn.hidden = currentStep === 3;
    sendBtn.hidden = currentStep !== 3;
  }

  function goToStep(n, scroll = true) {
    currentStep = n;
    updateStepUI();
    if (n === 3) renderPreview();
    if (scroll) $(".form-box").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  nextBtn.addEventListener("click", () => { if (validateStep(currentStep)) goToStep(currentStep + 1); });
  backBtn.addEventListener("click", () => { clearErrors(); goToStep(currentStep - 1); });
  // Enter inside a text field moves to the next step instead of submitting early.
  form.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT" && currentStep < 3) {
      e.preventDefault();
      nextBtn.click();
    }
  });

  flexible.addEventListener("change", () => {
    dateInput.disabled = flexible.checked;
    if (flexible.checked) setError("date", null);
  });

  function buildWhatsAppMessage() {
    const moods = $$('input[name="mood"]:checked').map((i) => i.value).join(", ");
    const assetsEl = $('input[name="assets"]:checked');
    const assets = assetsEl ? assetsEl.value : "—";
    const orNone = (id) => val(id) || "Not provided";
    let dateText = "Flexible";
    if (!flexible.checked && dateInput.value) {
      dateText = new Date(`${dateInput.value}T12:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
    }
    // The message is always written in English so the studio can read it at a glance.
    return `🎬 *New Reel Request: poya.kaalam*

👤 *Name:* ${orNone("name")}
🏢 *Brand:* ${orNone("brand")}
📱 *WhatsApp:* ${orNone("phone")}
📸 *Instagram:* ${orNone("instagram")}

🎨 *Style / Mood:* ${moods || "—"}
📂 *Logo / Photos / Videos:* ${assets}
🔗 *Reference Reel:* ${orNone("reference")}

📅 *Delivery Date:* ${dateText}

📝 *Additional Details:*
${orNone("notes")}

━━━━━━━━━━━━━━
✨ New creative opportunity!
Sent through poya.kaalam website.`;
  }

  function renderPreview() {
    // WhatsApp shows *bold* as bold; mirror that in the preview, safely via DOM nodes.
    const box = $("#waPreview");
    box.textContent = "";
    buildWhatsAppMessage().split(/(\*[^*\n]+\*)/g).forEach((part) => {
      if (/^\*[^*\n]+\*$/.test(part)) {
        const b = document.createElement("strong");
        b.textContent = part.slice(1, -1);
        box.appendChild(b);
      } else if (part) {
        box.appendChild(document.createTextNode(part));
      }
    });
  }
  $("#notes").addEventListener("input", () => { if (currentStep === 3) renderPreview(); });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (currentStep < 3) { nextBtn.click(); return; }
    if (!validateStep(3)) return;

    lastMessage = buildWhatsAppMessage();
    lastWhatsAppURL = `${waBase}?text=${encodeURIComponent(lastMessage)}`;
    form.hidden = true;
    success.hidden = false;
    $("#fallback").href = lastWhatsAppURL;
    $(".form-box").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    store.del("pk-draft");
    window.open(lastWhatsAppURL, "_blank", "noopener,noreferrer");
  });

  $("#copyBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(lastMessage);
      btn.textContent = t("ok.copied");
    } catch {
      btn.textContent = "—";
    }
    setTimeout(() => { btn.textContent = t("ok.copy"); }, 2000);
  });

  $("#newBtn").addEventListener("click", () => {
    form.reset();
    dateInput.disabled = false;
    syncTickets();
    form.hidden = false;
    success.hidden = true;
    goToStep(1, false);
    $(".form-box").scrollIntoView({ block: "start" });
  });

  /* ---------------- draft autosave ---------------- */
  const DRAFT_FIELDS = ["name", "brand", "phone", "instagram", "reference", "date", "notes"];
  function saveDraft() {
    const d = { f: {}, mood: $$('input[name="mood"]:checked').map((i) => i.value), flex: flexible.checked };
    DRAFT_FIELDS.forEach((id) => { d.f[id] = document.getElementById(id).value; });
    const a = $('input[name="assets"]:checked');
    d.assets = a ? a.value : "";
    store.set("pk-draft", JSON.stringify(d));
  }
  function restoreDraft() {
    const raw = store.get("pk-draft");
    if (!raw) return;
    try {
      const d = JSON.parse(raw);
      DRAFT_FIELDS.forEach((id) => { if (d.f && typeof d.f[id] === "string") document.getElementById(id).value = d.f[id]; });
      $$('input[name="mood"]').forEach((i) => { i.checked = (d.mood || []).includes(i.value); });
      $$('input[name="assets"]').forEach((i) => { i.checked = i.value === d.assets; });
      flexible.checked = !!d.flex;
      dateInput.disabled = flexible.checked;
      if (dateInput.value && dateInput.value < localToday) dateInput.value = "";
    } catch { store.del("pk-draft"); }
  }
  form.addEventListener("input", saveDraft);
  form.addEventListener("change", saveDraft);

  /* ---------------- mood tickets <-> form ---------------- */
  function syncTickets() {
    const chosen = $$('input[name="mood"]:checked').map((i) => i.value);
    $$(".ticket").forEach((tk) => {
      const on = chosen.includes(tk.dataset.mood);
      tk.classList.toggle("is-picked", on);
      tk.setAttribute("aria-pressed", String(on));
    });
  }
  $$(".ticket").forEach((tk) => {
    tk.addEventListener("click", () => {
      const box = $$('input[name="mood"]').find((i) => i.value === tk.dataset.mood);
      if (!box) return;
      box.checked = true;
      box.dispatchEvent(new Event("change", { bubbles: true }));
      if (!form.hidden) { clearErrors(); goToStep(2, false); }
      $("#booking").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
  });
  $$('input[name="mood"]').forEach((i) => i.addEventListener("change", syncTickets));

  /* ---------------- language button ---------------- */
  $("#langBtn").addEventListener("click", () => {
    lang = lang === "en" ? "ml" : "en";
    store.set("pk-lang", lang);
    applyLanguage();
  });

  /* ---------------- start ---------------- */
  restoreDraft();
  syncTickets();
  applyLanguage();
})();
