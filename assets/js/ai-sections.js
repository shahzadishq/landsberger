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
    var smooth = !!root.closest("[data-scrollstep]");
    if (smooth) root.classList.add("is-smooth");
    var auto = parseInt(root.getAttribute("data-autoplay") || "0", 10);
    if (auto && reduce) auto = 0;

    function select(i, focus, user) {
      idx = (i + tabs.length) % tabs.length;
      tabs.forEach(function (t, k) {
        var on = k === idx;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        t.classList.remove("is-playing");
        if (smooth) {
          // cross-fade: every panel stays in the layout, only the active one is visible
          panels[k].hidden = false;
          panels[k].classList.toggle("is-on", on);
          panels[k].setAttribute("aria-hidden", on ? "false" : "true");
          if ("inert" in panels[k]) panels[k].inert = !on;
        } else {
          panels[k].hidden = !on;
          panels[k].classList.toggle("is-anim", on);
        }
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
  /* ---------- Scroll sync: step follows scroll inside [data-scrollstep] ----------
     The wrapper gets .is-scroll (tall), its .hw3-sticky child sticks, and the
     selected tab follows the scroll position. Clicking a tab scrolls to it.
     Off for reduced motion and screens lower than 600px (falls back to clicks). */
  var pinnedSet = [];   // body.hw3-pinned while ANY scroll section is pinned
  function setPinned(id, v) {
    var k = pinnedSet.indexOf(id);
    if (v && k < 0) pinnedSet.push(id);
    if (!v && k >= 0) pinnedSet.splice(k, 1);
    document.body.classList.toggle("hw3-pinned", pinnedSet.length > 0);
  }
  var syncId = 0;
  function scrollSync(root, api, tabs, onProgress, wrapEl) {
    var myId = ++syncId;
    var wrap = wrapEl || root.closest("[data-scrollstep]");
    if (!wrap) return null;
    var n = tabs.length, on = false, ticking = false;
    var lockUntil = 0, wheelAcc = 0, touchY = null, touchFired = false;
    function can() { return !reduce && window.innerHeight >= 600; }
    function range() {
      var r = wrap.getBoundingClientRect();
      return { top: r.top + window.pageYOffset, len: Math.max(1, wrap.offsetHeight - window.innerHeight) };
    }
    function posOf(i) { var g = range(); return g.top + g.len * ((i + 0.5) / n); }
    function goTo(i) {
      i = Math.max(0, Math.min(n - 1, i));
      if (!on) { api.select(i); return; }
      api.select(i);                     // switch at once, then glide the page there
      paint(i);
      lockUntil = Date.now() + 750;
      window.scrollTo({ top: posOf(i), behavior: "smooth" });
    }
    function paint(i) {
      tabs.forEach(function (t, k) { t.style.setProperty("--tp", k <= i ? 1 : 0); });
      if (onProgress) onProgress(n > 1 ? i / (n - 1) : 1, i);
    }
    function pinned() {
      var g = range(), y = window.pageYOffset;
      return y >= g.top - 2 && y <= g.top + g.len + 2;
    }
    function update() {
      ticking = false;
      if (!on) return;
      var g = range(), y = window.pageYOffset;
      setPinned(myId, y > g.top - 40 && y < g.top + g.len + 40);
      if (Date.now() < lockUntil) return;  // a step change is gliding – keep it
      var p = Math.max(0, Math.min(1, (y - g.top) / g.len));
      var i = Math.min(n - 1, Math.floor(p * n));
      if (i !== api.get()) api.select(i);
      paint(api.get());
    }
    /* One wheel / swipe gesture = exactly one step while the card is pinned.
       At the first/last step the page scrolls on normally. */
    function step(dir, e) {
      var i = api.get(), target = i + dir;
      if (target < 0 || target > n - 1) return false;   // let the page leave the section
      if (e && e.cancelable) e.preventDefault();
      if (Date.now() < lockUntil) return true;          // swallow the rest of the gesture
      goTo(target);
      return true;
    }
    function onWheel(e) {
      if (!on || !pinned() || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      var dir = e.deltaY > 0 ? 1 : -1;
      var i = api.get();
      if ((dir > 0 && i === n - 1) || (dir < 0 && i === 0)) { wheelAcc = 0; return; }
      e.preventDefault();
      if (Date.now() < lockUntil) { wheelAcc = 0; return; }
      wheelAcc += e.deltaY;
      if (Math.abs(wheelAcc) >= 12) { wheelAcc = 0; step(dir, null); }
    }
    function onTouchStart(e) { touchY = e.touches[0].clientY; touchFired = false; }
    function onTouchMove(e) {
      if (!on || touchY === null || !pinned()) return;
      var dy = touchY - e.touches[0].clientY;
      var dir = dy > 0 ? 1 : -1, i = api.get();
      if ((dir > 0 && i === n - 1) || (dir < 0 && i === 0)) return;
      if (e.cancelable) e.preventDefault();
      if (!touchFired && Math.abs(dy) > 28) { touchFired = true; step(dir, null); }
    }
    function onKey(e) {
      if (!on || !pinned()) return;
      var t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.getAttribute("role") === "tab")) return;
      if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") step(1, e);
      if (e.key === "ArrowUp" || e.key === "PageUp") step(-1, e);
    }
    function mode() {
      var want = can();
      if (want !== on) {
        on = want;
        wrap.classList.toggle("is-scroll", on);
        wrap.style.setProperty("--steps", n);
        if (!on) setPinned(myId, false);
      }
      update();
    }
    tabs.forEach(function (t, k) { t.addEventListener("click", function () { if (on) goTo(k); }); });
    root.addEventListener("keydown", function (e) {
      if (on && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") && e.target.getAttribute("role") === "tab") goTo(api.get());
    });
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", function () { touchY = null; }, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", mode);
    mode();
    return { goTo: goTo, active: function () { return on; } };
  }

  $$("[data-tabs]").forEach(function (r) {
    var tabs = $$("[role='tab']", r);
    var list = r.querySelector("[role='tablist']");
    var api = initTabs(r, function (i) {
      // keep the active tab visible when the tab row scrolls sideways (mobile)
      if (list && list.scrollWidth > list.clientWidth) {
        var t = tabs[i];
        list.scrollTo({ left: t.offsetLeft - (list.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
      }
    });
    scrollSync(r, api, tabs);
  });

  /* ---------- Stepper (tabs + prev/next), scroll-driven inside [data-scrollstep] ---------- */
  $$("[data-stepper]").forEach(function (root) {
    var fill = root.querySelector(".hw3-fill");
    var prev = root.querySelector("[data-prev]"), next = root.querySelector("[data-next]");
    var label = root.querySelector("[data-steplabel]");
    var tabs = $$("[role='tab']", root);
    var n = tabs.length;
    var wrap = root.closest("[data-scrollstep]");
    var sync = null;
    var api = initTabs(root, function (i) {
      if (fill && !(sync && sync.active())) fill.style.transform = "scaleX(" + (i / (n - 1)) + ")";
      tabs.forEach(function (t, k) { t.classList.toggle("is-done", k < i); });
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === n - 1;
      if (label) label.textContent = "Schritt " + (i + 1) + " von " + n;
      if (wrap) wrap.classList.toggle("is-last", i === n - 1);
    });
    sync = scrollSync(root, api, tabs, function (p) { if (fill) fill.style.transform = "scaleX(" + p.toFixed(3) + ")"; });  // p = step/(n-1): jumps whole steps
    function goTo(i) { if (sync) sync.goTo(i); else api.select(Math.max(0, Math.min(n - 1, i))); }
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

  /* ---------- Beispiele: carousel moves one card per scroll ---------- */
  $$("[data-excar]").forEach(function (wrap) {
    var car = wrap.querySelector(".ai-car");
    var cards = $$(".ai-ex", car);
    var dotsBox = wrap.querySelector(".ex-dots");
    if (!car || cards.length < 2) return;
    function positions() {
      var max = car.scrollWidth - car.clientWidth, base = cards[0].offsetLeft, out = [];
      cards.forEach(function (c) {
        var x = Math.min(max, c.offsetLeft - base);
        if (!out.length || x - out[out.length - 1] > 4) out.push(x);
      });
      return out;
    }
    var pos = positions(), n = pos.length, idx = 0;
    if (n < 2) return;
    var dots = [];
    for (var k = 0; k < n; k++) {
      var d = document.createElement("button");
      d.type = "button"; d.className = "ex-dot"; d.setAttribute("aria-label", "Beispiel " + (k + 1));
      dotsBox.appendChild(d); dots.push(d);
    }
    // swap the arrows for clean copies (drops the free-scroll handlers from ai.js)
    var prev = wrap.querySelector("#aiCarPrev"), next = wrap.querySelector("#aiCarNext");
    if (prev) { var p2 = prev.cloneNode(true); prev.parentNode.replaceChild(p2, prev); prev = p2; }
    if (next) { var n2 = next.cloneNode(true); next.parentNode.replaceChild(n2, next); next = n2; }
    var api = {
      select: function (i) {
        idx = Math.max(0, Math.min(n - 1, i));
        pos = positions();
        var x = pos[Math.min(idx, pos.length - 1)];
        if (wrap.classList.contains("is-scroll")) {
          // pinned: glide all cards with one GPU transform (smoother than scrollLeft)
          car.scrollLeft = 0;
          car.style.setProperty("--exX", (-x) + "px");
        } else {
          car.style.setProperty("--exX", "0px");
          car.scrollTo({ left: x, behavior: reduce ? "auto" : "smooth" });
        }
        dots.forEach(function (d, k) { d.classList.toggle("on", k === idx); d.setAttribute("aria-current", k === idx ? "true" : "false"); });
        if (prev) prev.disabled = idx === 0;
        if (next) next.disabled = idx === n - 1;
      },
      get: function () { return idx; }
    };
    var sync = scrollSync(car, api, dots, null, wrap);
    function goTo(i) { if (sync && sync.active()) sync.goTo(i); else api.select(i); }
    if (prev) prev.addEventListener("click", function () { goTo(idx - 1); });
    if (next) next.addEventListener("click", function () { goTo(idx + 1); });
    dots.forEach(function (d, k) { d.addEventListener("click", function () { if (!(sync && sync.active())) api.select(k); }); });
    // no free dragging while the carousel follows the page scroll
    wrap.addEventListener("pointerdown", function (e) { if (sync && sync.active() && car.contains(e.target)) e.stopPropagation(); }, true);
    window.addEventListener("resize", function () { api.select(idx); });
    api.select(0);
  });

  /* ---------- Step form (Projekt → Details → Kontakt) ---------- */
  $$("[data-steps]").forEach(function (form) {
    var steps = $$(".fs-step", form), items = $$(".fs-progress li", form);
    var bar = form.querySelector(".fs-bar b");
    var back = form.querySelector("[data-back]"), next = form.querySelector("[data-next]");
    var submit = form.querySelector("[type='submit']"), count = form.querySelector(".fs-count");
    var last = steps.length - 1, cur = 0, timer = null;
    function show(i, dir) {
      cur = Math.max(0, Math.min(last, i));
      steps.forEach(function (st, k) {
        st.hidden = k !== cur;
        st.classList.toggle("is-active", k === cur);
        st.classList.toggle("from-left", dir < 0);
      });
      items.forEach(function (li, k) { li.classList.toggle("is-active", k === cur); li.classList.toggle("is-done", k < cur); });
      if (bar) bar.style.transform = "scaleX(" + (cur / last) + ")";
      back.hidden = cur === 0;
      next.hidden = cur === last;
      submit.hidden = cur !== last;
      if (count) count.textContent = "Schritt " + (cur + 1) + " von " + (last + 1);
      if (dir) {
        var f = steps[cur].querySelector("input:not([type='radio']):not([tabindex='-1']), textarea, input[type='radio']:checked");
        if (f) f.focus({ preventScroll: true });
      }
    }
    function ok(i) { return i !== 0 || !!form.querySelector("input[name='anliegen']:checked"); }
    next.addEventListener("click", function () { clearTimeout(timer); if (ok(cur)) show(cur + 1, 1); });
    back.addEventListener("click", function () { clearTimeout(timer); show(cur - 1, -1); });
    items.forEach(function (li, k) { li.addEventListener("click", function () { if (k < cur) show(k, -1); }); });
    // choosing what the project is about moves on by itself
    $$("input[name='anliegen']", form).forEach(function (r) {
      r.addEventListener("change", function () { clearTimeout(timer); timer = setTimeout(function () { if (cur === 0) show(1, 1); }, 380); });
    });
    // Enter in an early step = "Weiter" (runs before ai.js' submit handler)
    form.addEventListener("submit", function (e) {
      if (cur < last) { e.preventDefault(); e.stopImmediatePropagation(); next.click(); }
    }, true);
    show(0, 0);
  });

  /* ---------- digipfalz-style Leistungen: cards slide one per scroll ---------- */
  $$("[data-dphs]").forEach(function (wrap) {
    var track = wrap.querySelector("[data-dptrack]"), view = wrap.querySelector(".dp-track-wrap");
    var cards = $$(".dp-card", track);
    var now = wrap.querySelector("[data-dpnow]"), bar = wrap.querySelector("[data-dpbar]");
    if (!track || cards.length < 2) return;
    function positions() {
      var max = Math.max(0, track.scrollWidth - view.clientWidth), base = cards[0].offsetLeft, out = [];
      cards.forEach(function (c) { var x = Math.min(max, c.offsetLeft - base); if (!out.length || x - out[out.length - 1] > 4) out.push(x); });
      return out;
    }
    var pos = positions(), n = pos.length, idx = 0;
    if (n < 2) return;
    var ghosts = []; for (var g = 0; g < n; g++) ghosts.push(document.createElement("span"));
    var api = {
      select: function (i) {
        idx = Math.max(0, Math.min(n - 1, i));
        pos = positions();
        var x = pos[Math.min(idx, pos.length - 1)];
        if (wrap.classList.contains("is-scroll")) { view.scrollLeft = 0; track.style.setProperty("--dpX", (-x) + "px"); }
        else { track.style.setProperty("--dpX", "0px"); view.scrollTo({ left: x, behavior: reduce ? "auto" : "smooth" }); }
        var lead = idx === n - 1 ? cards.length : idx + 1;
        if (now) now.textContent = (lead < 10 ? "0" : "") + lead;
        if (bar) bar.style.transform = "scaleX(" + (lead / cards.length).toFixed(3) + ")";
      },
      get: function () { return idx; }
    };
    scrollSync(track, api, ghosts, null, wrap);
    window.addEventListener("resize", function () { api.select(idx); });
    api.select(0);
  });

  /* ---------- digipfalz-style Ablauf: website builds itself, one step per scroll ---------- */
  $$("[data-dpbuild]").forEach(function (wrap) {
    var stage = wrap.querySelector(".dp-stage");
    var items = $$(".dp-step", wrap), btns = $$(".dp-step-btn", wrap);
    var status = wrap.querySelector("[data-dpstatus]"), pctEl = wrap.querySelector("[data-dppct]");
    var n = items.length, idx = 0, pct = 25, raf = null;
    function countTo(target) {
      cancelAnimationFrame(raf);
      var from = pct, t0 = null;
      if (reduce) { pct = target; pctEl.textContent = target; return; }
      (function step(t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / 800), e = 1 - Math.pow(1 - p, 3);
        pct = Math.round(from + (target - from) * e);
        pctEl.textContent = pct;
        if (p < 1) raf = requestAnimationFrame(step);
      })(performance.now());
    }
    var api = {
      select: function (i) {
        idx = Math.max(0, Math.min(n - 1, i));
        stage.setAttribute("data-step", idx);
        items.forEach(function (li, k) { li.classList.toggle("is-active", k === idx); li.classList.toggle("is-done", k < idx); });
        var st = items[idx].getAttribute("data-status");
        if (status) status.textContent = idx === n - 1 ? st : "Schritt " + (idx + 1) + " von " + n + " · " + st;
        countTo(Math.round((idx + 1) / n * 100));
      },
      get: function () { return idx; }
    };
    var sync = scrollSync(wrap.querySelector(".dp-steps"), api, btns, null, wrap);
    btns.forEach(function (b, k) { b.addEventListener("click", function () { if (!(sync && sync.active())) api.select(k); }); });
    api.select(0);
  });

  /* ---------- "In Szene gesetzt": intro + 3 scenes, one scroll each ---------- */
  $$("[data-present]").forEach(function (wrap) {
    var box = wrap.querySelector(".pr-wrap");
    var now = wrap.querySelector("[data-prnow]"), bar = wrap.querySelector("[data-prbar]");
    var n = 4, idx = 0;   // 0 = big title, 1..3 = scenes
    var ghosts = []; for (var g = 0; g < n; g++) ghosts.push(document.createElement("span"));
    var api = {
      select: function (i) {
        idx = Math.max(0, Math.min(n - 1, i));
        box.setAttribute("data-scene", idx);
        var sc = Math.max(1, idx);
        if (now) now.textContent = "0" + sc;
        if (bar) bar.style.transform = "scaleX(" + (sc / 3).toFixed(3) + ")";
      },
      get: function () { return idx; }
    };
    var sync = scrollSync(box, api, ghosts, null, wrap);
    // title lines rise in when the section comes into view
    var intro = wrap.querySelector(".pr-intro");
    if (intro) {
      if (reduce || !("IntersectionObserver" in window)) intro.classList.add("is-in");
      else new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { intro.classList.add("is-in"); o.disconnect(); } }, { threshold: 0.35 }).observe(intro);
    }
    // subtle 3D parallax of the devices following the mouse (desktop only)
    var stage = wrap.querySelector(".pr-stage");
    if (stage && !reduce && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      var sticky = wrap.querySelector(".hw3-sticky") || wrap;
      sticky.addEventListener("pointermove", function (e) {
        var r = sticky.getBoundingClientRect();
        stage.style.setProperty("--mx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        stage.style.setProperty("--my", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
      sticky.addEventListener("pointerleave", function () { stage.style.setProperty("--mx", 0); stage.style.setProperty("--my", 0); });
    }
    // without the pinned mode (short screens / reduced motion) show scene 2 (all devices)
    if (!(sync && sync.active())) api.select(2); else api.select(0);
    window.addEventListener("resize", function () { if (!(sync && sync.active()) && idx === 0) api.select(2); });
  });

  /* ---------- Beispiele versions (ai-beispiele.html) ---------- */
  // V1 filter
  $$("[data-bx1]").forEach(function (grid) {
    var pills = $$(".bx1-pill", grid.parentElement);
    pills.forEach(function (p) {
      p.addEventListener("click", function () {
        pills.forEach(function (q) { q.classList.toggle("on", q === p); });
        var f = p.getAttribute("data-filter");
        $$(".bx1-card", grid).forEach(function (c) { c.classList.toggle("out", f !== "alle" && c.getAttribute("data-cat") !== f); });
      });
    });
  });
  // V2 showcase list
  $$("[data-bx2]").forEach(function (root) {
    var rows = $$(".bx2-row", root), imgs = $$(".bx2-frame img", root), info = root.querySelector(".bx2-info");
    var tpls = $$("template", root), cur = 0;
    function show(i) {
      if (i === cur) return; cur = i;
      rows.forEach(function (r, k) { r.classList.toggle("on", k === i); });
      imgs.forEach(function (im, k) { im.classList.toggle("on", k === i); });
      info.innerHTML = '<div class="bx2-info-in">' + tpls[i].innerHTML + "</div>";
    }
    rows.forEach(function (r, k) {
      var b = r.querySelector("button");
      b.addEventListener("mouseenter", function () { show(k); });
      b.addEventListener("focus", function () { show(k); });
      b.addEventListener("click", function () { show(k); });
    });
    var frame = root.querySelector(".bx2-frame");
    if (frame && !reduce) {
      root.addEventListener("pointermove", function (e) {
        var r = root.getBoundingClientRect();
        frame.style.setProperty("--px", (((e.clientX - r.left) / r.width - 0.5) * 18).toFixed(1) + "px");
        frame.style.setProperty("--py", (((e.clientY - r.top) / r.height - 0.5) * 14).toFixed(1) + "px");
      });
      root.addEventListener("pointerleave", function () { frame.style.setProperty("--px", "0px"); frame.style.setProperty("--py", "0px"); });
    }
  });
  // V3 accordion
  $$("[data-bx3]").forEach(function (root) {
    var ps = $$(".bx3-p", root);
    function open(p) { ps.forEach(function (q) { q.classList.toggle("on", q === p); }); }
    ps.forEach(function (p) {
      p.addEventListener("mouseenter", function () { if (window.matchMedia("(hover: hover)").matches) open(p); });
      p.addEventListener("click", function () { open(p); });
      p.addEventListener("focus", function () { open(p); });
    });
  });
  // V4 device slider with autoplay
  $$("[data-bx4]").forEach(function (root) {
    var slides = $$(".bx4-slide", root), ths = $$(".bx4-th", root), bar = root.querySelector(".bx4-bar2 i");
    var sec = root.closest("section"), prev = sec.querySelector("[data-bx4-prev]"), next = sec.querySelector("[data-bx4-next]");
    var cur = 0, timer = null, auto = !reduce;
    function show(i, user) {
      cur = (i + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle("on", k === cur); });
      ths.forEach(function (t, k) { t.classList.toggle("on", k === cur); });
      if (user) auto = false;
      clearTimeout(timer);
      if (bar) { bar.classList.remove("run"); void bar.offsetWidth; if (auto) bar.classList.add("run"); }
      if (auto) timer = setTimeout(function () { show(cur + 1); }, 6000);
    }
    ths.forEach(function (t, k) { t.addEventListener("click", function () { show(k, true); }); });
    if (prev) prev.addEventListener("click", function () { show(cur - 1, true); });
    if (next) next.addEventListener("click", function () { show(cur + 1, true); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { show(0); o.disconnect(); } }, { threshold: 0.3 }).observe(root);
    } else show(0);
  });
  // V5 cursor
  $$("[data-bx5]").forEach(function (root) {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    root.addEventListener("pointermove", function (e) {
      var r = root.getBoundingClientRect();
      root.style.setProperty("--cx", (e.clientX - r.left) + "px");
      root.style.setProperty("--cy", (e.clientY - r.top) + "px");
      root.classList.toggle("hov", !!e.target.closest(".bx5-t"));
    });
    root.addEventListener("pointerleave", function () { root.classList.remove("hov"); });
  });

  /* ---------- Kontakt FAQ: exactly one question open (keeps the column height constant) ---------- */
  $$(".faq-list").forEach(function (box) {
    var items = $$("details", box);
    items.forEach(function (d) {
      d.querySelector("summary").addEventListener("click", function (e) {
        e.preventDefault();
        var willOpen = !d.open;
        items.forEach(function (o) { o.open = willOpen && o === d; });
      });
    });
  });
})();
