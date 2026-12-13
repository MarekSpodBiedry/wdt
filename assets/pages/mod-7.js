// Mod 7 drill: three numbers, answer their total mod 7. Trains the last step
// of the weekday. Which numbers it uses is set in Settings (loadMod7 in
// common.js):
//   mod7:      three numbers 0-6, added
//   realistic: a real date from the year range, nothing reduced, following
//              the year and month methods:
//                month codes:   Y + M + D
//                Doomsday days: Y + D − the month's Doomsday day
//              where Y = century anchor + the year part of the year method.
//   custom:    three numbers in a custom range, added
// Weak spots bias the total.

// A question: { mode, nums: [a, b, c], minus } where the total is
// a + b + c, or a + b − c when `minus` is set.
function makeQuestion(range, cfg = loadMod7()) {
  if (cfg.mode === "realistic") {
    const methods = loadMethods();
    const date = randomDateInRange(range.start, range.end);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    const day = date.getUTCDate();
    const y = centuryAnchor(year) + rawYearPart(mod(year, 100), methods.year);
    return methods.month === "codes"
      ? { mode: cfg.mode, date: date.toISOString(), nums: [y, monthCode(month, isLeapYear(year)), day], minus: false }
      : { mode: cfg.mode, date: date.toISOString(), nums: [y, day, monthAnchorDay(year, month)], minus: true };
  }
  const [lo, hi] = cfg.mode === "custom" ? [cfg.min, cfg.max] : [0, 6];
  return { mode: cfg.mode, nums: [randomInt(lo, hi), randomInt(lo, hi), randomInt(lo, hi)], minus: false };
}

const totalOf = (q) => q.nums[0] + q.nums[1] + (q.minus ? -q.nums[2] : q.nums[2]);
const modLine = (n) =>
  n >= 0
    ? `${n} = ${n - (n % 7)} + ${n % 7}, so ${n} mod 7 = ${n % 7}`
    : `${n} + ${7 * Math.ceil(-n / 7)} = ${mod(n, 7)}, so ${n} mod 7 = ${mod(n, 7)}`;

runDrill({
  storageKey: "doomsday_drill_mod7",
  exportName: "doomsday_mod7",
  instructions: "Work out the total, then mod 7",
  answerType: "residue",
  bucketSeconds: 1,
  generate: (range) => makeQuestion(range),
  // Keep each mode's own spread and favour weak totals: draw 40 questions
  // and pick one by the bias of its total.
  weakGenerate(range, weightOf) {
    const cfg = loadMod7();
    const pool = Array.from({ length: 40 }, () => makeQuestion(range, cfg));
    return weightedPick(pool, (q) => weightOf(`s:${totalOf(q)}`));
  },
  render: (q) => `${q.nums[0]} + ${q.nums[1]} ${q.minus ? "−" : "+"} ${q.nums[2]}`,
  answer: (q) => mod(totalOf(q), 7),
  keys: (q) => [`s:${totalOf(q)}`],
  explain(q) {
    const total = totalOf(q);
    const op = q.minus ? "&minus;" : "+";
    const names = q.mode !== "realistic" ? "" : q.minus ? " (Y + D &minus; Doomsday day)" : " (Y + M + D)";
    const r = q.nums.map((n) => n % 7);
    const rTotal = r[0] + r[1] + (q.minus ? -r[2] : r[2]);
    const shortcut = q.nums.some((n) => n > 6)
      ? `<p>&bull; Or take each number mod 7 first: ${r[0]} + ${r[1]} ${op} ${r[2]} = ${rTotal}, and ${modLine(rTotal)}.</p>`
      : "";
    const date = q.date ? `<p>&bull; Date: ${formatDate(new Date(q.date))}.</p>` : "";
    return `${date}<p>&bull; ${q.nums[0]} + ${q.nums[1]} ${op} ${q.nums[2]}${names} = ${total}.<br>&bull; ${modLine(total)}.</p>${shortcut}
      <p class="pt-2 border-t border-coal-800 text-base text-gray-300"><strong>Answer: ${mod(total, 7)}</strong>.</p>`;
  },
});
