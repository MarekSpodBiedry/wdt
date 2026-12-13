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

// Pages shown in the nav bar.
const PAGES = [
  { href: "index.html", label: "Full Date" },
  { href: "century.html", label: "Century Anchor" },
  { href: "year-offset.html", label: "Year Offset" },
  { href: "year.html", label: "Year Doomsday" },
  { href: "month-code.html", label: "Month Code" },
  { href: "day-mod.html", label: "Day mod 7" },
  { href: "month-zero.html", label: "Month's 0th Day" },
  { href: "mental-math.html", label: "Mental Math" },
];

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
    (e.item === undefined || typeof e.item === "string")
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

// Year range panel. Calls onApply(range) after saving a valid range.
function createRangePanel(parent, onApply) {
  const id = "range-panel";
  const inputCls =
    "w-full bg-coal-950 border border-coal-800 rounded-xl px-3 py-2 text-gray-200 focus:outline-none focus:border-emerald-500";
  const body = createPanel(parent, id, "Year Range", {
    onOpen() {
      const r = loadYearRange();
      body.querySelector("#range-start").value = r.start;
      body.querySelector("#range-end").value = r.end;
      body.querySelector("#range-error").classList.add("hidden");
    },
  });
  body.className = "space-y-4";
  body.innerHTML = `
    <div class="grid grid-cols-2 gap-4 text-sm">
      <label class="space-y-1 block">
        <span class="text-xs text-gray-500 uppercase block">Start Year</span>
        <input id="range-start" type="number" min="${MIN_YEAR}" max="${MAX_YEAR}" class="${inputCls}" />
      </label>
      <label class="space-y-1 block">
        <span class="text-xs text-gray-500 uppercase block">End Year</span>
        <input id="range-end" type="number" min="${MIN_YEAR}" max="${MAX_YEAR}" class="${inputCls}" />
      </label>
    </div>
    <p id="range-error" class="hidden text-xs text-red-400"></p>
    <button type="button" class="w-full py-2.5 bg-emerald-500 hover:bg-emerald-600 font-bold text-black rounded-xl text-sm transition">Apply</button>`;

  const apply = () => {
    const s = parseInt(body.querySelector("#range-start").value, 10);
    const e = parseInt(body.querySelector("#range-end").value, 10);
    const err = rangeError(s, e);
    const errEl = body.querySelector("#range-error");
    if (err) {
      errEl.textContent = err;
      errEl.classList.remove("hidden");
      return;
    }
    const range = { start: s, end: e };
    saveYearRange(range);
    Panels.hide(id);
    onApply(range);
  };
  body.querySelector("button").onclick = apply;
  body.querySelectorAll("input").forEach((input) =>
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        apply();
      }
    }),
  );
}

// Stats panel for one history list. Returns { history, add(entry), render }.
function createStatsPanel(parent, storageKey, { exportName, bucketSeconds = 3 } = {}) {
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
  body.innerHTML = `
    <div class="grid grid-cols-3 gap-3 text-center">
      ${tile("Answers", "total")}${tile("Avg. Time (correct)", "avg")}${tile("Accuracy", "accuracy")}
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

  stats.render = () => {
    const h = stats.history;
    const correct = h.filter((d) => d.correct);
    $('[data-stat="total"]').textContent = h.length;
    $('[data-stat="accuracy"]').textContent =
      `${h.length ? Math.round((correct.length / h.length) * 100) : 0}%`;
    const avg = correct.length
      ? correct.reduce((sum, d) => sum + d.time, 0) / correct.length
      : 0;
    $('[data-stat="avg"]').textContent = `${(avg / 1000).toFixed(2)}s`;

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
