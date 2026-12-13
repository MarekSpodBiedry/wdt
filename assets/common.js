// Shared code for all Weekday Trainer pages.

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MIN_YEAR = 1;
const MAX_YEAR = 9999;
const DAY_MS = 86400000;

// Weekdays use Doomsday numbering (Sunday = 0), matching Date#getUTCDay().
// Answer buttons run Monday first. Names come from weekdayName(), in the
// language picked in Settings.
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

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
  { href: "mod-7.html", label: "Mod 7", storageKey: "doomsday_drill_mod7", answerType: "residue" },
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

// ---------------------------------------------------------------------------
// Names and numbers in the language picked in Settings (Date format). Every
// month name, weekday name, date and time shown goes through these.
// ---------------------------------------------------------------------------

const appLocale = () => loadFormatConfig().locale;

const capitalize = (s) => s.charAt(0).toLocaleUpperCase(appLocale()) + s.slice(1);

// A month: style "long" (January), "short" (Jan), "numeric" (1) or
// "2-digit" (01), as Intl gives them for the locale. By default the month
// style picked in Settings, so every month shown matches it.
function monthName(monthIndex, style = loadFormatConfig().options.month) {
  return capitalize(
    makeDate(2000, monthIndex, 1).toLocaleDateString(appLocale(), { month: style, timeZone: "UTC" }),
  );
}

// Weekday name, Sunday = 0. style "long" (Monday) or "short" (Mon).
function weekdayName(day, style = "long") {
  // 1 January 2023 was a Sunday.
  return capitalize(
    makeDate(2023, 0, 1 + day).toLocaleDateString(appLocale(), { weekday: style, timeZone: "UTC" }),
  );
}

// A number with the locale's decimal separator, e.g. 1.23 or 1,23.
function localNumber(n, digits) {
  return n.toLocaleString(appLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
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
    <strong>${s.anchor} (${weekdayName(s.anchor)})</strong>.</p>`;
}

function explainYear(s, n = 2) {
  return `<p><strong>${n}. Year (YY = ${s.YY}):</strong><br>
    &bull; ${s.YY} &divide; 12 = <strong>${s.a}</strong>, remainder <strong>${s.b}</strong>.<br>
    &bull; ${s.b} &divide; 4 = <strong>${s.c}</strong> (rounded down).<br>
    &bull; Year Doomsday: (${s.anchor} + ${s.a} + ${s.b} + ${s.c}) mod 7 =
      <strong>${s.yearDoomsday} (${weekdayName(s.yearDoomsday)})</strong>.</p>`;
}

function monthAnchorRule(year, month) {
  const leap = isLeapYear(year);
  const leapNote = leap
    ? `${year} is a leap year`
    : `${year} is not a leap year`;
  // Month names follow Settings (language and month style).
  const m = (n) => monthName(n - 1);
  switch (month) {
    case 1:
      return `${m(1)}: the 3rd, or the 4th in leap years. ${leapNote}.`;
    case 2:
      return `${m(2)}: the last day, so the 28th, or the 29th in leap years. ${leapNote}.`;
    case 3:
      return `${m(3)}: Pi Day, the 14th.`;
    case 5:
    case 9:
      return `${m(5)} and ${m(9)}: “9-to-5”, so the 9th of ${m(5)} and the 5th of ${m(9)}.`;
    case 7:
    case 11:
      return `${m(7)} and ${m(11)}: “7-Eleven”, so the 11th of ${m(7)} and the 7th of ${m(11)}.`;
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
    <strong>${s.result} (${weekdayName(s.result)})</strong>.</p>`;
}

// ---------------------------------------------------------------------------
// Calculation methods, picked separately for the year and the month. The
// choice is saved and shared by all pages.
//
//   Year Doomsday Y = century anchor + year part:
//     ÷12:          a + b + c   (YY = 12a + b, c = b ÷ 4)
//     Odd + 11:     7 − (odd + 11 count mod 7)
//     YY + YY ÷ 4:  YY + floor(YY ÷ 4)
//     Lookup:       the year offset of YY, known by heart (0-6)
//   All agree mod 7: 12a + b + 3a + c = 15a + b + c, and 15a = a (mod 7).
//
//   Month:
//     Doomsday days: weekday = Y + (D − the month's Doomsday day)
//     Month codes:   weekday = Y + M + D, with M = (−Doomsday day) mod 7
// ---------------------------------------------------------------------------

const YEAR_METHODS = [
  { id: "div12", label: "÷12" },
  { id: "odd11", label: "Odd + 11" },
  { id: "yy4", label: "YY + YY÷4" },
  { id: "lookup", label: "Lookup" },
];
const MONTH_METHODS = [
  { id: "doomsday", label: "Doomsday days" },
  { id: "codes", label: "Month codes" },
];
const METHOD_KEYS = { year: "doomsday_year_method", month: "doomsday_month_method" };

// Returns { year, month }. Older versions saved one method, where "codes"
// meant YY + YY÷4 with month codes.
function loadMethods() {
  const old = localStorage.getItem(STORAGE_KEYS.method);
  const year = localStorage.getItem(METHOD_KEYS.year) ?? (old === "codes" ? "yy4" : old);
  const month = localStorage.getItem(METHOD_KEYS.month) ?? (old === "codes" ? "codes" : "doomsday");
  return {
    year: YEAR_METHODS.some((m) => m.id === year) ? year : "div12",
    month: MONTH_METHODS.some((m) => m.id === month) ? month : "doomsday",
  };
}

function saveMethods(methods) {
  localStorage.setItem(METHOD_KEYS.year, methods.year);
  localStorage.setItem(METHOD_KEYS.month, methods.month);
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

// The year part before any mod 7, by year method (for the Mod 7 drill).
function rawYearPart(yy, yearMethod) {
  if (yearMethod === "odd11") return 7 - odd11Steps(yy).rem; // 1-7
  if (yearMethod === "yy4") return yy + Math.floor(yy / 4); // 0-123
  if (yearMethod === "lookup") return yearOffset(yy); // 0-6
  const b = yy % 12;
  return Math.floor(yy / 12) + b + Math.floor(b / 4); // 0-21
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
      <strong>${s.yearDoomsday} (${weekdayName(s.yearDoomsday)})</strong>.</p>`;
}

function explainYearYY4(s, n = 2) {
  const q = Math.floor(s.YY / 4);
  const off = yearOffset(s.YY);
  return `<p><strong>${n}. Year, YY + YY &divide; 4 (YY = ${s.YY}):</strong><br>
    &bull; ${s.YY} + ${q} (${s.YY} &divide; 4, rounded down) = ${s.YY + q},
      and ${s.YY + q} mod 7 = <strong>${off}</strong>.<br>
    &bull; Year Doomsday: (${s.anchor} + ${off}) mod 7 =
      <strong>${s.yearDoomsday} (${weekdayName(s.yearDoomsday)})</strong>.</p>`;
}

function explainYearLookup(s, n = 2) {
  const off = yearOffset(s.YY);
  return `<p><strong>${n}. Year, lookup (YY = ${s.YY}):</strong><br>
    &bull; From memory: the year offset of ${pad2(s.YY)} is <strong>${off}</strong>
      (the Year Offset drill and the Cheat Sheet have the table).<br>
    &bull; Year Doomsday: (${s.anchor} + ${off}) mod 7 =
      <strong>${s.yearDoomsday} (${weekdayName(s.yearDoomsday)})</strong>.</p>`;
}

const yearStepFor = (yearMethod) =>
  ({ odd11: explainYearOdd11, yy4: explainYearYY4, lookup: explainYearLookup })[yearMethod] || explainYear;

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
    <strong>${s.result} (${weekdayName(s.result)})</strong>.</p>`;
}

// Year Doomsday of `year`, explained with methods.year.
function explainYearDoomsday(year, methods) {
  const s = doomsdaySteps(makeDate(year, 0, 1));
  return explainCentury(s, 1) + yearStepFor(methods.year)(s, 2);
}

// Weekday of `date`, explained with { year, month } methods.
function explainDate(date, methods) {
  const s = doomsdaySteps(date);
  const start = explainCentury(s, 1) + yearStepFor(methods.year)(s, 2);
  return methods.month === "codes"
    ? start + explainMonthCode(s.year, s.month, 3) + explainCodesResult(s)
    : start + explainMonth(s, 3) + explainResult(s);
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

// Year offset of `yy` (0-99), explained with methods.year.
function explainYearOffset(yy, methods) {
  const off = yearOffset(yy);
  const result = `<p class="pt-2 border-t border-coal-800 text-base text-gray-300">
    <strong>Year offset of ${pad2(yy)}: ${off}</strong>.</p>`;
  if (methods.year === "odd11") {
    const o = odd11Steps(yy);
    const step = (x, next) => (x % 2 ? `${x} is odd, add 11: ${next}` : `${x} is even, keep it`);
    return `<p>&bull; ${step(yy, o.first)}.<br>
      &bull; Halve it: ${o.half}.<br>
      &bull; ${step(o.half, o.second)}.<br>
      &bull; ${o.second} mod 7 = ${o.rem}, and 7 &minus; ${o.rem} = ${7 - o.rem}${o.offset === 7 - o.rem ? "" : " (= 0)"}.</p>${result}`;
  }
  if (methods.year === "lookup") {
    const q = Math.floor(yy / 4);
    return `<p>&bull; Know it by heart: ${pad2(yy)} &rarr; ${off}. The Cheat Sheet has all 100.<br>
      &bull; To check: ${yy} + ${q} = ${yy + q}, and ${yy + q} mod 7 = ${off}.</p>${result}`;
  }
  if (methods.year === "yy4") {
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
// { year, month } methods. It equals (Y + M) mod 7.
function explainMonthZero(year, month, methods) {
  const s = doomsdaySteps(makeDate(year, month - 1, 1));
  const leap = isLeapYear(year);
  const zero = makeDate(year, month - 1, 0).getUTCDay();
  let monthStep;
  if (methods.month === "codes") {
    const M = monthCode(month, leap);
    monthStep = `${explainMonthCode(year, month, 3)}
      <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
      <strong>Result:</strong> (Y + M) mod 7 = (${s.yearDoomsday} + ${M}) mod 7 =
      <strong>${zero} (${weekdayName(zero)})</strong>.</p>`;
  } else {
    monthStep = `<p><strong>3. Month:</strong><br>
      &bull; ${monthAnchorRule(year, month)}<br>
      &bull; The 0th is ${s.monthAnchor} days before the ${ordinal(s.monthAnchor)}.</p>
      <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
      <strong>Result:</strong> (${s.yearDoomsday} &minus; ${s.monthAnchor}) mod 7 =
      <strong>${zero} (${weekdayName(zero)})</strong>.</p>`;
  }
  return explainCentury(s, 1) + yearStepFor(methods.year)(s, 2) + monthStep;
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

// A month for the Month Code drill and stats: in the month style from
// Settings, with Jan/Feb tagged leap or common.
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
//
// Every answer saved with ANSWER_VERSION 1 carries (see submit() in drill.js):
//   v              answer format version (ANSWER_VERSION)
//   id             unique id, so backups from several devices can be merged
//   question, keys the text shown and the question's parts ("yy:26", ...)
//   q              the whole question, as the drill made it
//   given, expected  the answer picked and the right one (0-6)
//   correct, time  right or wrong, and the time to answer (ms)
//   shownAt, at    when the question appeared and when it was answered (ms)
//   mode, bias     "random" or "weak", and each key's weak-spot weight then
//   input, peeked  "key" or "click"; was the Calculation panel open first
//   session, n     this page visit's id and the answer's number in it
//   settings       { methods, range, mod7, shared } in use
//   tz, touch      time zone offset (minutes) and a touch screen or not
// Older answers lack some fields, so every field but time and correct stays
// optional when loading. Changing these fields bumps ANSWER_VERSION, and
// answers of every older version must still load (see the backup rule below).
// ---------------------------------------------------------------------------

const ANSWER_VERSION = 1;

function newAnswerId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// Answers saved before ids existed get one made from their content, so the
// same old answer gets the same id on every device and merges as one.
function legacyAnswerId(e) {
  const s = JSON.stringify(e);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822519) ^ (h2 >>> 13);
  }
  return `legacy-${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

const withId = (e) => (e.id ? e : { id: legacyAnswerId(e), ...e });

const isOptional = (v, test) => v === undefined || test(v);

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
    [e.given, e.expected].every((v) => v === undefined || (Number.isInteger(v) && v >= 0 && v <= 6)) &&
    isOptional(e.id, (v) => typeof v === "string" && v.length > 0) &&
    isOptional(e.v, Number.isInteger) &&
    isOptional(e.session, (v) => typeof v === "string") &&
    isOptional(e.n, Number.isInteger) &&
    isOptional(e.shownAt, Number.isFinite) &&
    isOptional(e.input, (v) => v === "key" || v === "click") &&
    isOptional(e.peeked, (v) => typeof v === "boolean")
  );
}

// ---------------------------------------------------------------------------
// Answer storage: IndexedDB, the browser's database. One record per answer,
// so saving an answer writes only that answer, and space is a share of the
// disk instead of localStorage's ~5 MB. Settings stay in localStorage.
//
// Records: { drill, id, seq, e } where `e` is the answer exactly as listed
// above ANSWER_VERSION and `seq` keeps the order answers were saved in.
// DB_VERSION is the database layout, separate from EXPORT_VERSION; changing
// the layout bumps it and upgrades older databases in onupgradeneeded.
//
// Pages read answers synchronously (loadHistory) from a copy kept in memory,
// filled once by whenStoreReady() before the page starts. If IndexedDB isn't
// available (very old browser), answers stay in localStorage as before.
//
// Answers from older versions of the app, kept in localStorage, are moved
// into the database the first time, then removed from localStorage.
// ---------------------------------------------------------------------------

const DB_NAME = "weekday-trainer";
const DB_VERSION = 1;
const historyCache = new Map(); // drill key -> answers, in saved order
let answerDb = null; // null: localStorage mode
let nextSeq = 1;
let storeReadyPromise = null;
let warnedStorageFull = false;

function warnStorageFull() {
  if (warnedStorageFull) return;
  warnedStorageFull = true;
  alert("The browser's storage for this site is full, so new answers aren't being saved. " +
    "Export a backup, then delete answers you don't need.");
}

const idbRequest = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const idbDone = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });

function openAnswerDb() {
  const req = indexedDB.open(DB_NAME, DB_VERSION);
  req.onupgradeneeded = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains("answers")) {
      const store = db.createObjectStore("answers", { keyPath: ["drill", "id"] });
      store.createIndex("drill", "drill");
    }
  };
  return idbRequest(req);
}

const readLocalAnswers = (key) => {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data.filter(isValidHistoryEntry).map(withId) : [];
  } catch (_) {
    return [];
  }
};

// Opens the database, moves old localStorage answers in, loads everything
// into memory and asks the browser to keep the data. Safe to call many
// times; pages wait for it before they start.
function whenStoreReady() {
  if (!storeReadyPromise) storeReadyPromise = initStore();
  return storeReadyPromise;
}

async function initStore() {
  // Ask the browser not to clear this site's data on its own (Safari clears
  // sites not visited for 7 days; others clear when space runs low).
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persisted().then((on) => on || navigator.storage.persist()).catch(() => {});
  }

  if (typeof indexedDB === "undefined") return; // localStorage mode
  try {
    answerDb = await openAnswerDb();
  } catch (_) {
    answerDb = null; // e.g. blocked by the browser: keep localStorage
    return;
  }

  const records = await idbRequest(answerDb.transaction("answers").objectStore("answers").getAll());
  records.sort((a, b) => a.seq - b.seq);
  for (const key of DRILL_HISTORY_KEYS) historyCache.set(key, []);
  for (const r of records) {
    nextSeq = Math.max(nextSeq, r.seq + 1);
    if (historyCache.has(r.drill) && isValidHistoryEntry(r.e)) historyCache.get(r.drill).push(r.e);
  }

  // Move answers from older versions (localStorage) in once, after the
  // database's own; answers already there (same id) aren't added twice.
  const moving = DRILL_HISTORY_KEYS.filter((key) => localStorage.getItem(key) !== null);
  if (moving.length) {
    const tx = answerDb.transaction("answers", "readwrite");
    const store = tx.objectStore("answers");
    for (const key of moving) {
      const have = new Set(historyCache.get(key).map((e) => e.id));
      for (const e of readLocalAnswers(key)) {
        if (have.has(e.id)) continue;
        store.put({ drill: key, id: e.id, seq: nextSeq++, e });
        historyCache.get(key).push(e);
      }
    }
    await idbDone(tx);
    for (const key of moving) localStorage.removeItem(key);
  }
}

// Answers of one drill (a copy), each with an id. Pages call this after
// whenStoreReady(); in localStorage mode it reads localStorage directly.
function loadHistory(key = STORAGE_KEYS.history) {
  if (!answerDb) return readLocalAnswers(key);
  return (historyCache.get(key) || []).slice();
}

// Saves one new answer at the end of a drill's history.
function appendAnswer(key, entry) {
  if (!answerDb) return saveLocal(key, [...readLocalAnswers(key), entry]);
  historyCache.get(key).push(entry);
  const tx = answerDb.transaction("answers", "readwrite");
  tx.objectStore("answers").put({ drill: key, id: entry.id, seq: nextSeq++, e: entry });
  return idbDone(tx).catch(warnStorageFull);
}

// Replaces a drill's whole history (import, merge, delete).
async function saveHistory(history, key = STORAGE_KEYS.history) {
  const list = history.map(withId);
  if (!answerDb) return saveLocal(key, list);
  historyCache.set(key, list.slice());
  const tx = answerDb.transaction("answers", "readwrite");
  const store = tx.objectStore("answers");
  store.delete(IDBKeyRange.bound([key], [key, []]));
  for (const e of list) store.put({ drill: key, id: e.id, seq: nextSeq++, e });
  try {
    await idbDone(tx);
  } catch (_) {
    warnStorageFull();
  }
}

function saveLocal(key, list) {
  try {
    if (list.length) localStorage.setItem(key, JSON.stringify(list));
    else localStorage.removeItem(key);
  } catch (_) {
    warnStorageFull();
  }
  return Promise.resolve();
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

// Mod 7 drill: which three numbers it adds.
//   mod7:      each 0-6
//   realistic: Y + M + D before any mod 7: Y = anchor + YY + YY / 4 (0-128),
//              M = month code (0-6), D = day of the month (1-31)
//   custom:    each between min and max
const MOD7_KEY = "doomsday_mod7_numbers";
const MOD7_MODES = [
  { id: "mod7", label: "Mod 7 (0–6)" },
  { id: "realistic", label: "Realistic Y + M + D" },
  { id: "custom", label: "Custom range" },
];
const MOD7_MAX = 999;

function loadMod7() {
  try {
    const c = JSON.parse(localStorage.getItem(MOD7_KEY));
    if (
      c && MOD7_MODES.some((m) => m.id === c.mode) &&
      Number.isInteger(c.min) && Number.isInteger(c.max) &&
      c.min >= 0 && c.min <= c.max && c.max <= MOD7_MAX
    ) return c;
  } catch (_) {}
  return { mode: "mod7", min: 0, max: 31 };
}

function saveMod7(cfg) {
  localStorage.setItem(MOD7_KEY, JSON.stringify(cfg));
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

// Year and Month method buttons, used by Settings and the Calculation panel.
// Clicking saves the choice and calls onPick({ year, month }). Returns
// refresh(), which marks the saved choice.
function createMethodPicker(container, { showMonth = true, onPick }) {
  container.innerHTML = "";
  const rows = [["year", "Year", YEAR_METHODS]];
  if (showMonth) rows.push(["month", "Month", MONTH_METHODS]);
  const buttons = [];
  for (const [part, label, list] of rows) {
    const row = document.createElement("div");
    row.className = "flex flex-wrap items-center gap-1";
    const name = document.createElement("span");
    name.className = "text-xs text-gray-500 w-12";
    name.textContent = label;
    row.appendChild(name);
    for (const m of list) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = m.label;
      b.onclick = () => {
        b.blur();
        const methods = { ...loadMethods(), [part]: m.id };
        saveMethods(methods);
        refresh();
        onPick(methods);
      };
      row.appendChild(b);
      buttons.push({ b, part, id: m.id });
    }
    container.appendChild(row);
  }
  function refresh() {
    const methods = loadMethods();
    for (const { b, part, id } of buttons) {
      b.className =
        "px-2.5 py-1 rounded-lg text-xs font-medium transition " +
        (methods[part] === id ? "bg-emerald-500 text-black" : "bg-coal-800 text-gray-400 hover:text-gray-200");
    }
  }
  refresh();
  return refresh;
}

// `hooks` lets the page react: onRange(range), onFormat(), onMethod({ year, month }),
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
    section("Calculation method", "Year: how you get the Year Doomsday. Month: Doomsday days or month codes. The Calculation panel (C) and Realistic Mod 7 follow these.", `<div data-methods class="space-y-2"></div>`) +
    section("Weak spots", "Weak spots is saved per page. Shared bias is one setting for all drills.", `
      <div class="space-y-2">${check("weak", "1", "Weak spots on this page (W)")}${check("shared", "1", "Shared bias: average every drill's bias (B)")}</div>`) +
    section("Mod 7", "The three numbers the Mod 7 drill adds. Applies from the next question.", `
      <div data-mod7-modes class="flex flex-wrap gap-2"></div>
      <p data-mod7-note class="text-xs text-gray-400"></p>
      <div data-mod7-custom class="grid grid-cols-2 gap-4">
        <label class="space-y-1 block"><span class="text-xs text-gray-500 block">Smallest number</span>
          <input data-mod7-min type="number" min="0" max="${MOD7_MAX}" class="${inputCls}" /></label>
        <label class="space-y-1 block"><span class="text-xs text-gray-500 block">Largest number</span>
          <input data-mod7-max type="number" min="0" max="${MOD7_MAX}" class="${inputCls}" /></label>
      </div>
      <p data-mod7-error class="hidden text-xs text-red-400"></p>`);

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

  // Methods.
  const refreshMethods = createMethodPicker($("[data-methods]"), {
    onPick(methods) {
      hooks.onMethod(methods);
      fill();
    },
  });

  // Weak spots and Mod 7.
  $("[data-weak]").onchange = (ev) => hooks.setWeak(ev.target.checked);
  $("[data-shared]").onchange = (ev) => hooks.setShared(ev.target.checked);
  const YEAR_PARTS = {
    div12: "a + b + c from ÷12",
    odd11: "7 − (odd + 11 count mod 7)",
    yy4: "YY + YY ÷ 4",
    lookup: "the year offset from memory (0–6)",
  };
  const mod7Note = (mode, methods) =>
    mode === "mod7" ? "Each number is 0–6, like Y, M and D after mod 7."
    : mode === "custom" ? "Each number is between the smallest and largest number below."
    : `A real date from your year range, nothing reduced. Y = century anchor + ${YEAR_PARTS[methods.year]}. ` +
      (methods.month === "codes"
        ? "Then Y + M + D, with M the month code and D the day of the month."
        : "Then Y + D − the month's Doomsday day, the Doomsday days step.");
  const mod7Buttons = MOD7_MODES.map((m) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = m.label;
    b.onclick = () => {
      saveMod7({ ...loadMod7(), mode: m.id });
      fill();
    };
    $("[data-mod7-modes]").appendChild(b);
    return b;
  });
  const applyMod7Range = () => {
    const min = parseInt($("[data-mod7-min]").value, 10);
    const max = parseInt($("[data-mod7-max]").value, 10);
    const err =
      !Number.isInteger(min) || !Number.isInteger(max) ? "Enter both numbers."
      : min < 0 || max > MOD7_MAX ? `Numbers must be between 0 and ${MOD7_MAX}.`
      : min > max ? "The smallest number can't be bigger than the largest."
      : "";
    $("[data-mod7-error]").textContent = err;
    $("[data-mod7-error]").classList.toggle("hidden", !err);
    if (!err) saveMod7({ mode: "custom", min, max });
  };
  $("[data-mod7-min]").onchange = applyMod7Range;
  $("[data-mod7-max]").onchange = applyMod7Range;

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
    refreshMethods();
    $("[data-weak]").checked = hooks.isWeak();
    $("[data-shared]").checked = hooks.isShared();
    const mod7 = loadMod7();
    MOD7_MODES.forEach((m, i) => {
      mod7Buttons[i].className =
        "px-3 py-1.5 rounded-lg text-xs font-medium transition " +
        (m.id === mod7.mode ? "bg-emerald-500 text-black" : "bg-coal-800 text-gray-400 hover:text-gray-200");
    });
    $("[data-mod7-note]").textContent = mod7Note(mod7.mode, loadMethods());
    $("[data-mod7-custom]").classList.toggle("hidden", mod7.mode !== "custom");
    $("[data-mod7-min]").value = mod7.min;
    $("[data-mod7-max]").value = mod7.max;
    $("[data-mod7-error]").classList.add("hidden");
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
//
// Speed: a drill page calls this after every answer. The running state is
// kept per history array, and only answers added since the last call are
// processed (each costs one aoN per size), so the work doesn't grow with the
// number of answers. A history that isn't the same array, or that got
// shorter, starts over.
const averagesState = new WeakMap();

function rollingAverages(history) {
  let st = averagesState.get(history);
  if (!st || st.done > history.length) {
    st = { done: 0, values: [], best: Object.fromEntries(AVERAGES.map(({ n }) => [n, Infinity])), pb: Infinity };
    averagesState.set(history, st);
  }
  for (; st.done < history.length; st.done++) {
    const e = history[st.done];
    if (!isBenchmarkEntry(e)) continue;
    const v = e.correct ? e.time : Infinity;
    st.values.push(v);
    st.pb = Math.min(st.pb, v);
    for (const { n, trim } of AVERAGES) {
      if (st.values.length >= n) st.best[n] = Math.min(st.best[n], averageOf(st.values.slice(-n), trim));
    }
  }
  const out = {};
  for (const { n, trim } of AVERAGES) {
    out[n] =
      st.values.length < n
        ? { current: null, best: null }
        : { current: averageOf(st.values.slice(-n), trim), best: st.best[n] };
  }
  out.pb = st.pb === Infinity ? null : st.pb;
  return out;
}

function formatSeconds(ms) {
  if (ms === null) return "–";
  if (ms === Infinity) return "DNF";
  return localNumber(ms / 1000, 2);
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

// Readable name for an item key ("yy:37", "m:1L", "c:1900", "d:24", "s:14").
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
  if (kind === "s") return `Sum ${value}`;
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
// month "m:3" / "m:1L" / "m:1C", day "d:24", Mod 7 sum "s:14".
// Each dimension gets its own weak-spot bias, so pages with many possible
// questions pick part by part.
// ---------------------------------------------------------------------------

const DIMENSIONS = [
  { id: "c", label: "Century" },
  { id: "yy", label: "Year (YY)" },
  { id: "m", label: "Month" },
  { id: "d", label: "Day" },
  { id: "s", label: "Sum (Mod 7)" },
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

// One history's bias: weightOf(key), with weightOf.seen(key). Each question
// part only needs its last 5 answers (right or wrong) and last 5 correct
// times, plus the median of all parts' means in its dimension.
//
// Speed: a drill page asks for this before every question. The summary is
// kept per history array and only answers added since the last call are
// processed, so the work doesn't grow with the number of answers. A history
// that isn't the same array, or that got shorter, starts over.
const biasState = new WeakMap();

function historyWeightFn(history) {
  let st = biasState.get(history);
  if (!st || st.done > history.length) {
    st = { done: 0, parts: new Map(), medians: new Map() };
    biasState.set(history, st);
  }
  if (st.done < history.length) {
    for (; st.done < history.length; st.done++) {
      const e = history[st.done];
      for (const { id } of DIMENSIONS) {
        const key = entryKey(e, id);
        if (!key) continue;
        if (!st.parts.has(key)) st.parts.set(key, { last: [], correct: [] });
        const p = st.parts.get(key);
        p.last.push(e.correct);
        if (p.last.length > 5) p.last.shift();
        if (e.correct) {
          p.correct.push(e.time);
          if (p.correct.length > 5) p.correct.shift();
        }
      }
    }
    st.medians.clear();
  }

  const meanOf = (p) => (p.correct.length ? p.correct.reduce((a, b) => a + b, 0) / p.correct.length : undefined);
  const medianOf = (dim) => {
    if (!st.medians.has(dim)) {
      const means = [];
      for (const [key, p] of st.parts) {
        const m = keyDim(key) === dim ? meanOf(p) : undefined;
        if (m !== undefined) means.push(m);
      }
      means.sort((a, b) => a - b);
      const mid = Math.floor(means.length / 2);
      st.medians.set(dim, !means.length ? 0 : means.length % 2 ? means[mid] : (means[mid - 1] + means[mid]) / 2);
    }
    return st.medians.get(dim);
  };

  const weightOf = (key) => {
    const p = st.parts.get(key);
    if (!p) return 1 + 3;
    const wrong = p.last.filter((c) => !c).length;
    const mean = meanOf(p);
    const median = medianOf(keyDim(key));
    const slow = mean !== undefined && median > 0 ? Math.max(0, mean / median - 1) : 0;
    return 1 + 3 * wrong + 2 * slow;
  };
  weightOf.seen = (key) => st.parts.has(key);
  return weightOf;
}

// The bias a page picks with. Without sharing: from this page's answers.
// Shared: for each key, the average of the biases of every page that has
// answered it (a key no page has seen counts as never seen).
// Other drills' answers don't change while this page is open, so their
// biases are worked out once per page visit.
const otherDrillBias = new Map();

function weakWeightFn(ownKey, ownHistory, shared) {
  const own = historyWeightFn(ownHistory);
  if (!shared) return own;
  const all = DRILL_HISTORY_KEYS.map((key) => {
    if (key === ownKey) return own;
    if (!otherDrillBias.has(key)) otherDrillBias.set(key, historyWeightFn(loadHistory(key)));
    return otherDrillBias.get(key);
  });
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

// ---------------------------------------------------------------------------
// Backup: every drill's answers and every setting (every saved key starting
// with "doomsday_"), as a file or as text (base64, for copying between
// devices). Importing either replaces everything, or merges: answers are
// joined by their id (so a phone and a laptop backup combine without
// doubles) and this device's settings stay.
//
// VERSIONING RULE: every backup carries `version: EXPORT_VERSION` and
// `answerVersion: ANSWER_VERSION`. Any change to what a backup contains or
// how it is laid out must
//   1. bump EXPORT_VERSION, and
//   2. keep every older version from MIN_IMPORT_VERSION on importable, by
//      adding a step to migrateBackup() that turns version n into n + 1.
// Backups older than MIN_IMPORT_VERSION (version 1, the first file format,
// which had no answer ids) are refused. Answer fields follow the same rule with ANSWER_VERSION
// (see the list above it).
// ---------------------------------------------------------------------------

const BACKUP_APP = "weekday-trainer";
const EXPORT_VERSION = 2;
const MIN_IMPORT_VERSION = 2;
const TEXT_PREFIX = "WDT:";
const appStorageKeys = () => Object.keys(localStorage).filter((k) => k.startsWith("doomsday_"));

// The backup object: settings from localStorage, answers from the answer
// store (each with its id), one JSON string per key either way.
function makeBackup() {
  const data = {};
  for (const k of appStorageKeys()) {
    if (!DRILL_HISTORY_KEYS.includes(k)) data[k] = localStorage.getItem(k);
  }
  for (const k of DRILL_HISTORY_KEYS) {
    const list = loadHistory(k);
    if (list.length) data[k] = JSON.stringify(list);
  }
  return {
    app: BACKUP_APP,
    version: EXPORT_VERSION,
    answerVersion: ANSWER_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(makeBackup(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `weekday-trainer-backup_v${EXPORT_VERSION}_${localDayKey(Date.now())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// Base64 of UTF-8 text, in chunks so big backups don't overflow the stack.
function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

const backupToText = () => TEXT_PREFIX + toBase64(JSON.stringify(makeBackup()));

// Reads a backup from a file's or a pasted text's contents: JSON, or the
// "WDT:" base64 text (spaces and line breaks ignored).
function parseBackup(raw) {
  const text = raw.trim();
  if (text.startsWith("{")) return JSON.parse(text);
  const b64 = text.replace(/^WDT:/, "").replace(/\s+/g, "");
  return JSON.parse(fromBase64(b64));
}

// Brings a backup from any supported version up to EXPORT_VERSION.
// Add one step per version bump: if (b.version === 2) { ...; b.version = 3; }
function migrateBackup(backup) {
  const b = structuredClone(backup);
  return b;
}

// Checks a parsed backup. Returns an error message, or "" when it's usable.
function backupError(b) {
  if (!b || b.app !== BACKUP_APP || !b.data || typeof b.data !== "object") {
    return "this isn't a Weekday Trainer backup.";
  }
  if (!Number.isInteger(b.version) || b.version < MIN_IMPORT_VERSION) {
    return "this backup is from an older version of the app that's no longer supported.";
  }
  if (b.version > EXPORT_VERSION) {
    return "this backup is from a newer version of the app. Reload the page and try again.";
  }
  return "";
}

// The valid answers of one drill in a backup, each with an id.
function backupAnswers(b, key) {
  let list = [];
  try {
    list = JSON.parse(b.data[key] || "[]");
  } catch (_) {}
  return Array.isArray(list) ? list.filter(isValidHistoryEntry).map(withId) : [];
}

// Applies a backup after asking. mode "replace": every answer and setting
// becomes the backup's. mode "merge": answers the device doesn't have yet are
// added (matched by id), sorted by time; settings stay. Resolves to a
// message when something changed (after it's saved), or "" when nothing did.
async function applyBackup(parsed, mode) {
  const error = backupError(parsed);
  if (error) {
    alert(`Import failed: ${error}`);
    return "";
  }
  const b = migrateBackup(parsed);
  const when = b.exportedAt ? ` from ${new Date(b.exportedAt).toLocaleString(appLocale())}` : "";

  if (mode === "merge") {
    const merged = [];
    let added = 0;
    for (const key of DRILL_HISTORY_KEYS) {
      const mine = loadHistory(key);
      const ids = new Set(mine.map((e) => e.id));
      const incoming = backupAnswers(b, key).filter((e) => !ids.has(e.id));
      if (!incoming.length) continue;
      added += incoming.length;
      // Answers without a time keep their place at the start.
      const all = [...mine, ...incoming].map((e, i) => ({ e, i }));
      all.sort((x, y) => (x.e.at ?? -Infinity) - (y.e.at ?? -Infinity) || x.i - y.i);
      merged.push([key, all.map((x) => x.e)]);
    }
    if (!added) {
      alert(`Nothing to merge: you already have every answer in the backup${when}.`);
      return "";
    }
    if (!confirm(`Add ${added} answers from the backup${when} to yours? Your settings stay as they are.`)) return "";
    for (const [key, list] of merged) await saveHistory(list, key);
    return `Merged: ${added} answers added.`;
  }

  const settings = Object.entries(b.data).filter(
    ([k, v]) => k.startsWith("doomsday_") && typeof v === "string" && !DRILL_HISTORY_KEYS.includes(k),
  );
  const histories = DRILL_HISTORY_KEYS.map((k) => [k, backupAnswers(b, k)]);
  const answers = histories.reduce((n, [, list]) => n + list.length, 0);
  if (!confirm(`Replace all your answers and settings with the backup${when}?\nIt has ${answers} answers. Everything saved now is replaced.`)) {
    return "";
  }
  for (const k of appStorageKeys()) localStorage.removeItem(k);
  for (const [k, v] of settings) localStorage.setItem(k, v);
  for (const [k, list] of histories) await saveHistory(list, k);
  return `Imported the backup: ${answers} answers and all settings.`;
}

// Deletes the answers of one drill (its storage key) or of every drill
// (null), after asking. Settings stay. Resolves to true if anything was
// deleted (after it's saved).
async function deleteAnswers(storageKey) {
  const drill = DRILLS.find((d) => d.storageKey === storageKey);
  const keys = drill ? [drill.storageKey] : DRILL_HISTORY_KEYS;
  const count = keys.reduce((n, k) => n + loadHistory(k).length, 0);
  const what = drill ? `all ${count} ${drill.label} answers` : `all ${count} answers from every drill`;
  if (!confirm(`Delete ${what}? Settings stay. This can't be undone (export a backup first to keep a copy).`)) {
    return false;
  }
  for (const k of keys) {
    await saveHistory([], k);
    localStorage.removeItem(`${k}_weak`);
  }
  return true;
}

// The Data controls, the same on every drill's Stats panel and the Stats
// page: export (file or text), import (merge or replace, from a file or
// text) and delete (one drill or all). `drillKey()` names the drill for
// "Delete this drill" (null hides it). Changes reload the page.
function createDataControls(container, { drillKey, drillLabel = "this drill" }) {
  const btn =
    "px-3 py-1.5 bg-coal-800 hover:bg-coal-700 text-xs text-gray-200 rounded-lg font-medium transition";
  const danger =
    "px-3 py-1.5 bg-red-950/40 text-red-400 hover:bg-red-900/40 border border-red-900/50 text-xs rounded-lg font-medium transition";
  const label = (text) => `<span class="text-xs text-gray-500 w-16 shrink-0">${text}</span>`;
  container.innerHTML = `
    <div class="space-y-3 text-left">
      <div class="flex flex-wrap items-center gap-2">${label("Export")}
        <button type="button" data-export-file class="${btn}">Download file</button>
        <button type="button" data-export-text class="${btn}">Copy as text</button>
      </div>
      <div class="flex flex-wrap items-center gap-2">${label("Import")}
        <span data-mode></span>
        <button type="button" data-import-file class="${btn}">From file</button>
        <button type="button" data-import-text class="${btn}">From text</button>
        <input type="file" accept=".json,application/json,text/plain" class="hidden" />
      </div>
      <div data-text-box class="hidden space-y-2">
        <textarea data-text rows="4" spellcheck="false" class="w-full bg-coal-950 border border-coal-800 rounded-xl px-3 py-2 text-xs font-mono text-gray-300 focus:outline-none focus:border-emerald-500"></textarea>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-text-go class="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-xs text-black rounded-lg font-bold transition"></button>
          <button type="button" data-text-close class="${btn}">Close</button>
          <span data-text-note class="text-xs text-gray-500"></span>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2">${label("Delete")}
        <button type="button" data-delete-this class="${danger}"></button>
        <button type="button" data-delete-all class="${danger}">All drills' answers</button>
      </div>
      <p class="text-xs text-gray-500">Merge adds answers you don't have yet and keeps your settings, so practice on a phone and a laptop can be joined. Replace swaps everything for the backup.</p>
    </div>`;
  const $ = (s) => container.querySelector(s);
  let mode = "merge";
  const modeEl = $("[data-mode]");
  const renderMode = () => {
    modeEl.innerHTML = "";
    modeEl.className = "inline-flex gap-1 p-1 rounded-lg bg-coal-950 border border-coal-800";
    for (const [id, text] of [["merge", "Merge"], ["replace", "Replace"]]) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.className =
        "px-2.5 py-1 rounded-md text-xs font-medium transition " +
        (id === mode ? "bg-emerald-500 text-black" : "text-gray-400 hover:text-gray-200");
      b.onclick = () => {
        mode = id;
        renderMode();
      };
      modeEl.appendChild(b);
    }
  };
  renderMode();

  const finish = (message) => {
    if (!message) return;
    alert(message);
    location.reload();
  };
  const importRaw = (raw) => {
    let parsed;
    try {
      parsed = parseBackup(raw);
    } catch (_) {
      alert("Import failed: that isn't a backup file or backup text.");
      return;
    }
    applyBackup(parsed, mode).then(finish);
  };

  // Export.
  $("[data-export-file]").onclick = exportBackup;
  const box = $("[data-text-box]");
  const textEl = $("[data-text]");
  const go = $("[data-text-go]");
  const note = $("[data-text-note]");
  let textAction = null;
  $("[data-export-text]").onclick = async () => {
    const text = backupToText();
    box.classList.remove("hidden");
    textEl.value = text;
    textEl.readOnly = true;
    textAction = "copy";
    go.textContent = "Copy again";
    try {
      await navigator.clipboard.writeText(text);
      note.textContent = `Copied ${Math.round(text.length / 1024)} KB of text. Paste it on the other device.`;
    } catch (_) {
      textEl.select();
      note.textContent = "Select the text and copy it by hand.";
    }
  };

  // Import.
  const fileInput = $('input[type="file"]');
  $("[data-import-file]").onclick = () => fileInput.click();
  fileInput.onchange = () => {
    const file = fileInput.files[0];
    fileInput.value = ""; // allow importing the same file again
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => alert("Import failed: the file couldn't be read.");
    reader.onload = (e) => importRaw(String(e.target.result));
    reader.readAsText(file);
  };
  $("[data-import-text]").onclick = () => {
    box.classList.remove("hidden");
    textEl.value = "";
    textEl.readOnly = false;
    textEl.focus();
    textAction = "import";
    go.textContent = "Import text";
    note.textContent = "Paste the text from Copy as text.";
  };
  go.onclick = async () => {
    if (textAction === "import") {
      if (textEl.value.trim()) importRaw(textEl.value);
      return;
    }
    try {
      await navigator.clipboard.writeText(textEl.value);
      note.textContent = "Copied.";
    } catch (_) {
      textEl.select();
      note.textContent = "Select the text and copy it by hand.";
    }
  };
  $("[data-text-close]").onclick = () => {
    box.classList.add("hidden");
    textEl.value = "";
  };

  // Delete.
  const delThis = $("[data-delete-this]");
  const refreshDelete = () => {
    const key = drillKey();
    delThis.classList.toggle("hidden", !key);
    const drill = DRILLS.find((d) => d.storageKey === key);
    delThis.textContent = `${drill ? drill.label : drillLabel}'s answers`;
  };
  refreshDelete();
  delThis.onclick = () => deleteAnswers(drillKey()).then((done) => done && location.reload());
  $("[data-delete-all]").onclick = () => deleteAnswers(null).then((done) => done && location.reload());
  return { refresh: refreshDelete };
}

// Stats panel for one history list. Returns { history, add(entry), render, averages }.
// The breakdown has a tab for each question part found in the answers.
function createStatsPanel(parent, storageKey, { bucketSeconds = 3 } = {}) {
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
    <div data-data class="pt-4 border-t border-coal-800"></div>`;

  const $ = (sel) => body.querySelector(sel);
  // Saves only the new answer, not the whole history.
  stats.add = (entry) => {
    stats.history.push(entry);
    appendAnswer(storageKey, entry);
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

  createDataControls($("[data-data]"), { drillKey: () => storageKey });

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
