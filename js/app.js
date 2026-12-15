/* Arnold kvízkönyve – webes app
   Egyszerű, keretrendszer nélküli kód. A kérdések a data/questions.js-ből jönnek
   (tools/build.py generálja a jegyzetekből). */
(function () {
  "use strict";

  var DATA = window.KVIZ || { chapters: [] };
  var CH = DATA.chapters;
  var MAIN = CH.filter(function (c) { return !c.bonus; });
  var BONUS = CH.filter(function (c) { return c.bonus; });
  var byId = {};
  CH.forEach(function (c) { byId[c.id] = c; c.questions.forEach(function (q) { q.ch = c.id; }); });

  var app = document.getElementById("app");
  var LETTERS = ["A", "B", "C", "D"];

  /* ---------- tárolás (localStorage, hibatűrően) ---------- */
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("arnold:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("arnold:" + k, JSON.stringify(v)); } catch (e) { /* privát mód */ } }
  };

  /* Már lejátszott kérdések: amíg van még nem látott kérdés, az app azokat adja.
     Ha egy kérdéskörből elfogytak, az a kör elölről kezdődik. */
  var seen = store.get("seen", {}) || {};
  // Kérjük, hogy a böngésző ne törölje magától az app adatait (eredmények, lejátszott kérdések)
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) { /* régi böngésző */ }
  function markSeen(q) { seen[q.id] = 1; store.set("seen", seen); }
  function pickFresh(pool, count) {
    var fresh = shuffle(pool.filter(function (q) { return !seen[q.id]; }));
    if (fresh.length >= count) return fresh.slice(0, count);
    // elfogytak az újak: a maradék újak után a már látottak közül, és ez a kör újraindul
    pool.forEach(function (q) { delete seen[q.id]; });
    store.set("seen", seen);
    var ids = {}; fresh.forEach(function (q) { ids[q.id] = 1; });
    return fresh.concat(shuffle(pool.filter(function (q) { return !ids[q.id]; }))).slice(0, count);
  }

  /* ---------- segédek ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fmt(n) { return (Math.round(n * 10) / 10).toString().replace(".", ","); }
  function pct(s, t) { return t ? Math.round((s / t) * 100) : 0; }
  function $(sel) { return app.querySelector(sel); }
  function on(sel, ev, fn) { var el = typeof sel === "string" ? $(sel) : sel; if (el) el.addEventListener(ev, fn); }
  function onAll(sel, ev, fn) { app.querySelectorAll(sel).forEach(function (el) { el.addEventListener(ev, fn); }); }
  function icon(c, cls) { return '<div class="' + (cls || "ico") + '" aria-hidden="true">' + (c && c.icon || "") + "</div>"; }
  /* Akvarell fejezetkép a könyv fejezetnyitóiból (img/fejezet/NN.webp); ha nincs, a vonalas ikon. */
  var ART = { "01": 1, "02": 1, "03": 1, "04": 1, "05": 1, "06": 1, "07": 1, "08": 1, "09": 1, "10": 1, "11": 1 };
  function art(c, cls) {
    if (!c || !ART[c.id]) return icon(c, cls);
    return '<div class="art ' + (cls || "") + '" aria-hidden="true"><img src="img/fejezet/' + c.id + '.webp" alt="" decoding="async"></div>';
  }
  function totalQ(list) { return list.reduce(function (n, c) { return n + c.questions.length; }, 0); }

  /* Nyitó grafika: nyitott könyv (egyik fele hullám), fölötte iránytű, alatta levélág. Átlátszó hátterű kép. */
  var LOGO_IMG = '<img src="img/nyito.webp" alt="" decoding="async">';

  /* Pontjelző: kis okkersárga csillag */
  var STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  function scorePill(v) { return '<span class="pill score" title="Pontszám" aria-label="Pontszám: ' + fmt(v) + '">' + STAR + fmt(v) + "</span>"; }

  function special() {
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    if (m === 8 && day === 10) return "Boldog születésnapot, Arnold! 🎂";
    if (m === 12 && day >= 24 && day <= 26) return "Boldog karácsonyt! 🎄";
    if (m === 12 && day === 31) return "Boldog új évet! 🥂";
    return "";
  }
  function isDecember() { return new Date().getMonth() === 11; }

  /* ---------- képernyők ---------- */
  var timerHandle = null;
  function stopTimer() { if (timerHandle) { cancelAnimationFrame(timerHandle); timerHandle = null; } }
  function render(html) { stopTimer(); app.innerHTML = '<div class="screen">' + html + "</div>"; window.scrollTo(0, 0); }

  var introPlayed = false;
  function home() {
    var sp = special();
    var bonus = BONUS[0];
    render(
      '<div class="topbar"><div class="spacer"></div>' +
        (isInstalled() ? "" : '<button class="iconbtn" id="install" aria-label="App letöltése" title="App letöltése">' + DL_ICON + "</button>") +
        '<button class="iconbtn" id="help" aria-label="Hogyan működik?">?</button></div>' +
      /* Fejléc: középen a grafika, az iránytű két oldalán a felirat. Az intró csak az első megnyitáskor fut. */
      '<h1 class="hero' + (introPlayed ? "" : " intro") + '" aria-label="Arnold kvízkönyve">' +
        '<span class="t-name" aria-hidden="true">ARNOLD</span>' +
        '<span class="logo">' + LOGO_IMG + "</span>" +
        '<span class="t-sub" aria-hidden="true">' + "KVÍZKÖNYVE".split("").map(function (ch, i) { return '<i style="--i:' + i + '">' + ch + "</i>"; }).join("") + "</span>" +
      "</h1>" +
      (sp ? '<div class="special-wrap"><div class="special">' + sp + "</div></div>" : "") +
      '<div class="menu">' +
        btn("chapters", byId["02"] || MAIN[0], "Témakörök", MAIN.length + " fejezet, a könyv sorrendjében") +
        btn("mixed", byId["09"] || MAIN[0], "Vegyes játék", "Véletlen kérdések az összes fejezetből") +
        btn("duel", byId["05"] || MAIN[0], "Párbaj", "Két játékos, egy telefon, felváltva") +
        (bonus ? '<button class="bigbtn" id="bonus">' + art(bonus) + '<div><b>Bónusz</b><span>' + esc(bonus.title) + "</span></div></button>" : "") +
      "</div>" +
      '<div class="footer">' + "Boldog karácsonyt, Arnold!" +
        '<br><button class="linkbtn" id="settings">Beállítások</button></div>'
    );
    function btn(id, c, t, s) { return '<button class="bigbtn" id="' + id + '">' + art(c) + "<div><b>" + t + "</b><span>" + s + "</span></div></button>"; }
    on("#chapters", "click", chapters);
    on("#mixed", "click", function () { setup({ mode: "mixed" }); });
    on("#duel", "click", function () { duelSetup(); });
    on("#bonus", "click", function () { setup({ mode: "chapter", chapterId: bonus.id }); });
    introPlayed = true;
    on("#help", "click", helpModal);
    on("#install", "click", installApp);
    on("#settings", "click", settingsModal);
  }

  function chapters() {
    render(
      '<div class="topbar"><button class="iconbtn" id="back" aria-label="Vissza">←</button><div class="spacer"></div></div>' +
      '<div style="text-align:center"><h2>Válassz fejezetet!</h2><div class="kicker tilde">Témakörök</div>' +
      '<p class="muted small" style="margin:8px 0 14px">A könyv fejezetei, ugyanazokkal a kérdésekkel.</p></div>' +
      '<div class="grid">' + CH.map(function (c) {
        var best = store.get("best:" + c.id, null);
        return '<button class="chapter" data-id="' + c.id + '">' + art(c) + "<b>" + esc(c.title) + "</b>" +
          (c.bonus ? '<span class="tag" style="margin:0;align-self:flex-start">Bónusz</span>' : "") +
          '<div class="meta">' + c.questions.length + " kérdés" + (best != null ? ' · <span class="best">csúcs: ' + best + "%</span>" : "") + "</div></button>";
      }).join("") + "</div>"
    );
    on("#back", "click", home);
    onAll(".chapter", "click", function (e) { setup({ mode: "chapter", chapterId: e.currentTarget.dataset.id }); });
  }

  /* Beállító lap (témakör és vegyes) */
  function setup(opt) {
    var c = opt.chapterId ? byId[opt.chapterId] : null;
    var pool = c ? c.questions : [].concat.apply([], MAIN.map(function (x) { return x.questions; }));
    // Belépéskor mindig az első lehetőség van kiválasztva (10 kérdés · Vegyesen · Nincs időzítő).
    // Az eredmény utáni „Új játék” viszont az előző menet beállításaival nyílik (opt.cfg).
    var cfg = Object.assign({ count: 10, type: "all", timer: 0 }, opt.cfg || {});
    function draw() {
      var n = filterType(pool, cfg.type).length;
      render(
        '<div class="topbar"><button class="iconbtn" id="back" aria-label="Vissza">←</button><div class="spacer"></div></div>' +
        '<div class="sheet">' +
          (c ? art(c) : '<div class="ico ico-logo">' + LOGO_IMG + "</div>") +
          '<div style="text-align:center">' +
          "<h2>" + (c ? esc(c.title) : "Vegyes játék") + "</h2>" +
          "</div>" +
          '<div class="field"><label>Kérdések száma</label>' + countSeg(cfg, n) + "</div>" +
          '<div class="field"><label>Kérdéstípus</label>' + seg("type", [["all", "Vegyesen"], ["mc", "Válaszos"], ["open", "Nyitott"]], cfg.type) + "</div>" +
          '<div class="field"><label>Időzítő</label>' + timerSeg(cfg) + "</div>" +
          '<button class="primary" id="go">Indulhat!</button>' +
        "</div>"
      );
      on("#back", "click", c ? (opt.from === "home" ? home : chapters) : home);
      bindSeg(cfg, draw);
      on("#countpick", "click", function (e) { e.stopPropagation(); countPicker(cfg, n, draw); });
      on("#timerpick", "click", function (e) { e.stopPropagation(); timerPicker(cfg, draw); });
      on("#go", "click", function () {
        var list = filterType(pool, cfg.type);
        list = c && cfg.count >= list.length ? list : pickFresh(list, cfg.count);
        startGame({ mode: c ? "chapter" : "mixed", chapterId: c && c.id, list: list, timer: cfg.timer,
          bestKey: c ? c.id : "mixed", label: c ? c.title : "Vegyes játék", cfg: Object.assign({}, cfg) });
      });
    }
    draw();
  }
  function filterType(list, t) { return t === "all" ? list.slice() : list.filter(function (q) { return q.type === t; }); }
  // Egy fejezeten belül: ha mind kell, a könyv sorrendje (könnyebbtől a nehezebbig), egyébként véletlen válogatás, a még nem látottak előnyben.

  // Kérdések száma: 10 · 20 · Más (alulról feljövő lap számgombokkal; a legnagyobb szám = az összes kérdés)
  function countNums(n) { var nums = []; for (var k = 5; k < n; k += 5) nums.push(k); nums.push(n); return nums; }
  function countSeg(cfg, n) {
    var custom = cfg.count !== 10 && cfg.count !== 20;
    if (custom && cfg.count > n) cfg.count = n;
    return '<div class="seg" data-name="count">' +
      [10, 20].map(function (v) { return '<button type="button" data-v="' + v + '" aria-pressed="' + (cfg.count === v) + '">' + v + "</button>"; }).join("") +
      '<button type="button" class="more" id="countpick" aria-pressed="' + custom + '" aria-label="Más kérdésszám">' + (custom ? cfg.count + " ▾" : "Más ▾") + "</button></div>";
  }
  function countPicker(cfg, n, done) {
    var nums = countNums(n), idx = 0;
    nums.forEach(function (v, i) { if (v <= cfg.count) idx = i; });
    if (cfg.count === 10 || cfg.count === 20) idx = Math.min(nums.length - 1, nums.indexOf(cfg.count) + 1);
    picker({ title: "Hány kérdés legyen?", nums: nums, idx: idx, label: function (v) { return v; },
      note: "az összes", ends: [nums[0], n + " (mind)"], aria: "Kérdések száma",
      pick: function (v) { cfg.count = v; done(); } });
  }

  // Időzítő: Nincs · 20 mp · Más (10 mp-től 5 másodpercenként 2 percig)
  var TIMER_NUMS = (function () { var a = []; for (var t = 10; t <= 120; t += 5) a.push(t); return a; })();
  function secLabel(t) { return t < 60 ? t + " mp" : Math.floor(t / 60) + " perc" + (t % 60 ? " " + (t % 60) + " mp" : ""); }
  function timerSeg(cfg) {
    var custom = cfg.timer !== 0 && cfg.timer !== 20;
    return '<div class="seg" data-name="timer">' +
      '<button type="button" data-v="0" aria-pressed="' + (cfg.timer === 0) + '">Nincs</button>' +
      '<button type="button" data-v="20" aria-pressed="' + (cfg.timer === 20) + '">20 mp</button>' +
      '<button type="button" class="more" id="timerpick" aria-pressed="' + custom + '" aria-label="Más időzítő">' + (custom ? cfg.timer + " mp ▾" : "Más ▾") + "</button></div>";
  }
  function timerPicker(cfg, done) {
    var idx = TIMER_NUMS.indexOf(cfg.timer);
    if (idx < 0) idx = TIMER_NUMS.indexOf(30);
    picker({ title: "Mennyi idő legyen?", nums: TIMER_NUMS, idx: idx, label: secLabel, note: "kérdésenként",
      ends: ["10 mp", "2 perc"], aria: "Időzítő", pick: function (v) { cfg.timer = v; done(); } });
  }

  /* Alulról feljövő lap − / + gombokkal és csúszkával; a „Rendben” hagyja jóvá */
  function picker(o) {
    var nums = o.nums, idx = o.idx;
    var m = modal("<h3>" + o.title + "</h3>" +
      '<div class="stepper"><button type="button" class="iconbtn" id="cminus" aria-label="Kevesebb">−</button>' +
      '<div class="stepval"><b id="cval"></b><small id="call">' + o.note + "</small></div>" +
      '<button type="button" class="iconbtn" id="cplus" aria-label="Több">+</button></div>' +
      '<input type="range" class="crange" id="crange" min="0" max="' + (nums.length - 1) + '" step="1" aria-label="' + o.aria + '">' +
      '<div class="crange-ends"><span>' + o.ends[0] + "</span><span>" + o.ends[1] + "</span></div>");
    var range = m.querySelector("#crange");
    function show() {
      range.value = idx;
      m.querySelector("#cval").textContent = o.label(nums[idx]);
      m.querySelector("#cval").classList.toggle("long", String(o.label(nums[idx])).length > 6);
      if (o.note === "az összes") m.querySelector("#call").style.visibility = idx === nums.length - 1 ? "visible" : "hidden";
      m.querySelector("#cminus").disabled = idx === 0;
      m.querySelector("#cplus").disabled = idx === nums.length - 1;
    }
    m.querySelector("#cminus").addEventListener("click", function () { if (idx > 0) { idx--; show(); } });
    m.querySelector("#cplus").addEventListener("click", function () { if (idx < nums.length - 1) { idx++; show(); } });
    range.addEventListener("input", function () { idx = +range.value; show(); });
    m.querySelector("[data-close]").addEventListener("click", function () { o.pick(nums[idx]); });
    show();
  }
  function seg(name, items, val) {
    return '<div class="seg" data-name="' + name + '">' + items.map(function (it) {
      return '<button type="button" data-v="' + it[0] + '" aria-pressed="' + (String(it[0]) === String(val)) + '">' + it[1] + "</button>";
    }).join("") + "</div>";
  }
  function bindSeg(cfg, redraw) {
    onAll(".seg button", "click", function (e) {
      var b = e.currentTarget, name = b.parentNode.dataset.name, v = b.dataset.v;
      if (v == null) return;   // a „Más” gomb külön lapot nyit
      cfg[name] = isNaN(+v) ? v : +v;
      redraw();
    });
  }

  /* Párbaj beállítása */
  function duelSetup(prev) {
    // Belépéskor mindig az első lehetőség van kiválasztva; a játékosneveket sem jegyezzük meg (az első mezőben Arnold).
    // A „Visszavágó” az előző párbaj beállításaival és neveivel nyílik (prev).
    var cfg = Object.assign({ p1: "Arnold", p2: "", source: "mixed", per: 5, timer: 0 }, prev && prev.p1 != null ? prev : {});
    function draw() {
      render(
        '<div class="topbar"><button class="iconbtn" id="back" aria-label="Vissza">←</button><div class="spacer"></div></div>' +
        '<div class="sheet">' + art(byId["05"]) +
          '<div style="text-align:center"><h2>Párbaj</h2><div class="kicker tilde">Két játékos · egy telefon</div>' +
          '<p class="muted small" style="margin:10px 0 0">Felváltva következtek. A nyitott kérdéseknél a válaszodat a másik játékos fogadja el.</p></div>' +
          '<div class="field"><label>Játékosok</label><div class="row2">' +
            '<input class="text" id="p1" maxlength="16" placeholder="1. játékos" autocomplete="off" autocorrect="off" spellcheck="false" value="' + esc(cfg.p1) + '">' +
            '<input class="text" id="p2" maxlength="16" placeholder="2. játékos" autocomplete="off" autocorrect="off" spellcheck="false" value="' + esc(cfg.p2) + '"></div></div>' +
          '<div class="field"><label>Kérdések</label><select class="text" id="source">' +
            '<option value="mixed">Vegyes, az összes fejezetből</option>' +
            CH.map(function (c) { return '<option value="' + c.id + '"' + (cfg.source === c.id ? " selected" : "") + ">" + esc(c.title) + (c.bonus ? " (bónusz)" : "") + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="field"><label>Kérdés fejenként</label>' + seg("per", [[5, "5"], [10, "10"], [15, "15"]], cfg.per) + "</div>" +
          '<div class="field"><label>Időzítő</label>' + timerSeg(cfg) + "</div>" +
          '<button class="primary" id="go">Kezdődjön a párbaj!</button>' +
        "</div>"
      );
      $("#source").value = cfg.source;
      function grab() { cfg.p1 = $("#p1").value.trim(); cfg.p2 = $("#p2").value.trim(); cfg.source = $("#source").value; }
      onAll(".seg button", "click", grab);
      bindSeg(cfg, draw);
      on("#timerpick", "click", function (e) { e.stopPropagation(); timerPicker(cfg, draw); });
      on("#back", "click", home);
      on("#go", "click", function () {
        grab();
        var remember = Object.assign({}, cfg);
        cfg.p1 = cfg.p1 || "1. játékos"; cfg.p2 = cfg.p2 || "2. játékos";
        var pool = cfg.source === "mixed" ? [].concat.apply([], MAIN.map(function (x) { return x.questions; })) : byId[cfg.source].questions;
        var list = pickFresh(pool, cfg.per * 2);
        startGame({ mode: "duel", list: list, timer: cfg.timer, players: [cfg.p1, cfg.p2], label: "Párbaj", cfg: remember });
      });
    }
    draw();
  }

  /* ---------- játékmenet ---------- */
  var G = null;

  function startGame(o) {
    if (!o.list.length) { alert("Ehhez a beállításhoz nincs kérdés."); return; }
    G = Object.assign({ i: 0, score: 0, answers: [], duel: [0, 0] }, o);
    G.list = G.list.map(function (q) {
      var p = { q: q, order: [0, 1, 2, 3] };
      if (q.type === "mc" && q.shuffle) p.order = shuffle(p.order);
      return p;
    });
    question();
  }

  function question() {
    var item = G.list[G.i], q = item.q, c = byId[q.ch];
    var duel = G.mode === "duel", turn = G.i % 2;
    var head =
      '<div class="topbar"><button class="iconbtn" id="quit" aria-label="Kilépés">✕</button>' +
      '<div class="progress"><i style="width:' + (G.i / G.list.length * 100) + '%"></i></div>' +
      '<span class="pill">' + (G.i + 1) + "/" + G.list.length + "</span>" +
      (duel ? "" : scorePill(G.score)) + "</div>" +
      (G.timer ? '<div class="timer" id="timer"><i></i></div>' : "") +
      (duel ? '<div class="turn ' + (turn ? "p2" : "") + '">' + esc(G.players[turn]) + " következik · " + fmt(G.duel[0]) + " : " + fmt(G.duel[1]) + "</div>" : "") +
      '<div class="qmeta">' + art(c, "mini") + '<span class="kicker">' + esc(c.title) + (q.math ? " · fejszámolás" : "") + "</span></div>";

    if (q.type === "mc") {
      render(head +
        '<div class="qcard"><div class="qtext">' + q.q + "</div>" + (q.img ? '<img class="qimg" src="' + q.img + '" alt="">' : "") + "</div>" +
        '<div class="opts' + (q.img ? " letters" : "") + '">' + item.order.map(function (oi, pos) {
          return '<button class="opt" data-oi="' + oi + '"><span class="l">' + LETTERS[pos] + "</span>" + (q.img ? "" : "<span>" + q.opts[oi] + "</span>") + "</button>";
        }).join("") + "</div>" +
        '<div id="after"></div>');
      onAll(".opt", "click", function (e) { answerMC(+e.currentTarget.dataset.oi); });
    } else {
      render(head +
        '<div class="flip" id="flip" role="button" tabindex="0" aria-label="Kártya megfordítása"><div class="flip-inner">' +
          '<div class="qcard face front"><div class="fbody"><div class="qtext">' + q.q + "</div>" + (q.img ? '<img class="qimg" src="' + q.img + '" alt="">' : "") +
            (q.asker ? '<div class="asker">💬 Kérdező: ' + q.asker + "</div>" : "") + "</div>" +
            '<div class="hint">Gondold végig · koppints a megoldásért</div></div>' +
          '<div class="qcard face back"><div class="fbody"><div class="backq">' + q.q + "</div>" +
            '<div class="kicker">Megoldás</div><div class="answer">' + q.a + "</div>" +
            (q.expl ? '<div class="expl">' + cap(q.expl) + "</div>" : "") + "</div>" +
            '<div class="hint" id="backhint">Na, hogy ment?</div></div>' +
        "</div></div>" +
        '<div id="after"></div>');
      on("#flip", "click", flipOpen);
      on("#flip", "keydown", function (e) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flipOpen(); } });
    }
    on("#quit", "click", function () { if (confirm("Biztosan kilépsz? Az eredmény elvész.")) home(); });
    if (G.timer) runTimer(G.timer, function () {
      if (q.type === "mc") answerMC(-1); else { flipOpen(true); }
    });
  }

  function runTimer(sec, done) {
    var bar = $("#timer i"), wrap = $("#timer"), start = performance.now(), total = sec * 1000;
    function tick(t) {
      var left = Math.max(0, total - (t - start));
      if (bar) bar.style.transform = "scaleX(" + (left / total) + ")";
      if (wrap && left < 5000) wrap.classList.add("low");
      if (left <= 0) { timerHandle = null; done(); return; }
      timerHandle = requestAnimationFrame(tick);
    }
    timerHandle = requestAnimationFrame(tick);
  }

  function answerMC(oi) {
    var item = G.list[G.i], q = item.q;
    if (item.done) return;
    item.done = true; stopTimer();
    var ok = oi === q.correct;
    app.querySelectorAll(".opt").forEach(function (b) {
      var x = +b.dataset.oi; b.disabled = true;
      if (x === q.correct) b.classList.add("good");
      else if (x === oi) b.classList.add("bad");
    });
    record(ok ? 1 : 0);
    var correctText = q.opts[q.correct];
    var verdict = oi === -1 ? "Lejárt az idő!" : ok ? pick(["Pontosan!", "Így van!", "Telitalálat!", "Szép!"]) : "Nem talált.";
    $("#after").innerHTML =
      '<div class="feedback ' + (ok ? "good" : "bad") + '"><b class="verdict">' + verdict + "</b>" +
      (ok ? "" : '<div class="right">A helyes válasz: <strong>' + correctText + "</strong></div>") +
      (q.expl ? '<div class="expl">' + cap(q.expl) + "</div>" : "") + "</div>" +
      factBox(q) +
      '<button class="primary next" id="next">' + nextLabel() + "</button>";
    on("#next", "click", advance);
    $("#next").focus({ preventScroll: true });
    $("#after").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function flipOpen(timeout) {
    var item = G.list[G.i];
    var f = $("#flip");
    if (!f || f.classList.contains("flipped")) return;
    stopTimer();
    f.classList.add("flipped");
    if (timeout === true) $("#backhint").textContent = "Lejárt az idő! Na, hogy ment?";
    var duel = G.mode === "duel";
    $("#after").innerHTML = factBox(item.q) +
      (duel ? '<div class="thinknote">' + esc(G.players[1 - (G.i % 2)]) + " dönt:</div>" : "") +
      '<div class="selfrate">' +
        '<button class="y" data-p="1">✓ Tudtam</button>' +
        '<button data-p="0.5">½ Félig</button>' +
        '<button class="n" data-p="0">✗ Nem</button>' +
      "</div>";
    onAll(".selfrate button", "click", function (e) {
      if (item.done) return;
      item.done = true;
      record(+e.currentTarget.dataset.p);
      advance();
    });
    $("#after").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function record(p) {
    var item = G.list[G.i];
    item.pts = p;
    markSeen(item.q);
    if (G.mode === "duel") G.duel[G.i % 2] += p; else G.score += p;
    G.answers.push(item);
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?)]$/.test(s) ? "" : ".") : ""; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function nextLabel() { return G.i + 1 >= G.list.length ? "Eredmény" : "Következő →"; }

  function advance() {
    G.i++;
    if (G.i >= G.list.length) return result();
    question();
  }

  /* „Tudtad?” érdekesség: a hozzá illő kérdés megoldása alatt, külön kis blokkban */
  function factBox(q) {
    return q.fact ? '<div class="tudtad"><div class="kicker">💡 Tudtad?</div><p>' + q.fact + "</p></div>" : "";
  }

  function result() {
    var n = G.list.length;
    var wrong = G.list.filter(function (x) { return x.pts < 1; });
    // A végén minden kérdés visszanézhető: a nem sikerültek nyitva, a sikerültek egy lenyitható felirat alatt
    var good = G.list.filter(function (x) { return x.pts >= 1; });
    function items(list) {
      return list.map(function (x) {
        var q = x.q, a = q.type === "mc" ? q.opts[q.correct] + (q.expl ? " – " + q.expl : "") : q.a;
        return "<details><summary>" + q.q + '</summary><div class="a">' + a + "</div></details>";
      }).join("");
    }
    var review = (wrong.length ? '<div class="review"><div class="kicker">Ezek nem mentek (' + wrong.length + ")</div>" + items(wrong) + "</div>" : "") +
      (good.length ? '<details class="review review-group"><summary class="kicker">Ezek sikerültek (' + good.length + ")</summary>" + items(good) + "</details>" : "");

    if (G.mode === "duel") {
      var a = G.duel[0], b = G.duel[1];
      var winner = a === b ? "Döntetlen!" : esc(G.players[a > b ? 0 : 1]) + " nyert!";
      render(
        '<div class="result"><div class="kicker tilde">Párbaj vége</div><div class="rank">' + winner + "</div>" +
        '<div class="duel-res"><div class="p ' + (a > b ? "win" : "") + '"><b>' + fmt(a) + "</b>" + esc(G.players[0]) + '</div><div class="vs">vs</div>' +
        '<div class="p ' + (b > a ? "win" : "") + '"><b>' + fmt(b) + "</b>" + esc(G.players[1]) + "</div></div></div>" +
        '<button class="primary" id="again">Visszavágó</button><button class="secondary" id="home">Főmenü</button>' + review
      );
      if (a !== b) confetti();
      var dcfg = G.cfg;
      on("#again", "click", function () { duelSetup(dcfg); });
      on("#home", "click", home);
      return;
    }

    var p = pct(G.score, n);
    var newBest = false;
    if (G.bestKey && n >= 10) {
      var prev = store.get("best:" + G.bestKey, null);
      if (prev == null || p > prev) { store.set("best:" + G.bestKey, p); newBest = prev != null; }
    }
    render(
      '<div class="result"><div class="kicker tilde">' + esc(G.label) + "</div>" +
        '<div class="score-big">' + fmt(G.score) + '<span style="font-size:36px;color:var(--muted)"> / ' + n + "</span></div>" +
        '<div class="pct">' + p + "%</div>" +
        (newBest ? '<span class="newbest">Új rekord!</span>' : "") +
      "</div>" +
      '<button class="primary" id="again">Új játék</button>' +
      '<button class="secondary" id="home">Főmenü</button>' +
      (wrong.length ? '<div class="redo-wrap"><button class="linkbtn" id="redo">Hibáim újrajátszása (' + wrong.length + ")</button></div>" : "") + review
    );
    if (p >= 80) confetti();
    on("#redo", "click", function () {
      startGame({ mode: G.mode, chapterId: G.chapterId, list: wrong.map(function (x) { return x.q; }), timer: G.timer, bestKey: null, label: G.label, cfg: G.cfg });
    });
    var last = G.cfg;
    on("#again", "click", function () { G.chapterId ? setup({ mode: "chapter", chapterId: G.chapterId, cfg: last }) : setup({ mode: "mixed", cfg: last }); });
    on("#home", "click", home);
  }

  function confetti() {
    var box = document.createElement("div"); box.className = "confetti";
    var cols = ["#2f5d50", "#b9852f", "#a9c7bb", "#b2452f", "#e3ece7"];
    for (var i = 0; i < 70; i++) {
      var e = document.createElement("i");
      e.style.left = Math.random() * 100 + "%";
      e.style.background = cols[i % cols.length];
      e.style.animationDuration = 1.8 + Math.random() * 1.8 + "s";
      e.style.animationDelay = Math.random() * .6 + "s";
      box.appendChild(e);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 4500);
  }

  /* ---------- modálok ---------- */
  function modal(html) {
    var bg = document.createElement("div"); bg.className = "modal-bg";
    bg.innerHTML = '<div class="modal" role="dialog">' + html + '<button class="primary" data-close>Rendben</button></div>';
    bg.addEventListener("click", function (e) { if (e.target === bg || e.target.hasAttribute("data-close")) bg.remove(); });
    document.body.appendChild(bg);
    return bg;
  }
  function helpModal() {
    modal("<h3>Hogyan működik?</h3><ul>" +
      "<li><b>Feleletválasztós kérdés:</b> koppints a jó válaszra.</li>" +
      "<li><b>Nyitott kérdés:</b> gondold végig, aztán koppints a kártyára, és megnézheted a megoldást. Utána jelöld: tudtad, félig vagy nem.</li>" +
      "<li><b>Párbaj:</b> ketten játszotok egy telefonon, felváltva.</li></ul>");
  }
  function settingsModal() {
    var m = modal("<h3>Beállítások</h3>" +
      '<p class="muted small">Az app ezen a telefonon megjegyzi a témakörök legjobb eredményét és azt, hogy mely kérdések voltak már. ' +
      "Amíg van még új kérdés, a régieket nem kapod újra. Ha egy témakör mind elfogyott, elölről kezdődik.</p>" +
      '<button class="secondary" id="reset">Előzmények törlése</button>' +
      '<p class="muted small" style="margin-top:16px">Kérdések frissítve: ' + esc(DATA.generated || "?") + "</p>");
    m.querySelector("#reset").addEventListener("click", function () {
      if (!confirm("Biztosan törlöd a legjobb eredményeket és a lejátszott kérdések listáját? Utána minden kérdés újként jön.")) return;
      CH.forEach(function (c) { store.set("best:" + c.id, null); });
      store.set("best:mixed", null);
      seen = {}; store.set("seen", seen);
      m.remove(); home();
    });
  }

  /* ---------- App letöltése (telepítés a kezdőképernyőre) ---------- */
  var DL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var deferredPrompt = null;
  function isInstalled() { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; }
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredPrompt = e; });
  window.addEventListener("appinstalled", function () { deferredPrompt = null; var b = document.getElementById("install"); if (b) b.remove(); });
  function installApp() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.finally(function () { deferredPrompt = null; });
      return;
    }
    var ua = navigator.userAgent, steps;
    var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome|Chromium|Android/.test(ua);
    if (ios && safari) steps = ["Koppints lent a <b>Megosztás</b> gombra (négyzet felfelé mutató nyíllal).", "Görgess le, és válaszd a <b>Főképernyőhöz adás</b> lehetőséget.", "Koppints a <b>Hozzáadás</b> gombra."];
    else if (ios) steps = ["Nyisd meg ezt az oldalt <b>Safariban</b> (iPhone-on csak onnan lehet appként hozzáadni).", "Ott: <b>Megosztás</b> → <b>Főképernyőhöz adás</b> → <b>Hozzáadás</b>."];
    else if (/Android/.test(ua)) steps = ["Koppints a böngésző jobb felső sarkában a <b>⋮</b> menüre.", "Válaszd az <b>Alkalmazás telepítése</b> vagy a <b>Hozzáadás a kezdőképernyőhöz</b> lehetőséget."];
    else if (/Firefox/.test(ua)) steps = ["A Firefox nem tud appot telepíteni. Nyisd meg az oldalt Chrome-ban, Edge-ben vagy Safariban."];
    else if (safari) steps = ["A Safari menüjében válaszd a <b>Fájl</b> → <b>Hozzáadás a Dockhoz…</b> lehetőséget."];
    else steps = ["Kattints a címsor jobb szélén a <b>telepítés</b> ikonra, vagy a <b>⋮</b> menüben a <b>Telepítés</b> pontra."];
    modal("<h3>App letöltése</h3><p class=\"muted small\">Így a kvízkönyv appként kerül a telefonod kezdőképernyőjére, és net nélkül is működik.</p><ol>" +
      steps.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol>");
  }

  /* ---------- billentyűzet (laptopon) ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || document.querySelector(".modal-bg")) return;
    var k = e.key.toUpperCase(), idx = LETTERS.indexOf(k);
    if (idx < 0 && /^[1-4]$/.test(e.key)) idx = +e.key - 1;
    var opts = app.querySelectorAll(".opt:not(:disabled)");
    if (idx >= 0 && app.querySelectorAll(".opt")[idx] && opts.length) { app.querySelectorAll(".opt")[idx].click(); return; }
    if (e.key === " " && $("#flip") && !$("#flip").classList.contains("flipped")) { e.preventDefault(); flipOpen(); }
  });

  /* ---------- hó decemberben ---------- */
  if (isDecember()) {
    var s = document.createElement("div"); s.className = "snow"; s.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 18; i++) {
      var f = document.createElement("i"); f.textContent = "✻";
      f.style.left = Math.random() * 100 + "%";
      f.style.fontSize = 8 + Math.random() * 10 + "px";
      f.style.animationDuration = 10 + Math.random() * 14 + "s";
      f.style.animationDelay = -Math.random() * 20 + "s";
      s.appendChild(f);
    }
    document.body.appendChild(s);
  }

  /* ---------- offline (PWA) ---------- */
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }

  home();
})();
