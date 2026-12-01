/* =====================================================================
   Landsberger Medienagentur — Leads page: multi-step funnel form
   Vanilla JS, no dependencies. Loaded after main.js on leads.html.

   Sending leads: set data-endpoint="https://..." on #funnelForm
   (e.g. Formspree, Make/Zapier webhook or your own backend). The form
   data is POSTed as FormData. With an empty endpoint the form only
   validates in the browser and shows the success message.
   ===================================================================== */
(function () {
  "use strict";

  var form = document.getElementById("funnelForm");
  if (!form) return;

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

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = !msg;
  }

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
    var radios = step.querySelectorAll('input[type="radio"]');
    if (radios.length) {
      var checked = step.querySelector('input[type="radio"]:checked');
      if (!checked) { showError("Bitte wählen Sie eine Option aus."); return false; }
      return true;
    }
    var ok = true;
    var name = form.querySelector("#ld-name");
    var email = form.querySelector("#ld-email");
    var consent = form.querySelector("#ld-consent");
    var emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

    [name, email].forEach(function (f) { f.classList.remove("is-invalid"); });
    consent.closest(".ld-consent").classList.remove("is-invalid");

    if (!name.value.trim()) { name.classList.add("is-invalid"); ok = false; }
    if (!emailRe.test(email.value.trim())) { email.classList.add("is-invalid"); ok = false; }
    if (!ok) { showError("Bitte geben Sie Ihren Namen und eine gültige E-Mail-Adresse an."); return false; }
    if (!consent.checked) {
      consent.closest(".ld-consent").classList.add("is-invalid");
      showError("Bitte stimmen Sie der Datenverarbeitung zu.");
      return false;
    }
    return true;
  }

  function goNext() {
    if (!validateStep(current)) return;
    if (current < total - 1) { current++; render(); focusStep(); }
  }

  function focusStep() {
    var first = steps[current].querySelector("input:not([tabindex='-1'])");
    if (first && window.innerWidth > 620) first.focus({ preventScroll: true });
  }

  btnNext.addEventListener("click", goNext);
  btnBack.addEventListener("click", function () {
    if (current > 0) { current--; render(); }
  });

  // Auto-advance after choosing an option (single-choice steps)
  steps.forEach(function (step, i) {
    step.querySelectorAll('input[type="radio"]').forEach(function (r) {
      r.addEventListener("change", function () {
        showError("");
        setTimeout(function () { if (current === i) goNext(); }, 280);
      });
    });
  });

  // Enter key in text fields should not submit early on non-final steps
  form.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.tagName === "INPUT" && current < total - 1) {
      e.preventDefault();
      goNext();
    }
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

    // Honeypot: silently "succeed" for bots
    var hp = form.querySelector('[name="firma_hp"]');
    if (hp && hp.value) { finish(); return; }

    var endpoint = (form.getAttribute("data-endpoint") || "").trim();
    if (!endpoint) { finish(); return; }

    btnSubmit.disabled = true;
    var data = new FormData(form);
    data.delete("firma_hp");
    data.append("quelle", "leads.html");

    fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        finish();
      })
      .catch(function () {
        btnSubmit.disabled = false;
        showError("Leider ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder rufen Sie uns an: +49 1523 4273671.");
      });
  });

  render();

  /* ---------- Mobile sticky CTA: show after hero, hide near form ---------- */
  var sticky = document.getElementById("ldSticky");
  var hero = document.getElementById("anfrage");
  if (sticky && hero) {
    var onScroll = function () {
      var heroBottom = hero.getBoundingClientRect().bottom;
      sticky.classList.toggle("show", heroBottom < 0);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
})();
