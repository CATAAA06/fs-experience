/* ================= FS MANAGER — DEMO "Endurance Challenge" =================
   Mini-manageriale giocabile: setup → 10 giri con scelte Spingi/Normale/Risparmia.
   Nessuna dipendenza esterna. Montato dentro #game. */
(function () {
  "use strict";

  var TOTAL_LAPS = 10;
  var DRIVER_CHANGE_LAP = 5; // regolamento FS: cambio pilota a metà endurance

  var RIVALS = [
    { name: "TU Delft Racing", base: 74.6, col: "#4aa3ff" },
    { name: "Stuttgart Motorsport", base: 74.9, col: "#f2c94c" },
    { name: "PoliTo Racing", base: 75.4, col: "#35c46f" },
    { name: "ETH Zurich FS", base: 75.8, col: "#b06ef2" },
  ];

  var state, el = {};

  /* ---------- utilità ---------- */
  function fmt(t) {
    var m = Math.floor(t / 60), s = (t - m * 60).toFixed(2);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function h(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }

  /* ---------- stato iniziale ---------- */
  function newState() {
    return {
      phase: "setup",
      setup: { tyre: null, aero: null },
      lap: 0,
      tyreWear: 0,     // 0–100
      energy: 100,     // 0–100
      youTotal: 0,
      rivals: RIVALS.map(function (r) { return { name: r.name, col: r.col, base: r.base, total: 0, wear: 0 }; }),
      log: [],
      lastChoice: null,
    };
  }

  /* ---------- SETUP ---------- */
  var TYRES = {
    soft:   { label: "Gomme Soft",  desc: "−0,8 s al giro, ma si consumano in fretta.", lap: -0.8, wear: 11 },
    medium: { label: "Gomme Medium", desc: "Equilibrate: durano tutta la gara.",         lap: 0,    wear: 6.5 },
  };
  var AEROS = {
    high: { label: "Alto carico", desc: "−0,5 s al giro, ma +20% consumo energia.", lap: -0.5, energyMul: 1.2 },
    low:  { label: "Basso drag",  desc: "Nessun bonus tempo, ma −10% consumo energia.", lap: 0, energyMul: 0.9 },
  };

  function renderSetup() {
    var root = el.root;
    root.innerHTML = "";
    root.appendChild(h(
      '<div class="g-setup">' +
      "<h3>⚙️ Setup pre-gara</h3>" +
      '<p class="muted small">Endurance · ' + TOTAL_LAPS + " giri · cambio pilota al giro " + DRIVER_CHANGE_LAP + "</p>" +
      '<div class="grid grid-2" id="tyreRow"></div>' +
      '<div class="grid grid-2" id="aeroRow"></div>' +
      '<div class="g-actions"><button class="btn btn-red" id="startBtn" disabled>🏁 Vai in griglia</button></div>' +
      "</div>"
    ));

    function choiceCard(key, obj, group) {
      var c = h('<div class="card g-choice"><h3>' + obj.label + "</h3><p>" + obj.desc + "</p></div>");
      c.addEventListener("click", function () {
        state.setup[group] = key;
        var row = group === "tyre" ? "#tyreRow" : "#aeroRow";
        root.querySelectorAll(row + " .g-choice").forEach(function (x) { x.classList.remove("sel"); });
        c.classList.add("sel");
        root.querySelector("#startBtn").disabled = !(state.setup.tyre && state.setup.aero);
      });
      return c;
    }
    Object.keys(TYRES).forEach(function (k) { root.querySelector("#tyreRow").appendChild(choiceCard(k, TYRES[k], "tyre")); });
    Object.keys(AEROS).forEach(function (k) { root.querySelector("#aeroRow").appendChild(choiceCard(k, AEROS[k], "aero")); });
    root.querySelector("#startBtn").addEventListener("click", function () {
      state.phase = "race";
      addLog("Semaforo verde! Setup: " + TYRES[state.setup.tyre].label + " + " + AEROS[state.setup.aero].label + ".", "info");
      renderRace();
    });
  }

  /* ---------- GARA: UI ---------- */
  var TRACK_D = "M 60,150 C 60,60 180,40 300,55 C 420,70 470,30 560,60 C 650,90 640,170 540,185 C 460,197 430,140 340,160 C 250,180 240,230 150,215 C 80,203 60,190 60,150 Z";

  function renderRace() {
    var root = el.root;
    root.innerHTML = "";
    root.appendChild(h(
      "<div>" +
      '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;align-items:baseline">' +
      "<h3>🏁 Endurance — giro <span id=\"lapNo\">0</span>/" + TOTAL_LAPS + "</h3>" +
      '<span class="muted small" id="phaseMsg">Scegli il ritmo per il primo giro</span></div>' +
      '<div id="trackWrap">' +
      '<svg viewBox="0 0 700 250" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="' + TRACK_D + '" fill="none" stroke="#2a2a30" stroke-width="18" stroke-linejoin="round"/>' +
      '<path id="trackPath" d="' + TRACK_D + '" fill="none" stroke="#0a0a0c" stroke-width="12" stroke-linejoin="round" stroke-dasharray="4 8"/>' +
      '<g id="dots"></g>' +
      "</svg></div>" +
      '<div class="g-bars">' +
      '<div><div class="g-bar-label"><span>🛞 Gomme</span><span id="wearTxt">100%</span></div><div class="g-bar"><div id="wearBar" style="width:100%;background:var(--green)"></div></div></div>' +
      '<div><div class="g-bar-label"><span>🔋 Energia</span><span id="enTxt">100%</span></div><div class="g-bar"><div id="enBar" style="width:100%;background:var(--red)"></div></div></div>' +
      "</div>" +
      '<div class="g-actions">' +
      '<button class="btn btn-gold" id="btnPush">🔥 Spingi</button>' +
      '<button class="btn btn-red" id="btnNorm">➡️ Normale</button>' +
      '<button class="btn btn-ghost" id="btnSave">🌱 Risparmia</button>' +
      "</div>" +
      '<div class="grid grid-2">' +
      '<div class="table-scroll g-board"><table><thead><tr><th>Pos</th><th>Team</th><th>Distacco</th></tr></thead><tbody id="board"></tbody></table></div>' +
      '<div class="g-log" id="log"></div>' +
      "</div></div>"
    ));

    // pallini in pista
    var dots = root.querySelector("#dots");
    var youDot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    youDot.setAttribute("r", "8"); youDot.setAttribute("fill", "#ff1e2d");
    youDot.setAttribute("stroke", "#fff"); youDot.setAttribute("stroke-width", "2");
    dots.appendChild(youDot);
    el.youDot = youDot;
    el.rivalDots = state.rivals.map(function (r) {
      var d = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      d.setAttribute("r", "6"); d.setAttribute("fill", r.col);
      dots.appendChild(d);
      return d;
    });
    el.path = root.querySelector("#trackPath");
    el.pathLen = el.path.getTotalLength();
    placeDots(0);

    root.querySelector("#btnPush").addEventListener("click", function () { playLap("push"); });
    root.querySelector("#btnNorm").addEventListener("click", function () { playLap("norm"); });
    root.querySelector("#btnSave").addEventListener("click", function () { playLap("save"); });

    updateBars(); updateBoard(); flushLog();
  }

  function placeDots(frac) {
    // sfalsa leggermente le posizioni in base al distacco
    var gaps = currentGaps();
    var p = pointAt(frac);
    el.youDot.setAttribute("cx", p.x); el.youDot.setAttribute("cy", p.y);
    state.rivals.forEach(function (r, i) {
      var off = Math.max(-0.12, Math.min(0.12, (state.youTotal - r.total) / 60));
      var q = pointAt(frac + off);
      el.rivalDots[i].setAttribute("cx", q.x); el.rivalDots[i].setAttribute("cy", q.y);
    });
    void gaps;
  }
  function pointAt(frac) {
    frac = ((frac % 1) + 1) % 1;
    return el.path.getPointAtLength(frac * el.pathLen);
  }

  /* ---------- GARA: logica ---------- */
  function playLap(choice) {
    if (state.phase !== "race") return;
    state.phase = "anim";
    state.lap++;
    var t = TYRES[state.setup.tyre], a = AEROS[state.setup.aero];

    // tempo base giocatore
    var lapTime = 75.2 + t.lap + a.lap + rnd(-0.25, 0.25);
    var wearAdd = t.wear, enUse = 8.5 * a.energyMul;

    if (choice === "push") { lapTime -= 1.2; wearAdd += 4.5; enUse += 3; }
    if (choice === "save") { lapTime += 1.0; wearAdd -= 2.0; enUse -= 3; }

    // degrado gomme → perdita di grip
    if (state.tyreWear > 65) lapTime += (state.tyreWear - 65) * 0.07;

    // errori: spingere con gomme finite è rischioso
    var risk = (choice === "push" ? 0.10 : 0.03) + Math.max(0, state.tyreWear - 75) * 0.004;
    var event = null;
    if (Math.random() < risk) {
      var pen = rnd(1.5, 3.5);
      lapTime += pen;
      event = { txt: "Cono colpito! +" + pen.toFixed(1) + " s di penalità.", cls: "bad" };
    }

    // energia esaurita → modalità limp
    state.energy = Math.max(0, state.energy - enUse);
    if (state.energy <= 0) {
      lapTime += 4;
      event = { txt: "🔋 Energia esaurita: modalità risparmio forzata (+4 s).", cls: "bad" };
    }
    state.tyreWear = Math.min(100, state.tyreWear + wearAdd);

    // cambio pilota (tutti)
    var changeMsg = null;
    if (state.lap === DRIVER_CHANGE_LAP) {
      lapTime += 20;
      changeMsg = "🔄 Cambio pilota obbligatorio: +20 s per tutti.";
    }

    state.youTotal += lapTime;

    // giri dei rivali
    state.rivals.forEach(function (r) {
      var rt = r.base + rnd(-0.3, 0.4);
      r.wear += rnd(5.5, 8);
      if (r.wear > 65) rt += (r.wear - 65) * 0.06;
      if (Math.random() < 0.05) { rt += rnd(1.5, 4); addLog(r.name + " sbaglia e perde tempo!", "good"); }
      if (state.lap === DRIVER_CHANGE_LAP) rt += 20;
      r.total += rt;
    });

    var choiceTxt = choice === "push" ? "🔥 Spingi" : choice === "save" ? "🌱 Risparmia" : "➡️ Normale";
    addLog("Giro " + state.lap + " (" + choiceTxt + "): " + fmt(lapTime), lapTime < 75 ? "good" : "");
    if (changeMsg) addLog(changeMsg, "info");
    if (event) addLog(event.txt, event.cls);

    animateLap(function () {
      updateBars(); updateBoard(); flushLog();
      document.getElementById("lapNo").textContent = state.lap;
      if (state.lap >= TOTAL_LAPS) return endRace();
      state.phase = "race";
      document.getElementById("phaseMsg").textContent = "Scegli il ritmo per il giro " + (state.lap + 1);
    });
  }

  function animateLap(done) {
    // done() è garantito dal timeout: la rAF anima solo i pallini
    var start = Date.now(), DUR = 1400, finished = false;
    document.getElementById("phaseMsg").textContent = "In pista…";
    function step() {
      if (finished) return;
      var f = Math.min(1, (Date.now() - start) / DUR);
      placeDots(f);
      if (f < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    setTimeout(function () { finished = true; placeDots(1); done(); }, DUR + 50);
  }

  /* ---------- classifica / barre / log ---------- */
  function standings() {
    var all = [{ name: "Il tuo team", total: state.youTotal, you: true }]
      .concat(state.rivals.map(function (r) { return { name: r.name, total: r.total, you: false }; }));
    all.sort(function (a, b) { return a.total - b.total; });
    return all;
  }
  function currentGaps() { return standings(); }

  function updateBoard() {
    var tb = document.getElementById("board");
    if (!tb) return;
    var all = standings(), lead = all[0].total;
    tb.innerHTML = all.map(function (x, i) {
      var gap = i === 0 ? (state.lap ? "Leader" : "—") : "+" + (x.total - lead).toFixed(2) + " s";
      return '<tr class="' + (x.you ? "you" : "") + '"><td>' + (i + 1) + "</td><td>" + x.name + "</td><td>" + gap + "</td></tr>";
    }).join("");
  }

  function updateBars() {
    var w = 100 - state.tyreWear;
    var wb = document.getElementById("wearBar");
    wb.style.width = w + "%";
    wb.style.background = w > 45 ? "var(--green)" : w > 20 ? "var(--gold)" : "var(--danger)";
    document.getElementById("wearTxt").textContent = Math.round(w) + "%";
    var eb = document.getElementById("enBar");
    eb.style.width = state.energy + "%";
    eb.style.background = state.energy > 30 ? "var(--red)" : "var(--danger)";
    document.getElementById("enTxt").textContent = Math.round(state.energy) + "%";
  }

  function addLog(txt, cls) { state.log.push({ txt: txt, cls: cls || "" }); }
  function flushLog() {
    var lg = document.getElementById("log");
    if (!lg) return;
    lg.innerHTML = state.log.map(function (l) { return '<p class="' + l.cls + '">' + l.txt + "</p>"; }).join("");
    lg.scrollTop = lg.scrollHeight;
  }

  /* ---------- fine gara ---------- */
  function endRace() {
    state.phase = "end";
    var all = standings();
    var pos = all.findIndex(function (x) { return x.you; }) + 1;
    var medal = pos === 1 ? "🏆" : pos === 2 ? "🥈" : pos === 3 ? "🥉" : "🏁";
    var msg = pos === 1 ? "Vittoria! Strategia perfetta, ingegnere."
      : pos <= 3 ? "Podio! Il team festeggia nel paddock."
      : "Gara finita. Nel gioco completo potrai sviluppare la macchina e riprovarci.";
    var box = h(
      '<div class="card card-accent" style="margin-top:1rem;text-align:center">' +
      '<div style="font-size:2.6rem">' + medal + "</div>" +
      "<h3>P" + pos + " — " + fmt(state.youTotal) + "</h3>" +
      '<p class="muted">' + msg + "</p>" +
      '<div class="btn-row" style="justify-content:center">' +
      '<button class="btn btn-red" id="againBtn">↺ Rigioca</button>' +
      '<a class="btn btn-gold" href="fs-lab.html">Vivilo dal vivo con FS-X Lab</a>' +
      "</div></div>"
    );
    el.root.appendChild(box);
    box.querySelector("#againBtn").addEventListener("click", function () {
      state = newState();
      renderSetup();
    });
    document.getElementById("phaseMsg").textContent = "Bandiera a scacchi!";
    updateBoard();
  }

  /* ---------- TRAILER / attract mode (autoplay in loop) ---------- */
  function trailerLoop() {
    state = newState();
    state.setup.tyre = Math.random() < 0.5 ? "soft" : "medium";
    state.setup.aero = Math.random() < 0.5 ? "high" : "low";
    state.phase = "race";
    renderRace();
    var banner = document.getElementById("trailerBanner");
    if (banner) banner.textContent = "SETUP: " + TYRES[state.setup.tyre].label + " · " + AEROS[state.setup.aero].label;
    var timer = setInterval(function () {
      if (state.phase === "race") {
        // AI: spinge se gomme/energia ok, gestisce se energia bassa
        var c = state.energy < 18 ? "save" : (state.tyreWear < 62 && state.energy > 32 ? "push" : "norm");
        playLap(c);
      } else if (state.phase === "end") {
        clearInterval(timer);
        setTimeout(trailerLoop, 4200);
      }
    }, 1600);
  }

  /* ---------- avvio ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    el.root = document.getElementById("game");
    if (!el.root) return;
    state = newState();
    if (window.FSX_TRAILER) { trailerLoop(); return; }
    renderSetup();
  });
})();
