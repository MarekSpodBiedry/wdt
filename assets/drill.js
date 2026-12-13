// Drill engine shared by every practice page (the trainer and the step drills).
// Depends on assets/common.js.
//
// The page's <body> needs <nav id="nav"></nav> and <main id="app"></main>.
// Every drill gets the same toolbar: Calculation, Tutorial, Weak spots,
// Shared bias, Settings, Stats & Data.
//
// runDrill({
//   storageKey,        // localStorage key for this page's answer history
//   exportName,        // file name prefix for Export JSON
//   instructions,      // short line shown above the question
//   answerType,        // "weekday" (Monday-Sunday) or "residue" (0-6)
//   generate(range),   // returns a new question; range = { start, end }
//   render(q),         // text shown for the question
//   answer(q),         // correct answer 0-6 (for weekdays, Sunday = 0)
//   explain(q, method),// HTML for the explanation panel (key C)
//   methods,           // true: the panel gets tabs to pick a method (METHODS)
//   historyEntry(q),   // optional extra fields saved with each answer
//   keys(q),           // the question's parts, e.g. ["c:2000", "yy:26"]; saved as `keys`
//   weakGenerate(range, weightOf), // picks a question by the parts' weak-spot bias
//   bucketSeconds,     // width of the stats chart's time buckets
// })
//
// Returns { newRound }.

function runDrill(cfg) {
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
          <div data-methods class="flex gap-1"></div>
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
    exportName: cfg.exportName,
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

  function nextQuestion() {
    if (state.mode === "weak") {
      return cfg.weakGenerate(range, weakWeightFn(cfg.storageKey, stats.history, shared));
    }
    return cfg.generate(range);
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

  // Weekdays: Monday first, values Sunday = 0. Residues: 0 to 6.
  const residue = cfg.answerType === "residue";
  const labels = residue ? ["0", "1", "2", "3", "4", "5", "6"] : DAYS_MON_FIRST;
  const buttonValues = residue ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];

  answersEl.className = "max-w-4xl mx-auto flex flex-wrap justify-center gap-3";
  const answerButtons = labels.map((label, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    setBg(btn, idleBg);
    btn.onclick = () => {
      btn.blur(); // so Space/Enter don't press it again
      if (state.firstRound || state.finished) advance();
      else submit(buttonValues[i]);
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

    state.qMode = state.mode;
    state.q = nextQuestion();
    promptEl.textContent = cfg.render(state.q);
    renderExplanation();
    timerEl.textContent = " ";

    answerButtons.forEach((btn) => setBg(btn, idleBg));

    state.startTime = performance.now();
  }

  function submit(value) {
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

    stats.add({
      question: cfg.render(state.q),
      ...(cfg.historyEntry ? cfg.historyEntry(state.q) : {}),
      keys: cfg.keys(state.q),
      given: value, // the answer clicked and the right one, 0-6, for the mix-ups chart
      expected: correctValue,
      time: elapsed,
      correct: isCorrect,
      at: Date.now(),
      mode: state.qMode,
    });
    showLiveAverages();

    if (document.activeElement) document.activeElement.blur();
    state.finished = true;
  }

  // -------------------------------------------------------------------------
  // Explanation + toolbar + keys
  // -------------------------------------------------------------------------

  let refreshToolbar = () => {};

  let method = loadMethod();
  const methodsEl = $("[data-methods]");
  const methodButtons = cfg.methods
    ? METHODS.map((m) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = m.label;
        btn.onclick = () => {
          method = m.id;
          saveMethod(method);
          btn.blur();
          renderExplanation();
          settings.refresh();
        };
        methodsEl.appendChild(btn);
        return btn;
      })
    : [];

  function renderExplanation() {
    METHODS.forEach((m, i) => {
      if (!methodButtons[i]) return;
      methodButtons[i].className =
        "px-2 py-1 rounded-lg text-xs font-medium transition " +
        (m.id === method
          ? "bg-emerald-500 text-black"
          : "bg-coal-800 text-gray-400 hover:text-gray-200");
    });
    if (state.q) explanationEl.innerHTML = cfg.explain(state.q, method);
  }
  renderExplanation();

  function setExplanationVisible(visible) {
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
    onFormat() {
      if (state.q && !state.firstRound) promptEl.textContent = cfg.render(state.q);
    },
    onMethod(id) {
      method = id;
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
      if (v !== null) submit(v);
    },
  });

  showStartScreen();

  return { newRound };
}

function formatElapsed(ms) {
  const pad = (n, size) => n.toString().padStart(size, "0");
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return minutes > 0
    ? `${pad(minutes, 2)}:${pad(seconds, 2)}.${pad(millis, 3)}`
    : `${seconds}.${pad(millis, 3)}s`;
}
