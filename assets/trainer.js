// Trainer page (index.html). Depends on assets/common.js.

const buttonsDiv = document.getElementById("buttons");
const dateDiv = document.getElementById("date");
const timerDiv = document.getElementById("timer");
const explanationPanel = document.getElementById("explanation-panel");
const explanationContent = document.getElementById("explanation-content");

const { start: startYear, end: endYear } = readYearRange();

let correctDayIndex;
let startTime;
let finished = false;
let currentDate = null;
let isFirstRound = true;
let showExplanation = false;
let refreshToolbar = () => {}; // set once the toolbar exists

let formatConfig = loadFormatConfig();
let historyData = loadHistory();

const baseClass =
  "px-2 py-3 rounded-xl transition font-medium text-center truncate select-none";
const idleBg = "bg-coal-800 hover:bg-coal-700 text-gray-200";
const correctBg = "bg-green-500 text-black hover:bg-green-600";
const correctLightBg = "bg-green-300 text-black hover:bg-green-400";
const wrongBg = "bg-red-500 text-black hover:bg-red-600";

// ---------------------------------------------------------------------------
// Panels
// ---------------------------------------------------------------------------

Panels.register("tutorial-panel");
Panels.register("stats-panel", { onOpen: renderStatsAndChart });
Panels.register("format-panel");
Panels.register("range-panel", {
  onOpen() {
    document.getElementById("range-start").value = startYear;
    document.getElementById("range-end").value = endYear;
  },
});

// ---------------------------------------------------------------------------
// Format panel
// ---------------------------------------------------------------------------

function initFormatDropdowns() {
  document.getElementById("fmt-locale").value = formatConfig.locale;
  document.getElementById("fmt-day").value = formatConfig.options.day;
  document.getElementById("fmt-month").value = formatConfig.options.month;
}

function updateFormatSettings() {
  formatConfig = {
    locale: document.getElementById("fmt-locale").value,
    options: {
      day: document.getElementById("fmt-day").value,
      month: document.getElementById("fmt-month").value,
    },
  };
  saveFormatConfig(formatConfig);

  if (currentDate && !isFirstRound) {
    dateDiv.textContent = formatDate(currentDate, formatConfig);
  }
}

// ---------------------------------------------------------------------------
// Range panel
// ---------------------------------------------------------------------------

function applyRangeSettings() {
  const s = parseInt(document.getElementById("range-start").value, 10);
  const e = parseInt(document.getElementById("range-end").value, 10);
  const error = document.getElementById("range-error");

  let message = "";
  if (!Number.isInteger(s) || !Number.isInteger(e)) {
    message = "Enter both a start year and an end year.";
  } else if (s < MIN_YEAR || e > MAX_YEAR) {
    message = `Years must be between ${MIN_YEAR} and ${MAX_YEAR}.`;
  } else if (s > e) {
    message = "The start year can't be after the end year.";
  }

  if (message) {
    error.textContent = message;
    error.classList.remove("hidden");
    return;
  }
  window.location.search = `?start=${s}&end=${e}`;
}

// ---------------------------------------------------------------------------
// Rounds
// ---------------------------------------------------------------------------

function createButtons() {
  DAYS_MON_FIRST.forEach((day, i) => {
    const btn = document.createElement("button");
    btn.textContent = day;
    btn.className = `${baseClass} ${idleBg}`;
    btn.onclick = () => handleAnswer(i);
    buttonsDiv.appendChild(btn);
  });
}

function setBg(btn, bgClass) {
  btn.className = `${baseClass} ${bgClass}`;
}

function startSession() {
  isFirstRound = false;
  newRound();
}

function newRound() {
  if (isFirstRound) {
    finished = true;
    dateDiv.innerHTML = `
      <button onclick="startSession()" class="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-black text-xl font-bold rounded-xl transition shadow-lg transform hover:scale-105 select-none">
        Start Session
      </button>
    `;
    timerDiv.textContent = "Press Space, Enter, or Click to Start";
    return;
  }

  finished = false;
  setExplanationVisible(false);

  document
    .querySelectorAll("#buttons button")
    .forEach((btn) => setBg(btn, idleBg));

  currentDate = randomDateInRange(startYear, endYear);
  correctDayIndex = (currentDate.getUTCDay() + 6) % 7; // Monday = 0

  dateDiv.textContent = formatDate(currentDate, formatConfig);
  explanationContent.innerHTML = generateExplanation(currentDate);
  timerDiv.textContent = " ";
  startTime = performance.now();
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

function handleAnswer(index) {
  if (finished) {
    if (!isFirstRound) newRound();
    return;
  }

  const elapsedMs = performance.now() - startTime;
  timerDiv.textContent = formatElapsed(elapsedMs);

  const buttons = document.querySelectorAll("#buttons button");
  const isCorrect = index === correctDayIndex;
  if (isCorrect) {
    setBg(buttons[index], correctBg);
  } else {
    setBg(buttons[index], wrongBg);
    setBg(buttons[correctDayIndex], correctLightBg);
  }

  historyData.push({
    date: currentDate.toISOString(),
    time: elapsedMs,
    correct: isCorrect,
  });
  saveHistory(historyData);

  if (Panels.isOpen("stats-panel")) renderStatsAndChart();
  if (document.activeElement) document.activeElement.blur();

  finished = true;
}

// ---------------------------------------------------------------------------
// Explanation
// ---------------------------------------------------------------------------

function generateExplanation(date) {
  const s = doomsdaySteps(date);
  const monthName = date.toLocaleDateString("en-GB", {
    month: "long",
    timeZone: "UTC",
  });
  const centuryLabel = `${s.century}s`;

  return `
    <p><strong>1. Century anchor:</strong> the ${centuryLabel} have anchor
       <strong>${s.anchor} (${DAYS_SUN_FIRST[s.anchor]})</strong>.</p>
    <p><strong>2. Year (YY = ${s.YY}):</strong><br>
       &bull; ${s.YY} &divide; 12 = <strong>${s.a}</strong>, remainder <strong>${s.b}</strong>.<br>
       &bull; ${s.b} &divide; 4 = <strong>${s.c}</strong> (rounded down).<br>
       &bull; Year Doomsday: (${s.anchor} + ${s.a} + ${s.b} + ${s.c}) mod 7 =
         <strong>${s.yearDoomsday} (${DAYS_SUN_FIRST[s.yearDoomsday]})</strong>.</p>
    <p><strong>3. Month anchor:</strong><br>
       &bull; In ${monthName} ${s.year}, Doomsday falls on the <strong>${ordinal(s.monthAnchor)}</strong>.<br>
       &bull; Distance: ${s.day} &minus; ${s.monthAnchor} = <strong>${s.dayDiff}</strong> days.</p>
    <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
       <strong>Result:</strong> (${s.yearDoomsday} + ${s.dayDiff}) mod 7 =
       <strong>${s.result} (${DAYS_SUN_FIRST[s.result]})</strong>.
    </p>
  `;
}

function setExplanationVisible(visible) {
  showExplanation = visible;
  explanationPanel.classList.toggle("hidden", !visible);
  refreshToolbar();
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

function renderStatsAndChart() {
  const total = historyData.length;
  document.getElementById("stat-total").textContent = total;

  const correctSolves = historyData.filter((d) => d.correct);
  const accuracy =
    total > 0 ? Math.round((correctSolves.length / total) * 100) : 0;
  document.getElementById("stat-accuracy").textContent = `${accuracy}%`;

  const emptyMsg = document.getElementById("chart-empty-msg");
  const svg = document.getElementById("distribution-chart");

  if (correctSolves.length === 0) {
    document.getElementById("stat-avg").textContent = "0.00s";
    emptyMsg.classList.remove("hidden");
    svg.classList.add("hidden");
    return;
  }

  const avgTime =
    correctSolves.reduce((sum, d) => sum + d.time, 0) / correctSolves.length;
  document.getElementById("stat-avg").textContent =
    `${(avgTime / 1000).toFixed(2)}s`;

  emptyMsg.classList.add("hidden");
  svg.classList.remove("hidden");
  svg.innerHTML = "";

  const labels = ["0-3s", "3-6s", "6-9s", "9-12s", "12-15s", "15s+"];
  const buckets = new Array(labels.length).fill(0);
  correctSolves.forEach((s) => {
    const idx = Math.min(Math.floor(s.time / 3000), buckets.length - 1);
    buckets[idx]++;
  });

  const maxCount = Math.max(...buckets);
  const svgWidth = svg.clientWidth || 500;
  const svgHeight = 120;
  const maxBarHeight = 80;
  svg.setAttribute("viewBox", `0 0 ${svgWidth} ${svgHeight}`);

  const slot = svgWidth / buckets.length;
  const barWidth = slot * 0.85;
  const gap = slot * 0.15;
  const NS = "http://www.w3.org/2000/svg";

  const addText = (x, y, fill, content) => {
    const t = document.createElementNS(NS, "text");
    t.setAttribute("x", x);
    t.setAttribute("y", y);
    t.setAttribute("fill", fill);
    t.setAttribute("font-size", "10");
    t.setAttribute("text-anchor", "middle");
    t.textContent = content;
    svg.appendChild(t);
  };

  buckets.forEach((count, idx) => {
    const barHeight = maxCount > 0 ? (count / maxCount) * maxBarHeight : 0;
    const x = idx * slot + gap / 2;
    const y = svgHeight - 25 - barHeight;

    const rect = document.createElementNS(NS, "rect");
    rect.setAttribute("x", x);
    rect.setAttribute("y", y);
    rect.setAttribute("width", barWidth);
    rect.setAttribute("height", barHeight);
    rect.setAttribute("fill", "#10b981");
    rect.setAttribute("rx", "4");
    svg.appendChild(rect);

    if (count > 0) addText(x + barWidth / 2, y - 8, "#9ca3af", count);
    addText(x + barWidth / 2, svgHeight - 4, "#6b7280", labels[idx]);
  });
}

function exportData() {
  const blob = new Blob([JSON.stringify(historyData, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `doomsday_stats_${new Date().toISOString().split("T")[0]}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function importData(event) {
  const input = event.target;
  const file = input.files[0];
  input.value = ""; // allow importing the same file again
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    let parsed;
    try {
      parsed = JSON.parse(e.target.result);
    } catch (_) {
      alert("Import failed: the file isn't valid JSON.");
      return;
    }
    if (!Array.isArray(parsed)) {
      alert(
        "Import failed: expected a list of answers, like the files Export JSON creates.",
      );
      return;
    }

    const valid = parsed.filter(isValidHistoryEntry);
    const skipped = parsed.length - valid.length;
    if (parsed.length > 0 && valid.length === 0) {
      alert("Import failed: none of the entries in the file look like answers.");
      return;
    }

    const summary =
      `Replace your current ${historyData.length} answers with ${valid.length} from the file?` +
      (skipped ? `\n${skipped} invalid entries will be skipped.` : "");
    if (!confirm(summary)) return;

    historyData = valid;
    saveHistory(historyData);
    renderStatsAndChart();
    alert(`Imported ${valid.length} answers.`);
  };
  reader.onerror = () => alert("Import failed: the file couldn't be read.");
  reader.readAsText(file);
}

function resetData() {
  if (confirm("Delete all your saved answers? This can't be undone.")) {
    historyData = [];
    localStorage.removeItem(STORAGE_KEYS.history);
    renderStatsAndChart();
  }
}

// ---------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------

const answerKeys = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 0: 6 };

function onAdvanceKey(e) {
  e.preventDefault();
  if (isFirstRound) startSession();
  else if (finished) newRound();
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
    run: () => setExplanationVisible(!showExplanation),
    isActive: () => showExplanation,
  },
  panelItem("t", "Tutorial", "tutorial-panel"),
  panelItem("s", "Stats & Data", "stats-panel"),
  panelItem("f", "Formats", "format-panel"),
  panelItem("r", "Year Range", "range-panel"),
]);

registerShortcuts({
  " ": onAdvanceKey,
  Enter: onAdvanceKey,
  "*": (e) => {
    if (!isFirstRound && !finished && answerKeys[e.key] !== undefined) {
      handleAnswer(answerKeys[e.key]);
    }
  },
});

createButtons();
initFormatDropdowns();
newRound();
