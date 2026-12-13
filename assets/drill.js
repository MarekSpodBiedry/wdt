// Drill engine shared by every practice page (the trainer and the step drills).
// Depends on assets/common.js.
//
// The page's <body> needs <nav id="nav"></nav> and <main id="app"></main>.
// Every drill gets the same toolbar: Calculation, Tutorial, Weak spots,
// Shared bias, Settings, Stats & Data.
//
// runDrill({
//   storageKey,        // localStorage key for this page's answer history
//   instructions,      // short line shown above the question
//   answerType,        // "weekday" (Monday-Sunday) or "residue" (0-6)
//   generate(range),   // returns a new question; range = { start, end }
//   render(q),         // text shown for the question
//   answer(q),         // correct answer 0-6 (for weekdays, Sunday = 0)
//   explain(q, methods), // HTML for the explanation panel (key C); methods = { year, month }
//   methods,           // "year" or "date": the panel gets Year (and Month) method buttons
//   historyEntry(q),   // optional extra fields saved with each answer
//   keys(q),           // the question's parts, e.g. ["c:2000", "yy:26"]; saved as `keys`
//   weakGenerate(range, weightOf), // picks a question by the parts' weak-spot bias
//   bucketSeconds,     // width of the stats chart's time buckets
// })
//
// The drill starts once the answer store has loaded (whenStoreReady).

function runDrill(cfg) {
  whenStoreReady()
    .catch((err) => console.error("Answer store failed to load", err))
    .then(() => startDrill(cfg));
}

function startDrill(cfg) {
  const app = document.getElementById("app");
  app.className =
    "flex-1 flex items-center justify-center px-4 py-8 w-full";
  app.innerHTML = `
    <div class="w-full max-w-4xl text-center space-y-8">
      <div class="space-y-2">
        <div class="flex flex-wrap items-center justify-center gap-2">
          <div data-instructions class="text-xs uppercase tracking-wider text-gray-500"></div>
          <div data-weak-badge class="hidden px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs">Weak spots</div>
        </div>
        <div data-prompt class="text-4xl sm:text-5xl font-semibold tracking-tight min-h-[3.5rem]"></div>
        <div data-timer class="text-sm font-mono text-gray-500 h-5"></div>
        <div data-live class="text-xs font-mono text-gray-600 h-4"></div>
      </div>
      <div data-answers></div>
      <div id="toolbar"></div>
      <div id="explanation-panel" class="hidden max-w-xl mx-auto bg-coal-900 border border-coal-700 rounded-2xl p-6 text-left space-y-4 shadow-2xl text-sm sm:text-base">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-emerald-400 font-semibold tracking-wide uppercase text-xs">How to work it out</h3>
          <div data-methods class="space-y-1"></div>
        </div>
        <div data-explanation class="space-y-3 text-gray-400 leading-relaxed"></div>
      </div>
      <div id="panels" class="space-y-4"></div>
    </div>`;

  const $ = (sel) => app.querySelector(sel);
  const promptEl = $("[data-prompt]");
  const timerEl = $("[data-timer]");
  const answersEl = $("[data-answers]");
  const explanationPanel = $("#explanation-panel");
  const explanationEl = $("[data-explanation]");
  const panelsEl = $("#panels");

  $("[data-instructions]").textContent = cfg.instructions || "";
  renderNav();

  const stats = createStatsPanel(panelsEl, cfg.storageKey, {
    bucketSeconds: cfg.bucketSeconds,
  });

  // Current ao5 / ao12, shown small under the timer like a cubing timer.
  const liveEl = $("[data-live]");
  function showLiveAverages() {
    const avg = stats.averages();
    liveEl.textContent = `ao5 ${formatSeconds(avg[5].current)} · ao12 ${formatSeconds(avg[12].current)}`;
  }
  showLiveAverages();
  stats.onChange = showLiveAverages; // after import or delete

  let range = loadYearRange();

  const state = {
    q: null,
    firstRound: true,
    finished: true,
    startTime: 0,
    showExplanation: false,
    mode: "random", // "random" or "weak" (weak-spot practice), for the next question
    qMode: "random", // mode the current question was picked in
  };

  // Weak-spot mode, saved per page. The shared bias setting is global.
  const weakKey = `${cfg.storageKey}_weak`;
  const weakBadge = $("[data-weak-badge]");
  let shared = loadSharedWeak();
  function showWeakBadge() {
    weakBadge.textContent = shared ? "Weak spots · shared" : "Weak spots";
    weakBadge.classList.toggle("hidden", state.mode !== "weak");
  }
  function setMode(mode) {
    state.mode = mode;
    localStorage.setItem(weakKey, mode === "weak" ? "1" : "0");
    showWeakBadge();
  }
  function applyShared(on) {
    shared = on;
    saveSharedWeak(on);
    showWeakBadge();
  }
  if (localStorage.getItem(weakKey) === "1") setMode("weak");

  // This page visit, so answers can be grouped by session.
  const session = newAnswerId();
  let answerCount = 0;

  // No repeats: a question asked in the last 2 rounds never comes back, and
  // one asked 3, 4 or 5 rounds ago is kept only 25%, 50% or 75% of the time
  // (a repeat would be answered from memory and spoil the timing). Questions
  // are compared by their text. Starts from the last answers saved, so a
  // reload doesn't repeat either.
  const REPEAT_KEEP = [0, 0, 0.25, 0.5, 0.75]; // by rounds ago: 1, 2, 3, 4, 5
  const recent = stats.history.slice(-REPEAT_KEEP.length).map((e) => e.question).reverse();

  // Draws questions until one passes the repeat rule. A drill with very few
  // possible questions may never pass; then the one seen longest ago is used.
  function pickQuestion(draw) {
    let best = null;
    let bestAge = -1;
    for (let i = 0; i < 200; i++) {
      const q = draw();
      const ago = recent.indexOf(cfg.render(q)); // 0 = last round, -1 = not recent
      if (ago === -1 || Math.random() < REPEAT_KEEP[ago]) return q;
      if (ago > bestAge) {
        best = q;
        bestAge = ago;
      }
    }
    return best;
  }

  function rememberQuestion(q) {
    recent.unshift(cfg.render(q));
    recent.length = Math.min(recent.length, REPEAT_KEEP.length);
  }

  // -------------------------------------------------------------------------
  // Answer area
  // -------------------------------------------------------------------------

  const btnBase =
    "px-2 py-3 rounded-xl transition font-medium text-center truncate select-none";
  const idleBg = "bg-coal-800 hover:bg-coal-700 text-gray-200";
  const correctBg = "bg-green-500 text-black hover:bg-green-600";
  const correctLightBg = "bg-green-300 text-black hover:bg-green-400";
  const wrongBg = "bg-red-500 text-black hover:bg-red-600";
  // Every page has the same 7 answer buttons: on wide screens one row, the
  // width of a weekday button. On phones weekdays go 2 per row, digits 4.
  const width =
    cfg.answerType === "weekday"
      ? "w-[calc((100%-0.75rem)/2)] sm:w-[calc((100%-4.5rem)/7)]"
      : "w-[calc((100%-2.25rem)/4)] sm:w-[calc((100%-4.5rem)/7)]";
  const setBg = (btn, bg) => (btn.className = `${btnBase} ${width} ${bg}`);

  // Weekdays: Monday first, values Sunday = 0, names in the Settings
  // language. Residues: 0 to 6.
  const residue = cfg.answerType === "residue";
  const buttonValues = residue ? [0, 1, 2, 3, 4, 5, 6] : MONDAY_FIRST;
  const buttonLabel = (v) => (residue ? String(v) : weekdayName(v));

  answersEl.className = "max-w-4xl mx-auto flex flex-wrap justify-center gap-3";
  const answerButtons = buttonValues.map((value, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = buttonLabel(value);
    setBg(btn, idleBg);
    btn.onclick = () => {
      btn.blur(); // so Space/Enter don't press it again
      if (state.firstRound || state.finished) advance();
      else submit(buttonValues[i], "click");
    };
    answersEl.appendChild(btn);
    return btn;
  });

  const buttonFor = (v) => answerButtons[buttonValues.indexOf(v)];

  // -------------------------------------------------------------------------
  // Rounds
  // -------------------------------------------------------------------------

  function showStartScreen() {
    promptEl.innerHTML = `
      <button type="button" class="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-black text-xl font-bold rounded-xl transition shadow-lg transform hover:scale-105 select-none">
        Start Session
      </button>`;
    promptEl.querySelector("button").onclick = startSession;
    timerEl.textContent = "Press Space, Enter, or Click to Start";
  }

  function startSession() {
    state.firstRound = false;
    newRound();
  }

  function advance() {
    if (state.firstRound) startSession();
    else if (state.finished) newRound();
  }

  function newRound() {
    state.finished = false;
    setExplanationVisible(false);

    // The bias every question is picked with (and saved with), weak or not.
    const weightOf = weakWeightFn(cfg.storageKey, stats.history, shared);
    state.qMode = state.mode;
    state.q = pickQuestion(() =>
      state.mode === "weak" ? cfg.weakGenerate(range, weightOf) : cfg.generate(range),
    );
    rememberQuestion(state.q);
    state.bias = Object.fromEntries(cfg.keys(state.q).map((k) => [k, +weightOf(k).toFixed(2)]));
    state.shownAt = Date.now();
    state.peeked = false;
    promptEl.textContent = cfg.render(state.q);
    renderExplanation();
    timerEl.textContent = " ";

    answerButtons.forEach((btn) => setBg(btn, idleBg));

    state.startTime = performance.now();
  }

  // `input`: "key" or "click", saved with the answer.
  function submit(value, input) {
    if (state.finished || state.firstRound) return;
    const elapsed = performance.now() - state.startTime;
    timerEl.textContent = `${formatElapsed(elapsed)} · Space for next`;

    const correctValue = cfg.answer(state.q);
    const isCorrect = value === correctValue;

    const clicked = buttonFor(value);
    if (isCorrect) setBg(clicked, correctBg);
    else {
      setBg(clicked, wrongBg);
      setBg(buttonFor(correctValue), correctLightBg);
    }

    // Everything known about this answer, used or not yet (fields are listed
    // above ANSWER_VERSION in common.js).
    stats.add({
      v: ANSWER_VERSION,
      id: newAnswerId(),
      question: cfg.render(state.q),
      ...(cfg.historyEntry ? cfg.historyEntry(state.q) : {}),
      keys: cfg.keys(state.q),
      q: JSON.parse(JSON.stringify(state.q)),
      given: value,
      expected: correctValue,
      time: elapsed,
      correct: isCorrect,
      shownAt: state.shownAt,
      at: Date.now(),
      mode: state.qMode,
      bias: state.bias,
      input,
      peeked: state.peeked,
      session,
      n: ++answerCount,
      settings: { methods: loadMethods(), range, mod7: loadMod7(), shared },
      tz: new Date().getTimezoneOffset(),
      touch: window.matchMedia("(pointer: coarse)").matches,
    });
    showLiveAverages();

    if (document.activeElement) document.activeElement.blur();
    state.finished = true;
  }

  // -------------------------------------------------------------------------
  // Explanation + toolbar + keys
  // -------------------------------------------------------------------------

  let refreshToolbar = () => {};

  // Method buttons in the Calculation panel: Year (and Month on date pages).
  let methods = loadMethods();
  const refreshMethodButtons = cfg.methods
    ? createMethodPicker($("[data-methods]"), {
        showMonth: cfg.methods === "date",
        onPick(m) {
          methods = m;
          renderExplanation();
          settings.refresh();
        },
      })
    : () => {};

  function renderExplanation() {
    refreshMethodButtons();
    if (state.q) explanationEl.innerHTML = cfg.explain(state.q, methods);
  }
  renderExplanation();

  function setExplanationVisible(visible) {
    if (visible && !state.finished && !state.firstRound) state.peeked = true;
    state.showExplanation = visible;
    explanationPanel.classList.toggle("hidden", !visible);
    refreshToolbar();
  }

  const panelItem = (key, label, id) => ({
    key,
    label,
    run: () => Panels.toggle(id),
    isActive: () => Panels.isOpen(id),
  });

  // Tutorial and Settings: the same panels on every drill.
  createTutorialPanel(panelsEl);
  const settings = createSettingsPanel(panelsEl, {
    onRange(r) {
      range = r;
      if (!state.firstRound) newRound();
    },
    // Language or month style changed: redraw every name on the page.
    onFormat() {
      answerButtons.forEach((btn, i) => (btn.textContent = buttonLabel(buttonValues[i])));
      if (state.q && !state.firstRound) promptEl.textContent = cfg.render(state.q);
      renderExplanation();
    },
    onMethod(m) {
      methods = m;
      renderExplanation();
    },
    isWeak: () => state.mode === "weak",
    setWeak(on) {
      setMode(on ? "weak" : "random");
      refreshToolbar();
    },
    isShared: () => shared,
    setShared(on) {
      applyShared(on);
      refreshToolbar();
    },
  });

  refreshToolbar = createToolbar("toolbar", [
    {
      key: "c",
      label: "Calculation",
      run: () => setExplanationVisible(!state.showExplanation),
      isActive: () => state.showExplanation,
    },
    panelItem("t", "Tutorial", "tutorial-panel"),
    {
      key: "w",
      label: "Weak spots",
      run: () => {
        setMode(state.mode === "weak" ? "random" : "weak");
        settings.refresh();
      },
      isActive: () => state.mode === "weak",
    },
    {
      key: "b",
      label: "Shared bias",
      run: () => {
        applyShared(!shared);
        settings.refresh();
      },
      isActive: () => shared,
    },
    panelItem("o", "Settings", "settings-panel"),
    panelItem("s", "Stats & Data", "stats-panel"),
  ]);

  // Weekdays: 1 = Monday ... 7 or 0 = Sunday. Residues: the digit itself.
  const digitValue = (d) =>
    cfg.answerType === "residue" ? (d <= 6 ? d : null) : d <= 7 ? d % 7 : null;

  registerShortcuts({
    " ": (e) => {
      e.preventDefault();
      advance();
    },
    Enter: (e) => {
      e.preventDefault();
      advance();
    },
    "*": (e) => {
      if (!/^[0-9]$/.test(e.key) || state.firstRound || state.finished) return;
      const v = digitValue(Number(e.key));
      if (v !== null) submit(v, "key");
    },
  });

  showStartScreen();
}

// Time like 4.321s (or 4,321s, with the Settings language's decimal mark).
function formatElapsed(ms) {
  const pad = (n, size) => n.toString().padStart(size, "0");
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  const mark = localNumber(1.5, 1).charAt(1);
  return minutes > 0
    ? `${pad(minutes, 2)}:${pad(seconds, 2)}${mark}${pad(millis, 3)}`
    : `${seconds}${mark}${pad(millis, 3)}s`;
}
