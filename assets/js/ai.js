/* =====================================================================
   Landsberger Medienagentur — AI page (ai.html)
   Vanilla JS: header state, mobile nav, scroll progress, motion
   (word reveal, text scramble, scroll text fill, counters, pinned
   horizontal services, stacking cards, mockup tilt), carousel,
   marquees and the contact form.

   Sending leads: set data-endpoint="https://..." on #aiForm
   (Formspree, Make/Zapier webhook or own backend). Data is POSTed as
   FormData. Empty endpoint = browser-only validation + success message.
   ===================================================================== */
(function () {
  "use strict";

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasIO = "IntersectionObserver" in window;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var year = $("#aiYear");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Mobile nav ---------- */
  var burger = $("#aiBurger"), nav = $("#aiNav");
  function closeNav() { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); document.body.style.overflow = ""; }
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      burger.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
      document.body.style.overflow = open ? "hidden" : "";
    });
    $$("a", nav).forEach(function (a) { a.addEventListener("click", closeNav); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeNav(); });
  }

  /* ---------- Word-by-word headings ---------- */
  function splitWords(el) {
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            var m = document.createElement("span"); m.className = "wm";
            var s = document.createElement("span"); s.style.setProperty("--i", i++); s.textContent = part;
            m.appendChild(s); frag.appendChild(m);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== "BR") { walk(n); }
      });
    })(el);
    return i;
  }
  $$("[data-words]").forEach(splitWords);

  /* ---------- Scroll text fill (statement) ---------- */
  var fillEl = $("[data-fill]");
  var fillWords = [];
  if (fillEl) {
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            var s = document.createElement("span"); s.className = "w"; s.textContent = part;
            fillWords.push(s); frag.appendChild(s);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) { walk(n); }
      });
    })(fillEl);
  }

  /* ---------- Text scramble for eyebrows ---------- */
  var GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ<>/_+=*#";
  function scramble(el) {
    var final = el.getAttribute("data-final") || el.textContent;
    el.setAttribute("data-final", final);
    var start = null, dur = 900;
    function frame(t) {
      if (!start) start = t;
      var p = Math.min(1, (t - start) / dur);
      var shown = Math.floor(final.length * p);
      var out = "";
      for (var k = 0; k < final.length; k++) {
        var ch = final[k];
        out += (k < shown || ch === " ") ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(frame); else el.textContent = final;
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Counters ---------- */
  function countUp(el) {
    var to = parseFloat(el.getAttribute("data-count")) || 0;
    var dec = parseInt(el.getAttribute("data-decimals") || "0", 10);
    var fmt = function (v) { return v.toFixed(dec).replace(".", ","); };
    if (reduce) { el.textContent = fmt(to); return; }
    var start = null, dur = 1600;
    function frame(t) {
      if (!start) start = t;
      var p = Math.min(1, (t - start) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(to * e);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Reveal on scroll ---------- */
  var revealSel = ".ai-reveal, .ai-fade, [data-words], [data-scramble], [data-count]";
  if (reduce || !hasIO) {
    $$(revealSel).forEach(function (el) {
      el.classList.add("is-in");
      if (el.hasAttribute("data-count")) countUp(el);
    });
  } else {
    // stagger .ai-fade elements after their section heading
    $$("[data-words]").forEach(function (h) {
      var words = h.querySelectorAll(".wm").length;
      var box = h.parentElement;
      var t = 0.25 + Math.min(words, 12) * 0.045;
      $$(".ai-fade", box).forEach(function (f) { if (f.parentElement === box) { f.style.setProperty("--d", t.toFixed(2) + "s"); t += 0.1; } });
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        el.classList.add("is-in");
        if (el.hasAttribute("data-scramble")) scramble(el);
        if (el.hasAttribute("data-count")) countUp(el);
        io.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    $$(revealSel).forEach(function (el) { io.observe(el); });
  }

  /* ---------- Active nav link ---------- */
  if (hasIO && nav) {
    var links = $$("a[href^='#']:not(.ai-btn)", nav);
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (l) { l.classList.toggle("is-active", l.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    links.forEach(function (l) { var s = $(l.getAttribute("href")); if (s) spy.observe(s); });
  }

  /* ---------- Scroll-driven bits (one rAF loop) ---------- */
  var header = $("#aiHeader");
  var bar = $("#aiProgress");
  var sticky = $("#aiStickyCta");
  var contact = $("#kontakt");
  var hs = $("#leistungen"), track = $("#aiHsTrack"), hsNow = $("#aiHsNow"), hsBar = $("#aiHsBar");
  var cards = $$(".ai-card");
  var ticking = false;

  function hsActive() { return hs && track && !reduce && window.innerWidth > 960; }

  function onScroll() {
    ticking = false;
    var y = window.pageYOffset, vh = window.innerHeight;
    var max = document.documentElement.scrollHeight - vh;

    if (header) header.classList.toggle("is-scrolled", y > 10);
    if (bar) bar.style.transform = "scaleX(" + (max > 0 ? y / max : 0) + ")";

    if (sticky && contact) {
      var cr = contact.getBoundingClientRect();
      sticky.classList.toggle("show", y > vh * 0.9 && cr.top > vh * 0.6);
    }

    // statement fill
    if (fillEl && fillWords.length && !reduce) {
      var r = fillEl.getBoundingClientRect();
      var p = (vh * 0.85 - r.top) / (r.height + vh * 0.35);
      p = Math.max(0, Math.min(1, p));
      var n = Math.round(p * fillWords.length);
      for (var k = 0; k < fillWords.length; k++) fillWords[k].classList.toggle("on", k < n);
    }

    // pinned horizontal services
    if (hsActive()) {
      var hr = hs.getBoundingClientRect();
      var total = hs.offsetHeight - vh;
      var prog = Math.max(0, Math.min(1, -hr.top / total));
      var dist = track.scrollWidth - window.innerWidth;
      track.style.transform = "translate3d(" + (-dist * prog).toFixed(1) + "px,0,0)";
      var count = track.children.length;
      var idx = Math.min(count, Math.max(1, Math.round(prog * (count - 1)) + 1));
      if (hsNow) hsNow.textContent = (idx < 10 ? "0" : "") + idx;
      if (hsBar) hsBar.style.transform = "scaleX(" + Math.max(1 / count, prog) + ")";
    } else if (track) {
      track.style.transform = "";
    }

    // stacking cards: shrink the cards that are covered
    if (!reduce && cards.length) {
      cards.forEach(function (c, i) {
        var next = cards[i + 1];
        if (!next) { c.style.transform = ""; return; }
        var a = c.getBoundingClientRect(), b = next.getBoundingClientRect();
        var overlap = Math.max(0, Math.min(1, (a.bottom - b.top) / a.height));
        c.style.transform = "scale(" + (1 - overlap * 0.05).toFixed(3) + ")";
        c.style.filter = "brightness(" + (1 - overlap * 0.12).toFixed(3) + ")";
      });
    }
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  onScroll();

  /* ---------- Mockup tilt (desktop pointer only) ---------- */
  var mock = $("[data-tilt]");
  if (mock && !reduce && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var vis = mock.parentElement;
    vis.addEventListener("mousemove", function (e) {
      var r = vis.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, yv = (e.clientY - r.top) / r.height - 0.5;
      mock.style.transform = "rotateY(" + (x * 8).toFixed(2) + "deg) rotateX(" + (-yv * 6).toFixed(2) + "deg)";
    });
    vis.addEventListener("mouseleave", function () { mock.style.transform = ""; });
  }

  /* ---------- Magnetic primary buttons ---------- */
  if (!reduce && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    $$("[data-magnetic]").forEach(function (b) {
      b.addEventListener("mousemove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * 0.15).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * 0.25).toFixed(1) + "px)";
      });
      b.addEventListener("mouseleave", function () { b.style.transform = ""; });
    });
  }

  /* ---------- Marquees: duplicate content for seamless loop ---------- */
  $$("[data-marquee]").forEach(function (t) {
    Array.prototype.slice.call(t.children).forEach(function (c) {
      var cl = c.cloneNode(true); cl.setAttribute("aria-hidden", "true"); t.appendChild(cl);
    });
  });

  /* ---------- Examples carousel: drag + arrows ---------- */
  var car = $("#aiCar");
  if (car) {
    var step = function () { var c = car.querySelector(".ai-ex"); return c ? c.offsetWidth + 22 : 300; };
    var prev = $("#aiCarPrev"), next = $("#aiCarNext");
    if (prev) prev.addEventListener("click", function () { car.scrollBy({ left: -step(), behavior: "smooth" }); });
    if (next) next.addEventListener("click", function () { car.scrollBy({ left: step(), behavior: "smooth" }); });
    var down = false, sx = 0, sl = 0, moved = false;
    car.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse") return; // touch uses native scroll
      down = true; moved = false; sx = e.clientX; sl = car.scrollLeft;
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - sx;
      if (Math.abs(dx) > 4) { moved = true; car.classList.add("is-drag"); }
      car.scrollLeft = sl - dx;
    });
    window.addEventListener("pointerup", function () {
      if (!down) return;
      down = false; car.classList.remove("is-drag");
      if (moved) { // snap to nearest card
        var s = step(); car.scrollTo({ left: Math.round(car.scrollLeft / s) * s, behavior: "smooth" });
      }
    });
  }

  /* ---------- Contact form ---------- */
  var form = $("#aiForm");
  if (!form) return;
  var err = $("#aiError"), btn = $("#aiSubmit"), ok = $("#aiSuccess"), okName = $("#aiSuccessName");
  var fName = $("#aiName"), fMail = $("#aiMail"), fConsent = $("#aiConsent");

  function showErr(m) { err.textContent = m; err.hidden = !m; }
  [fName, fMail].forEach(function (f) { f.addEventListener("input", function () { f.classList.remove("is-invalid"); showErr(""); }); });
  fConsent.addEventListener("change", function () { fConsent.closest(".ai-consent").classList.remove("is-invalid"); showErr(""); });

  function validate() {
    var good = true;
    if (!fName.value.trim()) { fName.classList.add("is-invalid"); good = false; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fMail.value.trim())) { fMail.classList.add("is-invalid"); good = false; }
    if (!good) { showErr("Bitte geben Sie Ihren Namen und eine gültige E-Mail-Adresse an."); (fName.value.trim() ? fMail : fName).focus(); return false; }
    if (!fConsent.checked) { fConsent.closest(".ai-consent").classList.add("is-invalid"); showErr("Bitte stimmen Sie der Datenverarbeitung zu."); return false; }
    return true;
  }
  function done() {
    var first = fName.value.trim().split(" ")[0];
    if (first) okName.textContent = first;
    form.hidden = true; ok.hidden = false; ok.focus();
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    showErr("");
    if (!validate()) return;
    var hp = form.querySelector("[name='firma_hp']");
    if (hp && hp.value) { done(); return; }
    var endpoint = (form.getAttribute("data-endpoint") || "").trim();
    if (!endpoint) { done(); return; }
    btn.disabled = true;
    var data = new FormData(form);
    data.delete("firma_hp");
    data.append("quelle", "ai.html");
    fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); done(); })
      .catch(function () {
        btn.disabled = false;
        showErr("Leider ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder rufen Sie uns an: +49 1523 4273671.");
      });
  });
})();
