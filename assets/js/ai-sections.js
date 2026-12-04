/* =====================================================================
   Section versions – interactions (loaded after ai.js)
   - [data-tabs]      accessible tabs, optional autoplay (data-autoplay="ms")
   - [data-preview]   services list with sticky preview (desktop) / accordion (mobile)
   - [data-timeline]  horizontal timeline that fills when in view
   - [data-vsteps]    sticky image + vertical steps driven by scroll
   - [data-stepper]   tabs with prev/next + progress line
   ===================================================================== */
(function () {
  "use strict";
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Tabs ---------- */
  function initTabs(root, onChange) {
    var tabs = $$("[role='tab']", root);
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute("aria-controls")); });
    var idx = 0, timer = null;
    var auto = parseInt(root.getAttribute("data-autoplay") || "0", 10);
    if (auto && reduce) auto = 0;

    function select(i, focus, user) {
      idx = (i + tabs.length) % tabs.length;
      tabs.forEach(function (t, k) {
        var on = k === idx;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        t.classList.remove("is-playing");
        panels[k].hidden = !on;
        panels[k].classList.toggle("is-anim", on);
      });
      if (focus) tabs[idx].focus();
      if (onChange) onChange(idx);
      if (user) stop(); else play();
    }
    function play() {
      if (!auto) return;
      clearTimeout(timer);
      var t = tabs[idx];
      t.style.setProperty("--auto", auto + "ms");
      void t.offsetWidth; // restart bar animation
      t.classList.add("is-playing");
      timer = setTimeout(function () { select(idx + 1, false, false); }, auto);
    }
    function stop() { auto = 0; clearTimeout(timer); tabs.forEach(function (t) { t.classList.remove("is-playing"); }); }

    tabs.forEach(function (t, k) {
      t.addEventListener("click", function () { select(k, false, true); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") { e.preventDefault(); select(idx + 1, true, true); }
        if (e.key === "ArrowLeft") { e.preventDefault(); select(idx - 1, true, true); }
        if (e.key === "Home") { e.preventDefault(); select(0, true, true); }
        if (e.key === "End") { e.preventDefault(); select(tabs.length - 1, true, true); }
      });
    });
    root.addEventListener("pointerenter", function () { if (auto) { clearTimeout(timer); tabs[idx].classList.remove("is-playing"); } });
    root.addEventListener("pointerleave", function () { if (auto) play(); });

    // start autoplay only once the box is visible
    if (auto && "IntersectionObserver" in window) {
      var started = false;
      new IntersectionObserver(function (es, o) {
        if (es[0].isIntersecting && !started) { started = true; play(); o.disconnect(); }
      }, { threshold: 0.35 }).observe(root);
    }
    select(0, false, false);
    if (auto) { clearTimeout(timer); tabs[0].classList.remove("is-playing"); }
    return { select: function (i) { select(i, false, true); }, get: function () { return idx; }, count: tabs.length };
  }
  $$("[data-tabs]").forEach(function (r) { initTabs(r); });

  /* ---------- Stepper (tabs + prev/next), optionally scroll-driven ---------- */
  $$("[data-stepper]").forEach(function (root) {
    var fill = root.querySelector(".hw3-fill");
    var prev = root.querySelector("[data-prev]"), next = root.querySelector("[data-next]");
    var label = root.querySelector("[data-steplabel]");
    var tabs = $$("[role='tab']", root);
    var n = tabs.length;
    var wrap = root.closest("[data-scrollstep]");
    var scrollMode = false;

    var api = initTabs(root, function (i) {
      if (fill && !scrollMode) fill.style.transform = "scaleX(" + (i / (n - 1)) + ")";
      tabs.forEach(function (t, k) { t.classList.toggle("is-done", k < i); });
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === n - 1;
      if (label) label.textContent = "Schritt " + (i + 1) + " von " + n;
      if (wrap) wrap.classList.toggle("is-last", i === n - 1);
    });

    // Scroll mode: the card sticks and the step follows the scroll position.
    // Off for reduced motion and very short screens (card would not fit).
    function canScroll() { return wrap && !reduce && window.innerHeight >= 600; }
    function range() {
      var r = wrap.getBoundingClientRect();
      var top = r.top + window.pageYOffset;
      return { top: top, len: Math.max(1, wrap.offsetHeight - window.innerHeight) };
    }
    function goTo(i) {
      i = Math.max(0, Math.min(n - 1, i));
      if (!scrollMode) { api.select(i); return; }
      var g = range();
      window.scrollTo({ top: g.top + g.len * ((i + 0.5) / n), behavior: reduce ? "auto" : "smooth" });
    }
    var ticking = false;
    function onScroll() {
      ticking = false;
      if (!scrollMode) return;
      var g = range();
      var p = Math.max(0, Math.min(1, (window.pageYOffset - g.top) / g.len));
      var i = Math.min(n - 1, Math.floor(p * n));
      // hide the mobile sticky CTA while the stepper card is pinned
      var pinned = window.pageYOffset > g.top - 40 && window.pageYOffset < g.top + g.len + 40;
      document.body.classList.toggle("hw3-pinned", pinned);
      if (i !== api.get()) api.select(i);
      if (fill) fill.style.transform = "scaleX(" + p.toFixed(3) + ")";
    }
    function setMode() {
      var want = canScroll();
      if (want === scrollMode) { onScroll(); return; }
      scrollMode = want;
      if (wrap) { wrap.classList.toggle("is-scroll", want); wrap.style.setProperty("--steps", n); }
      if (!want && fill) fill.style.transform = "scaleX(" + (api.get() / (n - 1)) + ")";
      onScroll();
    }
    if (wrap) {
      // clicks on a step jump the page to that step's scroll position
      tabs.forEach(function (t, k) { t.addEventListener("click", function () { if (scrollMode) goTo(k); }); });
      root.addEventListener("keydown", function (e) {
        if (scrollMode && (e.key === "ArrowRight" || e.key === "ArrowLeft") && e.target.getAttribute("role") === "tab") {
          goTo(api.get());
        }
      });
      window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
      window.addEventListener("resize", setMode);
      setMode();
    }
    if (prev) prev.addEventListener("click", function () { goTo(api.get() - 1); });
    if (next) next.addEventListener("click", function () { goTo(api.get() + 1); });
  });

  /* ---------- Services list + preview ---------- */
  $$("[data-preview]").forEach(function (root) {
    var items = $$(".sv1-item", root);
    var imgs = $$(".sv1-frame img", root);
    var count = root.querySelector(".sv1-count");
    var title = root.querySelector(".sv1-desc h3"), text = root.querySelector(".sv1-desc p");
    var mobile = window.matchMedia("(max-width: 960px)");
    function activate(i, toggle) {
      items.forEach(function (it, k) {
        var on = k === i ? (toggle ? !it.classList.contains("is-active") : true) : false;
        it.classList.toggle("is-active", on);
        it.querySelector(".sv1-btn").setAttribute("aria-expanded", on ? "true" : "false");
      });
      imgs.forEach(function (im, k) { im.classList.toggle("on", k === i); });
      if (count) count.textContent = (i < 9 ? "0" : "") + (i + 1) + " / 0" + items.length;
      var it = items[i];
      if (title) title.textContent = it.getAttribute("data-title");
      if (text) text.textContent = it.getAttribute("data-text");
    }
    items.forEach(function (it, k) {
      var b = it.querySelector(".sv1-btn");
      b.addEventListener("click", function () { activate(k, mobile.matches); });
      b.addEventListener("mouseenter", function () { if (!mobile.matches) activate(k, false); });
      b.addEventListener("focus", function () { if (!mobile.matches) activate(k, false); });
    });
    activate(0, false);
  });

  /* ---------- Horizontal timeline ---------- */
  $$("[data-timeline]").forEach(function (root) {
    if (reduce || !("IntersectionObserver" in window)) { root.classList.add("is-in"); return; }
    new IntersectionObserver(function (es, o) {
      if (es[0].isIntersecting) { root.classList.add("is-in"); o.disconnect(); }
    }, { threshold: 0.3 }).observe(root);
  });

  /* ---------- Vertical steps (scroll) ---------- */
  $$("[data-vsteps]").forEach(function (root) {
    var steps = $$(".hw2-step", root);
    var imgs = $$(".hw2-img img", root);
    var now = root.querySelector(".hw2-now b");
    var rail = root.querySelector(".hw2-rail i");
    var wrap = root.querySelector(".hw2-steps");
    var ticking = false;
    function update() {
      ticking = false;
      var vh = window.innerHeight, mid = vh * 0.5, active = 0;
      steps.forEach(function (s, k) { if (s.getBoundingClientRect().top < mid) active = k; });
      steps.forEach(function (s, k) { s.classList.toggle("is-active", k === active); s.classList.toggle("is-done", k < active); });
      imgs.forEach(function (im, k) { im.classList.toggle("on", k === active); });
      if (now) now.textContent = "0" + (active + 1);
      if (rail && wrap) {
        var r = wrap.getBoundingClientRect();
        var p = Math.max(0, Math.min(1, (mid - r.top) / r.height));
        rail.style.transform = "scaleY(" + p.toFixed(3) + ")";
      }
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update);
    update();
  });
})();
