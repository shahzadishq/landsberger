/* =====================================================================
   Landsberger Medienagentur — Leads page (leads.html)
   Promo countdown, mobile nav, review marquee and the hero lead funnel.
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

  /* ---------- Heading & intro entrance animations ----------
     Headings slide up word by word, eyebrow/intro text fades up after them.
     Each block starts when it is ~15% inside the viewport, in reading order. */
  (function () {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) return;

    var HEADS = ".ld-hero h1, .lp-sec .lp-h2, .lp-banner h3, .lp-final h2";
    var TEXTS = ".lp-sec .lp-eyebrow, .lp-sec .lp-sub, .lp-dark-intro p, .lp-banner p, .lp-final p, .lp-guar-copy > p, .lp-dark-note";

    function wrapUnit(node, idx) {
      var mask = document.createElement("span");
      mask.className = "lp-w";
      var inner = document.createElement("span");
      inner.style.setProperty("--i", idx);
      node.parentNode.insertBefore(mask, node);
      inner.appendChild(node);
      mask.appendChild(inner);
    }
    function splitWords(el) {
      var idx = 0;
      (function walk(parent) {
        Array.prototype.slice.call(parent.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var parts = n.textContent.split(/(\s+)/);
            var frag = document.createDocumentFragment();
            parts.forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
              var t = document.createTextNode(part);
              var holder = document.createElement("span");
              holder.appendChild(t);
              frag.appendChild(holder);
            });
            parent.replaceChild(frag, n);
          } else if (n.nodeType === 1 && n.tagName !== "BR") {
            if (n.classList.contains("highlight")) { wrapUnit(n, idx++); return; }
            walk(n);
          }
        });
        // turn the temporary holders into animated word units
        Array.prototype.slice.call(parent.childNodes).forEach(function (n) {
          if (n.nodeType === 1 && n.tagName === "SPAN" && !n.className && n.childNodes.length === 1 && n.firstChild.nodeType === 3) {
            n.className = "lp-w";
            var inner = document.createElement("span");
            inner.style.setProperty("--i", idx++);
            inner.appendChild(n.firstChild);
            n.appendChild(inner);
          }
        });
      })(el);
      // number the words in reading order for the stagger
      var units = el.querySelectorAll(".lp-w > span");
      units.forEach(function (u, i) { u.style.setProperty("--i", i); });
      return units.length;
    }

    var groups = new Map();
    document.querySelectorAll(HEADS + ", " + TEXTS).forEach(function (el) {
      var isHead = el.matches(HEADS);
      // text inside an already-revealed card animates with that card
      if (!isHead && el.parentElement.closest(".reveal")) return;
      var g = el.closest(".ld-hero-copy, .lp-banner, .lp-final, .lp-guar-copy, .lp-wrap") || el.parentElement;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push({ el: el, head: isHead });
    });

    groups.forEach(function (items) {
      var t = items[0].el.closest(".ld-hero") ? 0.15 : 0;   // small lead-in for the hero
      items.forEach(function (it) {
        var el = it.el;
        if (it.head) {
          el.classList.remove("reveal", "d1", "d2", "d3");
          var words = splitWords(el);
          el.classList.add("lp-words");
          el.style.setProperty("--d", t + "s");
          t += 0.18 + Math.min(words, 14) * 0.045;
        } else {
          el.classList.add("lp-a");
          el.style.setProperty("--d", t + "s");
          t += 0.12;
        }
      });
    });

    // Every item waits until it is itself in view. Items of one block that
    // come into view together keep their reading-order stagger.
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target, g = el.__lpGroup;
        var now = performance.now();
        if (!g.start) g.start = now;
        var d = Math.max(0, el.__lpDelay - (now - g.start) / 1000);
        if (now - g.start > 400) d = Math.min(d, 0.1); // scrolled to it later: show right away
        el.style.setProperty("--d", d.toFixed(2) + "s");
        el.classList.add("is-in");
        obs.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -12% 0px" });

    groups.forEach(function (items) {
      var g = {};
      items.forEach(function (it) {
        it.el.__lpGroup = g;
        it.el.__lpDelay = parseFloat(it.el.style.getPropertyValue("--d")) || 0;
        obs.observe(it.el);
      });
    });
  })();

  /* ---------- Review marquee: duplicate cards for a seamless loop ---------- */
  document.querySelectorAll("[data-marquee]").forEach(function (track) {
    Array.prototype.slice.call(track.children).forEach(function (c) {
      var clone = c.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
    });
  });

  /* ---------- Hero funnel: every [data-open-funnel] button scrolls to it ---------- */
  var form = document.getElementById("funnelForm");
  if (!form) return;
  var funnelBox = document.querySelector(".ld-funnel");
  var paketInput = document.getElementById("ld-paket");
  document.querySelectorAll("[data-open-funnel]").forEach(function (b) {
    b.addEventListener("click", function (e) {
      e.preventDefault();
      if (paketInput && b.getAttribute("data-paket")) paketInput.value = b.getAttribute("data-paket");
      var header = document.getElementById("header");
      var top = funnelBox.getBoundingClientRect().top + window.pageYOffset - (header ? header.offsetHeight : 0) - 16;
      window.scrollTo({ top: top, behavior: "smooth" });
      var first = form.querySelector(".ld-step.is-active input");
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 600);
    });
  });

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
