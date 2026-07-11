/* ==========================================================================
   FS-X MANAGER — a Formula Student management game (F1 Manager style)
   Self-contained, no dependencies. Mounts into #game.
   Loop: HQ → Development → Race weekend (Static + Dynamic + interactive
   Endurance) → Standings → next round → Season end. Saves to localStorage.
   Set window.FSX_TRAILER = true for an autoplay attract loop (trailer.html).
   ========================================================================== */
(function () {
  "use strict";

  var SAVE_KEY = "fsx_manager_v1";

  /* ---------------------------------------------------------------- data -- */
  var CALENDAR = [
    { id: "ita", name: "Formula Student Italy", place: "Varano de' Melegari", flag: "🇮🇹", laps: 14, rainBias: 0.12 },
    { id: "aut", name: "Formula Student Austria", place: "Red Bull Ring", flag: "🇦🇹", laps: 14, rainBias: 0.30 },
    { id: "ger", name: "Formula Student Germany", place: "Hockenheimring", flag: "🇩🇪", laps: 16, rainBias: 0.35 },
    { id: "esp", name: "Formula Student Spain", place: "Circuit de Barcelona", flag: "🇪🇸", laps: 15, rainBias: 0.10 },
  ];

  // department key -> where the stat lives + display
  var DEPTS = [
    { key: "power",       grp: "car",   name: "Powertrain",        ic: "⚡", blurb: "Straight-line speed & acceleration." },
    { key: "aero",        grp: "car",   name: "Aerodynamics",      ic: "🌬️", blurb: "Downforce for cornering grip." },
    { key: "grip",        grp: "car",   name: "Chassis & susp.",   ic: "🏗️", blurb: "Mechanical grip, handling & stiffness." },
    { key: "reliability", grp: "car",   name: "Reliability",       ic: "🛡️", blurb: "Finish the endurance, no failures." },
    { key: "efficiency",  grp: "car",   name: "Efficiency",        ic: "🔋", blurb: "Energy use & the Efficiency event." },
    { key: "design",      grp: "staff", name: "Design dept.",      ic: "📐", blurb: "Static Engineering Design score." },
    { key: "business",    grp: "staff", name: "Business plan",     ic: "📊", blurb: "Business Plan Presentation score." },
    { key: "cost",        grp: "staff", name: "Cost & mfg.",       ic: "🧾", blurb: "Cost & Manufacturing event score." },
    { key: "driver",      grp: "staff", name: "Driver training",   ic: "🪖", blurb: "Driver skill across dynamic events." },
  ];

  var CAR_KEYS = ["power", "aero", "grip", "reliability", "efficiency"];
  var RADAR = [
    { key: "power", lab: "PWR" }, { key: "aero", lab: "AERO" }, { key: "grip", lab: "GRIP" },
    { key: "reliability", lab: "REL" }, { key: "efficiency", lab: "EFF" },
  ];

  // FS-style points (total 1000)
  var PTS = { design: 150, cost: 100, business: 75, accel: 100, skidpad: 75, autocross: 125, endurance: 275, efficiency: 100 };

  var RIVAL_POOL = [
    "AMZ Racing", "Rennteam Stuttgart", "TU Delft R.T.", "KA-RaceIng", "e-gnition Hamburg",
    "Dynamics Graz", "Monash Motorsport", "Oxford Brookes R.", "Bath Racing", "GreenTeam UAS",
    "UPM Racing", "Squadra Corse PoliTo",
  ];
  var RIVAL_COLORS = ["#4aa3ff", "#f2c94c", "#35c46f", "#b06ef2", "#ff8a3d", "#e05a9a", "#39d4c8", "#c0c6cf", "#f25a5a"];

  var COLORS = [
    { id: "red", hex: "#ff1e2d", label: "Red" },
    { id: "gold", hex: "#f2c94c", label: "Gold" },
    { id: "cyan", hex: "#39d4c8", label: "Cyan" },
    { id: "green", hex: "#35c46f", label: "Green" },
    { id: "purple", hex: "#b06ef2", label: "Purple" },
  ];

  var EVENTS_FLAVOR = [
    { t: "Title sponsor offer", d: "A local firm offers a sponsorship deal.", opts: [
      { l: "Accept (+€45,000)", fx: function (G) { G.budget += 45000; } },
      { l: "Decline (keep independence, +5 Business)", fx: function (G) { G.staff.business = clamp(G.staff.business + 5); } },
    ] },
    { t: "Star student joins", d: "A talented driver wants to join the team.", opts: [
      { l: "Sign them (+8 Driver)", fx: function (G) { G.staff.driver = clamp(G.staff.driver + 8); } },
      { l: "Focus on engineers (+5 Design)", fx: function (G) { G.staff.design = clamp(G.staff.design + 5); } },
    ] },
    { t: "Supplier recall", d: "A batch of parts is faulty.", opts: [
      { l: "Rush a fix (−€25,000)", fx: function (G) { G.budget -= 25000; } },
      { l: "Run them anyway (−6 Reliability)", fx: function (G) { G.car.reliability = clamp(G.car.reliability - 6); } },
    ] },
    { t: "University grant", d: "The university backs the project.", opts: [
      { l: "Take the grant (+€35,000)", fx: function (G) { G.budget += 35000; } },
      { l: "Ask for a wind tunnel slot (+6 Aero)", fx: function (G) { G.car.aero = clamp(G.car.aero + 6); } },
    ] },
  ];

  /* ------------------------------------------------------------- helpers -- */
  var G = null, el = {};
  function clamp(v, lo, hi) { lo = lo == null ? 0 : lo; hi = hi == null ? 100 : hi; return Math.max(lo, Math.min(hi, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function rint(a, b) { return Math.floor(rnd(a, b + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function round1(v) { return Math.round(v * 10) / 10; }
  function money(v) { return "€" + Math.round(v).toLocaleString("en-GB"); }
  function fmtTime(t) { var m = Math.floor(t / 60), s = (t - m * 60); return m + ":" + (s < 10 ? "0" : "") + s.toFixed(2); }
  function h(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
  function overall(car) { return Math.round((car.power + car.aero + car.grip + car.reliability + car.efficiency) / 5); }
  function colorHex(id) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].id === id) return COLORS[i].hex; return "#ff1e2d"; }

  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) {} }
  function load() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } }
  function wipe() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  function countUp(node, from, to, dur, fmt) {
    // setInterval-based (rAF is unreliable in some embedded webviews)
    var start = Date.now();
    fmt = fmt || function (x) { return Math.round(x); };
    node.textContent = fmt(from);
    var iv = setInterval(function () {
      var f = Math.min(1, (Date.now() - start) / dur);
      var e = 1 - Math.pow(1 - f, 3);
      node.textContent = fmt(from + (to - from) * e);
      if (f >= 1) { clearInterval(iv); node.textContent = fmt(to); }
    }, 40);
  }

  /* -------------------------------------------------------- new game ------ */
  function newGame(opts) {
    var diff = opts.difficulty; // 'rookie'|'pro'|'legend'
    var aiMean = diff === "rookie" ? 48 : diff === "legend" ? 65 : 55;
    var startBudget = diff === "rookie" ? 180000 : diff === "legend" ? 120000 : 150000;

    var base = 52;
    var car = { power: base, aero: base, grip: base, reliability: base, efficiency: base };
    var staff = { design: base, business: base, cost: base, driver: base };
    // starting focus bonus
    var f = opts.focus;
    if (car[f] != null) car[f] = clamp(car[f] + 12);
    else if (staff[f] != null) staff[f] = clamp(staff[f] + 12);

    // rival field
    var names = RIVAL_POOL.slice(); var ai = [];
    for (var i = 0; i < 9; i++) {
      var n = names.splice(rint(0, names.length - 1), 1)[0];
      var m = aiMean + rnd(-8, 9);
      ai.push({
        name: n, color: RIVAL_COLORS[i % RIVAL_COLORS.length], pts: 0,
        power: clamp(m + rnd(-9, 9)), aero: clamp(m + rnd(-9, 9)), grip: clamp(m + rnd(-9, 9)),
        reliability: clamp(m + rnd(-9, 9)), efficiency: clamp(m + rnd(-9, 9)),
        design: clamp(m + rnd(-10, 10)), business: clamp(m + rnd(-10, 10)),
        cost: clamp(m + rnd(-10, 10)), driver: clamp(m + rnd(-10, 10)),
      });
    }

    return {
      v: 1, team: { name: opts.name || "FS-X Racing", color: opts.color || "red" },
      difficulty: diff, season: 1, round: 0, budget: startBudget, pts: 0,
      car: car, staff: staff, ai: ai, focusLeft: 3, developedThisRound: false,
      lastEvent: null, screen: "hq",
    };
  }

  /* ------------------------------------------------------ shell / render -- */
  function shell(inner) {
    var hex = colorHex(G.team.color);
    var stand = standings();
    var pos = stand.findIndex(function (t) { return t.you; }) + 1;
    el.root.innerHTML =
      '<div class="fg-app">' +
        '<div class="fg-top">' +
          '<div class="fg-team"><span class="fg-swatch" style="background:' + hex + '"></span>' + esc(G.team.name) + "</div>" +
          '<div class="fg-meta">' +
            kv("Season", "S" + G.season) +
            kv("Round", (G.round < CALENDAR.length ? (G.round + 1) : CALENDAR.length) + "/" + CALENDAR.length) +
            kv("Budget", money(G.budget), "money") +
            kv("Points", Math.round(G.pts)) +
            kv("Position", "P" + pos, "pos") +
          "</div>" +
        "</div>" +
        '<div class="fg-body">' + inner + "</div>" +
      "</div>";
  }
  function kv(k, v, cls) { return '<div class="fg-kv"><div class="k">' + k + '</div><div class="v ' + (cls || "") + '">' + v + "</div></div>"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function $(id) { return document.getElementById(id); }

  function statBar(name, val, delta) {
    return '<div class="fg-stat"><div class="lab"><span class="n">' + name + '</span><span class="val">' + Math.round(val) +
      (delta ? '<span class="fg-delta">+' + delta + "</span>" : "") + '</span></div>' +
      '<div class="fg-track"><div class="fg-fill' + (delta ? " up" : "") + '" style="width:' + clamp(val) + '%"></div></div></div>';
  }

  function radarSVG(car) {
    var cx = 130, cy = 118, R = 92, N = RADAR.length, pts = [], labels = "", grids = "";
    for (var g = 1; g <= 3; g++) {
      var gp = [];
      for (var i = 0; i < N; i++) { var a = -Math.PI / 2 + i * 2 * Math.PI / N; gp.push((cx + Math.cos(a) * R * g / 3).toFixed(1) + "," + (cy + Math.sin(a) * R * g / 3).toFixed(1)); }
      grids += '<polygon class="grid-line" points="' + gp.join(" ") + '"/>';
    }
    for (var j = 0; j < N; j++) {
      var ang = -Math.PI / 2 + j * 2 * Math.PI / N;
      var v = clamp(car[RADAR[j].key]) / 100;
      var px = cx + Math.cos(ang) * R * v, py = cy + Math.sin(ang) * R * v;
      pts.push(px.toFixed(1) + "," + py.toFixed(1));
      grids += '<line class="axis" x1="' + cx + '" y1="' + cy + '" x2="' + (cx + Math.cos(ang) * R).toFixed(1) + '" y2="' + (cy + Math.sin(ang) * R).toFixed(1) + '"/>';
      var lx = cx + Math.cos(ang) * (R + 16), ly = cy + Math.sin(ang) * (R + 16);
      labels += '<text text-anchor="middle" x="' + lx.toFixed(0) + '" y="' + (ly + 3).toFixed(0) + '">' + RADAR[j].lab + "</text>";
      labels += '<text class="val" text-anchor="middle" x="' + px.toFixed(0) + '" y="' + (py - 5).toFixed(0) + '">' + Math.round(car[RADAR[j].key]) + "</text>";
    }
    return '<svg class="fg-radar" viewBox="0 0 260 236">' + grids + '<polygon class="area" points="' + pts.join(" ") + '"/>' + labels + "</svg>";
  }

  /* -------------------------------------------------- standings & scoring - */
  function allTeams() {
    var you = { name: G.team.name, color: colorHex(G.team.color), pts: G.pts, you: true, s: mergeStats(G.car, G.staff) };
    var list = [you];
    G.ai.forEach(function (a) { list.push({ name: a.name, color: a.color, pts: a.pts, you: false, s: a, ref: a }); });
    return list;
  }
  function mergeStats(car, staff) {
    return { power: car.power, aero: car.aero, grip: car.grip, reliability: car.reliability, efficiency: car.efficiency,
      design: staff.design, business: staff.business, cost: staff.cost, driver: staff.driver };
  }
  function standings() { return allTeams().sort(function (a, b) { return b.pts - a.pts; }); }

  // quality in ~0..100 for an event
  function quality(s, ev) {
    var q;
    switch (ev) {
      case "design": q = 0.75 * s.design + 0.25 * (s.power + s.aero + s.grip) / 3; break;
      case "cost": q = s.cost; break;
      case "business": q = s.business; break;
      case "accel": q = 0.65 * s.power + 0.25 * s.grip + 0.10 * s.driver; break;
      case "skidpad": q = 0.55 * s.grip + 0.30 * s.aero + 0.15 * s.driver; break;
      case "autocross": q = 0.40 * s.grip + 0.28 * s.aero + 0.20 * s.power + 0.12 * s.driver; break;
      case "efficiency": q = 0.80 * s.efficiency + 0.20 * s.reliability; break;
      case "endurance": q = 0.30 * s.reliability + 0.22 * s.grip + 0.20 * s.power + 0.16 * s.efficiency + 0.12 * s.driver; break;
      default: q = 50;
    }
    return clamp(q + rnd(-5, 5));
  }

  // assign FS-style points across the field given qualities (higher=better)
  function scoreField(qmap, maxPts) {
    var vals = qmap.map(function (o) { return o.q; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    return qmap.map(function (o) {
      var norm = hi === lo ? 0.6 : (o.q - lo) / (hi - lo);
      return { team: o.team, q: o.q, pts: maxPts * (0.15 + 0.85 * norm) };
    });
  }

  // display time helpers for dynamic events
  function timeFor(ev, q) {
    var n = clamp(q) / 100;
    if (ev === "accel") return round1v(4.75 - 1.05 * n, 2);
    if (ev === "skidpad") return round1v(5.35 - 0.75 * n, 2);
    if (ev === "autocross") return round1v(58 - 10 * n, 2);
    return 0;
  }
  function round1v(v, d) { var p = Math.pow(10, d); return Math.round(v * p) / p; }

  /* =======================================================================
     SCREENS
     ===================================================================== */

  /* ----- intro / new game ----- */
  function screenIntro() {
    var sel = { color: "red", difficulty: "pro", focus: "power" };
    el.root.innerHTML =
      '<div class="fg-app"><div class="fg-body fg-intro">' +
      '<div class="fg-h">FS-X <span class="hl">Manager</span></div>' +
      '<p class="fg-sub">Run your Formula Student team through a full season. Design the car, manage the budget, and win the championship — static events, dynamic events and a live endurance you drive yourself.</p>' +
      '<label>Team name</label><input id="fgName" type="text" maxlength="24" value="FS-X UNIMORE" placeholder="Your team name">' +
      '<label>Livery</label><div class="fg-opts" id="fgColors"></div>' +
      '<label>Starting focus</label><div class="fg-opts" id="fgFocus"></div>' +
      '<label>Difficulty</label><div class="fg-opts" id="fgDiff"></div>' +
      '<div class="fg-actions"><button class="btn btn-red btn-lg" id="fgStart">🏁 Start the season</button></div>' +
      "</div></div>";

    var colors = $("fgColors");
    COLORS.forEach(function (c) {
      var d = h('<div class="fg-colordot' + (c.id === sel.color ? " sel" : "") + '" title="' + c.label + '" style="background:' + c.hex + '"></div>');
      d.addEventListener("click", function () { sel.color = c.id; colors.querySelectorAll(".fg-colordot").forEach(function (x) { x.classList.remove("sel"); }); d.classList.add("sel"); });
      colors.appendChild(d);
    });
    var focusRow = $("fgFocus");
    [["power", "⚡ Power"], ["aero", "🌬️ Aero"], ["grip", "🏗️ Grip"], ["design", "📐 Design"], ["driver", "🪖 Driver"]].forEach(function (o) {
      var d = h('<div class="fg-opt' + (o[0] === sel.focus ? " sel" : "") + '">' + o[1] + "</div>");
      d.addEventListener("click", function () { sel.focus = o[0]; focusRow.querySelectorAll(".fg-opt").forEach(function (x) { x.classList.remove("sel"); }); d.classList.add("sel"); });
      focusRow.appendChild(d);
    });
    var diffRow = $("fgDiff");
    [["rookie", "Rookie"], ["pro", "Pro"], ["legend", "Legend"]].forEach(function (o) {
      var d = h('<div class="fg-opt' + (o[0] === sel.difficulty ? " sel" : "") + '">' + o[1] + "</div>");
      d.addEventListener("click", function () { sel.difficulty = o[0]; diffRow.querySelectorAll(".fg-opt").forEach(function (x) { x.classList.remove("sel"); }); d.classList.add("sel"); });
      diffRow.appendChild(d);
    });
    $("fgStart").addEventListener("click", function () {
      sel.name = ($("fgName").value || "FS-X Racing").trim();
      G = newGame(sel); save(); screenHQ();
    });
  }

  /* ----- HQ / dashboard ----- */
  function screenHQ() {
    G.screen = "hq"; save();
    if (G.round >= CALENDAR.length) return screenSeasonEnd();
    var ev = CALENDAR[G.round];
    var stand = standings().slice(0, 5);
    shell(
      '<div class="fg-grid fg-2">' +
        '<div class="fg-panel">' +
          '<h4>Your car · overall ' + overall(G.car) + "</h4>" +
          radarSVG(G.car) +
        "</div>" +
        '<div class="fg-panel">' +
          '<h4>Next round</h4>' +
          '<div style="display:flex;gap:0.8rem;align-items:center;margin-bottom:0.6rem">' +
            '<span class="fg-flag">' + ev.flag + '</span><div><div style="font-weight:800">' + ev.name + '</div><div class="muted small">' + ev.place + ' · ' + ev.laps + '-lap endurance</div></div>' +
          "</div>" +
          '<p class="muted small">Develop the car, then take on the event: 3 static judged events and 5 dynamic events, ending with the endurance you drive live.</p>' +
          '<div class="fg-actions">' +
            '<button class="btn ' + (G.developedThisRound ? "btn-ghost" : "btn-gold") + '" id="hqDev">🔧 Development' + (G.developedThisRound ? " (done)" : "") + '</button>' +
            '<button class="btn btn-red" id="hqGo">🏁 Go to event</button>' +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="fg-panel" style="margin-top:1rem">' +
        '<h4>Championship — top 5</h4>' + standTable(stand) +
        '<div style="margin-top:0.7rem;text-align:right"><button class="btn btn-ghost" id="hqStand">Full standings</button> <button class="btn btn-ghost" id="hqReset">↺ New game</button></div>' +
      "</div>"
    );
    $("hqDev").addEventListener("click", function () { if (!G.developedThisRound) screenDevelop(); });
    $("hqGo").addEventListener("click", function () { maybeFlavor(function () { startWeekend(); }); });
    $("hqStand").addEventListener("click", function () { screenStandings(screenHQ); });
    $("hqReset").addEventListener("click", function () { if (confirm("Start a new game? Current progress will be lost.")) { wipe(); screenIntro(); } });
  }

  function standTable(list) {
    var full = standings();
    return '<div class="table-scroll"><table class="fg-standings"><tbody>' +
      list.map(function (t) {
        var pos = full.indexOf(t) + 1;
        return '<tr class="' + (t.you ? "you" : "") + '"><td class="pos">' + pos + '</td><td><span class="fg-chip" style="background:' + t.color + '"></span>' + esc(t.name) + '</td><td class="pts">' + Math.round(t.pts) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* ----- random flavor event ----- */
  function maybeFlavor(next) {
    if (G.round === 0 || Math.random() > 0.55) return next();
    var e = pick(EVENTS_FLAVOR);
    shell(
      '<div class="fg-h">📰 <span class="hl">News</span></div><p class="fg-sub">' + esc(e.d) + "</p>" +
      '<div class="fg-panel"><div style="font-weight:800;margin-bottom:0.8rem">' + esc(e.t) + "</div>" +
      '<div class="fg-actions" id="flavorOpts"></div></div>'
    );
    var row = $("flavorOpts");
    e.opts.forEach(function (o) {
      var b = h('<button class="btn btn-ghost">' + o.l + "</button>");
      b.addEventListener("click", function () { o.fx(G); save(); next(); });
      row.appendChild(b);
    });
  }

  /* ----- development ----- */
  function screenDevelop() {
    G.screen = "dev";
    function render() {
      shell(
        '<div class="fg-h">🔧 <span class="hl">Development</span></div>' +
        '<p class="fg-sub">Invest budget to upgrade the car and the team. You have ' +
          '<span class="fg-tokens" id="tok"></span> focus this round — choose wisely. Budget: <strong style="color:var(--gold)">' + money(G.budget) + "</strong></p>" +
        '<div class="fg-dev" id="devGrid"></div>' +
        '<div class="fg-actions"><button class="btn btn-red" id="devDone">Confirm & continue →</button></div>'
      );
      var tok = $("tok"); tok.innerHTML = "";
      for (var i = 0; i < 3; i++) tok.appendChild(h('<span class="fg-token' + (i >= G.focusLeft ? " spent" : "") + '"></span>'));
      var grid = $("devGrid");
      DEPTS.forEach(function (d) {
        var cur = G[d.grp][d.key];
        var cost = Math.round((7000 + cur * 380) / 500) * 500;
        var gain = Math.max(2, Math.round(6 * (1 - cur / 118)));
        var can = G.focusLeft > 0 && G.budget >= cost && cur < 100;
        var card = h(
          '<div class="fg-dep">' +
            '<div class="top"><span class="ic">' + d.ic + '</span><h5>' + d.name + "</h5></div>" +
            '<div class="blurb">' + d.blurb + "</div>" +
            statBar("Level", cur) +
            '<div class="cost">Upgrade +' + gain + " · " + money(cost) + "</div>" +
            '<button class="btn ' + (can ? "btn-gold" : "btn-ghost") + '"' + (can ? "" : " disabled") + '>' + (cur >= 100 ? "Maxed" : "Upgrade") + "</button>" +
          "</div>"
        );
        if (can) card.querySelector("button").addEventListener("click", function () {
          G[d.grp][d.key] = clamp(cur + gain); G.budget -= cost; G.focusLeft--; save(); render();
        });
        grid.appendChild(card);
      });
      $("devDone").addEventListener("click", function () { G.developedThisRound = true; save(); screenHQ(); });
    }
    render();
  }

  /* ======================================================================
     RACE WEEKEND
     ==================================================================== */
  var WK = null; // weekend scratch

  function startWeekend() {
    var ev = CALENDAR[G.round];
    var rain = Math.random() < ev.rainBias;
    WK = { ev: ev, rain: rain, results: {}, order: ["design", "cost", "business", "accel", "skidpad", "autocross", "endurance", "efficiency"], eventPts: {} };
    allTeams().forEach(function (t) { WK.eventPts[t.name] = 0; });
    screenStatic();
  }

  function stepper(current) {
    var labels = { design: "Design", cost: "Cost", business: "Business", accel: "Accel", skidpad: "Skidpad", autocross: "Autocross", endurance: "Endurance", efficiency: "Efficiency" };
    var done = true;
    return '<div class="fg-steps">' + WK.order.map(function (k) {
      var cls = k === current ? "now" : (done ? "done" : "");
      if (k === current) done = false;
      return '<span class="fg-step ' + cls + '">' + labels[k] + "</span>";
    }).join("") + "</div>";
  }

  function resolveEvent(ev) {
    var q = allTeams().map(function (t) { return { team: t, q: quality(t.s, ev) }; });
    var scored = scoreField(q, PTS[ev]);
    scored.forEach(function (o) { WK.eventPts[o.team.name] += o.pts; });
    return scored;
  }

  /* ----- static events (design/cost/business) ----- */
  function screenStatic() {
    var evs = ["design", "cost", "business"];
    var titles = { design: ["📐", "Engineering Design"], cost: ["🧾", "Cost & Manufacturing"], business: ["📊", "Business Plan"] };
    var results = evs.map(function (e) { return { e: e, scored: resolveEvent(e) }; });
    save();
    shell(
      stepper("design") +
      '<div class="fg-h">🏟️ ' + WK.ev.flag + ' <span class="hl">Static events</span></div>' +
      '<p class="fg-sub">' + WK.ev.name + " · judged by the panel. Your scores:</p>" +
      '<div id="staticList"></div>' +
      '<div class="fg-actions"><button class="btn btn-red" id="stNext" style="display:none">Continue to dynamic events →</button></div>'
    );
    var list = $("staticList");
    results.forEach(function (r, i) {
      var yours = r.scored.filter(function (o) { return o.team.you; })[0];
      var rank = r.scored.slice().sort(function (a, b) { return b.pts - a.pts; }).findIndex(function (o) { return o.team.you; }) + 1;
      setTimeout(function () {
        var row = h(
          '<div class="fg-res you fg-reveal">' +
          '<span class="ic">' + titles[r.e][0] + "</span>" +
          '<div class="who"><div class="t">' + titles[r.e][1] + '</div><div class="d">Rank P' + rank + " of " + r.scored.length + "</div></div>" +
          '<div class="num"><div class="big" id="stn' + i + '">0</div><div class="cap">/ ' + PTS[r.e] + " pts</div></div>" +
          "</div>"
        );
        list.appendChild(row);
        countUp($("stn" + i), 0, yours.pts, 900, function (x) { return Math.round(x); });
        if (i === results.length - 1) $("stNext").style.display = "";
      }, 500 + i * 850);
    });
    $("stNext").addEventListener("click", screenDynamic);
  }

  /* ----- dynamic quick events (accel/skidpad/autocross) ----- */
  function screenDynamic() {
    var evs = ["accel", "skidpad", "autocross"];
    var titles = { accel: ["⚡", "Acceleration", "s"], skidpad: ["🔄", "Skidpad", "s"], autocross: ["🏎️", "Autocross", "s"] };
    var results = evs.map(function (e) { return { e: e, scored: resolveEvent(e) }; });
    save();
    shell(
      stepper("accel") +
      '<div class="fg-h">' + weatherChip() + ' <span class="hl">Dynamic events</span></div>' +
      '<p class="fg-sub">Acceleration, Skidpad and Autocross — pure car & driver performance.</p>' +
      '<div id="dynList"></div>' +
      '<div class="fg-actions"><button class="btn btn-red" id="dyNext" style="display:none">🏁 Start the Endurance →</button></div>'
    );
    var list = $("dynList");
    results.forEach(function (r, i) {
      var yours = r.scored.filter(function (o) { return o.team.you; })[0];
      var t = timeFor(r.e, yours.q);
      var rank = r.scored.slice().sort(function (a, b) { return b.pts - a.pts; }).findIndex(function (o) { return o.team.you; }) + 1;
      setTimeout(function () {
        var row = h(
          '<div class="fg-res you fg-reveal">' +
          '<span class="ic">' + titles[r.e][0] + "</span>" +
          '<div class="who"><div class="t">' + titles[r.e][1] + '</div><div class="d">' + t + " " + titles[r.e][2] + " · P" + rank + "</div></div>" +
          '<div class="num"><div class="big" id="dyn' + i + '">0</div><div class="cap">/ ' + PTS[r.e] + " pts</div></div>" +
          "</div>"
        );
        list.appendChild(row);
        countUp($("dyn" + i), 0, yours.pts, 800, function (x) { return Math.round(x); });
        if (i === results.length - 1) $("dyNext").style.display = "";
      }, 400 + i * 800);
    });
    $("dyNext").addEventListener("click", screenEnduranceSetup);
  }

  function weatherChip() {
    return WK.rain ? '<span class="fg-weather rain">🌧️ Wet track</span>' : '<span class="fg-weather dry">☀️ Dry track</span>';
  }

  /* ======================================================================
     ENDURANCE — interactive
     ==================================================================== */
  var R = null; // race state

  var TRACK_D = "M 60,150 C 60,60 180,40 300,55 C 420,70 470,30 560,60 C 650,90 640,170 540,185 C 460,197 430,140 340,160 C 250,180 240,230 150,215 C 80,203 60,190 60,150 Z";

  function enduranceBasePace(s) {
    // higher quality -> lower base lap. quality ~0..100
    var q = quality(s, "endurance");
    return 92 - 0.26 * q; // ~66..92s
  }

  function screenEnduranceSetup() {
    G.screen = "endurance";
    var sel = { tyre: null };
    var dryT = [["soft", "Soft", "−0.9s/lap, wears fast."], ["medium", "Medium", "Balanced, lasts the race."]];
    var wetT = [["wet", "Wet", "Best grip in the rain."], ["medium", "Medium", "Risky in the wet, but fast if it dries."]];
    var opts = WK.rain ? wetT : dryT;
    shell(
      stepper("endurance") +
      '<div class="fg-h">🏁 <span class="hl">Endurance</span> — ' + WK.ev.laps + " laps</div>" +
      '<p class="fg-sub">The big one: 275 points. ' + weatherChip() + " · driver change on lap " + Math.round(WK.ev.laps / 2) +
      ". Pick your tyres, then manage the race <strong>lap by lap</strong>.</p>" +
      '<div class="fg-grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))" id="tyreRow"></div>' +
      '<div class="fg-actions"><button class="btn btn-red" id="endGo" disabled>Lights out →</button></div>'
    );
    var row = $("tyreRow");
    opts.forEach(function (o) {
      var c = h('<div class="fg-panel fg-choice-card"><h5>🛞 ' + o[1] + " tyres</h5><p>" + o[2] + "</p></div>");
      c.addEventListener("click", function () { sel.tyre = o[0]; row.querySelectorAll(".fg-choice-card").forEach(function (x) { x.classList.remove("sel"); }); c.classList.add("sel"); $("endGo").disabled = false; });
      row.appendChild(c);
    });
    $("endGo").addEventListener("click", function () { startRace(sel.tyre, false); });
  }

  function startRace(tyre, autoplay) {
    var teams = allTeams();
    R = {
      laps: WK.ev.laps, changeLap: Math.round(WK.ev.laps / 2), lap: 0, tyre: tyre, autoplay: !!autoplay,
      wear: 0, energy: 100, youTotal: 0, phase: "race",
      rivals: teams.filter(function (t) { return !t.you; }).map(function (t) {
        return { name: t.name, color: t.color, base: enduranceBasePace(t.s), total: 0, wear: 0 };
      }),
      log: [],
    };
    R.youBase = enduranceBasePace(mergeStats(G.car, G.staff));
    renderRace();
    if (autoplay) autoDrive();
  }

  function tyreModel() {
    if (R.tyre === "soft") return { lap: -0.9, wear: 11 };
    if (R.tyre === "wet") return { lap: WK.rain ? -0.6 : 1.2, wear: 7 };
    return { lap: 0, wear: 6.5 }; // medium
  }

  function renderRace() {
    var visible = R.rivals.slice(0, 5);
    shell(
      '<div class="fg-race">' +
      '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;align-items:baseline">' +
        '<div class="fg-h" style="font-size:1.1rem">🏁 Endurance — lap <span id="lapNo">0</span>/' + R.laps + "</div>" +
        '<span class="muted small" id="phaseMsg">' + weatherChip() + " · choose your pace</span></div>" +
      '<div id="fgTrackWrap"><svg viewBox="0 0 700 250" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="' + TRACK_D + '" fill="none" stroke="#2a2a30" stroke-width="18" stroke-linejoin="round"/>' +
        '<path id="trackPath" d="' + TRACK_D + '" fill="none" stroke="#0a0a0c" stroke-width="12" stroke-linejoin="round" stroke-dasharray="4 8"/>' +
        '<g id="dots"></g></svg></div>' +
      '<div class="fg-hud">' +
        '<div><div class="fg-bar-l"><span>🛞 Tyres</span><span id="wearTxt">100%</span></div><div class="fg-bar"><div id="wearBar" style="width:100%;background:var(--green)"></div></div></div>' +
        '<div><div class="fg-bar-l"><span>🔋 Energy</span><span id="enTxt">100%</span></div><div class="fg-bar"><div id="enBar" style="width:100%;background:var(--red)"></div></div></div>' +
      "</div>" +
      (R.autoplay ? "" :
      '<div class="fg-choices">' +
        '<button class="btn btn-gold" id="btnPush">🔥 Push</button>' +
        '<button class="btn btn-red" id="btnNorm">➡️ Normal</button>' +
        '<button class="btn btn-ghost" id="btnSave">🌱 Save</button>' +
      "</div>") +
      '<div class="fg-grid fg-2">' +
        '<div class="table-scroll"><table class="fg-standings"><thead><tr><th class="pos">P</th><th>Team</th><th class="pts">Gap</th></tr></thead><tbody id="board"></tbody></table></div>' +
        '<div class="fg-log" id="log"></div>' +
      "</div></div>"
    );

    var dots = $("dots");
    var youDot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    youDot.setAttribute("r", "8"); youDot.setAttribute("fill", colorHex(G.team.color));
    youDot.setAttribute("stroke", "#fff"); youDot.setAttribute("stroke-width", "2"); dots.appendChild(youDot);
    R.youDot = youDot;
    R.rivalDots = visible.map(function (r) {
      var d = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      d.setAttribute("r", "6"); d.setAttribute("fill", r.color); dots.appendChild(d); return d;
    });
    R.path = $("trackPath"); R.pathLen = R.path.getTotalLength(); placeDots(0);

    if (!R.autoplay) {
      $("btnPush").addEventListener("click", function () { playLap("push"); });
      $("btnNorm").addEventListener("click", function () { playLap("norm"); });
      $("btnSave").addEventListener("click", function () { playLap("save"); });
    }
    updateBars(); updateBoard(); flushLog();
  }

  function pointAt(frac) { frac = ((frac % 1) + 1) % 1; return R.path.getPointAtLength(frac * R.pathLen); }
  function placeDots(frac) {
    var p = pointAt(frac); R.youDot.setAttribute("cx", p.x); R.youDot.setAttribute("cy", p.y);
    R.rivals.slice(0, 5).forEach(function (r, i) {
      var off = Math.max(-0.13, Math.min(0.13, (R.youTotal - r.total) / 70));
      var q = pointAt(frac + off); R.rivalDots[i].setAttribute("cx", q.x); R.rivalDots[i].setAttribute("cy", q.y);
    });
  }

  function playLap(choice) {
    if (R.phase !== "race") return;
    R.phase = "anim"; R.lap++;
    var tm = tyreModel();
    var lapTime = R.youBase + tm.lap + rnd(-0.25, 0.25);
    var wearAdd = tm.wear, enUse = 8.5;
    if (WK.rain && R.tyre !== "wet") { lapTime += 2.0; wearAdd += 2; } // wrong tyre in the wet
    if (choice === "push") { lapTime -= 1.3; wearAdd += 4.5; enUse += 3; }
    if (choice === "save") { lapTime += 1.1; wearAdd -= 2.2; enUse -= 3; }
    if (R.wear > 65) lapTime += (R.wear - 65) * 0.07;

    var risk = (choice === "push" ? 0.10 : 0.03) + Math.max(0, R.wear - 75) * 0.004 + (WK.rain ? 0.04 : 0);
    var event = null;
    if (Math.random() < risk) { var pen = rnd(1.5, 3.5); lapTime += pen; event = { txt: "Cone hit! +" + pen.toFixed(1) + "s penalty.", cls: "bad" }; }

    R.energy = Math.max(0, R.energy - enUse);
    if (R.energy <= 0) { lapTime += 4; event = { txt: "🔋 Energy depleted: forced save mode (+4s).", cls: "bad" }; }
    R.wear = Math.min(100, R.wear + wearAdd);

    var changeMsg = null;
    if (R.lap === R.changeLap) { lapTime += 20; changeMsg = "🔄 Mandatory driver change: +20s for everyone."; }
    R.youTotal += lapTime;

    R.rivals.forEach(function (r) {
      var rt = r.base + rnd(-0.4, 0.5); r.wear += rnd(5.5, 8);
      if (r.wear > 65) rt += (r.wear - 65) * 0.06;
      if (Math.random() < 0.05) { rt += rnd(1.5, 4); log(r.name + " runs wide and loses time!", "good"); }
      if (R.lap === R.changeLap) rt += 20;
      r.total += rt;
    });

    var ct = choice === "push" ? "🔥 Push" : choice === "save" ? "🌱 Save" : "➡️ Normal";
    log("Lap " + R.lap + " (" + ct + "): " + fmtTime(lapTime), lapTime < R.youBase ? "good" : "");
    if (changeMsg) log(changeMsg, "info");
    if (event) log(event.txt, event.cls);

    animateLap(function () {
      updateBars(); updateBoard(); flushLog();
      $("lapNo").textContent = R.lap;
      if (R.lap >= R.laps) return finishRace();
      R.phase = "race";
      $("phaseMsg").innerHTML = weatherChip() + " · pick your pace, lap " + (R.lap + 1);
    });
  }

  function animateLap(done) {
    var start = Date.now(), DUR = R.autoplay ? 1200 : 1300;
    if ($("phaseMsg")) $("phaseMsg").innerHTML = weatherChip() + " · on track…";
    var iv = setInterval(function () {
      var f = Math.min(1, (Date.now() - start) / DUR); placeDots(f);
      if (f >= 1) { clearInterval(iv); done(); }
    }, 40);
  }

  function raceOrder() {
    var arr = [{ name: G.team.name, color: colorHex(G.team.color), total: R.youTotal, you: true }]
      .concat(R.rivals.map(function (r) { return { name: r.name, color: r.color, total: r.total, you: false }; }));
    return arr.sort(function (a, b) { return a.total - b.total; });
  }
  function updateBoard() {
    var tb = $("board"); if (!tb) return;
    var all = raceOrder(), lead = all[0].total;
    tb.innerHTML = all.slice(0, 6).map(function (x, i) {
      var gap = i === 0 ? (R.lap ? "Leader" : "—") : "+" + (x.total - lead).toFixed(1) + "s";
      return '<tr class="' + (x.you ? "you" : "") + '"><td class="pos">' + (i + 1) + '</td><td><span class="fg-chip" style="background:' + x.color + '"></span>' + esc(x.name) + '</td><td class="pts">' + gap + "</td></tr>";
    }).join("");
  }
  function updateBars() {
    var w = 100 - R.wear, wb = $("wearBar"); if (!wb) return;
    wb.style.width = w + "%"; wb.style.background = w > 45 ? "var(--green)" : w > 20 ? "var(--gold)" : "var(--danger)";
    $("wearTxt").textContent = Math.round(w) + "%";
    var eb = $("enBar"); eb.style.width = R.energy + "%"; eb.style.background = R.energy > 30 ? "var(--red)" : "var(--danger)";
    $("enTxt").textContent = Math.round(R.energy) + "%";
  }
  function log(txt, cls) { R.log.push({ txt: txt, cls: cls || "" }); }
  function flushLog() { var lg = $("log"); if (!lg) return; lg.innerHTML = R.log.map(function (l) { return '<p class="' + l.cls + '">' + l.txt + "</p>"; }).join(""); lg.scrollTop = lg.scrollHeight; }

  /* ----- finish race: score endurance + efficiency, then event result ----- */
  function finishRace() {
    R.phase = "end";
    // endurance points from race classification (fastest total = best)
    var order = raceOrder();
    var best = order[0].total;
    var q = order.map(function (o) { return { team: o.you ? { name: G.team.name, you: true } : { name: o.name, you: false }, q: best / o.total * 100 }; });
    var scored = scoreField(q, PTS.endurance);
    scored.forEach(function (o) {
      var nm = o.team.you ? G.team.name : o.team.name;
      WK.eventPts[nm] = (WK.eventPts[nm] || 0) + o.pts;
    });
    // efficiency event (separate, stat-based, but wet & save help)
    resolveEvent("efficiency");

    var youPos = order.findIndex(function (o) { return o.you; }) + 1;
    if (R.autoplay) { return; } // trailer handled elsewhere
    screenEventResult(youPos);
  }

  /* ----- event result summary ----- */
  function screenEventResult(endPos) {
    // commit event points to season totals
    allTeams().forEach(function (t) {
      var add = WK.eventPts[t.name] || 0;
      if (t.you) G.pts += add; else if (t.ref) t.ref.pts += add;
    });
    // AI slight development to keep pace next round
    G.ai.forEach(function (a) { CAR_KEYS.concat(["design", "business", "cost", "driver"]).forEach(function (k) { a[k] = clamp(a[k] + rnd(0, 1.6)); }); });
    // round income
    var income = 55000 + Math.round(G.staff.business * 500) + Math.round((WK.eventPts[G.team.name] || 0) * 12);
    var ops = 22000;
    G.budget += income - ops;

    var youEventPts = Math.round(WK.eventPts[G.team.name] || 0);
    var evOrder = allTeams().map(function (t) { return { name: t.name, you: t.you, color: t.color, p: WK.eventPts[t.name] || 0 }; }).sort(function (a, b) { return b.p - a.p; });
    var evRank = evOrder.findIndex(function (o) { return o.you; }) + 1;
    var medal = evRank === 1 ? "🏆" : evRank === 2 ? "🥈" : evRank === 3 ? "🥉" : "🏁";

    G.round++; G.developedThisRound = false; G.focusLeft = 3; save();

    shell(
      '<div class="fg-hero">' +
        '<div class="medal">' + medal + "</div>" +
        '<div class="big">' + WK.ev.flag + ' Event result — <span class="hl">P' + evRank + "</span></div>" +
        '<p class="muted">' + esc(WK.ev.name) + " · endurance finish P" + endPos + "</p>" +
        '<div class="fg-scorebar">' +
          '<div class="s"><div class="v" id="evPts">0</div><div class="k">event points</div></div>' +
          '<div class="s"><div class="v">' + money(income - ops) + '</div><div class="k">net income</div></div>' +
          '<div class="s"><div class="v">' + Math.round(G.pts) + '</div><div class="k">season points</div></div>' +
        "</div>" +
      "</div>" +
      '<div class="fg-panel"><h4>Event scoreboard</h4><div class="table-scroll"><table class="fg-standings"><tbody>' +
        evOrder.slice(0, 6).map(function (o, i) { return '<tr class="' + (o.you ? "you" : "") + '"><td class="pos">' + (i + 1) + '</td><td><span class="fg-chip" style="background:' + o.color + '"></span>' + esc(o.name) + '</td><td class="pts">' + Math.round(o.p) + "</td></tr>"; }).join("") +
      "</tbody></table></div></div>" +
      '<div class="fg-actions">' +
        (G.round >= CALENDAR.length ? '<button class="btn btn-red btn-lg" id="evNext">🏆 Season finale →</button>' : '<button class="btn btn-red btn-lg" id="evNext">Back to HQ →</button>') +
        '<button class="btn btn-ghost" id="evStand">Championship</button>' +
      "</div>"
    );
    countUp($("evPts"), 0, youEventPts, 1100, function (x) { return Math.round(x); });
    $("evNext").addEventListener("click", function () { G.round >= CALENDAR.length ? screenSeasonEnd() : screenHQ(); });
    $("evStand").addEventListener("click", function () { screenStandings(function () { screenEventResult(endPos); }); });
  }

  /* ----- standings screen ----- */
  function screenStandings(back) {
    var full = standings();
    shell(
      '<div class="fg-h">🏆 <span class="hl">Championship</span> — Season ' + G.season + "</div>" +
      '<p class="fg-sub">After ' + Math.min(G.round, CALENDAR.length) + " of " + CALENDAR.length + " rounds.</p>" +
      '<div class="table-scroll"><table class="fg-standings"><thead><tr><th class="pos">P</th><th>Team</th><th class="pts">Points</th></tr></thead><tbody>' +
        full.map(function (t, i) { return '<tr class="' + (t.you ? "you" : "") + '"><td class="pos">' + (i + 1) + '</td><td><span class="fg-chip" style="background:' + t.color + '"></span>' + esc(t.name) + '</td><td class="pts">' + Math.round(t.pts) + "</td></tr>"; }).join("") +
      "</tbody></table></div>" +
      '<div class="fg-actions"><button class="btn btn-red" id="stBack">← Back</button></div>'
    );
    $("stBack").addEventListener("click", back);
  }

  /* ----- season end ----- */
  function screenSeasonEnd() {
    var full = standings();
    var pos = full.findIndex(function (t) { return t.you; }) + 1;
    var champ = pos === 1;
    var medal = pos === 1 ? "🏆" : pos === 2 ? "🥈" : pos === 3 ? "🥉" : "🏁";
    shell(
      '<div class="fg-hero">' +
        '<div class="medal">' + medal + "</div>" +
        '<div class="big">' + (champ ? '<span class="hl">CHAMPIONS!</span>' : "Season " + G.season + " — P" + pos) + "</div>" +
        '<p class="muted">' + (champ ? "You won the FS-X championship. Legendary season, boss." : "Final championship position: P" + pos + " of " + full.length + ". Time to develop and go again.") + "</p>" +
        '<div class="fg-scorebar">' +
          '<div class="s"><div class="v">' + Math.round(G.pts) + '</div><div class="k">season points</div></div>' +
          '<div class="s"><div class="v">P' + pos + '</div><div class="k">final position</div></div>' +
          '<div class="s"><div class="v">' + overall(G.car) + '</div><div class="k">car rating</div></div>' +
        "</div>" +
      "</div>" +
      '<div class="fg-panel"><h4>Final standings</h4><div class="table-scroll"><table class="fg-standings"><tbody>' +
        full.slice(0, 6).map(function (t, i) { return '<tr class="' + (t.you ? "you" : "") + '"><td class="pos">' + (i + 1) + '</td><td><span class="fg-chip" style="background:' + t.color + '"></span>' + esc(t.name) + '</td><td class="pts">' + Math.round(t.pts) + "</td></tr>"; }).join("") +
      "</tbody></table></div></div>" +
      '<div class="fg-actions">' +
        '<button class="btn btn-red btn-lg" id="seNext">➡️ Start Season ' + (G.season + 1) + "</button>" +
        '<a class="btn btn-gold" href="fs-lab.html">Live it for real with FS-X Lab</a>' +
        '<button class="btn btn-ghost" id="seReset">↺ New game</button>' +
      "</div>"
    );
    $("seNext").addEventListener("click", function () {
      G.season++; G.round = 0; G.pts = 0; G.developedThisRound = false; G.focusLeft = 3;
      G.ai.forEach(function (a) { a.pts = 0; CAR_KEYS.concat(["design", "business", "cost", "driver"]).forEach(function (k) { a[k] = clamp(a[k] + rnd(2, 6)); }); });
      save(); screenHQ();
    });
    $("seReset").addEventListener("click", function () { wipe(); screenIntro(); });
  }

  /* ======================================================================
     TRAILER / attract mode
     ==================================================================== */
  function trailerLoop() {
    G = newGame({ name: "FS-X UNIMORE", color: "red", difficulty: "pro", focus: "power" });
    WK = { ev: pick(CALENDAR), rain: Math.random() < 0.35, eventPts: {} };
    allTeams().forEach(function (t) { WK.eventPts[t.name] = 0; });
    var b = $("trailerBanner");
    var tyre = WK.rain ? "wet" : (Math.random() < 0.5 ? "soft" : "medium");
    if (b) b.textContent = WK.ev.flag + " " + WK.ev.name + " · " + (WK.rain ? "Wet" : "Dry") + " · " + tyre.toUpperCase() + " tyres";
    startRace(tyre, true);
  }
  function autoDrive() {
    var timer = setInterval(function () {
      if (!R) { clearInterval(timer); return; }
      if (R.phase === "race") {
        var c = R.energy < 18 ? "save" : (R.wear < 62 && R.energy > 32 ? "push" : "norm");
        playLap(c);
      } else if (R.phase === "end") { clearInterval(timer); setTimeout(trailerLoop, 4200); }
    }, 1500);
  }

  /* ------------------------------------------------------------- boot ----- */
  document.addEventListener("DOMContentLoaded", function () {
    el.root = document.getElementById("game");
    if (!el.root) return;
    if (window.FSX_TRAILER) { trailerLoop(); return; }
    var saved = load();
    if (saved && saved.v === 1) { G = saved; screenHQ(); }
    else screenIntro();
  });
})();
