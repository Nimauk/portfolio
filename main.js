(function () {
  var cv = document.getElementById("c"), ctx = cv.getContext("2d");
  var W = 0, H = 0, dpr = 1, u = 14, T = {}, COL = [], CA = [], dark = true, t = 0, lastDraw = -1, lastT = 0;
  var vpEl = null, mx = -999, my = -999, fl = [], acc = 0, navItems = [], navY = [], sy = 0, wx = 0, projSec = null;
  var mx0 = -9, mx1 = -9, my0 = -9, my1 = -9;
  var activeId = "pond";
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function hs(a, b) {
    var h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function sm_(q) { return q * q * (3 - 2 * q); }
  function vn(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), fx = sm_(x - xi), fy = sm_(y - yi);
    var a = hs(xi, yi), b = hs(xi + 1, yi), c = hs(xi, yi + 1), d = hs(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y) { return vn(x, y) * .6 + vn(x * 2.1 + 7, y * 2.1 + 3) * .4; }
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function hx(h) { h = h.trim(); return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }

  function colorCursors() {
    var cs = document.querySelectorAll(".cur");
    for (var i = 0; i < cs.length; i++) {
      var ci = cs[i].dataset && cs[i].dataset.ci !== undefined ? +cs[i].dataset.ci : Math.floor(Math.random() * COL.length);
      if (cs[i].dataset) cs[i].dataset.ci = String(ci);
      if (COL[ci]) cs[i].style.background = COL[ci];
    }
  }

  function tokens() {
    var s = getComputedStyle(document.documentElement);
    T.pa = s.getPropertyValue("--pa").trim();
    T.pb = s.getPropertyValue("--pb").trim();
    dark = s.getPropertyValue("--bg").trim() === "#000000";
    var a = hx(T.pa), b = hx(T.pb);
    COL = [];
    CA = [];
    for (var i = 0; i < 8; i++) {
      var m = i / 7;
      var r = Math.round(a[0] + (b[0] - a[0]) * m);
      var g = Math.round(a[1] + (b[1] - a[1]) * m);
      var bl = Math.round(a[2] + (b[2] - a[2]) * m);
      CA.push([r, g, bl]);
      COL.push("rgb(" + r + "," + g + "," + bl + ")");
    }
    colorCursors();
  }

  function calcMask() {
    var r = vpEl ? vpEl.getBoundingClientRect() : null;
    if (r && r.width) {
      mx0 = r.left - 30; mx1 = r.right + 30;
      my0 = r.top - 24; my1 = r.bottom + 24;
    } else {
      mx0 = mx1 = my0 = my1 = -9;
    }
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    u = Math.max(10, Math.min(18, Math.round(W / 110)));
    fl = [];
    tokens();
    calcMask();
    navY = [];
    for (var i = 0; i < navItems.length; i++) {
      var nr = navItems[i].getBoundingClientRect();
      navY.push({ x: nr.left + nr.width / 2, y: nr.top + nr.height / 2 });
    }
    if (still) frame(0);
  }

  function dia(p, x, y, r) {
    p.moveTo(x + r, y);
    p.lineTo(x, y + r);
    p.lineTo(x - r, y);
    p.lineTo(x, y - r);
    p.closePath();
  }

  function textFade(x, y) {
    if (mx1 < 0) return 1;
    var dx = Math.max(0, mx0 - x, x - mx1), dy = Math.max(0, my0 - y, y - my1);
    return .22 + .78 * ss(0, 70, Math.hypot(dx, dy));
  }

  function field(nx, ny) {
    var sx = nx - wx, py = ny + sy * .38;
    var edge = fbm(sx * 2.5 - t * .07, py * 3.6 + t * .06) * .42 + vn(sx * 6.5 + t * .05, py * 8.2 - t * .06) * .16;
    var fall = ss(.42, .92, sx + edge - ny * .12) * (1 - .2 * ny * (1 - Math.max(0, sx)));
    var f = fbm(sx * 3.6 + t * .12, py * 3.6 - t * .08) * .72 + .28 * (.5 + .5 * Math.sin(sx * 9 + py * 5 - t * .9));
    return {
      b: Math.max(0, Math.min(1, (f * fall - .12) * 2.35)),
      m: Math.max(0, Math.min(1, (1 - ny) * .55 + (sx - .4) * .4 + (f - .5) * .5)),
      fall: fall
    };
  }

  function spawnFly() {
    var n, x, y, q;
    if (Math.random() < .3) {
      x = W * (.04 + .34 * Math.random()); y = H * (.08 + .84 * Math.random()); q = field(.5 + wx * .5, y / H);
      fl.push({ x: x, y: y, ph: Math.random() * 6.28, age: 0, life: 12 + 8 * Math.random(), col: COL[Math.round(q.m * 7)] });
      return;
    }
    for (n = 0; n < 14; n++) {
      x = W * (Math.min(.92, .4 + wx * .55) + (1 - Math.min(.92, .4 + wx * .55)) * .9 * Math.random());
      y = H * (.05 + .9 * Math.random());
      q = field(x / W, y / H);
      if (q.b > .35) {
        fl.push({ x: x, y: y, ph: Math.random() * 6.28, age: 0, life: 14 + 8 * Math.random(), col: COL[Math.round(q.m * 7)] });
        return;
      }
    }
  }

  function flies(dt) {
    var i, f, a;
    acc += dt * 1.4;
    if (acc >= 1) { if (fl.length < 18) spawnFly(); acc = 0; }
    for (i = fl.length - 1; i >= 0; i--) {
      f = fl[i]; f.age += dt;
      a = vn(f.x * .01, t * .3 + f.ph) * 6.28;
      f.x += (Math.cos(a) * 12 - 16) * dt;
      f.y += (Math.sin(a) * 12 - 4) * dt;
      if (f.age > f.life || f.y < -10 || f.y > H + 10 || f.x < -10) fl.splice(i, 1);
    }
  }

  function drawFlies() {
    var i, f, al, k;
    for (i = 0; i < fl.length; i++) {
      f = fl[i]; k = f.age / f.life;
      al = Math.min(1, k * 6, (1 - k) * 6) * (.55 + .45 * Math.sin(f.age * 4 + f.ph));
      al *= textFade(f.x, f.y);
      ctx.shadowBlur = dark ? 16 : 10; ctx.shadowColor = f.col;
      ctx.globalAlpha = dark ? al : Math.min(1, al * 1.15);
      ctx.fillStyle = f.col;
      ctx.beginPath(); ctx.arc(f.x, f.y, dark ? 2.6 : 3, 0, 6.2832); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = al * (dark ? .9 : .65);
      ctx.fillStyle = dark ? "#fff" : "#fff8fb";
      ctx.beginPath(); ctx.arc(f.x, f.y, 1, 0, 6.2832); ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  function drawGlow() {
    var gs = 80, R = 130, x, y, q, gr, c, al;
    ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
    for (x = W * (.12 + wx * .8); x < W + gs; x += gs) {
      for (y = -gs / 2; y < H + gs; y += gs) {
        q = field(x / W, y / H);
        if (q.b < .08) continue;
        al = (dark ? .2 : .17) * q.b * textFade(x, y);
        c = CA[Math.round(q.m * 7)];
        gr = ctx.createRadialGradient(x, y, 0, x, y, R);
        gr.addColorStop(0, "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",1)");
        gr.addColorStop(1, "rgba(" + c[0] + "," + c[1] + "," + c[2] + ",0)");
        ctx.globalAlpha = al; ctx.fillStyle = gr; ctx.fillRect(x - R, y - R, R * 2, R * 2);
      }
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function drawWave() {
    var g = Math.max(9, Math.round(u * .78)), P = [], i, gx, gy, cx, cy, nx, ny, q, b, lv, k, dx, dy;
    var als = dark ? [.24, .52, .95] : [.38, .72, 1];
    for (i = 0; i < 24; i++) P.push(new Path2D());
    for (gx = 0; gx < W; gx += g) {
      cx = gx + g / 2; nx = cx / W;
      for (gy = 0; gy < H; gy += g) {
        cy = gy + g / 2; ny = cy / H;
        q = field(nx, ny);
        if (q.fall <= .005) continue;
        dx = cx - mx; dy = cy - my;
        b = Math.min(1, q.b + .5 * Math.exp(-(dx * dx + dy * dy) / 20000) * q.fall);
        b *= textFade(cx, cy);
        if (b < .025) continue;
        lv = b < .14 ? 0 : (b < .34 ? 1 : 2);
        k = Math.round(q.m * 7) * 3 + lv;
        dia(P[k], cx, cy, g * (.03 + .6 * b));
      }
    }
    ctx.lineWidth = dark ? 1 : 1.2;
    for (i = 0; i < 24; i++) {
      ctx.globalAlpha = als[i % 3];
      ctx.strokeStyle = COL[Math.floor(i / 3)];
      ctx.stroke(P[i]);
    }
  }

  function drawNavWave() {
    for (var i = 0; i < navItems.length; i++) {
      var p = navY[i]; if (!p) continue;
      var ny = p.y / H, py = ny + sy * .38, sx = .92 - wx;
      var w = fbm(sx * 3.6 + t * .12, py * 5.2 - t * .08) * .55 + (.5 + .5 * Math.sin(sx * 9 + py * 7.5 - t * .9)) * .45;
      var dx = p.x - mx, dy = p.y - my;
      w = Math.min(1, Math.max(0, (w - .15) / .7) + .35 * Math.exp(-(dx * dx + dy * dy) / 20000));
      navItems[i].style.setProperty("--wl", (w * 42).toFixed(1) + "px");
    }
  }

  function frame(ms) {
    if (!still && lastDraw >= 0 && ms - lastDraw < 30) { requestAnimationFrame(frame); return; }
    lastDraw = ms; t = ms / 1000;
    var tsy = (typeof scrollY === "number" ? scrollY : 0) / Math.max(1, H);
    sy += still ? (tsy - sy) : (tsy - sy) * .14;
    var twx = 0;
    if (projSec && H) {
      var pr = projSec.getBoundingClientRect();
      twx = (1 - ss(0, .85, Math.abs(pr.top) / H)) * .44;
    }
    wx += still ? (twx - wx) : (twx - wx) * .1;
    ctx.clearRect(0, 0, W, H);
    drawGlow(); drawWave(); drawNavWave();
    if (!still) { flies(Math.min(.1, Math.max(0, t - lastT))); drawFlies(); }
    lastT = t;
    ctx.globalAlpha = 1;
    if (!still) requestAnimationFrame(frame);
  }

  addEventListener("resize", resize);
  addEventListener("pointermove", function (e) { mx = e.clientX; my = e.clientY; });
  addEventListener("pointerleave", function () { mx = my = -999; });
  document.documentElement.addEventListener("mouseleave", function () { mx = my = -999; });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { tokens(); if (still) frame(0); });
  document.getElementById("th").addEventListener("click", function () {
    var d = document.documentElement, isDark = getComputedStyle(d).getPropertyValue("--bg").trim() === "#000000";
    d.setAttribute("data-theme", isDark ? "light" : "dark");
    tokens();
    if (still) frame(0);
  });

  var links = document.querySelectorAll("nav a"), secs = document.querySelectorAll(".sec"), pondInner = document.getElementById("pond-inner");
  projSec = document.getElementById("projects");
  vpEl = pondInner;
  navItems = document.querySelectorAll("nav a, nav button");

  function mkCur() {
    var c = document.createElement("span"), ci = Math.floor(Math.random() * Math.max(1, COL.length));
    c.className = "cur";
    if (c.dataset) c.dataset.ci = String(ci);
    if (COL[ci]) c.style.background = COL[ci];
    return c;
  }

  /* Parallel typewriter on #pond (leaving h1 static and typing .tag last) */
  var QUOTES = [
    "the greatest joy of magic lies in searching for it."
  ];
  var typed = false, twTimers = [], twFinish = null, tagTimer = 0, tagStarted = false;
  function startType() {
    if (typed || still || !pondInner) return;
    typed = true;
    var h0 = pondInner.offsetHeight; if (h0) pondInner.style.minHeight = h0 + "px";
    var lines = [], tagEl = document.getElementById("pond-tag") || pondInner.querySelector(".tag");
    var lis = pondInner.querySelectorAll("li"), as = pondInner.querySelectorAll("a");
    if (tagEl && tagEl.offsetHeight) tagEl.style.minHeight = tagEl.offsetHeight + "px";
    if (tagEl) tagEl.textContent = "";
    function collect(el, li, dst) {
      var segs = [];
      (function w(n) {
        for (var c = n.firstChild; c; c = c.nextSibling) {
          if (c.nodeType === 3) {
            if (c.nodeValue.trim()) { segs.push({ n: c, s: c.nodeValue, a: n.tagName === "A" ? n : null }); c.nodeValue = ""; }
          } else if (c.nodeType === 1) {
            if (c.tagName === "BR") { if (segs.length) { dst.push({ segs: segs, li: li }); segs = []; } }
            else w(c);
          }
        }
      })(el);
      if (segs.length) dst.push({ segs: segs, li: li });
    }
    for (var ch = pondInner.firstChild; ch; ch = ch.nextSibling) {
      if (ch.nodeType !== 1 || ch.tagName === "H1" || ch === tagEl) continue;
      if (ch.tagName === "UL") {
        for (var lc = ch.firstChild; lc; lc = lc.nextSibling) if (lc.nodeType === 1 && lc.tagName === "LI") collect(lc, lc, lines);
      } else collect(ch, null, lines);
    }
    Array.prototype.forEach.call(lis, function (el) { el.classList.add("tw-hide"); });
    Array.prototype.forEach.call(as, function (el) { el.classList.add("tw-hide"); });
    function placeCur(cur, seg) {
      var p = seg.a ? seg.a.parentNode : seg.n.parentNode, ref = seg.a ? seg.a.nextSibling : seg.n.nextSibling;
      p.insertBefore(cur, ref);
    }
    function startTagCycle(skipFirstType) {
      if (tagStarted || !tagEl || !QUOTES.length) return;
      tagStarted = true;
      pondInner.style.minHeight = "";
      var qi = 0, ci = 0, tn = document.createTextNode(""), cur = null;
      tagEl.textContent = "";
      tagEl.appendChild(tn);

      function dropCur() {
        if (cur && cur.parentNode) cur.parentNode.removeChild(cur);
        cur = null;
      }
      function ensureCur() {
        if (!cur) { cur = mkCur(); tagEl.appendChild(cur); }
      }
      function holdThenErase() {
        var c = cur;
        if (c) c.classList.add("done");
        tagTimer = setTimeout(function () {
          if (c && c.parentNode) c.parentNode.removeChild(c);
          if (cur === c) cur = null;
          if (QUOTES.length < 2) return;
          tagTimer = setTimeout(function () {
            ensureCur();
            eraseStep();
          }, 5200);
        }, 450);
      }
      function eraseStep() {
        if (ci <= 0) {
          qi = (qi + 1) % QUOTES.length;
          tagTimer = setTimeout(typeStep, 320);
          return;
        }
        ci--;
        tn.nodeValue = QUOTES[qi].slice(0, ci);
        tagTimer = setTimeout(eraseStep, 16);
      }
      function typeStep() {
        var s = QUOTES[qi];
        ensureCur();
        if (ci >= s.length) {
          holdThenErase();
          return;
        }
        ci++;
        tn.nodeValue = s.slice(0, ci);
        var c = s.charAt(ci - 1);
        var dt = (36 + Math.random() * 14) * (.7 + Math.random() * .6) + (c === "." || c === "," ? 70 : 0);
        tagTimer = setTimeout(typeStep, dt);
      }

      if (skipFirstType) {
        ci = QUOTES[0].length;
        tn.nodeValue = QUOTES[0];
        dropCur();
        if (QUOTES.length > 1) {
          tagTimer = setTimeout(function () { ensureCur(); eraseStep(); }, 5200);
        }
      } else {
        tagTimer = setTimeout(typeStep, 180);
      }
    }
    function finishAll() {
      for (var i = 0; i < twTimers.length; i++) clearTimeout(twTimers[i]);
      twTimers = [];
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i];
        if (ln.li) ln.li.classList.remove("tw-hide");
        for (var j = 0; j < ln.segs.length; j++) {
          ln.segs[j].n.nodeValue = ln.segs[j].s;
          if (ln.segs[j].a) ln.segs[j].a.classList.remove("tw-hide");
        }
        if (ln.cur && ln.cur.parentNode) ln.cur.parentNode.removeChild(ln.cur);
      }
      twFinish = null;
      startTagCycle(true);
    }
    twFinish = finishAll;
    var remaining = lines.length;
    if (!remaining) { twFinish = null; startTagCycle(false); return; }
    var rates = [32, 20, 24, 29, 26, 38, 44], delays = [70, 155, 100, 195, 125, 230, 175];
    lines.forEach(function (ln, idx) {
      var cur = mkCur(); ln.cur = cur;
      var si = 0, ci = 0, base = rates[idx % rates.length] + Math.random() * 10;
      function step() {
        if (si >= ln.segs.length) {
          cur.classList.add("done");
          twTimers.push(setTimeout(function () { if (cur.parentNode) cur.parentNode.removeChild(cur); }, 450));
          remaining--;
          if (remaining <= 0) {
            twFinish = null;
            startTagCycle(false);
          }
          return;
        }
        var seg = ln.segs[si];
        if (ci === 0) {
          if (ln.li) ln.li.classList.remove("tw-hide");
          if (seg.a) seg.a.classList.remove("tw-hide");
          placeCur(cur, seg);
        }
        ci++; seg.n.nodeValue = seg.s.slice(0, ci);
        var c = seg.s.charAt(ci - 1);
        if (ci >= seg.s.length) { si++; ci = 0; }
        var dt = base * (.65 + Math.random() * .75) + (c === "." || c === "," || c === "–" ? 65 : 0);
        twTimers.push(setTimeout(step, dt));
      }
      twTimers.push(setTimeout(step, delays[idx % delays.length]));
    });
  }
  if (pondInner) pondInner.addEventListener("click", function () { if (twFinish) twFinish(); });

  /* Horizontal projects carousel */
  var track = document.getElementById("proj-track");
  if (track) {
    var cards = track.querySelectorAll(".proj-card");
    var prevBtn = document.getElementById("proj-prev");
    var nextBtn = document.getElementById("proj-next");
    var countEl = document.getElementById("proj-count");
    var dotsWrap = document.getElementById("proj-dots");
    var dots = [], curIdx = 0;

    function pad2(n) { return (n < 10 ? "0" : "") + n; }
    var padL = 0;
    function readPad() {
      padL = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    }
    function cardTarget(i) {
      return Math.max(0, cards[i].offsetLeft - track.offsetLeft - padL);
    }
    function goTo(i) {
      i = Math.max(0, Math.min(cards.length - 1, i));
      readPad();
      track.scrollTo({ left: cardTarget(i), behavior: still ? "auto" : "smooth" });
    }
    function syncCarousel() {
      if (!cards.length) return;
      readPad();
      var sl = track.scrollLeft, best = 0, bd = 1e9;
      for (var i = 0; i < cards.length; i++) {
        var d = Math.abs(cardTarget(i) - sl);
        if (d < bd) { bd = d; best = i; }
      }
      curIdx = best;
      if (countEl) countEl.textContent = pad2(best + 1) + " / " + pad2(cards.length);
      if (prevBtn) prevBtn.disabled = sl <= 2;
      if (nextBtn) nextBtn.disabled = sl >= track.scrollWidth - track.clientWidth - 2;
      for (var j = 0; j < dots.length; j++) {
        if (j === best) dots[j].setAttribute("aria-current", "true");
        else dots[j].removeAttribute("aria-current");
      }
    }

    if (dotsWrap) {
      for (var di = 0; di < cards.length; di++) {
        (function (idx) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "proj-dot";
          b.setAttribute("aria-label", "Project " + (idx + 1));
          b.addEventListener("click", function () { goTo(idx); });
          dotsWrap.appendChild(b);
          dots.push(b);
        })(di);
      }
    }

    if (prevBtn) prevBtn.addEventListener("click", function () { goTo(curIdx - 1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { goTo(curIdx + 1); });
    track.addEventListener("scroll", syncCarousel, { passive: true });
    addEventListener("resize", syncCarousel);

    /* Drag to scroll (cards are links, so allow dragging from anywhere on the track) */
    var drag = false, dragX = 0, dragSL = 0, dragged = false;
    track.addEventListener("dragstart", function (e) { e.preventDefault(); });
    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0 || e.target.closest("button")) return;
      drag = true; dragged = false; dragX = e.clientX; dragSL = track.scrollLeft;
      track.classList.add("dragging");
      if (track.setPointerCapture) track.setPointerCapture(e.pointerId);
    });
    track.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - dragX;
      if (Math.abs(dx) > 4) dragged = true;
      track.scrollLeft = dragSL - dx;
    });
    function endDrag() {
      if (!drag) return;
      drag = false;
      track.classList.remove("dragging");
    }
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);
    track.addEventListener("click", function (e) {
      if (dragged) { e.preventDefault(); dragged = false; }
    }, true);

    /* Left/Right arrows when viewing #projects */
    addEventListener("keydown", function (e) {
      if (activeId !== "projects") return;
      if (e.key === "ArrowRight") { e.preventDefault(); goTo(curIdx + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); goTo(curIdx - 1); }
    });

    syncCarousel();
  }

  /* Vertical section navigation & scroll spy */
  function setActive(id) {
    activeId = id;
    links.forEach(function (a) {
      if (a.dataset.v === id) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    var sec = document.getElementById(id);
    if (sec) { vpEl = sec.querySelector(".inner, .proj-wrap") || sec; calcMask(); }
    if (id === "pond") startType();
  }

  function onScroll() {
    var best = "pond", bd = 1e9, cy = H * .5;
    for (var i = 0; i < secs.length; i++) {
      var r = secs[i].getBoundingClientRect(), d = Math.abs(r.top + r.height * .5 - cy);
      if (d < bd) { bd = d; best = secs[i].id; }
    }
    setActive(best);
    if (still && W) frame(0);
  }

  links.forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = a.dataset.v, el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
      if (history.replaceState) history.replaceState(null, "", "#" + id);
    });
  });

  addEventListener("scroll", onScroll, { passive: true });
  resize();
  var initId = (location.hash || "#pond").slice(1);
  if (["pond", "projects", "gallery", "blog"].indexOf(initId) < 0) initId = "pond";
  setActive(initId);
  if (initId !== "pond") {
    var ie = document.getElementById(initId);
    if (ie) ie.scrollIntoView({ behavior: "auto", block: "start" });
  }
  if (!still) requestAnimationFrame(frame);
})();
