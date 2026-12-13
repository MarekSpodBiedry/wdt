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
  history: "doomsday_trainer_history", // main trainer
  format: "doomsday_trainer_format",
  range: "doomsday_trainer_range",
  method: "doomsday_explain_method",
};

// Pages shown in the nav bar. Drills carry their history key and answer type.
const PAGES = [
  { href: "index.html", label: "Full Date", storageKey: "doomsday_trainer_history", answerType: "weekday" },
  { href: "century.html", label: "Century Anchor", storageKey: "doomsday_drill_century", answerType: "weekday" },
  { href: "year-offset.html", label: "Year Offset", storageKey: "doomsday_drill_yearoffset", answerType: "residue" },
  { href: "year.html", label: "Year Doomsday", storageKey: "doomsday_drill_year", answerType: "weekday" },
  { href: "month-code.html", label: "Month Code", storageKey: "doomsday_drill_monthcode", answerType: "residue" },
  { href: "day-mod.html", label: "Day mod 7", storageKey: "doomsday_drill_daymod", answerType: "residue" },
  { href: "month-zero.html", label: "Month's 0th Day", storageKey: "doomsday_drill_monthzero", answerType: "weekday" },
  { href: "mental-math.html", label: "Mental Math", storageKey: "doomsday_drill_mentalmath", answerType: "residue" },
  { href: "cheat-sheet.html", label: "Cheat Sheet" },
  { href: "stats.html", label: "Stats" },
];
const DRILLS = PAGES.filter((p) => p.storageKey);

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

function ordinal(n) {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function monthName(monthIndex) {
  return makeDate(2000, monthIndex, 1).toLocaleDateString("en-GB", {
    month: "long",
    timeZone: "UTC",
  });
}

// ---------------------------------------------------------------------------
// Year range, shared by all pages. Old ?start=&end= links still work: they
// are saved, then removed from the address bar.
// ---------------------------------------------------------------------------

const DEFAULT_RANGE = { start: 2000, end: 2026 };

function isValidRange(s, e) {
  return (
    Number.isInteger(s) &&
    Number.isInteger(e) &&
    s >= MIN_YEAR &&
    e <= MAX_YEAR &&
    s <= e
  );
}

function rangeError(s, e) {
  if (!Number.isInteger(s) || !Number.isInteger(e))
    return "Enter both a start year and an end year.";
  if (s < MIN_YEAR || e > MAX_YEAR)
    return `Years must be between ${MIN_YEAR} and ${MAX_YEAR}.`;
  if (s > e) return "The start year can't be after the end year.";
  return "";
}

function saveYearRange(range) {
  localStorage.setItem(STORAGE_KEYS.range, JSON.stringify(range));
}

function loadYearRange() {
  const params = new URLSearchParams(window.location.search);
  if (params.has("start") || params.has("end")) {
    const s = parseInt(params.get("start"), 10);
    const e = parseInt(params.get("end"), 10);
    if (isValidRange(s, e)) saveYearRange({ start: s, end: e });
    history.replaceState(null, "", window.location.pathname);
  }
  try {
    const r = JSON.parse(localStorage.getItem(STORAGE_KEYS.range));
    if (r && isValidRange(r.start, r.end)) return r;
  } catch (_) {}
  return { ...DEFAULT_RANGE };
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

// Explanation fragments, combined differently by each page.
// `n` is the step number shown in front.

function explainCentury(s, n = 1) {
  const k = mod(s.century / 100, 4);
  return `<p><strong>${n}. Century anchor:</strong> ${s.century / 100} mod 4 = ${k},
    and the cycle 2, 0, 5, 3 gives the ${s.century}s anchor
    <strong>${s.anchor} (${DAYS_SUN_FIRST[s.anchor]})</strong>.</p>`;
}

function explainYear(s, n = 2) {
  return `<p><strong>${n}. Year (YY = ${s.YY}):</strong><br>
    &bull; ${s.YY} &divide; 12 = <strong>${s.a}</strong>, remainder <strong>${s.b}</strong>.<br>
    &bull; ${s.b} &divide; 4 = <strong>${s.c}</strong> (rounded down).<br>
    &bull; Year Doomsday: (${s.anchor} + ${s.a} + ${s.b} + ${s.c}) mod 7 =
      <strong>${s.yearDoomsday} (${DAYS_SUN_FIRST[s.yearDoomsday]})</strong>.</p>`;
}

function monthAnchorRule(year, month) {
  const leap = isLeapYear(year);
  const leapNote = leap
    ? `${year} is a leap year`
    : `${year} is not a leap year`;
  switch (month) {
    case 1:
      return `January: the 3rd, or the 4th in leap years. ${leapNote}.`;
    case 2:
      return `February: the last day, so the 28th, or the 29th in leap years. ${leapNote}.`;
    case 3:
      return "March: Pi Day, the 14th.";
    case 5:
    case 9:
      return "May and September: “9-to-5”, so 9 May and 5 September.";
    case 7:
    case 11:
      return "July and November: “7-Eleven”, so 11 July and 7 November.";
    default:
      return "Even months: the same number as the month (4/4, 6/6, 8/8, 10/10, 12/12).";
  }
}

function explainMonth(s, n = 3) {
  return `<p><strong>${n}. Month anchor:</strong><br>
    &bull; ${monthAnchorRule(s.year, s.month)}<br>
    &bull; In ${monthName(s.month - 1)} ${s.year}, Doomsday falls on the <strong>${ordinal(s.monthAnchor)}</strong>.<br>
    &bull; Distance: ${s.day} &minus; ${s.monthAnchor} = <strong>${s.dayDiff}</strong> days.</p>`;
}

function explainResult(s) {
  return `<p class="pt-2 border-t border-coal-800 text-base text-gray-300">
    <strong>Result:</strong> (${s.yearDoomsday} + ${s.dayDiff}) mod 7 =
    <strong>${s.result} (${DAYS_SUN_FIRST[s.result]})</strong>.</p>`;
}

// ---------------------------------------------------------------------------
// Calculation methods. The Calculation panel can explain a question with
// any of them; the choice is saved and shared by all pages.
//
//   ÷12:      Year Doomsday = anchor + a + b + c (YY = 12a + b, c = b / 4)
//   Odd + 11: Year Doomsday = anchor + the "odd + 11" count
//   Codes:    weekday = Y + M + D (mod 7), with month codes
//
// All three give the same year offset: 12a + b + 3a + c = 15a + b + c, and
// 15a = a (mod 7), so YY + floor(YY / 4) = a + b + c (mod 7).
// ---------------------------------------------------------------------------

const METHODS = [
  { id: "div12", label: "÷12" },
  { id: "odd11", label: "Odd + 11" },
  { id: "codes", label: "Codes" },
];

function loadMethod() {
  const id = localStorage.getItem(STORAGE_KEYS.method);
  return METHODS.some((m) => m.id === id) ? id : "div12";
}

function saveMethod(id) {
  localStorage.setItem(STORAGE_KEYS.method, id);
}

// What the last two digits of the year add to the century anchor (0-6).
function yearOffset(yy) {
  return (yy + Math.floor(yy / 4)) % 7;
}

// Month code = weekday offset of the "0th" of the month
// = (-Doomsday day of the month) mod 7. Index 0 = January.
const MONTH_CODES = [4, 0, 0, 3, 5, 1, 3, 6, 2, 4, 0, 2];

function monthCode(month /* 1-12 */, leap) {
  if (leap && month === 1) return 3;
  if (leap && month === 2) return 6;
  return MONTH_CODES[month - 1];
}

function odd11Steps(yy) {
  const first = yy % 2 ? yy + 11 : yy;
  const half = first / 2;
  const second = half % 2 ? half + 11 : half;
  const rem = second % 7;
  return { first, half, second, rem, offset: (7 - rem) % 7 };
}

function explainYearOdd11(s, n = 2) {
  const o = odd11Steps(s.YY);
  const step = (x, next) =>
    x % 2 ? `${x} is odd, so add 11: <strong>${next}</strong>` : `${x} is even, keep it`;
  return `<p><strong>${n}. Year, odd + 11 (YY = ${s.YY}):</strong><br>
    &bull; ${step(s.YY, o.first)}.<br>
    &bull; Halve it: ${o.first} &divide; 2 = <strong>${o.half}</strong>.<br>
    &bull; ${step(o.half, o.second)}.<br>
    &bull; ${o.second} mod 7 = ${o.rem}, and 7 &minus; ${o.rem} = <strong>${7 - o.rem}</strong>${o.offset === 7 - o.rem ? "" : " (= 0)"}.<br>
    &bull; Year Doomsday: (${s.anchor} + ${o.offset}) mod 7 =
      <strong>${s.yearDoomsday} (${DAYS_SUN_FIRST[s.yearDoomsday]})</strong>.</p>`;
}

function explainYearCodes(s, n = 2) {
  const q = Math.floor(s.YY / 4);
  const off = yearOffset(s.YY);
  return `<p><strong>${n}. Year (Y), YY = ${s.YY}:</strong><br>
    &bull; Year offset: ${s.YY} + ${q} (${s.YY} &divide; 4, rounded down) = ${s.YY + q},
      and ${s.YY + q} mod 7 = <strong>${off}</strong>.<br>
    &bull; Y = (${s.anchor} + ${off}) mod 7 =
      <strong>${s.yearDoomsday} (${DAYS_SUN_FIRST[s.yearDoomsday]})</strong>.</p>`;
}

function explainMonthCode(year, month, n = 3) {
  const leap = isLeapYear(year);
  const code = monthCode(month, leap);
  const anchor = monthAnchorDay(year, month);
  const leapNote =
    month <= 2 ? ` ${year} is ${leap ? "a leap year" : "not a leap year"}.` : "";
  return `<p><strong>${n}. Month (M):</strong><br>
    &bull; ${monthName(month - 1)} code = <strong>${code}</strong>.${leapNote}<br>
    &bull; Why: Doomsday falls on the ${ordinal(anchor)}, and &minus;${anchor} mod 7 = ${code}.
      That's the weekday of the "0th" of the month.</p>`;
}

function explainCodesResult(s) {
  const Y = s.yearDoomsday;
  const M = monthCode(s.month, isLeapYear(s.year));
  const D = s.day % 7;
  return `<p><strong>4. Day (D):</strong> ${s.day} mod 7 = <strong>${D}</strong>.</p>
    <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
    <strong>Result:</strong> (Y + M + D) mod 7 = (${Y} + ${M} + ${D}) mod 7 =
    <strong>${s.result} (${DAYS_SUN_FIRST[s.result]})</strong>.</p>`;
}

// Year Doomsday of `year`, explained with `method`.
function explainYearDoomsday(year, method) {
  const s = doomsdaySteps(makeDate(year, 0, 1));
  const yearStep =
    method === "odd11" ? explainYearOdd11 : method === "codes" ? explainYearCodes : explainYear;
  return explainCentury(s, 1) + yearStep(s, 2);
}

// Weekday of `date`, explained with `method`.
function explainDate(date, method) {
  const s = doomsdaySteps(date);
  if (method === "codes") {
    return (
      explainCentury(s, 1) +
      explainYearCodes(s, 2) +
      explainMonthCode(s.year, s.month, 3) +
      explainCodesResult(s)
    );
  }
  const yearStep = method === "odd11" ? explainYearOdd11 : explainYear;
  return explainCentury(s, 1) + yearStep(s, 2) + explainMonth(s, 3) + explainResult(s);
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

// Year offset of `yy` (0-99), explained with `method`.
function explainYearOffset(yy, method) {
  const off = yearOffset(yy);
  const result = `<p class="pt-2 border-t border-coal-800 text-base text-gray-300">
    <strong>Year offset of ${pad2(yy)}: ${off}</strong>.</p>`;
  if (method === "odd11") {
    const o = odd11Steps(yy);
    const step = (x, next) => (x % 2 ? `${x} is odd, add 11: ${next}` : `${x} is even, keep it`);
    return `<p>&bull; ${step(yy, o.first)}.<br>
      &bull; Halve it: ${o.half}.<br>
      &bull; ${step(o.half, o.second)}.<br>
      &bull; ${o.second} mod 7 = ${o.rem}, and 7 &minus; ${o.rem} = ${7 - o.rem}${o.offset === 7 - o.rem ? "" : " (= 0)"}.</p>${result}`;
  }
  if (method === "codes") {
    const q = Math.floor(yy / 4);
    return `<p>&bull; ${yy} + ${q} (${yy} &divide; 4, rounded down) = ${yy + q}.<br>
      &bull; ${yy + q} mod 7 = ${off}.</p>${result}`;
  }
  const a = Math.floor(yy / 12);
  const b = yy % 12;
  const c = Math.floor(b / 4);
  return `<p>&bull; ${yy} &divide; 12 = ${a}, remainder ${b}.<br>
    &bull; ${b} &divide; 4 = ${c} (rounded down).<br>
    &bull; (${a} + ${b} + ${c}) mod 7 = ${off}.</p>${result}`;
}

// Weekday of the "0th" of a month (the day before the 1st), explained with
// `method`. It equals (Y + M) mod 7.
function explainMonthZero(year, month, method) {
  const s = doomsdaySteps(makeDate(year, month - 1, 1));
  const leap = isLeapYear(year);
  const zero = makeDate(year, month - 1, 0).getUTCDay();
  const yearStep =
    method === "odd11" ? explainYearOdd11 : method === "codes" ? explainYearCodes : explainYear;
  let monthStep;
  if (method === "codes") {
    const M = monthCode(month, leap);
    monthStep = `${explainMonthCode(year, month, 3)}
      <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
      <strong>Result:</strong> (Y + M) mod 7 = (${s.yearDoomsday} + ${M}) mod 7 =
      <strong>${zero} (${DAYS_SUN_FIRST[zero]})</strong>.</p>`;
  } else {
    monthStep = `<p><strong>3. Month:</strong><br>
      &bull; ${monthAnchorRule(year, month)}<br>
      &bull; The 0th is ${s.monthAnchor} days before the ${ordinal(s.monthAnchor)}.</p>
      <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
      <strong>Result:</strong> (${s.yearDoomsday} &minus; ${s.monthAnchor}) mod 7 =
      <strong>${zero} (${DAYS_SUN_FIRST[zero]})</strong>.</p>`;
  }
  return explainCentury(s, 1) + yearStep(s, 2) + monthStep;
}

// The 14 month-code items: January and February have leap and common forms.
// Keys: "m:3" for March, "m:1L" / "m:1C" for leap / common January.
const MONTH_ITEMS = [
  { month: 1, leap: true }, { month: 1, leap: false },
  { month: 2, leap: true }, { month: 2, leap: false },
  ...[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((month) => ({ month, leap: false })),
];

function monthItemKey(month, leap) {
  return month <= 2 ? `m:${month}${leap ? "L" : "C"}` : `m:${month}`;
}

function monthItemLabel(month, leap) {
  return month <= 2 ? `${monthName(month - 1)} (${leap ? "leap" : "common"})` : monthName(month - 1);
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

// A month and year in the saved format, e.g. "March 2026" or "03.2026".
function formatMonthYear(year, month /* 1-12 */, cfg = loadFormatConfig()) {
  return makeDate(year, month - 1, 1).toLocaleDateString(cfg.locale, {
    month: cfg.options.month,
    year: "numeric",
    timeZone: "UTC",
  });
}

// ---------------------------------------------------------------------------
// Answer history
// ---------------------------------------------------------------------------

function isValidHistoryEntry(e) {
  return (
    e !== null &&
    typeof e === "object" &&
    (e.date === undefined ||
      (typeof e.date === "string" && !isNaN(Date.parse(e.date)))) &&
    (e.question === undefined || typeof e.question === "string") &&
    typeof e.time === "number" &&
    Number.isFinite(e.time) &&
    e.time >= 0 &&
    typeof e.correct === "boolean" &&
    // Added later; older entries don't have them.
    (e.at === undefined || (typeof e.at === "number" && Number.isFinite(e.at))) &&
    (e.mode === undefined || e.mode === "random" || e.mode === "weak") &&
    (e.item === undefined || typeof e.item === "string") &&
    (e.keys === undefined ||
      (Array.isArray(e.keys) && e.keys.every((k) => typeof k === "string" && k.includes(":")))) &&
    [e.given, e.expected].every((v) => v === undefined || (Number.isInteger(v) && v >= 0 && v <= 6))
  );
}

function loadHistory(key = STORAGE_KEYS.history) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data.filter(isValidHistoryEntry) : [];
  } catch (_) {
    return [];
  }
}

function saveHistory(history, key = STORAGE_KEYS.history) {
  localStorage.setItem(key, JSON.stringify(history));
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

// ---------------------------------------------------------------------------
// Nav bar
// ---------------------------------------------------------------------------

function renderNav(containerId = "nav") {
  const nav = document.getElementById(containerId);
  const current = location.pathname.split("/").pop() || "index.html";
  nav.className =
    "w-full border-b border-coal-800 bg-coal-900/60 px-4 py-3 flex flex-wrap gap-2 justify-center";
  for (const page of PAGES) {
    const a = document.createElement("a");
    a.href = page.href;
    a.textContent = page.label;
    const active = page.href === current;
    a.className =
      "px-3 py-1.5 rounded-lg text-sm font-medium transition " +
      (active
        ? "bg-emerald-500 text-black"
        : "text-gray-400 hover:text-gray-200 hover:bg-coal-800");
    if (active) a.setAttribute("aria-current", "page");
    nav.appendChild(a);
  }
}

// ---------------------------------------------------------------------------
// Generated panels. createPanel returns the body element to fill.
// ---------------------------------------------------------------------------

function createPanel(parent, id, title, { wide = false, onOpen } = {}) {
  const panel = document.createElement("div");
  panel.id = id;
  panel.className = `hidden ${wide ? "max-w-2xl" : "max-w-xl"} mx-auto bg-coal-900 border border-coal-700 rounded-2xl p-6 text-left shadow-2xl space-y-4`;
  panel.innerHTML = `
    <div class="flex justify-between items-center border-b border-coal-800 pb-3">
      <h2 class="text-lg font-bold text-gray-100"></h2>
      <button type="button" class="text-gray-500 hover:text-gray-300 text-sm">✕ Close</button>
    </div>
    <div></div>`;
  panel.querySelector("h2").textContent = title;
  panel.querySelector("button").onclick = () => Panels.hide(id);
  parent.appendChild(panel);
  Panels.register(id, { onOpen });
  return panel.lastElementChild;
}

// ---------------------------------------------------------------------------
// Settings: one panel, the same on every drill page. Every setting is saved
// and shared by all pages; each section says which drills it changes.
// ---------------------------------------------------------------------------

const LOCALES = [
  ["en-GB", "English (Great Britain)"], ["en-US", "English (United States)"],
  ["pl-PL", "Polish (Poland)"], ["de-DE", "German (Germany)"], ["fr-FR", "French (France)"],
  ["es-ES", "Spanish (Spain)"], ["it-IT", "Italian (Italy)"], ["pt-BR", "Portuguese (Brazil)"],
  ["ru-RU", "Russian (Russia)"], ["ja-JP", "Japanese (Japan)"], ["zh-CN", "Chinese (China)"],
  ["ko-KR", "Korean (South Korea)"], ["ar-SA", "Arabic (Saudi Arabia)"], ["hi-IN", "Hindi (India)"],
  ["nl-NL", "Dutch (Netherlands)"], ["sv-SE", "Swedish (Sweden)"], ["fi-FI", "Finnish (Finland)"],
  ["no-NO", "Norwegian (Norway)"], ["da-DK", "Danish (Denmark)"], ["tr-TR", "Turkish (Turkey)"],
  ["uk-UA", "Ukrainian (Ukraine)"], ["cs-CZ", "Czech (Czech Republic)"], ["hu-HU", "Hungarian (Hungary)"],
  ["ro-RO", "Romanian (Romania)"], ["el-GR", "Greek (Greece)"], ["he-IL", "Hebrew (Israel)"],
  ["th-TH", "Thai (Thailand)"], ["id-ID", "Indonesian (Indonesia)"], ["vi-VN", "Vietnamese (Vietnam)"],
];

// Mental Math question types. At least one stays on.
const OPS = [
  { id: "add", label: "Addition (+)" },
  { id: "sub", label: "Subtraction (−)" },
  { id: "mul", label: "Multiplication (×)" },
  { id: "div", label: "Division (÷)" },
  { id: "mod", label: "A number mod 7" },
  { id: "sum7", label: "Three numbers 0–6 added" },
  { id: "combo", label: "Combined (two steps)" },
];
const OPS_KEY = "doomsday_mentalmath_ops";

function loadOps() {
  try {
    const ids = JSON.parse(localStorage.getItem(OPS_KEY));
    const valid = Array.isArray(ids) ? ids.filter((id) => OPS.some((o) => o.id === id)) : [];
    if (valid.length) return valid;
  } catch (_) {}
  return OPS.map((o) => o.id);
}

function saveOps(ids) {
  localStorage.setItem(OPS_KEY, JSON.stringify(ids));
}

// Years in the range, as the parts the year-based drills ask about.
function centuriesInRange(range) {
  const out = [];
  for (let c = range.start - mod(range.start, 100); c <= range.end; c += 100) out.push(c);
  return out;
}

function yysInRange(range) {
  const out = [];
  for (let yy = 0; yy < 100; yy++) if (range.start + mod(yy - range.start, 100) <= range.end) out.push(yy);
  return out;
}

// `hooks` lets the page react: onRange(range), onFormat(), onMethod(id),
// and the weak-spot toggles { isWeak(), setWeak(on), isShared(), setShared(on) }.
function createSettingsPanel(parent, hooks) {
  const id = "settings-panel";
  const inputCls =
    "w-full bg-coal-950 border border-coal-800 rounded-xl px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-emerald-500";
  const section = (title, usedBy, inner) => `
    <section class="space-y-3 pt-4 first:pt-0 border-t border-coal-800 first:border-t-0">
      <div>
        <h3 class="text-sm font-semibold text-gray-200">${title}</h3>
        <p class="text-xs text-gray-500">${usedBy}</p>
      </div>
      ${inner}
    </section>`;
  const check = (name, value, label) => `
    <label class="flex items-center gap-3 cursor-pointer text-sm">
      <input type="checkbox" data-${name} value="${value}" class="accent-emerald-500 w-4 h-4" />
      <span class="text-gray-300">${label}</span></label>`;

  const body = createPanel(parent, id, "Settings", { wide: true, onOpen: () => fill() });
  body.className = "space-y-4";
  body.innerHTML =
    section("Year range", "Full Date, Century Anchor, Year Offset, Year Doomsday and Month's 0th Day ask only about years in this range.", `
      <div class="grid grid-cols-2 gap-4">
        <label class="space-y-1 block"><span class="text-xs text-gray-500 block">Start year</span>
          <input data-range-start type="number" min="${MIN_YEAR}" max="${MAX_YEAR}" class="${inputCls}" /></label>
        <label class="space-y-1 block"><span class="text-xs text-gray-500 block">End year</span>
          <input data-range-end type="number" min="${MIN_YEAR}" max="${MAX_YEAR}" class="${inputCls}" /></label>
      </div>
      <p data-range-error class="hidden text-xs text-red-400"></p>
      <button type="button" data-range-apply class="w-full py-2 bg-emerald-500 hover:bg-emerald-600 font-bold text-black rounded-xl text-sm transition">Apply range</button>`) +
    section("Date format", "How Full Date and Month's 0th Day show their dates.", `
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label class="space-y-1 block"><span class="text-xs text-gray-500 block">Language and region</span>
          <select data-fmt-locale class="${inputCls}">${LOCALES.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>
        <label class="space-y-1 block"><span class="text-xs text-gray-500 block">Day</span>
          <select data-fmt-day class="${inputCls}"><option value="2-digit">2 digits (01–31)</option><option value="numeric">Number (1–31)</option></select></label>
        <label class="space-y-1 block"><span class="text-xs text-gray-500 block">Month</span>
          <select data-fmt-month class="${inputCls}"><option value="long">Name (January)</option><option value="short">Short name (Jan)</option><option value="2-digit">2 digits (01–12)</option><option value="numeric">Number (1–12)</option></select></label>
      </div>
      <p class="text-xs text-gray-500">Calendar: proleptic Gregorian. Julian and historical calendars are coming later.</p>`) +
    section("Calculation method", "Which method the Calculation panel (C) shows first.", `<div data-methods class="flex flex-wrap gap-2"></div>`) +
    section("Weak spots", "Weak spots is saved per page. Shared bias is one setting for all drills.", `
      <div class="space-y-2">${check("weak", "1", "Weak spots on this page (W)")}${check("shared", "1", "Shared bias: average every drill's bias (B)")}</div>`) +
    section("Mental Math question types", "Which questions Mental Math asks. At least one stays on.", `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${OPS.map((o) => check("op", o.id, o.label)).join("")}</div>`);

  const $ = (sel) => body.querySelector(sel);

  // Year range.
  const applyRange = () => {
    const s = parseInt($("[data-range-start]").value, 10);
    const e = parseInt($("[data-range-end]").value, 10);
    const err = rangeError(s, e);
    $("[data-range-error]").textContent = err;
    $("[data-range-error]").classList.toggle("hidden", !err);
    if (err) return;
    const range = { start: s, end: e };
    saveYearRange(range);
    hooks.onRange(range);
  };
  $("[data-range-apply]").onclick = applyRange;
  body.querySelectorAll("[data-range-start], [data-range-end]").forEach((input) =>
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        applyRange();
      }
    }),
  );

  // Date format: applies at once.
  for (const sel of ["[data-fmt-locale]", "[data-fmt-day]", "[data-fmt-month]"]) {
    $(sel).onchange = () => {
      saveFormatConfig({
        locale: $("[data-fmt-locale]").value,
        options: { day: $("[data-fmt-day]").value, month: $("[data-fmt-month]").value },
      });
      hooks.onFormat();
    };
  }

  // Method.
  const methodsEl = $("[data-methods]");
  const methodButtons = METHODS.map((m) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = m.label;
    b.onclick = () => {
      saveMethod(m.id);
      hooks.onMethod(m.id);
      fill();
    };
    methodsEl.appendChild(b);
    return b;
  });

  // Weak spots and Mental Math types.
  $("[data-weak]").onchange = (ev) => hooks.setWeak(ev.target.checked);
  $("[data-shared]").onchange = (ev) => hooks.setShared(ev.target.checked);
  const opBoxes = [...body.querySelectorAll("[data-op]")];
  opBoxes.forEach((box) => {
    box.onchange = () => {
      const picked = opBoxes.filter((b) => b.checked).map((b) => b.value);
      if (!picked.length) {
        box.checked = true;
        return;
      }
      saveOps(picked);
    };
  });

  // Show the saved values (on open, and after changes made elsewhere).
  function fill() {
    const r = loadYearRange();
    $("[data-range-start]").value = r.start;
    $("[data-range-end]").value = r.end;
    $("[data-range-error]").classList.add("hidden");
    const f = loadFormatConfig();
    $("[data-fmt-locale]").value = f.locale;
    $("[data-fmt-day]").value = f.options.day;
    $("[data-fmt-month]").value = f.options.month;
    const method = loadMethod();
    METHODS.forEach((m, i) => {
      methodButtons[i].className =
        "px-3 py-1.5 rounded-lg text-xs font-medium transition " +
        (m.id === method ? "bg-emerald-500 text-black" : "bg-coal-800 text-gray-400 hover:text-gray-200");
    });
    $("[data-weak]").checked = hooks.isWeak();
    $("[data-shared]").checked = hooks.isShared();
    const ops = loadOps();
    opBoxes.forEach((b) => (b.checked = ops.includes(b.value)));
  }
  fill();
  return { refresh: fill };
}

// The tutorial (TUTORIAL_HTML, from assets/tutorial.js) in a panel.
function createTutorialPanel(parent) {
  const body = createPanel(parent, "tutorial-panel", "The Doomsday Method", { wide: true });
  body.className =
    "max-h-[60vh] overflow-y-auto pr-2 custom-scroll space-y-6 text-sm text-gray-400 leading-relaxed";
  body.innerHTML = typeof TUTORIAL_HTML === "string" ? TUTORIAL_HTML : "";
}

// ---------------------------------------------------------------------------
// Statistics: cubing-style rolling averages, daily trend, per-item breakdown.
// ---------------------------------------------------------------------------

// aoN drops the `trim` best and `trim` worst; a wrong answer is a DNF (the
// worst time). More than `trim` DNFs make the average a DNF.
const AVERAGES = [
  { n: 5, trim: 1 },
  { n: 12, trim: 1 },
  { n: 100, trim: 5 },
];

// Weak-spot practice doesn't count toward averages.
function isBenchmarkEntry(e) {
  return e.mode === undefined || e.mode === "random";
}

function averageOf(values, trim) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.filter((v) => v === Infinity).length > trim) return Infinity;
  const kept = sorted.slice(trim, sorted.length - trim);
  return kept.reduce((sum, v) => sum + v, 0) / kept.length;
}

// Returns { 5: {current, best}, 12: ..., 100: ..., pb }. Values are ms,
// Infinity for DNF, null when there aren't enough answers yet.
function rollingAverages(history) {
  const values = history.filter(isBenchmarkEntry).map((e) => (e.correct ? e.time : Infinity));
  const out = {};
  for (const { n, trim } of AVERAGES) {
    if (values.length < n) {
      out[n] = { current: null, best: null };
      continue;
    }
    let best = Infinity;
    for (let end = n; end <= values.length; end++) {
      best = Math.min(best, averageOf(values.slice(end - n, end), trim));
    }
    out[n] = { current: averageOf(values.slice(-n), trim), best };
  }
  const pb = values.reduce((min, v) => Math.min(min, v), Infinity);
  out.pb = pb === Infinity ? null : pb;
  return out;
}

function formatSeconds(ms) {
  if (ms === null) return "–";
  if (ms === Infinity) return "DNF";
  return (ms / 1000).toFixed(2);
}

function localDayKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// One point per day with answers that have a timestamp:
// { day, mean (ms, correct answers only, or null), accuracy (0-1) }.
function dailyTrend(history) {
  const days = new Map();
  for (const e of history) {
    if (e.at === undefined) continue;
    const key = localDayKey(e.at);
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(e);
  }
  return [...days.keys()].sort().map((day) => {
    const list = days.get(day);
    const correct = list.filter((e) => e.correct);
    return {
      day,
      mean: correct.length ? correct.reduce((s, e) => s + e.time, 0) / correct.length : null,
      accuracy: correct.length / list.length,
      count: list.length,
    };
  });
}

// Readable name for an item key ("yy:37", "m:1L", "c:1900", "d:24", "op:add").
function itemLabel(key) {
  const [kind, value] = key.split(":");
  if (kind === "yy") return `YY ${value}`;
  if (kind === "c") return `${value}s`;
  if (kind === "d") return `Day ${value}`;
  if (kind === "m") {
    const month = parseInt(value, 10);
    return value.endsWith("L") || value.endsWith("C")
      ? monthItemLabel(month, value.endsWith("L"))
      : monthName(month - 1);
  }
  if (kind === "op") {
    const names = { add: "Addition", sub: "Subtraction", mul: "Multiplication", div: "Division",
      mod: "mod 7", sum7: "Sum mod 7", combo: "Combined" };
    return names[value] || value;
  }
  return key;
}

// Per item: count, accuracy, and mean time of its last 5 correct answers.
// Slowest first; items with no correct answer yet come first.
function breakdownRows(history, keyOf) {
  const groups = new Map();
  for (const e of history) {
    const key = keyOf(e);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }
  const rows = [...groups].map(([key, list]) => {
    const recent = list.filter((e) => e.correct).slice(-5);
    return {
      key,
      count: list.length,
      accuracy: list.filter((e) => e.correct).length / list.length,
      recent: recent.length ? recent.reduce((s, e) => s + e.time, 0) / recent.length : null,
    };
  });
  const sortValue = (r) => (r.recent === null ? Infinity : r.recent);
  return rows.sort((a, b) => sortValue(b) - sortValue(a));
}

// ---------------------------------------------------------------------------
// Weak-spot practice: items you get wrong or answer slowly come up more often.
//
//   weight = 1
//     + 3 * (wrong answers among its last 5)
//     + 2 * max(0, its mean of last 5 correct / median of all items' means - 1)
//     + 3 if never seen
// ---------------------------------------------------------------------------

// Returns weightOf(key), built from `history` grouped by keyOf(entry).
function makeWeightFn(history, keyOf) {
  const groups = new Map();
  for (const e of history) {
    const key = keyOf(e);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }
  const means = new Map();
  for (const [key, list] of groups) {
    const recent = list.filter((e) => e.correct).slice(-5);
    if (recent.length) means.set(key, recent.reduce((s, e) => s + e.time, 0) / recent.length);
  }
  const sorted = [...means.values()].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length
    ? sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
    : 0;

  const weightOf = (key) => {
    const list = groups.get(key);
    if (!list) return 1 + 3;
    const wrong = list.slice(-5).filter((e) => !e.correct).length;
    const mean = means.get(key);
    const slow = mean !== undefined && median > 0 ? Math.max(0, mean / median - 1) : 0;
    return 1 + 3 * wrong + 2 * slow;
  };
  weightOf.seen = (key) => groups.has(key);
  return weightOf;
}

function weightedPick(list, weightOf) {
  const weights = list.map(weightOf);
  let r = Math.random() * weights.reduce((s, w) => s + w, 0);
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r < 0) return list[i];
  }
  return list[list.length - 1];
}

// ---------------------------------------------------------------------------
// Question parts. Every answer is tagged with keys for the parts of its
// question, one per dimension: century "c:1900", year digits "yy:37",
// month "m:3" / "m:1L" / "m:1C", day "d:24", Mental Math type "op:add".
// Each dimension gets its own weak-spot bias, so pages with many possible
// questions pick part by part.
// ---------------------------------------------------------------------------

const DIMENSIONS = [
  { id: "c", label: "Century" },
  { id: "yy", label: "Year (YY)" },
  { id: "m", label: "Month" },
  { id: "d", label: "Day" },
  { id: "op", label: "Type" },
];

const keyDim = (key) => key.split(":")[0];

function yearKeys(year) {
  const yy = mod(year, 100);
  return [`c:${year - yy}`, `yy:${pad2(yy)}`];
}

function dateKeys(date) {
  const year = date.getUTCFullYear();
  return [
    ...yearKeys(year),
    monthItemKey(date.getUTCMonth() + 1, isLeapYear(year)),
    `d:${date.getUTCDate()}`,
  ];
}

// Keys of a saved answer. Older answers have only `item`, a `date` (Full
// Date) or the question text ("2026" on Year Doomsday, "1900s" on Century).
function entryKeys(e) {
  if (e.keys) return e.keys;
  if (e.item) return [e.item];
  if (e.date) return dateKeys(new Date(e.date));
  if (typeof e.question === "string") {
    let m = e.question.match(/^(\d+)00s$/);
    if (m) return [`c:${m[1]}00`];
    m = e.question.match(/^\d{1,4}$/);
    if (m) return yearKeys(parseInt(e.question, 10));
  }
  return [];
}

function entryKey(e, dim) {
  return entryKeys(e).find((k) => keyDim(k) === dim) || null;
}

// Answer histories of every drill, for the shared weak-spot bias.
const DRILL_HISTORY_KEYS = DRILLS.map((d) => d.storageKey);
const SHARED_WEAK_KEY = "doomsday_weak_shared";

function loadSharedWeak() {
  return localStorage.getItem(SHARED_WEAK_KEY) !== "0"; // on by default
}

function saveSharedWeak(on) {
  localStorage.setItem(SHARED_WEAK_KEY, on ? "1" : "0");
}

// One history's bias: weightOf(key), with weightOf.seen(key).
function historyWeightFn(history) {
  const byDim = new Map();
  for (const { id } of DIMENSIONS) byDim.set(id, makeWeightFn(history, (e) => entryKey(e, id)));
  const weightOf = (key) => byDim.get(keyDim(key))(key);
  weightOf.seen = (key) => byDim.get(keyDim(key)).seen(key);
  return weightOf;
}

// The bias a page picks with. Without sharing: from this page's answers.
// Shared: for each key, the average of the biases of every page that has
// answered it (a key no page has seen counts as never seen).
function weakWeightFn(ownKey, ownHistory, shared) {
  const own = historyWeightFn(ownHistory);
  if (!shared) return own;
  const all = DRILL_HISTORY_KEYS.map((key) =>
    key === ownKey ? own : historyWeightFn(loadHistory(key)),
  );
  return (key) => {
    const seen = all.filter((w) => w.seen(key));
    if (!seen.length) return 1 + 3;
    return seen.reduce((sum, w) => sum + w(key), 0) / seen.length;
  };
}

// Weak-spot pickers, part by part.

// A year in range: YY by its bias, then the century by its bias.
function weakYear(range, weightOf) {
  const firstYear = (yy) => range.start + mod(yy - range.start, 100);
  const yys = [];
  for (let yy = 0; yy < 100; yy++) if (firstYear(yy) <= range.end) yys.push(yy);
  const yy = weightedPick(yys, (v) => weightOf(`yy:${pad2(v)}`));
  const years = [];
  for (let y = firstYear(yy); y <= range.end; y += 100) years.push(y);
  return weightedPick(years, (y) => weightOf(yearKeys(y)[0]));
}

// A month item that fits `year` (leap or common January and February).
function weakMonth(year, weightOf) {
  const leap = isLeapYear(year);
  const items = MONTH_ITEMS.filter((m) => m.month > 2 || m.leap === leap);
  return weightedPick(items, (m) => weightOf(monthItemKey(m.month, m.leap))).month;
}

function weakDate(range, weightOf) {
  const year = weakYear(range, weightOf);
  const month = weakMonth(year, weightOf);
  const days = Array.from({ length: makeDate(year, month, 0).getUTCDate() }, (_, i) => i + 1);
  const day = weightedPick(days, (d) => weightOf(`d:${d}`));
  return makeDate(year, month - 1, day);
}

// Stats panel for one history list. Returns { history, add(entry), render, averages }.
// The breakdown has a tab for each question part found in the answers.
function createStatsPanel(parent, storageKey, { exportName, bucketSeconds = 3 } = {}) {
  const groups = DIMENSIONS.map((d) => ({ label: d.label, keyOf: (e) => entryKey(e, d.id) }));
  const id = "stats-panel";
  const stats = { history: loadHistory(storageKey) };
  const body = createPanel(parent, id, "Statistics", {
    wide: true,
    onOpen: () => stats.render(),
  });
  body.className = "space-y-6";
  const tile = (label, statId) => `
    <div class="bg-coal-950 p-3 rounded-xl border border-coal-800">
      <div class="text-xs text-gray-500 uppercase">${label}</div>
      <div data-stat="${statId}" class="text-xl font-bold text-gray-200 mt-1"></div>
    </div>`;
  const smallBtn =
    "px-3 py-1.5 bg-coal-800 hover:bg-coal-700 text-xs rounded-lg font-medium transition";
  const avgRows = AVERAGES.map(
    ({ n }) => `<tr class="border-t border-coal-800">
      <td class="py-1.5 px-3 text-gray-400">ao${n}</td>
      <td data-avg="${n}-current" class="py-1.5 px-3 text-gray-200"></td>
      <td data-avg="${n}-best" class="py-1.5 px-3 text-gray-200"></td></tr>`,
  ).join("");
  body.innerHTML = `
    <div class="grid grid-cols-3 gap-3 text-center">
      ${tile("Answers", "total")}${tile("Accuracy", "accuracy")}${tile("Best Single", "pb")}
    </div>
    <div>
      <h3 class="text-sm font-semibold text-gray-400 mb-2">Averages (seconds; a wrong answer is a DNF)</h3>
      <table class="w-full text-sm font-mono bg-coal-950 rounded-xl border border-coal-800 text-left">
        <thead><tr class="text-xs text-gray-500 uppercase font-sans">
          <th class="py-1.5 px-3 font-medium"></th>
          <th class="py-1.5 px-3 font-medium">Current</th>
          <th class="py-1.5 px-3 font-medium">Best</th></tr></thead>
        <tbody>${avgRows}</tbody>
      </table>
      <p class="text-xs text-gray-600 mt-1">ao5 and ao12 drop the best and worst answer, ao100 the best and worst 5. Weak-spot practice isn't counted.</p>
    </div>
    <a href="stats.html?drill=${storageKey}" class="flex items-center justify-between px-4 py-3 rounded-xl bg-coal-950 border border-coal-800 hover:border-emerald-500/60 text-sm text-gray-300 transition">
      <span>Progress, heatmaps, mix-ups and more</span><span class="text-emerald-400">All stats →</span></a>
    <div data-breakdown-box class="hidden">
      <div class="flex flex-wrap justify-between items-center gap-2 mb-2">
        <h3 class="text-sm font-semibold text-gray-400">Slowest Items</h3>
        <div data-breakdown-tabs class="flex gap-1"></div>
      </div>
      <table class="w-full text-sm bg-coal-950 rounded-xl border border-coal-800 text-left">
        <thead><tr class="text-xs text-gray-500 uppercase">
          <th class="py-1.5 px-3 font-medium">Item</th>
          <th class="py-1.5 px-3 font-medium text-right">Answers</th>
          <th class="py-1.5 px-3 font-medium text-right">Accuracy</th>
          <th class="py-1.5 px-3 font-medium text-right">Last 5 correct</th></tr></thead>
        <tbody data-breakdown></tbody>
      </table>
      <button type="button" data-show-all class="mt-2 text-xs text-gray-500 hover:text-gray-300"></button>
    </div>
    <div>
      <h3 class="text-sm font-semibold text-gray-400 mb-2">Time Distribution (correct answers)</h3>
      <div class="bg-coal-950 p-4 rounded-xl border border-coal-800 h-40 flex items-end">
        <div data-empty class="text-xs text-gray-600 m-auto">No correct answers yet.</div>
        <svg data-chart class="w-full h-full hidden"></svg>
      </div>
    </div>
    <div class="flex flex-wrap gap-2 pt-2 border-t border-coal-800 justify-between items-center">
      <div class="flex gap-2">
        <button type="button" data-export class="${smallBtn}">Export JSON</button>
        <button type="button" data-import class="${smallBtn}">Import JSON</button>
        <input type="file" accept=".json,application/json" class="hidden" />
      </div>
      <button type="button" data-reset class="px-3 py-1.5 bg-red-950/40 text-red-400 hover:bg-red-900/40 border border-red-900/50 text-xs rounded-lg font-medium transition">Delete History</button>
    </div>`;

  const $ = (sel) => body.querySelector(sel);
  const save = () => saveHistory(stats.history, storageKey);

  stats.add = (entry) => {
    stats.history.push(entry);
    save();
    if (Panels.isOpen(id)) stats.render();
  };

  stats.averages = () => rollingAverages(stats.history);

  let groupIndex = 0;
  let showAll = false;

  function renderBreakdown() {
    const box = $("[data-breakdown-box]");
    const usable = groups.filter((g) => stats.history.some((e) => g.keyOf(e)));
    box.classList.toggle("hidden", usable.length === 0);
    if (!usable.length) return;
    if (groupIndex >= usable.length) groupIndex = 0;

    const tabs = $("[data-breakdown-tabs]");
    tabs.innerHTML = "";
    if (usable.length > 1) {
      usable.forEach((g, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = g.label;
        btn.className =
          "px-2 py-1 rounded-lg text-xs font-medium transition " +
          (i === groupIndex ? "bg-emerald-500 text-black" : "bg-coal-800 text-gray-400 hover:text-gray-200");
        btn.onclick = () => {
          groupIndex = i;
          renderBreakdown();
        };
        tabs.appendChild(btn);
      });
    }

    const rows = breakdownRows(stats.history, usable[groupIndex].keyOf);
    const shown = showAll ? rows : rows.slice(0, 15);
    const tbody = $("[data-breakdown]");
    tbody.innerHTML = "";
    for (const r of shown) {
      const tr = document.createElement("tr");
      tr.className = "border-t border-coal-800";
      const cells = [
        itemLabel(r.key),
        r.count,
        `${Math.round(r.accuracy * 100)}%`,
        r.recent === null ? "–" : `${formatSeconds(r.recent)}s`,
      ];
      cells.forEach((text, i) => {
        const td = document.createElement("td");
        td.className = `py-1.5 px-3 ${i ? "text-right font-mono text-gray-300" : "text-gray-200"}`;
        td.textContent = text;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    const toggle = $("[data-show-all]");
    toggle.classList.toggle("hidden", rows.length <= 15);
    toggle.textContent = showAll ? "Show top 15" : `Show all ${rows.length}`;
  }

  $("[data-show-all]").onclick = () => {
    showAll = !showAll;
    renderBreakdown();
  };

  stats.render = () => {
    const h = stats.history;
    const correct = h.filter((d) => d.correct);
    $('[data-stat="total"]').textContent = h.length;
    $('[data-stat="accuracy"]').textContent =
      `${h.length ? Math.round((correct.length / h.length) * 100) : 0}%`;

    const avg = stats.averages();
    $('[data-stat="pb"]').textContent = avg.pb === null ? "–" : `${formatSeconds(avg.pb)}s`;
    for (const { n } of AVERAGES) {
      $(`[data-avg="${n}-current"]`).textContent = formatSeconds(avg[n].current);
      $(`[data-avg="${n}-best"]`).textContent = formatSeconds(avg[n].best);
    }


    renderBreakdown();

    const svg = $("[data-chart]");
    $("[data-empty]").classList.toggle("hidden", correct.length > 0);
    svg.classList.toggle("hidden", correct.length === 0);
    if (!correct.length) return;
    drawHistogram(svg, correct, bucketSeconds);
  };

  $("[data-export]").onclick = () => {
    const blob = new Blob([JSON.stringify(stats.history, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportName || storageKey}_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const fileInput = $('input[type="file"]');
  $("[data-import]").onclick = () => fileInput.click();
  fileInput.onchange = () => {
    const file = fileInput.files[0];
    fileInput.value = ""; // allow importing the same file again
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
        alert("Import failed: expected a list of answers, like the files Export JSON creates.");
        return;
      }
      const valid = parsed.filter(isValidHistoryEntry);
      const skipped = parsed.length - valid.length;
      if (parsed.length > 0 && valid.length === 0) {
        alert("Import failed: none of the entries in the file look like answers.");
        return;
      }
      const question =
        `Replace your current ${stats.history.length} answers with ${valid.length} from the file?` +
        (skipped ? `\n${skipped} invalid entries will be skipped.` : "");
      if (!confirm(question)) return;
      stats.history = valid;
      save();
      stats.render();
      if (stats.onChange) stats.onChange();
      alert(`Imported ${valid.length} answers.`);
    };
    reader.onerror = () => alert("Import failed: the file couldn't be read.");
    reader.readAsText(file);
  };

  $("[data-reset]").onclick = () => {
    if (confirm("Delete all your saved answers on this page? This can't be undone.")) {
      stats.history = [];
      localStorage.removeItem(storageKey);
      stats.render();
      if (stats.onChange) stats.onChange();
    }
  };

  return stats;
}

function drawHistogram(svg, solves, bucketSeconds) {
  const NS = "http://www.w3.org/2000/svg";
  const n = 6;
  const labels = Array.from({ length: n }, (_, i) =>
    i < n - 1 ? `${i * bucketSeconds}-${(i + 1) * bucketSeconds}s` : `${i * bucketSeconds}s+`,
  );
  const buckets = new Array(n).fill(0);
  solves.forEach((s) => {
    buckets[Math.min(Math.floor(s.time / (bucketSeconds * 1000)), n - 1)]++;
  });

  svg.innerHTML = "";
  const maxCount = Math.max(...buckets);
  const width = svg.clientWidth || 500;
  const height = 120;
  const maxBar = 80;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const slot = width / n;
  const barWidth = slot * 0.85;
  const gap = slot * 0.15;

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

  buckets.forEach((count, i) => {
    const h = maxCount ? (count / maxCount) * maxBar : 0;
    const x = i * slot + gap / 2;
    const y = height - 25 - h;
    const rect = document.createElementNS(NS, "rect");
    rect.setAttribute("x", x);
    rect.setAttribute("y", y);
    rect.setAttribute("width", barWidth);
    rect.setAttribute("height", h);
    rect.setAttribute("fill", "#10b981");
    rect.setAttribute("rx", "4");
    svg.appendChild(rect);
    if (count) addText(x + barWidth / 2, y - 8, "#9ca3af", count);
    addText(x + barWidth / 2, height - 4, "#6b7280", labels[i]);
  });
}
