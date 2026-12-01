/* =====================================================================
   Landsberger Medienagentur — Leads page (leads.html)
   Promo countdown, mobile nav, review marquee and the lead funnel modal.
   Vanilla JS, loaded after main.js.

   Sending leads: set data-endpoint="https://..." on #funnelForm
   (Formspree, Make/Zapier webhook or own backend). Data is POSTed as
   FormData. Empty endpoint = browser-only validation + success message.
   ===================================================================== */
(function () {
  "use strict";

  /* ---------- Promo bar: close + countdown ---------- */
  var promo = document.getElementById("lpPromo");
  var promoClose = document.getElementById("lpPromoClose");
  if (promo && promoClose) {
    promoClose.addEventListener("click", function () { promo.hidden = true; });
  }

  function deadline() {
    var raw = promo ? (promo.getAttribute("data-deadline") || "").trim() : "";
    var d = raw ? new Date(raw) : null;
    if (!d || isNaN(d.getTime())) {
      var now = new Date();
      d = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59); // end of current month
    }
    return d;
  }
  var end = deadline();
  var timers = document.querySelectorAll("[data-countdown]");
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function tick() {
    var ms = Math.max(0, end - new Date());
    var s = Math.floor(ms / 1000);
    var d = Math.floor(s / 86400);
    var h = Math.floor((s % 86400) / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    var txt = (d > 0 ? d + (d === 1 ? " Tag " : " Tage ") : "") + pad(h) + ":" + pad(m) + ":" + pad(sec);
    timers.forEach(function (t) { t.textContent = txt; });
  }
  if (timers.length) { tick(); setInterval(tick, 1000); }

  /* ---------- Mobile nav ---------- */
  var burger = document.getElementById("lpBurger");
  var nav = document.getElementById("lpNav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); });
    });
  }

  /* ---------- Review marquee: duplicate cards for a seamless loop ---------- */
  document.querySelectorAll("[data-marquee]").forEach(function (track) {
    Array.prototype.slice.call(track.children).forEach(function (c) {
      var clone = c.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
    });
  });

  /* ---------- Funnel modal ---------- */
  var modal = document.getElementById("funnelModal");
  var form = document.getElementById("funnelForm");
  if (!modal || !form) return;

  var lastFocus = null;
  var paketInput = document.getElementById("ld-paket");
  function openModal(paket) {
    lastFocus = document.activeElement;
    if (paketInput) paketInput.value = paket || "";
    modal.hidden = false;
    document.body.classList.add("lp-modal-open");
    var first = modal.querySelector(".ld-step.is-active input, .ld-success:not([hidden])");
    if (first) first.focus({ preventScroll: true });
  }
  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove("lp-modal-open");
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  document.querySelectorAll("[data-open-funnel]").forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); openModal(b.getAttribute("data-paket")); });
  });
  modal.querySelectorAll("[data-close-funnel]").forEach(function (b) { b.addEventListener("click", closeModal); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) closeModal(); });

  /* ---------- Funnel steps ---------- */
  var steps = Array.prototype.slice.call(form.querySelectorAll(".ld-step"));
  var total = steps.length;
  var current = 0;
  var bar = document.getElementById("funnelBar");
  var stepTxt = document.getElementById("funnelStepTxt");
  var btnBack = document.getElementById("funnelBack");
  var btnNext = document.getElementById("funnelNext");
  var btnSubmit = document.getElementById("funnelSubmit");
  var errorBox = document.getElementById("funnelError");
  var success = document.getElementById("funnelSuccess");
  var successName = document.getElementById("funnelName");

  function showError(msg) { errorBox.textContent = msg; errorBox.hidden = !msg; }
  function render() {
    steps.forEach(function (s, i) { s.classList.toggle("is-active", i === current); });
    bar.style.width = ((current + 1) / total) * 100 + "%";
    stepTxt.textContent = "Schritt " + (current + 1) + " von " + total;
    btnBack.hidden = current === 0;
    var last = current === total - 1;
    btnNext.hidden = last;
    btnSubmit.hidden = !last;
    showError("");
  }
  function validateStep(i) {
    var step = steps[i];
    if (step.querySelector('input[type="radio"]')) {
      if (!step.querySelector('input[type="radio"]:checked')) { showError("Bitte wählen Sie eine Option aus."); return false; }
      return true;
    }
    var name = form.querySelector("#ld-name");
    var email = form.querySelector("#ld-email");
    var consent = form.querySelector("#ld-consent");
    var ok = true;
    [name, email].forEach(function (f) { f.classList.remove("is-invalid"); });
    consent.closest(".ld-consent").classList.remove("is-invalid");
    if (!name.value.trim()) { name.classList.add("is-invalid"); ok = false; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim())) { email.classList.add("is-invalid"); ok = false; }
    if (!ok) { showError("Bitte geben Sie Ihren Namen und eine gültige E-Mail-Adresse an."); return false; }
    if (!consent.checked) { consent.closest(".ld-consent").classList.add("is-invalid"); showError("Bitte stimmen Sie der Datenverarbeitung zu."); return false; }
    return true;
  }
  function goNext() {
    if (!validateStep(current)) return;
    if (current < total - 1) {
      current++; render();
      var first = steps[current].querySelector("input:not([tabindex='-1'])");
      if (first && window.innerWidth > 620) first.focus({ preventScroll: true });
    }
  }
  btnNext.addEventListener("click", goNext);
  btnBack.addEventListener("click", function () { if (current > 0) { current--; render(); } });
  steps.forEach(function (step, i) {
    step.querySelectorAll('input[type="radio"]').forEach(function (r) {
      r.addEventListener("change", function () { showError(""); setTimeout(function () { if (current === i) goNext(); }, 280); });
    });
  });
  form.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.tagName === "INPUT" && current < total - 1) { e.preventDefault(); goNext(); }
  });

  function finish() {
    var n = form.querySelector("#ld-name").value.trim().split(" ")[0];
    if (n) successName.textContent = n;
    form.hidden = true;
    success.hidden = false;
    success.focus();
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validateStep(current)) return;
    var hp = form.querySelector('[name="firma_hp"]');
    if (hp && hp.value) { finish(); return; }
    var endpoint = (form.getAttribute("data-endpoint") || "").trim();
    if (!endpoint) { finish(); return; }
    btnSubmit.disabled = true;
    var data = new FormData(form);
    data.delete("firma_hp");
    data.append("quelle", "leads.html");
    fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
      .then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); finish(); })
      .catch(function () {
        btnSubmit.disabled = false;
        showError("Leider ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder rufen Sie uns an: +49 1523 4273671.");
      });
  });
  render();
})();
