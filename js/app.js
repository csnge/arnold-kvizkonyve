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
  var FACT_EVERY = 5;
  var JOKERS = 2;

  /* ---------- tárolás (localStorage, hibatűrően) ---------- */
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("arnold:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("arnold:" + k, JSON.stringify(v)); } catch (e) { /* privát mód */ } }
  };
  var settings = Object.assign({ timer: 0 }, store.get("settings", {}));
  function saveSettings() { store.set("settings", settings); }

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
  var ART = { "01": 1, "02": 1, "03": 1, "04": 1, "05": 1, "06": 1, "07": 1, "08": 1, "09": 1, "10": 1 };
  function art(c, cls) {
    if (!c || !ART[c.id]) return icon(c, cls);
    return '<div class="art ' + (cls || "") + '" aria-hidden="true"><img src="img/fejezet/' + c.id + '.webp" alt="" decoding="async"></div>';
  }
  function totalQ(list) { return list.reduce(function (n, c) { return n + c.questions.length; }, 0); }

  /* Logó: nyitott könyv (egyik fele hullám), fölötte iránytű, akvarellfoltokkal. */
  var LOGO_SVG = '<svg viewBox="0 0 160 140" aria-hidden="true"><defs><filter id="wc" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="14"/><feGaussianBlur stdDeviation="2.2"/></filter></defs><g filter="url(#wc)" opacity=".55"><ellipse cx="60" cy="98" rx="42" ry="22" fill="#e9c2ab"/><ellipse cx="112" cy="92" rx="36" ry="26" fill="#a9c7bb"/><ellipse cx="80" cy="44" rx="24" ry="22" fill="#c9d9e3"/></g><g fill="none" stroke="#1d1d1b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(0 10)"><circle cx="80" cy="12" r="3.2"/><path d="M77.5 15.2 h5 v2.6 h-5 z"/><circle cx="80" cy="36" r="18"/><circle cx="80" cy="36" r="14.5" stroke-width=".8"/><path d="M80 21.5 v3 M80 47.5 v3 M65.5 36 h3 M91.5 36 h3" stroke-width="1.1"/><path d="M80 25.5 L83 36 L80 46.5 L77 36 Z" stroke-width="1.1"/><path d="M80 25.5 L83 36 L77 36 Z" fill="#b9852f" stroke-width="1.1"/><circle cx="80" cy="36" r="1.2" fill="#1d1d1b"/></g><path d="M8 121 C34 115 60 116 78 123 L82 123 C100 116 126 115 152 121"/><path d="M8 121 L8 124 C34 118 60 119 78 126 L82 126 C100 119 126 118 152 124 L152 121" stroke-width="1.2"/><path d="M79 121 C64 112 38 110 12 117"/><path d="M79 119 C64 106 40 102 15 108 L12 117" stroke-width="1.3"/><path d="M79 117 C66 98 46 92 24 95 L15 108" stroke-width="1.3"/><path d="M79 116 C72 92 60 78 44 72 C40 82 44 92 50 98" stroke-width="1.3"/><path d="M79 116 C76 98 72 86 64 76" stroke-width="1"/><path d="M81 121 C90 108 96 90 110 80 C124 70 144 72 149 86 C152 95 145 102 138 99 C132 96 134 88 140 88 C143 88 145 91 143 93"/><path d="M149 86 C153 98 153 110 150 121" stroke-width="1.3"/><path d="M90 120 C98 106 106 96 120 90 C128 87 134 88 136 90" stroke-width="1.1"/><path d="M100 121 C108 110 118 103 132 103 C138 103 142 106 145 110" stroke-width="1"/><path d="M112 121 C120 115 130 113 140 115" stroke-width=".9"/><path d="M150 121 C138 121 120 120 82 123" stroke-width="1.2"/></g><g fill="#1d1d1b"><circle cx="153" cy="80" r="1.3"/><circle cx="157" cy="87" r="1"/><circle cx="146" cy="73" r="1"/><circle cx="155" cy="94" r=".8"/></g></svg>';

  var RANKS = [
    [90, "Aranytorkú bajnok", "Ennél jobban már csak a kvízkönyv írója tudja. Talán."],
    [75, "Géniusz", "Komoly teljesítmény, a Maradj talpon stúdiójában is megállnád a helyed."],
    [60, "Kvízmester", "Biztos tudás, néhány alattomos kérdéssel."],
    [40, "Kocsmakvíz-veterán", "Jó alap, a visszavágó a tiéd lehet."],
    [0, "Bemelegítés", "Ezek a kérdések nem a könnyű fajtából valók. Újra?"]
  ];
  function rankFor(p) { for (var i = 0; i < RANKS.length; i++) if (p >= RANKS[i][0]) return RANKS[i]; return RANKS[RANKS.length - 1]; }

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

  function home() {
    var sp = special();
    var bonus = BONUS[0];
    render(
      '<div class="topbar"><div class="spacer"></div><button class="iconbtn" id="help" aria-label="Hogyan működik?">?</button></div>' +
      '<div class="hero">' +
        '<div class="logo">' + LOGO_SVG + "</div>" +
        '<h1 class="title">Arnold<small>KVÍZKÖNYVE</small></h1>' +
        '<p class="greeting">„Mi újság van veletek, aranytorkú gyerekek?”</p>' +
        (sp ? '<div class="special">' + sp + "</div>" : "") +
      "</div>" +
      '<div class="menu">' +
        btn("chapters", byId["02"] || MAIN[0], "Témakörök", MAIN.length + " fejezet, a könyv sorrendjében") +
        btn("mixed", byId["09"] || MAIN[0], "Vegyes játék", "Véletlen kérdések az összes fejezetből") +
        btn("duel", byId["05"] || MAIN[0], "Párbaj", "Két játékos, egy telefon, felváltva") +
        (bonus ? '<button class="bigbtn bonus" id="bonus">' + icon(bonus) + '<div><b>' + esc(bonus.title) + '<span class="tag">Bónusz</span></b><span>Csak az appban: ' + esc(bonus.subtitle) + ". Nagyon nehéz!</span></div></button>" : "") +
      "</div>" +
      '<div class="footer">' + (totalQ(MAIN) + totalQ(BONUS)) + " kérdés · Boldog karácsonyt, Arnold!" +
        '<br><button class="linkbtn" id="settings">Beállítások</button></div>'
    );
    function btn(id, c, t, s) { return '<button class="bigbtn" id="' + id + '">' + art(c) + "<div><b>" + t + "</b><span>" + s + "</span></div></button>"; }
    on("#chapters", "click", chapters);
    on("#mixed", "click", function () { setup({ mode: "mixed" }); });
    on("#duel", "click", duelSetup);
    on("#bonus", "click", function () { setup({ mode: "chapter", chapterId: bonus.id }); });
    on("#help", "click", helpModal);
    on("#settings", "click", settingsModal);
  }

  function chapters() {
    render(
      '<div class="topbar"><button class="iconbtn" id="back" aria-label="Vissza">←</button><div class="spacer"></div></div>' +
      '<div class="kicker">Témakörök</div><h2>Válassz fejezetet!</h2><p class="muted small" style="margin:0 0 14px">A könyv fejezetei, ugyanazokkal a kérdésekkel.</p>' +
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
    var cfg = { count: c ? 10 : 20, type: "all", timer: settings.timer };
    function draw() {
      var n = filterType(pool, cfg.type).length;
      render(
        '<div class="topbar"><button class="iconbtn" id="back" aria-label="Vissza">←</button><div class="spacer"></div></div>' +
        '<div class="sheet">' +
          (c ? art(c) : '<div class="ico ico-logo">' + LOGO_SVG.replace('id="wc"', 'id="wc2"').replace('url(#wc)', 'url(#wc2)') + "</div>") +
          '<div style="text-align:center"><div class="kicker">' + (c ? (c.bonus ? "Bónuszfejezet · csak az appban" : esc(c.subtitle)) : "Az összes fejezetből") + "</div>" +
          "<h2>" + (c ? esc(c.title) : "Vegyes játék") + "</h2>" +
          (c && c.bonus ? '<p class="muted small" style="margin:6px 0 0">Szakértői szint. A bérszámfejtési számok és az Mt. a 2026-os állapotot tükrözik.</p>' : "") +
          "</div>" +
          '<div class="field"><label>Kérdések száma</label>' + seg("count", [[10, "10"], [20, "20"], [0, "Mind (" + n + ")"]], cfg.count) + "</div>" +
          '<div class="field"><label>Kérdéstípus</label>' + seg("type", [["all", "Vegyesen"], ["mc", "Válaszos"], ["open", "Nyitott"]], cfg.type) + "</div>" +
          '<div class="field"><label>Időzítő</label>' + seg("timer", [[0, "Nincs"], [30, "30 mp"], [60, "60 mp"]], cfg.timer) + "</div>" +
          '<button class="primary" id="go">Indulhat!</button>' +
        "</div>"
      );
      on("#back", "click", c ? (opt.from === "home" ? home : chapters) : home);
      bindSeg(cfg, draw);
      on("#go", "click", function () {
        settings.timer = cfg.timer; saveSettings();
        var list = filterType(pool, cfg.type);
        list = c ? orderForChapter(list, cfg.count) : shuffle(list);
        if (cfg.count) list = list.slice(0, cfg.count);
        startGame({ mode: c ? "chapter" : "mixed", chapterId: c && c.id, list: list, timer: cfg.timer,
          bestKey: c ? c.id : "mixed", label: c ? c.title : "Vegyes játék" });
      });
    }
    draw();
  }
  function filterType(list, t) { return t === "all" ? list.slice() : list.filter(function (q) { return q.type === t; }); }
  // Egy fejezeten belül: ha mind kell, a könyv sorrendje (könnyebbtől a nehezebbig), egyébként véletlen válogatás.
  function orderForChapter(list, count) { return count && count < list.length ? shuffle(list) : list.slice(); }

  function seg(name, items, val) {
    return '<div class="seg" data-name="' + name + '">' + items.map(function (it) {
      return '<button type="button" data-v="' + it[0] + '" aria-pressed="' + (String(it[0]) === String(val)) + '">' + it[1] + "</button>";
    }).join("") + "</div>";
  }
  function bindSeg(cfg, redraw) {
    onAll(".seg button", "click", function (e) {
      var b = e.currentTarget, name = b.parentNode.dataset.name, v = b.dataset.v;
      cfg[name] = isNaN(+v) ? v : +v;
      redraw();
    });
  }

  /* Párbaj beállítása */
  function duelSetup() {
    var cfg = Object.assign({ p1: "Arnold", p2: "", source: "mixed", per: 5, timer: 30 }, store.get("duel", {}));
    function draw() {
      render(
        '<div class="topbar"><button class="iconbtn" id="back" aria-label="Vissza">←</button><div class="spacer"></div></div>' +
        '<div class="sheet">' + icon(byId["05"]) +
          '<div style="text-align:center"><div class="kicker">Két játékos · egy telefon</div><h2>Párbaj</h2>' +
          '<p class="muted small" style="margin:6px 0 0">Felváltva jöttök. A nyitott kérdéseknél a másik játékos dönti el, jó-e a válasz.</p></div>' +
          '<div class="field"><label>Játékosok</label><div class="row2">' +
            '<input class="text" id="p1" maxlength="16" placeholder="1. játékos" value="' + esc(cfg.p1) + '">' +
            '<input class="text" id="p2" maxlength="16" placeholder="2. játékos" value="' + esc(cfg.p2) + '"></div></div>' +
          '<div class="field"><label>Kérdések</label><select class="text" id="source">' +
            '<option value="mixed">Vegyes, az összes fejezetből</option>' +
            CH.map(function (c) { return '<option value="' + c.id + '"' + (cfg.source === c.id ? " selected" : "") + ">" + esc(c.title) + (c.bonus ? " (bónusz)" : "") + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="field"><label>Kérdés fejenként</label>' + seg("per", [[5, "5"], [10, "10"], [15, "15"]], cfg.per) + "</div>" +
          '<div class="field"><label>Időzítő</label>' + seg("timer", [[0, "Nincs"], [30, "30 mp"], [60, "60 mp"]], cfg.timer) + "</div>" +
          '<button class="primary" id="go">Kezdődjön a párbaj!</button>' +
        "</div>"
      );
      $("#source").value = cfg.source;
      function grab() { cfg.p1 = $("#p1").value.trim(); cfg.p2 = $("#p2").value.trim(); cfg.source = $("#source").value; }
      onAll(".seg button", "click", grab);
      bindSeg(cfg, draw);
      on("#back", "click", home);
      on("#go", "click", function () {
        grab();
        cfg.p1 = cfg.p1 || "1. játékos"; cfg.p2 = cfg.p2 || "2. játékos";
        store.set("duel", cfg);
        var pool = cfg.source === "mixed" ? [].concat.apply([], MAIN.map(function (x) { return x.questions; })) : byId[cfg.source].questions;
        var list = shuffle(pool).slice(0, cfg.per * 2);
        startGame({ mode: "duel", list: list, timer: cfg.timer, players: [cfg.p1, cfg.p2], label: "Párbaj" });
      });
    }
    draw();
  }

  /* ---------- játékmenet ---------- */
  var G = null;

  function startGame(o) {
    if (!o.list.length) { alert("Ehhez a beállításhoz nincs kérdés."); return; }
    G = Object.assign({ i: 0, score: 0, jokers: JOKERS, answers: [], duel: [0, 0], factsShown: {}, sinceFact: 0 }, o);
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
      (duel ? "" : '<span class="pill" title="Pontszám">★ ' + fmt(G.score) + "</span>") + "</div>" +
      (G.timer ? '<div class="timer" id="timer"><i></i></div>' : "") +
      (duel ? '<div class="turn ' + (turn ? "p2" : "") + '">' + esc(G.players[turn]) + " következik · " + fmt(G.duel[0]) + " : " + fmt(G.duel[1]) + "</div>" : "") +
      '<div class="qmeta">' + icon(c) + '<span class="kicker">' + esc(c.title) + (q.math ? " · fejszámolás" : "") + "</span></div>";

    if (q.type === "mc") {
      render(head +
        '<div class="qcard"><div class="qtext">' + q.q + "</div>" + (q.img ? '<img class="qimg" src="' + q.img + '" alt="">' : "") + "</div>" +
        '<div class="opts">' + item.order.map(function (oi, pos) {
          return '<button class="opt" data-oi="' + oi + '"><span class="l">' + LETTERS[pos] + "</span><span>" + q.opts[oi] + "</span></button>";
        }).join("") + "</div>" +
        (duel ? "" : '<div class="tools"><button class="joker" id="half"' + (G.jokers ? "" : " disabled") + ">½ Felező (" + G.jokers + ")</button></div>") +
        '<div id="after"></div>');
      onAll(".opt", "click", function (e) { answerMC(+e.currentTarget.dataset.oi); });
      on("#half", "click", function (e) {
        if (!G.jokers) return;
        G.jokers--; e.currentTarget.disabled = true; e.currentTarget.textContent = "½ Felező (" + G.jokers + ")";
        var wrong = shuffle([0, 1, 2, 3].filter(function (x) { return x !== q.correct; })).slice(0, 2);
        wrong.forEach(function (w) { var b = $('.opt[data-oi="' + w + '"]'); b.classList.add("gone"); b.disabled = true; });
      });
    } else {
      render(head +
        '<div class="flip" id="flip" role="button" tabindex="0" aria-label="Kártya megfordítása"><div class="flip-inner">' +
          '<div class="qcard face front"><div class="qtext">' + q.q + "</div>" + (q.img ? '<img class="qimg" src="' + q.img + '" alt="">' : "") +
            (q.asker ? '<div class="asker">💬 Kérdező: ' + q.asker + "</div>" : "") +
            '<div class="hint">Gondold végig · koppints a megoldásért</div></div>' +
          '<div class="qcard face back"><div class="kicker">Megoldás</div><div class="answer">' + q.a + "</div>" +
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
    var half = $("#half"); if (half) half.disabled = true;
    record(ok ? 1 : 0);
    var correctText = q.opts[q.correct];
    var verdict = oi === -1 ? "Lejárt az idő!" : ok ? pick(["Pontosan!", "Így van!", "Telitalálat!", "Szép!"]) : "Nem talált.";
    $("#after").innerHTML =
      '<div class="feedback ' + (ok ? "good" : "bad") + '"><b class="verdict">' + verdict + "</b>" +
      (ok ? "" : "A helyes válasz: <strong>" + correctText + "</strong>. ") + cap(q.expl) + "</div>" +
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
    $("#after").innerHTML =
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
    if (G.mode === "duel") G.duel[G.i % 2] += p; else G.score += p;
    G.answers.push(item);
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?)]$/.test(s) ? "" : ".") : ""; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function nextLabel() { return G.i + 1 >= G.list.length ? "Eredmény" : "Következő →"; }

  function advance() {
    G.i++;
    G.sinceFact++;
    if (G.i >= G.list.length) return result();
    if (G.mode !== "duel" && G.sinceFact >= FACT_EVERY) {
      var f = nextFact(G.list[G.i - 1].q.ch);
      if (f) { G.sinceFact = 0; return factScreen(f, question); }
    }
    question();
  }

  function nextFact(chId) {
    var c = byId[chId];
    var cands = [];
    [c].concat(shuffle(G.mode === "mixed" ? MAIN : [c])).forEach(function (cc) {
      (cc.facts || []).forEach(function (f, idx) { var k = cc.id + ":" + idx; if (!G.factsShown[k]) cands.push([k, f, cc]); });
    });
    if (!cands.length) return null;
    var first = cands.filter(function (x) { return x[2].id === chId; });
    var chosen = pick(first.length ? first : cands);
    G.factsShown[chosen[0]] = 1;
    return { text: chosen[1], ch: chosen[2] };
  }

  function factScreen(f, cont) {
    render(
      '<div class="topbar"><div class="spacer"></div><span class="pill">★ ' + fmt(G.score) + "</span></div>" +
      '<div class="fact"><div class="qmeta" style="margin:0">' + icon(f.ch) + '<span class="kicker">💡 Tudtad? · ' + esc(f.ch.title) + "</span></div><p>" + f.text + "</p></div>" +
      '<button class="primary" id="cont">' + (cont === question ? "Tovább a kérdésekhez" : "Tovább") + "</button>"
    );
    on("#cont", "click", cont);
  }

  function result() {
    var n = G.list.length;
    var wrong = G.list.filter(function (x) { return x.pts < 1; });
    var review = wrong.length ? '<div class="review"><div class="kicker">Ezek nem mentek (' + wrong.length + ")</div>" + wrong.map(function (x) {
      var q = x.q, a = q.type === "mc" ? q.opts[q.correct] + (q.expl ? " – " + q.expl : "") : q.a;
      return "<details><summary>" + q.q + '</summary><div class="a">' + a + "</div></details>";
    }).join("") + "</div>" : "";

    if (G.mode === "duel") {
      var a = G.duel[0], b = G.duel[1];
      var winner = a === b ? "Döntetlen!" : esc(G.players[a > b ? 0 : 1]) + " nyert!";
      render(
        '<div class="result"><div class="kicker">Párbaj vége</div><div class="rank" style="font-size:44px">' + winner + "</div>" +
        '<div class="duel-res"><div class="p ' + (a > b ? "win" : "") + '"><b>' + fmt(a) + "</b>" + esc(G.players[0]) + '</div><div class="vs">vs</div>' +
        '<div class="p ' + (b > a ? "win" : "") + '"><b>' + fmt(b) + "</b>" + esc(G.players[1]) + "</div></div></div>" +
        '<button class="primary" id="again">Visszavágó</button><button class="secondary" id="home">Főmenü</button>' + review
      );
      if (a !== b) confetti();
      on("#again", "click", duelSetup);
      on("#home", "click", home);
      return;
    }

    var p = pct(G.score, n), r = rankFor(p);
    var newBest = false;
    if (G.bestKey && n >= 10) {
      var prev = store.get("best:" + G.bestKey, null);
      if (prev == null || p > prev) { store.set("best:" + G.bestKey, p); newBest = prev != null; }
    }
    render(
      '<div class="result"><div class="kicker">' + esc(G.label) + "</div>" +
        '<div class="score-big">' + fmt(G.score) + '<span style="font-size:40px;color:var(--muted)">/' + n + "</span></div>" +
        '<div class="muted">' + p + "%</div>" +
        '<div class="rank">' + r[1] + '</div><p class="rankline">' + r[2] + "</p>" +
        (newBest ? '<span class="newbest">Új csúcs!</span>' : "") +
      "</div>" +
      (wrong.length ? '<button class="primary" id="redo">Hibáim újrajátszása (' + wrong.length + ")</button>" : "") +
      '<button class="' + (wrong.length ? "secondary" : "primary") + '" id="again">Új játék</button>' +
      '<button class="secondary" id="home">Főmenü</button>' + review
    );
    if (p >= 80) confetti();
    on("#redo", "click", function () {
      startGame({ mode: G.mode, chapterId: G.chapterId, list: wrong.map(function (x) { return x.q; }), timer: G.timer, bestKey: null, label: "Hibáim újrajátszása" });
    });
    on("#again", "click", function () { G.chapterId ? setup({ mode: "chapter", chapterId: G.chapterId }) : setup({ mode: "mixed" }); });
    on("#home", "click", home);
  }

  function confetti() {
    var box = document.createElement("div"); box.className = "confetti";
    var cols = ["#2f5d50", "#b9852f", "#1d1d1b", "#b2452f", "#e3ece7"];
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
      "<li><b>Feleletválasztós kérdés:</b> koppints a válaszra, és rögtön látod, jó-e. A sorrend minden játékban más, mint a könyvben.</li>" +
      "<li><b>Nyitott kérdés:</b> semmit nem kell beírni. Gondold végig a választ, aztán koppints a kártyára, és megfordul. Utána te döntöd el: tudtad, félig tudtad, vagy nem.</li>" +
      "<li><b>½ Felező:</b> játékonként kétszer elvehetsz két rossz választ.</li>" +
      "<li><b>💡 Tudtad?</b> Néhány kérdésenként egy érdekesség a fejezetből.</li>" +
      "<li><b>Párbaj:</b> két játékos felváltva, egy telefonon. A nyitott kérdésnél a másik játékos a bíró.</li>" +
      "<li><b>Hibáim:</b> a végén újrajátszhatod, ami nem ment.</li>" +
      "<li>Kezdőképernyőre is teheted, és utána internet nélkül is működik.</li></ul>");
  }
  function settingsModal() {
    var m = modal("<h3>Beállítások</h3>" +
      '<p class="muted small">Az eredmények csak ezen a telefonon tárolódnak.</p>' +
      '<button class="secondary" id="reset">Legjobb eredmények törlése</button>' +
      '<p class="muted small" style="margin-top:16px">Kérdések frissítve: ' + esc(DATA.generated || "?") + "</p>");
    m.querySelector("#reset").addEventListener("click", function () {
      if (!confirm("Biztosan törlöd a legjobb eredményeket?")) return;
      CH.forEach(function (c) { store.set("best:" + c.id, null); });
      store.set("best:mixed", null);
      m.remove(); home();
    });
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
