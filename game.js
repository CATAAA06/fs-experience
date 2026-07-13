/* ==========================================================================
   FS ORIGIN — Formula Student simulator/management game (dashboard UI)
   Self-contained, no dependencies. Mounts into #game. Saves to localStorage.
   UI matches the FS ORIGIN mockup: sidebar + status bar + telemetry widgets.
   window.FSX_TRAILER = true -> autoplay attract loop (trailer.html).
   ========================================================================== */
(function () {
  "use strict";
  var SAVE_KEY = "fsx_origin_v1";

  /* ---------------------------------------------------------------- data -- */
  var CALENDAR = [
    { id: "ita", name: "Formula Student Italy", place: "Varano", flag: "🇮🇹", laps: 14, rainBias: 0.12 },
    { id: "aut", name: "Formula Student Austria", place: "Red Bull Ring", flag: "🇦🇹", laps: 14, rainBias: 0.30 },
    { id: "ger", name: "Formula Student Germany", place: "Hockenheim", flag: "🇩🇪", laps: 16, rainBias: 0.35 },
    { id: "gbr", name: "Formula Student UK", place: "Silverstone", flag: "🇬🇧", laps: 15, rainBias: 0.40 },
  ];
  var TRACKS = {
    ita: "M40,120 C40,70 120,55 200,70 C280,85 300,40 360,70 C420,100 400,150 330,150 C280,150 260,110 200,120 C130,132 120,175 70,165 C45,160 40,145 40,120 Z",
    aut: "M50,150 C50,80 130,70 180,95 C230,120 250,60 320,70 C390,80 400,150 340,160 C300,167 290,120 240,130 C180,142 150,185 100,175 C60,167 50,175 50,150 Z",
    ger: "M45,130 C45,60 140,55 210,75 C260,89 270,45 330,60 C395,76 405,140 350,155 C310,166 300,105 250,120 C200,135 190,170 120,168 C70,167 45,170 45,130 Z",
    gbr: "M40,110 C40,60 110,50 170,65 C230,80 240,120 300,110 C360,100 400,120 380,160 C365,190 300,180 270,155 C240,130 210,155 160,160 C100,167 55,160 42,135 C38,127 40,120 40,110 Z",
  };
  var STATCARDS = null;

  // upgradeable stats, grouped by the sidebar sections
  var STATDEF = {
    power:       { grp: "car",   name: "Power" },
    aero:        { grp: "car",   name: "Aero" },
    grip:        { grp: "car",   name: "Grip" },
    reliability: { grp: "car",   name: "Reliability" },
    efficiency:  { grp: "car",   name: "Efficiency" },
    design:      { grp: "staff", name: "Design" },
    business:    { grp: "staff", name: "Business" },
    cost:        { grp: "staff", name: "Cost" },
    driver:      { grp: "staff", name: "Driver" },
  };
  var PTS = { design: 150, cost: 100, business: 75, accel: 100, skidpad: 75, autocross: 125, endurance: 275, efficiency: 100 };

  var RIVAL_POOL = ["AMZ Racing", "Rennteam Stuttgart", "TU Delft R.T.", "KA-RaceIng", "e-gnition", "Dynamics Graz", "Monash M.", "Oxford Brookes", "Bath Racing", "GreenTeam", "UPM Racing", "PoliTo"];
  var RIVAL_COLORS = ["#4aa3ff", "#f2c94c", "#35c46f", "#b06ef2", "#ff8a3d", "#e05a9a", "#39d4c8", "#c0c6cf", "#f25a5a"];
  var COLORS = [{ id: "red", hex: "#ff1e2d" }, { id: "gold", hex: "#f2c94c" }, { id: "cyan", hex: "#39d4c8" }, { id: "green", hex: "#35c46f" }, { id: "purple", hex: "#b06ef2" }];

  var NAV = [
    ["overview", "Overview"], ["design", "Design"], ["aero", "Aero"], ["suspension", "Suspension"],
    ["powertrain", "Powertrain"], ["telemetry", "Telemetry"], ["team", "Team"], ["competition", "Competition"], ["settings", "Settings"],
  ];
  var ICONS = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    design: '<path d="M4 20l4-1 9-9-3-3-9 9-1 4z"/><path d="M14 6l3 3"/>',
    aero: '<path d="M3 15c5-8 13-9 18-9-1 6-5 11-13 12"/><path d="M3 15l6 2"/>',
    suspension: '<path d="M6 3v3l-2 2 2 2-2 2 2 2-2 2 2 2v3"/><circle cx="17" cy="12" r="4"/>',
    powertrain: '<path d="M12 2v6"/><circle cx="12" cy="14" r="6"/><path d="M12 11v3l2 2"/>',
    telemetry: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
    team: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0112 0"/><path d="M16 6a3 3 0 010 6"/><path d="M18 20a5 5 0 00-3-4.5"/>',
    competition: '<path d="M7 4h10v4a5 5 0 01-10 0z"/><path d="M9 14v3h6v-3"/><path d="M8 20h8"/><path d="M17 5h3v2a3 3 0 01-3 3"/><path d="M7 5H4v2a3 3 0 003 3"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  };

  var FLAVOR = [
    { t: "Title sponsor offer", d: "A local firm offers a deal.", o: [["Accept (+€45,000)", function (G) { G.budget += 45000; }], ["Decline (+5 Business)", function (G) { G.staff.business = clamp(G.staff.business + 5); }]] },
    { t: "Star student joins", d: "A talented driver wants in.", o: [["Sign (+8 Driver)", function (G) { G.staff.driver = clamp(G.staff.driver + 8); }], ["Focus engineers (+5 Design)", function (G) { G.staff.design = clamp(G.staff.design + 5); }]] },
    { t: "Supplier recall", d: "A batch of parts is faulty.", o: [["Rush a fix (−€25,000)", function (G) { G.budget -= 25000; }], ["Run them (−6 Reliability)", function (G) { G.car.reliability = clamp(G.car.reliability - 6); }]] },
    { t: "University grant", d: "The university backs you.", o: [["Grant (+€35,000)", function (G) { G.budget += 35000; }], ["Wind-tunnel slot (+6 Aero)", function (G) { G.car.aero = clamp(G.car.aero + 6); }]] },
  ];

  /* ------------------------------------------------------------- helpers -- */
  var G = null, el = {}, flow = null, R = null, lockNav = false;
  function clamp(v, lo, hi) { lo = lo == null ? 0 : lo; hi = hi == null ? 100 : hi; return Math.max(lo, Math.min(hi, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function rint(a, b) { return Math.floor(rnd(a, b + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function money(v) { return "€" + Math.round(v).toLocaleString("en-GB"); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function h(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
  function $(id) { return document.getElementById(id); }
  function fmtLap(t) { if (t == null) return "—:——.———"; var m = Math.floor(t / 60), s = t - m * 60; return m + ":" + (s < 10 ? "0" : "") + s.toFixed(3); }
  function colorHex(id) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].id === id) return COLORS[i].hex; return "#ff1e2d"; }
  function overall(c) { return Math.round((c.power + c.aero + c.grip + c.reliability + c.efficiency) / 5); }
  function weightKg() { return Math.max(199, 233 - (overall(G.car) - 46) * 0.55); }
  function powerKW() { return Math.round(60 + G.car.power * 0.30); }

  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) {} }
  function load() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } }
  function wipe() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  function countUp(node, from, to, dur, fmt) {
    var start = Date.now(); fmt = fmt || function (x) { return Math.round(x); };
    node.textContent = fmt(from);
    var iv = setInterval(function () { var f = Math.min(1, (Date.now() - start) / dur), e = 1 - Math.pow(1 - f, 3); node.textContent = fmt(from + (to - from) * e); if (f >= 1) { clearInterval(iv); node.textContent = fmt(to); } }, 40);
  }

  /* -------------------------------------------------------- new game ------ */
  function newGame(o) {
    var mean = o.difficulty === "rookie" ? 48 : o.difficulty === "legend" ? 65 : 55;
    var bud = o.difficulty === "rookie" ? 180000 : o.difficulty === "legend" ? 120000 : 150000;
    var base = 52;
    var car = { power: base, aero: base, grip: base, reliability: base, efficiency: base };
    var staff = { design: base, business: base, cost: base, driver: base };
    if (car[o.focus] != null) car[o.focus] = clamp(car[o.focus] + 12); else if (staff[o.focus] != null) staff[o.focus] = clamp(staff[o.focus] + 12);
    var names = RIVAL_POOL.slice(), ai = [];
    for (var i = 0; i < 9; i++) {
      var n = names.splice(rint(0, names.length - 1), 1)[0], m = mean + rnd(-8, 9);
      ai.push({ name: n, color: RIVAL_COLORS[i % RIVAL_COLORS.length], pts: 0,
        power: clamp(m + rnd(-9, 9)), aero: clamp(m + rnd(-9, 9)), grip: clamp(m + rnd(-9, 9)), reliability: clamp(m + rnd(-9, 9)), efficiency: clamp(m + rnd(-9, 9)),
        design: clamp(m + rnd(-10, 10)), business: clamp(m + rnd(-10, 10)), cost: clamp(m + rnd(-10, 10)), driver: clamp(m + rnd(-10, 10)) });
    }
    return { v: 1, team: { name: o.name || "FS-X Racing", color: o.color || "red" }, difficulty: o.difficulty,
      season: 1, round: 0, budget: bud, pts: 0, car: car, staff: staff,
      setup: { wf: -2.5, wr: 1.8, tp: 1.35, cf: -2.0, cr: -1.5, toe: 0.05 },
      ai: ai, focusLeft: 3, developedThisRound: false, bestLap: null, nav: "overview" };
  }

  /* ------------------------------------------------- standings & scoring - */
  function meStats() { var c = G.car, s = G.staff; return { power: c.power, aero: c.aero, grip: c.grip, reliability: c.reliability, efficiency: c.efficiency, design: s.design, business: s.business, cost: s.cost, driver: s.driver }; }
  function allTeams() {
    var list = [{ name: G.team.name, color: colorHex(G.team.color), pts: G.pts, you: true, s: meStats() }];
    G.ai.forEach(function (a) { list.push({ name: a.name, color: a.color, pts: a.pts, you: false, s: a, ref: a }); });
    return list;
  }
  function standings() { return allTeams().sort(function (a, b) { return b.pts - a.pts; }); }
  function myPos() { var st = standings(); for (var i = 0; i < st.length; i++) if (st[i].you) return i + 1; return 1; }

  function setupBonus() {
    // reward setup near optimal ranges (light engineering layer), 0..6
    var s = G.setup, sc = 0;
    sc += 1 - Math.min(1, Math.abs(s.wf + 2.5) / 3);   // wing front ~ -2.5
    sc += 1 - Math.min(1, Math.abs(s.wr - 1.8) / 3);   // wing rear ~ +1.8
    sc += 1 - Math.min(1, Math.abs(s.tp - 1.35) / 0.4);// tyre pressure ~1.35
    sc += 1 - Math.min(1, Math.abs(s.cf + 2.0) / 1.5); // camber front ~ -2.0
    sc += 1 - Math.min(1, Math.abs(s.cr + 1.5) / 1.5); // camber rear ~ -1.5
    sc += 1 - Math.min(1, Math.abs(s.toe - 0.05) / 0.2);
    return (sc / 6) * 6;
  }
  function setupScore() { return Math.round((setupBonus() / 6) * 100); }

  function quality(s, ev, isMe) {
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
    if (isMe) q += setupBonus();
    return clamp(q + rnd(-5, 5));
  }
  function scoreField(qmap, max) {
    var vals = qmap.map(function (o) { return o.q; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    return qmap.map(function (o) { var n = hi === lo ? 0.6 : (o.q - lo) / (hi - lo); return { team: o.team, q: o.q, pts: max * (0.15 + 0.85 * n) }; });
  }
  function timeFor(ev, q) { var n = clamp(q) / 100; if (ev === "accel") return (4.75 - 1.05 * n).toFixed(2); if (ev === "skidpad") return (5.35 - 0.75 * n).toFixed(2); if (ev === "autocross") return (58 - 10 * n).toFixed(2); return 0; }

  /* ====================================================================== */
  /* SHELL                                                                   */
  /* ====================================================================== */
  function render() {
    if (!G) return;
    var nav = NAV.map(function (p) {
      return '<button data-nav="' + p[0] + '" class="' + (p[0] === G.nav ? "on" : "") + '"' + (lockNav ? " disabled" : "") + '>' +
        '<svg viewBox="0 0 24 24">' + ICONS[p[0]] + "</svg>" + p[1] + "</button>";
    }).join("");
    var status =
      '<div class="fo-status">' +
        scard("Car status", '<span class="grn">READY</span> <span class="fo-tick">✓</span>', "") +
        scard("Weight", weightKg().toFixed(1) + ' <small>kg</small>', "") +
        scard("Power", powerKW() + ' <small>kW</small>', "") +
        scard("Lap time", fmtLap(G.bestLap) + (G.bestLap ? ' <small style="color:var(--r)">BEST</small>' : ""), "") +
      "</div>";
    el.root.innerHTML =
      '<div class="fo-app">' +
        '<aside class="fo-side"><div class="fo-logo">FS <span class="o">ORIGIN</span></div><nav class="fo-nav">' + nav + "</nav>" +
        '<div class="fo-side-foot">S' + G.season + " · R" + Math.min(G.round + 1, CALENDAR.length) + "/" + CALENDAR.length + " · P" + myPos() + "<br>" + money(G.budget) + "</div></aside>" +
        '<main class="fo-main">' + status + '<div id="foSection"></div></main>' +
      "</div>";
    el.root.querySelectorAll(".fo-nav button").forEach(function (b) {
      b.addEventListener("click", function () { if (lockNav) return; G.nav = b.getAttribute("data-nav"); save(); render(); });
    });
    drawSection();
  }
  function scard(k, v, cls) { return '<div class="fo-scard"><div class="k">' + k + '</div><div class="v ' + (cls || "") + '">' + v + "</div></div>"; }

  function drawSection() {
    var host = $("foSection");
    if (flow) return drawFlow(host);
    switch (G.nav) {
      case "overview": return secOverview(host);
      case "design": return secUpgrade(host, "design", "Design", "Engineering design & car concept. Improves the static Design event and overall car quality.");
      case "aero": return secAero(host);
      case "suspension": return secSuspension(host);
      case "powertrain": return secPowertrain(host);
      case "telemetry": return secTelemetry(host);
      case "team": return secTeam(host);
      case "competition": return secCompetition(host);
      case "settings": return secSettings(host);
    }
  }

  /* ---------------- widgets ---------------- */
  function perfChart() {
    var W = 360, H = 150, pad = 18, n = 46, seed = (G.round * 7 + overall(G.car));
    function line(base, amp, freq, ph) { var pts = []; for (var i = 0; i < n; i++) { var x = pad + (W - pad * 1.4) * i / (n - 1); var v = base + amp * Math.sin(i * freq + ph) + amp * 0.4 * Math.sin(i * freq * 2.3 + seed); var y = H - pad - (H - pad * 1.6) * clamp(v, 0, 100) / 100; pts.push(x.toFixed(1) + "," + y.toFixed(1)); } return pts.join(" "); }
    var grid = ""; for (var g = 0; g <= 4; g++) { var y = pad * 0.6 + (H - pad * 1.6) * g / 4; grid += '<line class="fo-grid-l" x1="' + pad + '" y1="' + y.toFixed(1) + '" x2="' + (W - pad * 0.4) + '" y2="' + y.toFixed(1) + '"/>'; }
    var xl = ["0", "58", "116", "174", "232", "290", "348", "406"], xax = "";
    xl.forEach(function (t, i) { xax += '<text class="fo-axis" x="' + (pad + (W - pad * 1.4) * i / (xl.length - 1)).toFixed(0) + '" y="' + (H - 4) + '" text-anchor="middle">' + t + "</text>"; });
    return '<div class="fo-panel fo-chart"><h4>Performance</h4>' +
      '<div class="fo-legend"><span><i style="background:var(--r)"></i>Speed</span><span><i style="background:#c0c6cf"></i>Brake</span><span><i style="background:var(--amb)"></i>Throttle</span></div>' +
      '<svg viewBox="0 0 ' + W + " " + H + '">' + grid +
      '<polyline fill="none" stroke="var(--r)" stroke-width="2" points="' + line(55, 32, 0.5, 0) + '"/>' +
      '<polyline fill="none" stroke="#c0c6cf" stroke-width="1.3" points="' + line(35, 22, 0.8, 2) + '"/>' +
      '<polyline fill="none" stroke="var(--amb)" stroke-width="1.3" points="' + line(60, 28, 0.42, 1) + '"/>' +
      xax + "</svg></div>";
  }
  function aeroBalance() {
    var s = G.setup;
    function pos(v) { return clamp((v + 6) / 12 * 100, 4, 96); }
    return '<div class="fo-panel fo-aero"><h4>Aero balance</h4>' +
      '<svg class="fo-carsil" viewBox="0 0 120 46"><path d="M8 30 h20 l6-10 h44 l10 10 h20" fill="none" stroke="#3a3a44" stroke-width="2"/><rect x="6" y="28" width="10" height="6" rx="2" fill="#2a2a30"/><rect x="104" y="28" width="10" height="6" rx="2" fill="#2a2a30"/></svg>' +
      '<div class="lab"><span>Front</span><b>' + s.wf.toFixed(1) + '</b></div><div class="fo-abar"><i style="left:' + pos(s.wf) + '%"></i></div>' +
      '<div class="lab"><span>Rear</span><b>+' + s.wr.toFixed(1) + '</b></div><div class="fo-abar"><i style="left:' + pos(s.wr) + '%"></i></div></div>';
  }
  function tyreTemps() {
    var base = 78 + (G.setup.tp - 1.35) * 20 + (100 - G.car.grip) * 0.05;
    function T(off) { var t = Math.round(base + off + rnd(-2, 2)); var cls = t < 80 ? "cool" : t < 88 ? "ok" : "hot"; return { t: t, cls: cls }; }
    var fl = T(4), fr = T(0), rl = T(7), rr = T(2);
    function cell(o, p) { return '<div class="fo-tyre ' + o.cls + '"><div class="t">' + o.t + '°</div><div class="p">' + p + "</div></div>"; }
    return '<div class="fo-panel"><h4>Tyre temperature</h4><div class="fo-tyres">' +
      cell(fl, "FL") + '<svg class="fo-tyrecar" viewBox="0 0 30 46"><rect x="10" y="4" width="10" height="38" rx="3" fill="none" stroke="#3a3a44" stroke-width="2"/><rect x="3" y="6" width="6" height="10" rx="2" fill="#2a2a30"/><rect x="21" y="6" width="6" height="10" rx="2" fill="#2a2a30"/><rect x="3" y="30" width="6" height="10" rx="2" fill="#2a2a30"/><rect x="21" y="30" width="6" height="10" rx="2" fill="#2a2a30"/></svg>' + cell(fr, "FR") +
      cell(rl, "RL") + "<div></div>" + cell(rr, "RR") + "</div></div>";
  }
  function trackMap(withDots) {
    var ev = CALENDAR[Math.min(G.round, CALENDAR.length - 1)];
    return '<div class="fo-panel fo-track"><h4>Track map</h4>' +
      '<svg viewBox="0 0 420 210" id="foTrackSvg"><path class="tk" d="' + TRACKS[ev.id] + '"/><path id="foTrackPath" class="tk2" d="' + TRACKS[ev.id] + '"/>' + (withDots ? '<g id="foDots"></g>' : "") + "</svg>" +
      '<div class="nm">' + ev.place.toUpperCase() + "</div></div>";
  }

  /* ---------------- OVERVIEW ---------------- */
  function secOverview(host) {
    var ev = CALENDAR[Math.min(G.round, CALENDAR.length - 1)];
    var done = G.round >= CALENDAR.length;
    host.innerHTML =
      '<div class="fo-secttl"><h3>Garage <span class="hl">overview</span></h3><span class="sub">' + esc(G.team.name) + ' · setup ' + setupScore() + '% · ' + (done ? "season complete" : "next: " + ev.flag + " " + ev.name) + "</span></div>" +
      '<div class="fo-row fo-2" style="margin-top:0.2rem">' +
        '<div class="fo-panel fo-car"><img src="assets/car-dark.png" alt="FS-X car in the garage"><span class="no">#37</span><span class="tag">' + esc(G.team.name) + "</span></div>" +
        perfChart() +
      "</div>" +
      '<div class="fo-row fo-3">' + aeroBalance() + tyreTemps() + trackMap(false) + "</div>" +
      '<div class="fo-btnrow" style="margin-top:0.2rem">' +
        (done ? '<button class="fo-btn red" id="ovSeason">🏆 Season finale</button>'
              : '<button class="fo-btn red" id="ovGo">▶ Enter competition weekend</button>') +
        '<button class="fo-btn ghost" id="ovDev">🔧 Develop the car</button>' +
      "</div>";
    if ($("ovGo")) $("ovGo").addEventListener("click", function () { G.nav = "competition"; save(); render(); });
    if ($("ovSeason")) $("ovSeason").addEventListener("click", function () { flow = { step: "seasonEnd" }; render(); });
    $("ovDev").addEventListener("click", function () { G.nav = "design"; save(); render(); });
  }

  /* ---------------- upgrade sections ---------------- */
  function upgradeCard(key) {
    var d = STATDEF[key], cur = G[d.grp][key];
    var cost = Math.round((7000 + cur * 380) / 500) * 500, gain = Math.max(2, Math.round(6 * (1 - cur / 118)));
    var can = G.focusLeft > 0 && G.budget >= cost && cur < 100;
    return '<div class="fo-ustat"><div class="l"><span>' + d.name + '</span><span class="val">' + Math.round(cur) + '/100</span></div><div class="fo-utrack"><div class="fo-ufill" style="width:' + clamp(cur) + '%"></div></div>' +
      '<div class="fo-btnrow" style="margin-top:0.4rem"><button class="fo-btn ' + (can ? "gold" : "ghost") + '" data-up="' + key + '"' + (can ? "" : " disabled") + '>' + (cur >= 100 ? "Maxed" : "Upgrade +" + gain + " · " + money(cost)) + "</button></div></div>";
  }
  function wireUpgrades(host) {
    host.querySelectorAll("[data-up]").forEach(function (b) {
      b.addEventListener("click", function () {
        var key = b.getAttribute("data-up"), d = STATDEF[key], cur = G[d.grp][key];
        var cost = Math.round((7000 + cur * 380) / 500) * 500, gain = Math.max(2, Math.round(6 * (1 - cur / 118)));
        if (G.focusLeft <= 0 || G.budget < cost || cur >= 100) return;
        G[d.grp][key] = clamp(cur + gain); G.budget -= cost; G.focusLeft--; G.developedThisRound = true; save(); render();
      });
    });
  }
  function devHeader() { return '<span class="sub">Focus left: ' + '●'.repeat(G.focusLeft) + '○'.repeat(3 - G.focusLeft) + ' · ' + money(G.budget) + "</span>"; }

  function secUpgrade(host, key, title, blurb) {
    host.innerHTML = '<div class="fo-secttl"><h3>' + title + ' <span class="hl">dept.</span></h3>' + devHeader() + "</div>" +
      '<p class="sub" style="margin:0.2rem 0 0.7rem">' + blurb + "</p>" +
      '<div class="fo-panel">' + upgradeCard(key) + (key === "design" ? upgradeCard("business") + upgradeCard("cost") : "") + "</div>";
    wireUpgrades(host);
  }

  function setupStepper(label, field, step, unit, dec) {
    var v = G.setup[field];
    return '<div class="fo-set"><span class="nm">' + label + '</span><button data-set="' + field + '" data-d="' + (-step) + '">−</button>' +
      '<span class="val">' + (v > 0 && field !== "tp" ? "+" : "") + v.toFixed(dec) + (unit ? " " + unit : "") + "</span>" +
      '<button data-set="' + field + '" data-d="' + step + '">+</button></div>';
  }
  function wireSetup(host) {
    host.querySelectorAll("[data-set]").forEach(function (b) {
      b.addEventListener("click", function () {
        var f = b.getAttribute("data-set"), d = parseFloat(b.getAttribute("data-d"));
        G.setup[f] = Math.round((G.setup[f] + d) * 100) / 100; save(); render();
      });
    });
  }
  function secAero(host) {
    host.innerHTML = '<div class="fo-secttl"><h3>Aero <span class="hl">setup</span></h3>' + devHeader() + "</div>" +
      '<div class="fo-row fo-2" style="margin-top:0.4rem">' +
        '<div class="fo-panel"><h4>Wing setup</h4><div class="fo-setup">' + setupStepper("Wing front", "wf", 0.5, "", 1) + setupStepper("Wing rear", "wr", 0.5, "", 1) + '</div><p class="sub" style="margin-top:0.6rem">Balance the wings — the closer to the optimal window, the higher your setup score (bonus in every event). Current: <b style="color:var(--r)">' + setupScore() + '%</b>.</p></div>' +
        aeroBalance() +
      "</div>" +
      '<div class="fo-panel" style="margin-top:0.8rem"><h4>Aero development</h4>' + upgradeCard("aero") + "</div>";
    wireSetup(host); wireUpgrades(host);
  }
  function secSuspension(host) {
    host.innerHTML = '<div class="fo-secttl"><h3>Suspension <span class="hl">setup</span></h3>' + devHeader() + "</div>" +
      '<div class="fo-row fo-2" style="margin-top:0.4rem">' +
        '<div class="fo-panel"><h4>Car setup</h4><div class="fo-setup">' + setupStepper("Tyre pressure", "tp", 0.05, "bar", 2) + setupStepper("Camber front", "cf", 0.5, "", 1) + setupStepper("Camber rear", "cr", 0.5, "", 1) + setupStepper("Toe", "toe", 0.05, "", 2) + '</div><p class="sub" style="margin-top:0.6rem">Dial in mechanical grip. Setup score: <b style="color:var(--r)">' + setupScore() + '%</b>.</p></div>' +
        tyreTemps() +
      "</div>" +
      '<div class="fo-panel" style="margin-top:0.8rem"><h4>Chassis & grip development</h4>' + upgradeCard("grip") + "</div>";
    wireSetup(host); wireUpgrades(host);
  }
  function secPowertrain(host) {
    host.innerHTML = '<div class="fo-secttl"><h3>Powertrain <span class="hl">& reliability</span></h3>' + devHeader() + "</div>" +
      '<p class="sub" style="margin:0.2rem 0 0.7rem">E-85 bio-fuel powertrain — optimise power, efficiency and reliability. Powertrain drives acceleration & top speed; reliability & efficiency win the endurance.</p>' +
      '<div class="fo-panel">' + upgradeCard("power") + upgradeCard("efficiency") + upgradeCard("reliability") + "</div>";
    wireUpgrades(host);
  }

  /* ---------------- telemetry ---------------- */
  function secTelemetry(host) {
    host.innerHTML = '<div class="fo-secttl"><h3>Live <span class="hl">telemetry</span></h3><span class="sub">Best lap ' + fmtLap(G.bestLap) + ' · driver ' + Math.round(G.staff.driver) + "</span></div>" +
      '<div class="fo-row fo-2" style="margin-top:0.4rem">' + perfChart() + trackMap(false) + "</div>" +
      '<div class="fo-panel" style="margin-top:0.8rem"><h4>Car readout</h4><div class="fo-row fo-3">' +
        '<div>' + miniStat("Power", powerKW() + " kW") + miniStat("Weight", weightKg().toFixed(1) + " kg") + "</div>" +
        '<div>' + miniStat("Top speed", "130 km/h") + miniStat("Fuel", "E-85") + "</div>" +
        '<div>' + miniStat("Setup score", setupScore() + "%") + miniStat("Car rating", overall(G.car) + "/100") + "</div>" +
      "</div></div>";
  }
  function miniStat(k, v) { return '<div class="fo-set" style="grid-template-columns:1fr auto"><span class="nm">' + k + '</span><span class="val">' + v + "</span></div>"; }

  /* ---------------- team / standings ---------------- */
  function secTeam(host) {
    var st = standings();
    host.innerHTML = '<div class="fo-secttl"><h3>Team <span class="hl">& championship</span></h3><span class="sub">Season ' + G.season + ' · budget ' + money(G.budget) + "</span></div>" +
      '<div class="fo-row fo-2" style="margin-top:0.4rem">' +
        '<div class="fo-panel"><h4>Championship standings</h4><div class="fo-scroll"><table class="fo-tbl"><thead><tr><th class="pos">P</th><th>Team</th><th class="num">Pts</th></tr></thead><tbody>' +
          st.map(function (t, i) { return '<tr class="' + (t.you ? "you" : "") + '"><td class="pos">' + (i + 1) + '</td><td><span class="fo-chip" style="background:' + t.color + '"></span>' + esc(t.name) + '</td><td class="num">' + Math.round(t.pts) + "</td></tr>"; }).join("") +
        "</tbody></table></div></div>" +
        '<div class="fo-panel"><h4>Team roster</h4>' +
          miniStat("Design", Math.round(G.staff.design) + "/100") + miniStat("Business", Math.round(G.staff.business) + "/100") + miniStat("Cost mgmt.", Math.round(G.staff.cost) + "/100") + miniStat("Driver", Math.round(G.staff.driver) + "/100") +
          '<div class="fo-btnrow" style="margin-top:0.7rem"><button class="fo-btn ghost" data-up="business">Train business</button><button class="fo-btn ghost" data-up="driver">Train driver</button></div>' +
          '<p class="sub" style="margin-top:0.5rem">' + devHeader() + "</p>" +
        "</div>" +
      "</div>";
    wireUpgrades(host);
  }

  /* ---------------- settings ---------------- */
  function secSettings(host) {
    host.innerHTML = '<div class="fo-secttl"><h3><span class="hl">Settings</span></h3></div>' +
      '<div class="fo-panel" style="margin-top:0.4rem">' +
        miniStat("Team", esc(G.team.name)) + miniStat("Difficulty", G.difficulty) + miniStat("Season", "S" + G.season) + miniStat("Progress saved", "auto (this browser)") +
        '<div class="fo-btnrow" style="margin-top:0.9rem"><button class="fo-btn red" id="setNew">↺ New game</button></div>' +
      "</div>";
    $("setNew").addEventListener("click", function () { if (confirm("Start a new game? Progress will be lost.")) { wipe(); G = null; screenIntro(); } });
  }

  /* ---------------- competition hub ---------------- */
  function secCompetition(host) {
    if (G.round >= CALENDAR.length) { host.innerHTML = '<div class="fo-secttl"><h3><span class="hl">Season complete</span></h3></div><div class="fo-panel" style="margin-top:0.4rem"><p class="sub">All rounds done. Head to the season finale.</p><div class="fo-btnrow"><button class="fo-btn red" id="cSeason">🏆 Season finale</button></div></div>'; $("cSeason").addEventListener("click", function () { flow = { step: "seasonEnd" }; render(); }); return; }
    var ev = CALENDAR[G.round], st = standings().slice(0, 5);
    host.innerHTML = '<div class="fo-secttl"><h3>Competition <span class="hl">weekend</span></h3><span class="sub">Round ' + (G.round + 1) + " of " + CALENDAR.length + "</span></div>" +
      '<div class="fo-row fo-2" style="margin-top:0.4rem">' +
        '<div class="fo-panel"><h4>' + ev.flag + " " + esc(ev.name) + '</h4><p class="sub">' + esc(ev.place) + " · " + ev.laps + '-lap endurance</p>' +
          '<p class="sub" style="margin-top:0.5rem">3 static events (Design 150 · Cost 100 · Business 75) + 5 dynamic events (Accel · Skidpad · Autocross · Endurance 275 · Efficiency). Set the car up, then race.</p>' +
          '<div class="fo-btnrow" style="margin-top:0.8rem"><button class="fo-btn red" id="cGo">▶ Start the weekend</button><button class="fo-btn ghost" id="cSetup">Car setup</button></div></div>' +
        trackMap(false) +
      "</div>" +
      '<div class="fo-panel" style="margin-top:0.8rem"><h4>Championship — top 5</h4><div class="fo-scroll"><table class="fo-tbl"><tbody>' +
        st.map(function (t) { var p = standings().indexOf(t) + 1; return '<tr class="' + (t.you ? "you" : "") + '"><td class="pos">' + p + '</td><td><span class="fo-chip" style="background:' + t.color + '"></span>' + esc(t.name) + '</td><td class="num">' + Math.round(t.pts) + "</td></tr>"; }).join("") +
      "</tbody></table></div></div>";
    $("cGo").addEventListener("click", function () { maybeFlavor(startWeekend); });
    $("cSetup").addEventListener("click", function () { G.nav = "aero"; save(); render(); });
  }

  /* ---------------- flavor ---------------- */
  function maybeFlavor(next) {
    if (G.round === 0 || Math.random() > 0.5) return next();
    var e = pick(FLAVOR);
    flow = { step: "flavor", e: e, next: next }; render();
  }

  /* ====================================================================== */
  /* COMPETITION FLOW                                                         */
  /* ====================================================================== */
  var WK = null;
  function startWeekend() {
    var ev = CALENDAR[G.round];
    WK = { ev: ev, rain: Math.random() < ev.rainBias, eventPts: {} };
    allTeams().forEach(function (t) { WK.eventPts[t.name] = 0; });
    flow = { step: "static" }; lockNav = true; render();
  }
  function drawFlow(host) {
    if (flow.step === "flavor") return flowFlavor(host);
    if (flow.step === "static") return flowStatic(host);
    if (flow.step === "dynamic") return flowDynamic(host);
    if (flow.step === "endSetup") return flowEndSetup(host);
    if (flow.step === "race") return; // race renders itself
    if (flow.step === "result") return flowResult(host);
    if (flow.step === "seasonEnd") return flowSeasonEnd(host);
  }
  function weatherChip() { return WK.rain ? '🌧️ Wet' : '☀️ Dry'; }

  function flowFlavor(host) {
    var e = flow.e;
    host.innerHTML = '<div class="fo-secttl"><h3>📰 <span class="hl">Team news</span></h3></div><div class="fo-panel" style="margin-top:0.4rem"><h4>' + esc(e.t) + '</h4><p class="sub">' + esc(e.d) + '</p><div class="fo-btnrow" style="margin-top:0.8rem" id="flOpts"></div></div>';
    e.o.forEach(function (opt) { var b = h('<button class="fo-btn ghost">' + opt[0] + "</button>"); b.addEventListener("click", function () { opt[1](G); save(); var nx = flow.next; flow = null; render(); nx(); }); $("flOpts").appendChild(b); });
  }

  function resolveEvent(ev) { var q = allTeams().map(function (t) { return { team: t, q: quality(t.s, ev, t.you) }; }); var sc = scoreField(q, PTS[ev]); sc.forEach(function (o) { WK.eventPts[o.team.name] += o.pts; }); return sc; }

  function flowStatic(host) {
    var evs = ["design", "cost", "business"], title = { design: ["📐", "Engineering Design"], cost: ["🧾", "Cost & Manufacturing"], business: ["📊", "Business Plan"] };
    var res = evs.map(function (e) { return { e: e, sc: resolveEvent(e) }; }); save();
    host.innerHTML = '<div class="fo-secttl"><h3>' + WK.ev.flag + ' Static <span class="hl">events</span></h3><span class="sub">' + esc(WK.ev.name) + '</span></div><div id="foList" style="margin-top:0.5rem"></div><div class="fo-btnrow"><button class="fo-btn red" id="foNext" style="display:none">Continue to dynamic events →</button></div>';
    revealList(res, title, false, function () { flow.step = "dynamic"; render(); });
  }
  function flowDynamic(host) {
    var evs = ["accel", "skidpad", "autocross"], title = { accel: ["⚡", "Acceleration", "s"], skidpad: ["🔄", "Skidpad", "s"], autocross: ["🏎️", "Autocross", "s"] };
    var res = evs.map(function (e) { return { e: e, sc: resolveEvent(e) }; }); save();
    host.innerHTML = '<div class="fo-secttl"><h3>' + weatherChip() + ' Dynamic <span class="hl">events</span></h3><span class="sub">Car & driver performance</span></div><div id="foList" style="margin-top:0.5rem"></div><div class="fo-btnrow"><button class="fo-btn red" id="foNext" style="display:none">🏁 Set up the Endurance →</button></div>';
    revealList(res, title, true, function () { flow.step = "endSetup"; render(); });
  }
  function revealList(res, title, showTime, done) {
    var list = $("foList");
    res.forEach(function (r, i) {
      var mine = r.sc.filter(function (o) { return o.team.you; })[0];
      var rank = r.sc.slice().sort(function (a, b) { return b.pts - a.pts; }).findIndex(function (o) { return o.team.you; }) + 1;
      setTimeout(function () {
        var d = showTime ? (timeFor(r.e, mine.q) + " " + title[r.e][2] + " · P" + rank) : ("Rank P" + rank + " of " + r.sc.length);
        var row = h('<div class="fo-res you fo-reveal"><span class="ic">' + title[r.e][0] + '</span><div class="who"><div class="t">' + title[r.e][1] + '</div><div class="d">' + d + '</div></div><div style="text-align:right"><div class="big" id="foN' + i + '">0</div><div class="cap">/ ' + PTS[r.e] + ' pts</div></div></div>');
        list.appendChild(row); countUp($("foN" + i), 0, mine.pts, 850);
        if (i === res.length - 1) $("foNext").style.display = "";
      }, 400 + i * 780);
    });
    $("foNext").addEventListener("click", done);
  }

  function flowEndSetup(host) {
    var sel = { tyre: null };
    var opts = WK.rain ? [["wet", "Wet", "Best grip in the rain."], ["medium", "Medium", "Risky in the wet."]] : [["soft", "Soft", "−0.9s/lap, wears fast."], ["medium", "Medium", "Balanced, lasts the race."]];
    host.innerHTML = '<div class="fo-secttl"><h3>🏁 <span class="hl">Endurance</span> — ' + WK.ev.laps + ' laps</h3><span class="sub">' + weatherChip() + ' · 275 pts · driver change lap ' + Math.round(WK.ev.laps / 2) + '</span></div>' +
      '<p class="sub" style="margin:0.4rem 0">Pick your tyres, then drive the race lap by lap. Setup score <b style="color:var(--r)">' + setupScore() + '%</b> is in play.</p>' +
      '<div class="fo-row fo-3" id="foTyre"></div><div class="fo-btnrow" style="margin-top:0.6rem"><button class="fo-btn red" id="foLights" disabled>▶ Lights out</button></div>';
    var row = $("foTyre");
    opts.forEach(function (o) { var c = h('<div class="fo-panel" style="cursor:pointer"><h4>🛞 ' + o[1] + ' tyres</h4><p class="sub">' + o[2] + "</p></div>"); c.addEventListener("click", function () { sel.tyre = o[0]; row.querySelectorAll(".fo-panel").forEach(function (x) { x.style.boxShadow = ""; x.style.borderColor = ""; }); c.style.boxShadow = "0 0 0 1px var(--r)"; c.style.borderColor = "var(--r)"; $("foLights").disabled = false; }); row.appendChild(c); });
    $("foLights").addEventListener("click", function () { if (sel.tyre) startRace(sel.tyre, false); });
  }

  /* ---------------- endurance race ---------------- */
  function basePace(s, isMe) { return 92 - 0.26 * quality(s, "endurance", isMe); }
  function startRace(tyre, autoplay) {
    var teams = allTeams();
    R = { laps: WK.ev.laps, changeLap: Math.round(WK.ev.laps / 2), lap: 0, tyre: tyre, autoplay: !!autoplay, wear: 0, energy: 100, youTotal: 0, phase: "race", log: [],
      rivals: teams.filter(function (t) { return !t.you; }).map(function (t) { return { name: t.name, color: t.color, base: basePace(t.s, false), total: 0, wear: 0 }; }) };
    R.youBase = basePace(meStats(), true);
    flow.step = "race"; renderRace();
    if (autoplay) autoDrive();
  }
  function tyreModel() { if (R.tyre === "soft") return { lap: -0.9, wear: 11 }; if (R.tyre === "wet") return { lap: WK.rain ? -0.6 : 1.2, wear: 7 }; return { lap: 0, wear: 6.5 }; }
  function renderRace() {
    var host = $("foSection"), ev = WK.ev;
    host.innerHTML =
      '<div class="fo-secttl"><h3>🏁 Endurance — lap <span id="foLap">0</span>/' + R.laps + '</h3><span class="sub" id="foMsg">' + weatherChip() + ' · choose your pace</span></div>' +
      '<div class="fo-row fo-2" style="margin-top:0.4rem">' +
        trackMap(true) +
        '<div class="fo-panel"><h4>Live telemetry</h4><div class="fo-hud">' +
          '<div><div class="fo-hbar-l"><span>🛞 Tyres</span><span id="foWear">100%</span></div><div class="fo-hbar"><div id="foWearB" style="width:100%;background:var(--grn)"></div></div></div>' +
          '<div><div class="fo-hbar-l"><span>🔋 Energy</span><span id="foEn">100%</span></div><div class="fo-hbar"><div id="foEnB" style="width:100%;background:var(--r)"></div></div></div>' +
        '</div>' + (R.autoplay ? "" : '<div class="fo-choices" style="margin-top:0.8rem"><button class="fo-btn gold" id="foPush">🔥 Push</button><button class="fo-btn red" id="foNorm">➡ Normal</button><button class="fo-btn ghost" id="foSave">🌱 Save</button></div>') + "</div>" +
      "</div>" +
      '<div class="fo-row fo-2" style="margin-top:0.8rem"><div class="fo-panel"><h4>Classification</h4><div class="fo-scroll"><table class="fo-tbl"><thead><tr><th class="pos">P</th><th>Team</th><th class="num">Gap</th></tr></thead><tbody id="foBoard"></tbody></table></div></div><div class="fo-panel"><h4>Race log</h4><div class="fo-log" id="foRlog"></div></div></div>';
    var dots = $("foDots");
    var you = document.createElementNS("http://www.w3.org/2000/svg", "circle"); you.setAttribute("r", "6"); you.setAttribute("class", "dot-you"); dots.appendChild(you); R.youDot = you;
    R.rivalDots = R.rivals.slice(0, 5).map(function (r) { var d = document.createElementNS("http://www.w3.org/2000/svg", "circle"); d.setAttribute("r", "4.5"); d.setAttribute("fill", r.color); dots.appendChild(d); return d; });
    R.path = $("foTrackPath"); R.pathLen = R.path.getTotalLength(); placeDots(0);
    if (!R.autoplay) { $("foPush").addEventListener("click", function () { playLap("push"); }); $("foNorm").addEventListener("click", function () { playLap("norm"); }); $("foSave").addEventListener("click", function () { playLap("save"); }); }
    updateBars(); updateBoard(); flushLog();
  }
  function pointAt(f) { f = ((f % 1) + 1) % 1; return R.path.getPointAtLength(f * R.pathLen); }
  function placeDots(f) { var p = pointAt(f); R.youDot.setAttribute("cx", p.x); R.youDot.setAttribute("cy", p.y); R.rivals.slice(0, 5).forEach(function (r, i) { var off = Math.max(-0.13, Math.min(0.13, (R.youTotal - r.total) / 70)); var q = pointAt(f + off); R.rivalDots[i].setAttribute("cx", q.x); R.rivalDots[i].setAttribute("cy", q.y); }); }
  function rlog(t, c) { R.log.push({ t: t, c: c || "" }); }
  function playLap(choice) {
    if (R.phase !== "race") return; R.phase = "anim"; R.lap++;
    var tm = tyreModel(), lapTime = R.youBase + tm.lap + rnd(-0.25, 0.25), wearAdd = tm.wear, en = 8.5;
    if (WK.rain && R.tyre !== "wet") { lapTime += 2.0; wearAdd += 2; }
    if (choice === "push") { lapTime -= 1.3; wearAdd += 4.5; en += 3; }
    if (choice === "save") { lapTime += 1.1; wearAdd -= 2.2; en -= 3; }
    if (R.wear > 65) lapTime += (R.wear - 65) * 0.07;
    var risk = (choice === "push" ? 0.1 : 0.03) + Math.max(0, R.wear - 75) * 0.004 + (WK.rain ? 0.04 : 0), ev = null;
    if (Math.random() < risk) { var pen = rnd(1.5, 3.5); lapTime += pen; ev = { t: "Cone hit! +" + pen.toFixed(1) + "s", c: "bad" }; }
    R.energy = Math.max(0, R.energy - en); if (R.energy <= 0) { lapTime += 4; ev = { t: "🔋 Energy depleted (+4s)", c: "bad" }; }
    R.wear = Math.min(100, R.wear + wearAdd);
    var chg = null; if (R.lap === R.changeLap) { lapTime += 20; chg = "🔄 Driver change: +20s for all"; }
    R.youTotal += lapTime;
    R.rivals.forEach(function (r) { var rt = r.base + rnd(-0.4, 0.5); r.wear += rnd(5.5, 8); if (r.wear > 65) rt += (r.wear - 65) * 0.06; if (Math.random() < 0.05) { rt += rnd(1.5, 4); rlog(r.name + " runs wide!", "good"); } if (R.lap === R.changeLap) rt += 20; r.total += rt; });
    var ct = choice === "push" ? "🔥 Push" : choice === "save" ? "🌱 Save" : "➡ Normal";
    rlog("Lap " + R.lap + " (" + ct + "): " + fmtLap(lapTime), lapTime < R.youBase ? "good" : "");
    if (chg) rlog(chg, "info"); if (ev) rlog(ev.t, ev.c);
    if (!G.bestLap || lapTime < G.bestLap) if (R.lap !== R.changeLap) G.bestLap = lapTime;
    animateLap(function () { updateBars(); updateBoard(); flushLog(); $("foLap").textContent = R.lap; if (R.lap >= R.laps) return finishRace(); R.phase = "race"; $("foMsg").innerHTML = weatherChip() + " · pick your pace, lap " + (R.lap + 1); });
  }
  function animateLap(done) { var start = Date.now(), DUR = R.autoplay ? 1150 : 1250; if ($("foMsg")) $("foMsg").innerHTML = weatherChip() + " · on track…"; var iv = setInterval(function () { var f = Math.min(1, (Date.now() - start) / DUR); placeDots(f); if (f >= 1) { clearInterval(iv); done(); } }, 40); }
  function raceOrder() { var a = [{ name: G.team.name, color: colorHex(G.team.color), total: R.youTotal, you: true }].concat(R.rivals.map(function (r) { return { name: r.name, color: r.color, total: r.total, you: false }; })); return a.sort(function (x, y) { return x.total - y.total; }); }
  function updateBoard() { var tb = $("foBoard"); if (!tb) return; var all = raceOrder(), lead = all[0].total; tb.innerHTML = all.slice(0, 6).map(function (x, i) { var gap = i === 0 ? (R.lap ? "Leader" : "—") : "+" + (x.total - lead).toFixed(1) + "s"; return '<tr class="' + (x.you ? "you" : "") + '"><td class="pos">' + (i + 1) + '</td><td><span class="fo-chip" style="background:' + x.color + '"></span>' + esc(x.name) + '</td><td class="num">' + gap + "</td></tr>"; }).join(""); }
  function updateBars() { var w = 100 - R.wear, wb = $("foWearB"); if (!wb) return; wb.style.width = w + "%"; wb.style.background = w > 45 ? "var(--grn)" : w > 20 ? "var(--amb)" : "var(--r)"; $("foWear").textContent = Math.round(w) + "%"; var eb = $("foEnB"); eb.style.width = R.energy + "%"; eb.style.background = R.energy > 30 ? "var(--r)" : "#ff7a45"; $("foEn").textContent = Math.round(R.energy) + "%"; }
  function flushLog() { var lg = $("foRlog"); if (!lg) return; lg.innerHTML = R.log.map(function (l) { return '<p class="' + l.c + '">' + l.t + "</p>"; }).join(""); lg.scrollTop = lg.scrollHeight; }

  function finishRace() {
    R.phase = "end";
    var order = raceOrder(), best = order[0].total;
    var q = order.map(function (o) { return { team: o.you ? { name: G.team.name, you: true } : { name: o.name, you: false }, q: best / o.total * 100 }; });
    scoreField(q, PTS.endurance).forEach(function (o) { var nm = o.team.you ? G.team.name : o.team.name; WK.eventPts[nm] = (WK.eventPts[nm] || 0) + o.pts; });
    resolveEvent("efficiency");
    if (R.autoplay) return;
    flow.endPos = order.findIndex(function (o) { return o.you; }) + 1; flow.step = "result"; lockNav = false; render();
  }

  function flowResult(host) {
    allTeams().forEach(function (t) { var add = WK.eventPts[t.name] || 0; if (t.you) G.pts += add; else if (t.ref) t.ref.pts += add; });
    G.ai.forEach(function (a) { ["power", "aero", "grip", "reliability", "efficiency", "design", "business", "cost", "driver"].forEach(function (k) { a[k] = clamp(a[k] + rnd(0, 1.6)); }); });
    var income = 55000 + Math.round(G.staff.business * 500) + Math.round((WK.eventPts[G.team.name] || 0) * 12), ops = 22000;
    G.budget += income - ops;
    var youPts = Math.round(WK.eventPts[G.team.name] || 0);
    var ord = allTeams().map(function (t) { return { name: t.name, you: t.you, color: t.color, p: WK.eventPts[t.name] || 0 }; }).sort(function (a, b) { return b.p - a.p; });
    var rank = ord.findIndex(function (o) { return o.you; }) + 1, medal = rank === 1 ? "🏆" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : "🏁";
    G.round++; G.developedThisRound = false; G.focusLeft = 3; save();
    var last = G.round >= CALENDAR.length;
    host.innerHTML = '<div class="fo-hero"><div class="medal">' + medal + '</div><div class="big">' + WK.ev.flag + ' Event result — <span class="hl">P' + rank + '</span></div><p class="sub">' + esc(WK.ev.name) + ' · endurance finish P' + flow.endPos + '</p>' +
      '<div class="fo-sb"><div><div class="v" id="foEP">0</div><div class="k">event points</div></div><div><div class="v">' + money(income - ops) + '</div><div class="k">net income</div></div><div><div class="v">' + Math.round(G.pts) + '</div><div class="k">season points</div></div></div></div>' +
      '<div class="fo-panel"><h4>Event scoreboard</h4><div class="fo-scroll"><table class="fo-tbl"><tbody>' + ord.slice(0, 6).map(function (o, i) { return '<tr class="' + (o.you ? "you" : "") + '"><td class="pos">' + (i + 1) + '</td><td><span class="fo-chip" style="background:' + o.color + '"></span>' + esc(o.name) + '</td><td class="num">' + Math.round(o.p) + "</td></tr>"; }).join("") + '</tbody></table></div></div>' +
      '<div class="fo-btnrow" style="margin-top:0.6rem"><button class="fo-btn red" id="foDone">' + (last ? "🏆 Season finale →" : "Back to garage →") + '</button></div>';
    countUp($("foEP"), 0, youPts, 1000);
    $("foDone").addEventListener("click", function () { if (last) { flow = { step: "seasonEnd" }; render(); } else { flow = null; WK = null; G.nav = "overview"; save(); render(); } });
  }

  function flowSeasonEnd(host) {
    var st = standings(), pos = myPos(), champ = pos === 1, medal = pos === 1 ? "🏆" : pos === 2 ? "🥈" : pos === 3 ? "🥉" : "🏁";
    host.innerHTML = '<div class="fo-hero"><div class="medal">' + medal + '</div><div class="big">' + (champ ? '<span class="hl">CHAMPIONS!</span>' : "Season " + G.season + " — P" + pos) + '</div><p class="sub">' + (champ ? "You won the FS ORIGIN championship. Legendary." : "Final position P" + pos + " of " + st.length + ". Develop and go again.") + '</p>' +
      '<div class="fo-sb"><div><div class="v">' + Math.round(G.pts) + '</div><div class="k">season points</div></div><div><div class="v">P' + pos + '</div><div class="k">final</div></div><div><div class="v">' + overall(G.car) + '</div><div class="k">car rating</div></div></div></div>' +
      '<div class="fo-panel"><h4>Final standings</h4><div class="fo-scroll"><table class="fo-tbl"><tbody>' + st.slice(0, 6).map(function (t, i) { return '<tr class="' + (t.you ? "you" : "") + '"><td class="pos">' + (i + 1) + '</td><td><span class="fo-chip" style="background:' + t.color + '"></span>' + esc(t.name) + '</td><td class="num">' + Math.round(t.pts) + "</td></tr>"; }).join("") + '</tbody></table></div></div>' +
      '<div class="fo-btnrow" style="margin-top:0.6rem"><button class="fo-btn red" id="foNextS">➡ Start Season ' + (G.season + 1) + '</button><a class="fo-btn gold" href="fs-lab.html">Live it for real</a></div>';
    $("foNextS").addEventListener("click", function () { G.season++; G.round = 0; G.pts = 0; G.developedThisRound = false; G.focusLeft = 3; G.ai.forEach(function (a) { a.pts = 0; ["power", "aero", "grip", "reliability", "efficiency", "design", "business", "cost", "driver"].forEach(function (k) { a[k] = clamp(a[k] + rnd(2, 6)); }); }); flow = null; WK = null; G.nav = "overview"; save(); render(); });
  }

  /* ====================================================================== */
  /* INTRO                                                                   */
  /* ====================================================================== */
  function screenIntro() {
    var sel = { color: "red", difficulty: "pro", focus: "power" };
    el.root.innerHTML = '<div class="fo-app"><main class="fo-main"><div class="fo-intro">' +
      '<div class="fo-logo" style="font-size:1.8rem;padding-left:0">FS <span class="o">ORIGIN</span></div>' +
      '<p class="sub">The world\'s first Formula Student simulator game. Build your team, design the car, set it up and race a full season — including the endurance you drive yourself.</p>' +
      '<label>Team name</label><input id="foName" type="text" maxlength="22" value="FS-X UNIMORE">' +
      '<label>Livery</label><div class="fo-opts" id="foCol"></div>' +
      '<label>Starting focus</label><div class="fo-opts" id="foFoc"></div>' +
      '<label>Difficulty</label><div class="fo-opts" id="foDif"></div>' +
      '<div class="fo-btnrow" style="margin-top:1.3rem"><button class="fo-btn red" id="foStart" style="padding:0.8rem 1.4rem">🏁 Start career</button></div>' +
      "</div></main></div>";
    var col = $("foCol"); COLORS.forEach(function (c) { var d = h('<div class="fo-dot' + (c.id === sel.color ? " on" : "") + '" style="background:' + c.hex + '"></div>'); d.addEventListener("click", function () { sel.color = c.id; col.querySelectorAll(".fo-dot").forEach(function (x) { x.classList.remove("on"); }); d.classList.add("on"); }); col.appendChild(d); });
    var f = $("foFoc"); [["power", "⚡ Power"], ["aero", "🌬 Aero"], ["grip", "🏗 Grip"], ["design", "📐 Design"], ["driver", "🪖 Driver"]].forEach(function (o) { var d = h('<div class="fo-opt' + (o[0] === sel.focus ? " on" : "") + '">' + o[1] + "</div>"); d.addEventListener("click", function () { sel.focus = o[0]; f.querySelectorAll(".fo-opt").forEach(function (x) { x.classList.remove("on"); }); d.classList.add("on"); }); f.appendChild(d); });
    var di = $("foDif"); [["rookie", "Rookie"], ["pro", "Pro"], ["legend", "Legend"]].forEach(function (o) { var d = h('<div class="fo-opt' + (o[0] === sel.difficulty ? " on" : "") + '">' + o[1] + "</div>"); d.addEventListener("click", function () { sel.difficulty = o[0]; di.querySelectorAll(".fo-opt").forEach(function (x) { x.classList.remove("on"); }); d.classList.add("on"); }); di.appendChild(d); });
    $("foStart").addEventListener("click", function () { sel.name = ($("foName").value || "FS-X Racing").trim(); G = newGame(sel); flow = null; WK = null; lockNav = false; save(); render(); });
  }

  /* ====================================================================== */
  /* TRAILER (attract loop)                                                  */
  /* ====================================================================== */
  function trailerLoop() {
    G = newGame({ name: "FS-X UNIMORE", color: "red", difficulty: "pro", focus: "power" });
    WK = { ev: pick(CALENDAR), rain: Math.random() < 0.35, eventPts: {} }; allTeams().forEach(function (t) { WK.eventPts[t.name] = 0; });
    flow = { step: "race" }; lockNav = true;
    var b = $("trailerBanner"); var tyre = WK.rain ? "wet" : (Math.random() < 0.5 ? "soft" : "medium");
    if (b) b.textContent = WK.ev.flag + " " + WK.ev.name + " · " + (WK.rain ? "Wet" : "Dry") + " · " + tyre.toUpperCase() + " tyres";
    // minimal shell for trailer: just the race
    el.root.innerHTML = '<div class="fo-app"><main class="fo-main"><div class="fo-status"></div><div id="foSection"></div></main></div>';
    G.round = CALENDAR.indexOf(WK.ev);
    startRace(tyre, true);
  }
  function autoDrive() { var timer = setInterval(function () { if (!R) { clearInterval(timer); return; } if (R.phase === "race") { var c = R.energy < 18 ? "save" : (R.wear < 62 && R.energy > 32 ? "push" : "norm"); playLap(c); } else if (R.phase === "end") { clearInterval(timer); setTimeout(trailerLoop, 4200); } }, 1450); }

  /* ------------------------------------------------------------- boot ----- */
  document.addEventListener("DOMContentLoaded", function () {
    el.root = document.getElementById("game"); if (!el.root) return;
    if (window.FSX_TRAILER) { trailerLoop(); return; }
    var s = load();
    if (s && s.v === 1) { G = s; G.nav = "overview"; render(); } else screenIntro();
  });
})();
