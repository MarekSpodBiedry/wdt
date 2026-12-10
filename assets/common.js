// Shared code for all Weekday Trainer pages.

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MIN_YEAR = 1;
const MAX_YEAR = 9999;
const DAY_MS = 86400000;

// Button order (Monday first).
const DAYS_MON_FIRST = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
// Doomsday numbering (Sunday = 0), matching Date#getUTCDay().
const DAYS_SUN_FIRST = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const STORAGE_KEYS = {
  history: "doomsday_trainer_history",
  format: "doomsday_trainer_format",
};

// ---------------------------------------------------------------------------
// Dates
//
// All dates are UTC midnight. This avoids daylight-saving shifts and lets us
// use setUTCFullYear, which (unlike the Date constructor) does not turn
// years 0-99 into 1900-1999.
// ---------------------------------------------------------------------------

function mod(n, m) {
  return ((n % m) + m) % m;
}

function makeDate(year, monthIndex, day) {
  const d = new Date(0);
  d.setUTCFullYear(year, monthIndex, day);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// Uniformly random day between Jan 1 of startYear and Dec 31 of endYear,
// both inclusive.
function randomDateInRange(startYear, endYear) {
  const first = makeDate(startYear, 0, 1).getTime();
  const last = makeDate(endYear, 11, 31).getTime();
  const dayCount = Math.round((last - first) / DAY_MS) + 1;
  const offset = Math.floor(Math.random() * dayCount);
  return new Date(first + offset * DAY_MS);
}

function clampYear(y) {
  return Math.min(MAX_YEAR, Math.max(MIN_YEAR, y));
}

// Reads ?start=&end= from the URL; falls back to defaults if invalid.
function readYearRange(defaultStart = 2000, defaultEnd = 2026) {
  const params = new URLSearchParams(window.location.search);
  const s = parseInt(params.get("start"), 10);
  const e = parseInt(params.get("end"), 10);
  if (
    Number.isInteger(s) &&
    Number.isInteger(e) &&
    s >= MIN_YEAR &&
    e <= MAX_YEAR &&
    s <= e
  ) {
    return { start: s, end: e };
  }
  return { start: defaultStart, end: defaultEnd };
}

function ordinal(n) {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
}

// ---------------------------------------------------------------------------
// Doomsday algorithm (proleptic Gregorian)
// ---------------------------------------------------------------------------

function centuryAnchor(year) {
  const century = year - mod(year, 100);
  return [2, 0, 5, 3][mod(century / 100, 4)];
}

function monthAnchorDay(year, month /* 1-12 */) {
  const leap = isLeapYear(year);
  return {
    1: leap ? 4 : 3,
    2: leap ? 29 : 28,
    3: 14,
    4: 4,
    5: 9,
    6: 6,
    7: 11,
    8: 8,
    9: 5,
    10: 10,
    11: 7,
    12: 12,
  }[month];
}

// Returns every intermediate value of the calculation, for explanations.
function doomsdaySteps(date) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();

  const YY = mod(year, 100);
  const century = year - YY;
  const anchor = centuryAnchor(year);
  const a = Math.floor(YY / 12);
  const b = YY % 12;
  const c = Math.floor(b / 4);
  const yearDoomsday = (anchor + a + b + c) % 7;
  const monthAnchor = monthAnchorDay(year, month);
  const dayDiff = day - monthAnchor;
  const result = mod(yearDoomsday + dayDiff, 7);

  return {
    year,
    month,
    day,
    YY,
    century,
    anchor,
    a,
    b,
    c,
    yearDoomsday,
    monthAnchor,
    dayDiff,
    result,
  };
}

// ---------------------------------------------------------------------------
// Date formatting preferences
// ---------------------------------------------------------------------------

const DEFAULT_FORMAT = {
  locale: "en-GB",
  options: { day: "2-digit", month: "long" },
};

function loadFormatConfig() {
  try {
    const cfg = JSON.parse(localStorage.getItem(STORAGE_KEYS.format));
    if (cfg && typeof cfg.locale === "string" && cfg.options) return cfg;
  } catch (_) {}
  return structuredClone(DEFAULT_FORMAT);
}

function saveFormatConfig(cfg) {
  localStorage.setItem(STORAGE_KEYS.format, JSON.stringify(cfg));
}

function formatDate(date, cfg = loadFormatConfig()) {
  const options = Object.assign({}, cfg.options, {
    year: "numeric",
    timeZone: "UTC",
  });
  return date.toLocaleDateString(cfg.locale, options);
}

// ---------------------------------------------------------------------------
// Answer history
// ---------------------------------------------------------------------------

function isValidHistoryEntry(e) {
  return (
    e !== null &&
    typeof e === "object" &&
    typeof e.date === "string" &&
    !isNaN(Date.parse(e.date)) &&
    typeof e.time === "number" &&
    Number.isFinite(e.time) &&
    e.time >= 0 &&
    typeof e.correct === "boolean"
  );
}

function loadHistory() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEYS.history));
    return Array.isArray(data) ? data.filter(isValidHistoryEntry) : [];
  } catch (_) {
    return [];
  }
}

function saveHistory(history) {
  localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
}

// ---------------------------------------------------------------------------
// Panels: only one panel of the group is open at a time.
// ---------------------------------------------------------------------------

const Panels = {
  _panels: {}, // id -> { onOpen }
  open: null,
  onChange: null, // called after any panel opens or closes

  register(id, { onOpen } = {}) {
    this._panels[id] = { onOpen };
  },

  isOpen(id) {
    return this.open === id;
  },

  show(id) {
    for (const other of Object.keys(this._panels)) {
      document.getElementById(other).classList.toggle("hidden", other !== id);
    }
    this.open = id;
    const { onOpen } = this._panels[id];
    if (onOpen) onOpen();
    if (this.onChange) this.onChange();
  },

  hide(id) {
    document.getElementById(id).classList.add("hidden");
    if (this.open === id) this.open = null;
    if (this.onChange) this.onChange();
  },

  toggle(id) {
    if (this.isOpen(id)) this.hide(id);
    else this.show(id);
  },
};

// ---------------------------------------------------------------------------
// Keyboard shortcuts. Ignored while typing in form fields or with modifiers.
// `handlers` maps a lowercase key (or " ", "Enter", ...) to a function;
// a "*" handler receives every other key event.
// ---------------------------------------------------------------------------

function registerShortcuts(handlers) {
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement
      ? document.activeElement.tagName.toLowerCase()
      : "";
    if (tag === "input" || tag === "select" || tag === "textarea") return;
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;

    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const handler = handlers[key] || handlers["*"];
    if (handler) handler(e);
  });
}

// ---------------------------------------------------------------------------
// Toolbar: every shortcut is also a button, so pages work on touch screens.
//
//   createToolbar("toolbar", [
//     { key: "s", label: "Stats", run: () => Panels.toggle("stats-panel"),
//       isActive: () => Panels.isOpen("stats-panel") },
//   ]);
//
// Registers the keys too, so pass these to createToolbar, not registerShortcuts.
// Call the returned refresh() after state changes elsewhere (createToolbar
// already refreshes after its own actions and after Panels changes).
// ---------------------------------------------------------------------------

const TOOLBAR_BTN =
  "inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition select-none";
const TOOLBAR_IDLE =
  "bg-coal-900 border-coal-700 text-gray-400 hover:bg-coal-800 hover:text-gray-200";
const TOOLBAR_ACTIVE = "bg-emerald-500/10 border-emerald-500/60 text-emerald-300";

function createToolbar(containerId, items) {
  const container = document.getElementById(containerId);
  container.className = "flex flex-wrap gap-2 justify-center";
  container.setAttribute("role", "toolbar");

  const buttons = items.map((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = `${item.label} (${item.key.toUpperCase()})`;
    btn.innerHTML = `
      <kbd class="hidden sm:inline px-1 bg-coal-950 border border-coal-700 rounded text-gray-500 font-mono">${item.key.toUpperCase()}</kbd>
      <span></span>`;
    btn.querySelector("span").textContent = item.label;
    btn.addEventListener("click", () => {
      item.run();
      btn.blur(); // so Space/Enter don't re-press it
      refresh();
    });
    container.appendChild(btn);
    return btn;
  });

  function refresh() {
    items.forEach((item, i) => {
      const active = item.isActive ? item.isActive() : false;
      buttons[i].className = `${TOOLBAR_BTN} ${active ? TOOLBAR_ACTIVE : TOOLBAR_IDLE}`;
      buttons[i].setAttribute("aria-pressed", String(active));
    });
  }

  const handlers = {};
  items.forEach((item) => {
    handlers[item.key.toLowerCase()] = () => {
      item.run();
      refresh();
    };
  });
  registerShortcuts(handlers);
  Panels.onChange = refresh;

  refresh();
  return refresh;
}
