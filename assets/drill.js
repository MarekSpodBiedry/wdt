// Drill engine shared by every practice page (the trainer and the step drills).
// Depends on assets/common.js.
//
// The page's <body> needs <nav id="nav"></nav> and <main id="app"></main>.
// Extra panels written in the page's HTML go in <div id="page-panels">.
//
// runDrill({
//   storageKey,        // localStorage key for this page's answer history
//   exportName,        // file name prefix for Export JSON
//   instructions,      // short line shown above the question
//   answerType,        // "weekday" (7 buttons), "residue" (buttons 0-6) or "number" (keypad)
//   generate(range),   // returns a new question; range = { start, end }
//   render(q),         // text shown for the question
//   answer(q),         // correct answer: weekday 0-6 (Sunday = 0) or a number
//   explain(q, method),// HTML for the explanation panel (key C)
//   methods,           // true: the panel gets tabs to pick a method (METHODS)
//   historyEntry(q),   // optional extra fields saved with each answer
//   itemKey(q),        // optional stable id of the item, e.g. "yy:37"; saved as `item`
//   usesRange,         // show the Year Range panel (key R)
//   toolbar,           // extra toolbar items, see createToolbar()
//   bucketSeconds,     // width of the stats chart's time buckets
//   statsGroups,       // optional breakdown tabs, see createStatsPanel()
//   items(),           // optional list of every question; enables weak-spot mode
//   weakGenerate(range, history), // or: a custom weak-spot question picker
// })
//
// Returns { newRound, rerender }.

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
      <div id="explanation-panel" class="hidden max-w-xl mx-auto bg-coal-900 border border-coal-700 rounded-2xl p-6 text-left space-y-4 shadow-xl text-sm sm:text-base">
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

  // Page-specific panels from the HTML.
  const pagePanels = document.getElementById("page-panels");
  if (pagePanels) {
    [...pagePanels.children].forEach((el) => panelsEl.appendChild(el));
    pagePanels.remove();
  }

  const stats = createStatsPanel(panelsEl, cfg.storageKey, {
    exportName: cfg.exportName,
    bucketSeconds: cfg.bucketSeconds,
    ...(cfg.statsGroups ? { groups: cfg.statsGroups } : {}),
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
  if (cfg.usesRange) {
    createRangePanel(panelsEl, (r) => {
      range = r;
      if (!state.firstRound) newRound();
    });
  }

  const state = {
    q: null,
    firstRound: true,
    finished: true,
    startTime: 0,
    buffer: "", // typed digits in number mode
    showExplanation: false,
    mode: "random", // "random" or "weak" (weak-spot practice), for the next question
    qMode: "random", // mode the current question was picked in
  };

  // Weak-spot mode, saved per page.
  const canWeak = Boolean((cfg.items && cfg.itemKey) || cfg.weakGenerate);
  const weakKey = `${cfg.storageKey}_weak`;
  const weakBadge = $("[data-weak-badge]");
  function setMode(mode) {
    state.mode = mode;
    localStorage.setItem(weakKey, mode === "weak" ? "1" : "0");
    weakBadge.classList.toggle("hidden", mode !== "weak");
  }
  if (canWeak && localStorage.getItem(weakKey) === "1") setMode("weak");

  function nextQuestion() {
    if (state.mode === "weak") {
      if (cfg.weakGenerate) return cfg.weakGenerate(range, stats.history);
      const weightOf = makeWeightFn(stats.history, (e) => e.item);
      return weightedPick(cfg.items(), (q) => weightOf(cfg.itemKey(q)));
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
  const btnExtra = cfg.answerType === "residue" ? " font-mono text-lg" : "";
  const setBg = (btn, bg) => (btn.className = `${btnBase}${btnExtra} ${bg}`);

  // Button mode ("weekday" or "residue"): one button per value 0-6.
  let answerButtons = []; // in screen order
  let buttonValues = []; // value of each button
  let numberDisplay = null; // number mode: shows typed digits / feedback

  const buttonFor = (v) => answerButtons[buttonValues.indexOf(v)];

  function buildButtonAnswers() {
    const residue = cfg.answerType === "residue";
    // Weekdays: Monday first, values Sunday = 0. Residues: 0 to 6.
    const labels = residue ? ["0", "1", "2", "3", "4", "5", "6"] : DAYS_MON_FIRST;
    buttonValues = residue ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];
    answersEl.className =
      "grid grid-cols-2 sm:grid-cols-7 gap-3 justify-center max-w-3xl mx-auto";
    answerButtons = labels.map((label, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      setBg(btn, idleBg);
      btn.onclick = () => (state.finished ? advance() : submit(buttonValues[i]));
      answersEl.appendChild(btn);
      return btn;
    });
  }

  function buildNumberAnswers() {
    answersEl.className = "max-w-xs mx-auto space-y-3";
    numberDisplay = document.createElement("div");
    numberDisplay.className =
      "h-14 flex items-center justify-center gap-3 text-3xl font-mono rounded-xl bg-coal-900 border border-coal-800";
    answersEl.appendChild(numberDisplay);

    const pad = document.createElement("div");
    pad.className = "grid grid-cols-3 gap-3";
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✓"];
    for (const k of keys) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = k;
      setBg(btn, k === "✓" ? "bg-emerald-600 hover:bg-emerald-500 text-black" : idleBg);
      btn.onclick = () => {
        btn.blur();
        if (k === "⌫") backspace();
        else if (k === "✓") enterKey();
        else typeDigit(k);
      };
      pad.appendChild(btn);
    }
    answersEl.appendChild(pad);
  }

  function showBuffer() {
    numberDisplay.innerHTML = "";
    const span = document.createElement("span");
    span.textContent = state.buffer || "_";
    span.className = state.buffer ? "text-gray-100" : "text-gray-600";
    numberDisplay.appendChild(span);
  }

  function typeDigit(d) {
    if (state.firstRound) return;
    if (state.finished) return;
    if (state.buffer.length >= 4) return;
    state.buffer += d;
    showBuffer();
  }

  function backspace() {
    if (state.finished) return;
    state.buffer = state.buffer.slice(0, -1);
    showBuffer();
  }

  if (cfg.answerType === "number") buildNumberAnswers();
  else buildButtonAnswers();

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
    if (numberDisplay) showBuffer();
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
    state.buffer = "";
    setExplanationVisible(false);

    state.qMode = state.mode;
    state.q = nextQuestion();
    promptEl.textContent = cfg.render(state.q);
    renderExplanation();
    timerEl.textContent = " ";

    if (numberDisplay) showBuffer();
    answerButtons.forEach((btn) => setBg(btn, idleBg));

    state.startTime = performance.now();
  }

  function submit(value) {
    if (state.finished || state.firstRound) return;
    const elapsed = performance.now() - state.startTime;
    timerEl.textContent = formatElapsed(elapsed);

    const correctValue = cfg.answer(state.q);
    const isCorrect = value === correctValue;

    if (cfg.answerType === "number") {
      numberDisplay.innerHTML = "";
      const given = document.createElement("span");
      given.textContent = value;
      given.className = isCorrect ? "text-green-400" : "text-red-400 line-through";
      numberDisplay.appendChild(given);
      if (!isCorrect) {
        const right = document.createElement("span");
        right.textContent = correctValue;
        right.className = "text-green-400";
        numberDisplay.appendChild(right);
      }
    } else {
      const clicked = buttonFor(value);
      if (isCorrect) setBg(clicked, correctBg);
      else {
        setBg(clicked, wrongBg);
        setBg(buttonFor(correctValue), correctLightBg);
      }
    }

    stats.add({
      question: cfg.render(state.q),
      ...(cfg.historyEntry ? cfg.historyEntry(state.q) : {}),
      ...(cfg.itemKey ? { item: cfg.itemKey(state.q) } : {}),
      time: elapsed,
      correct: isCorrect,
      at: Date.now(),
      mode: state.qMode,
    });
    showLiveAverages();

    if (document.activeElement) document.activeElement.blur();
    state.finished = true;
  }

  function enterKey() {
    if (state.firstRound || state.finished) advance();
    else if (cfg.answerType === "number" && state.buffer) {
      submit(parseInt(state.buffer, 10));
    }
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

  refreshToolbar = createToolbar("toolbar", [
    {
      key: "c",
      label: "Calculation",
      run: () => setExplanationVisible(!state.showExplanation),
      isActive: () => state.showExplanation,
    },
    ...(cfg.toolbar || []),
    ...(canWeak
      ? [
          {
            key: "w",
            label: "Weak spots",
            run: () => setMode(state.mode === "weak" ? "random" : "weak"),
            isActive: () => state.mode === "weak",
          },
        ]
      : []),
    panelItem("s", "Stats & Data", "stats-panel"),
    ...(cfg.usesRange ? [panelItem("r", "Year Range", "range-panel")] : []),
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
      enterKey();
    },
    Backspace: () => cfg.answerType === "number" && backspace(),
    "*": (e) => {
      if (!/^[0-9]$/.test(e.key)) return;
      if (cfg.answerType === "number") typeDigit(e.key);
      else if (!state.firstRound && !state.finished) {
        const v = digitValue(Number(e.key));
        if (v !== null) submit(v);
      }
    },
  });

  showStartScreen();

  return {
    newRound,
    rerender() {
      if (state.q && !state.firstRound) promptEl.textContent = cfg.render(state.q);
    },
  };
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
