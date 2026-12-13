// Main trainer (index.html): full dates, answer the weekday.

let formatConfig = loadFormatConfig();

Panels.register("tutorial-panel");
Panels.register("format-panel");

// Item keys from a saved answer's ISO date, so they work on old answers too.
const entryYear = (e) => new Date(e.date).getUTCFullYear();
const yyKeyOf = (e) => e.date && `yy:${pad2(mod(entryYear(e), 100))}`;
const monthKeyOf = (e) =>
  e.date && monthItemKey(new Date(e.date).getUTCMonth() + 1, isLeapYear(entryYear(e)));
const centuryKeyOf = (e) => e.date && `c:${entryYear(e) - mod(entryYear(e), 100)}`;

// Weak spots: pick YY by its weight, then the month by its weight, then a
// year with that YY (and leap status, for Jan/Feb) and a day that fit the range.
function weakDate(range, history) {
  const firstYear = (yy) => range.start + mod(yy - range.start, 100);
  const yys = [];
  for (let yy = 0; yy < 100; yy++) if (firstYear(yy) <= range.end) yys.push(yy);
  const yyWeight = makeWeightFn(history, yyKeyOf);
  const yy = weightedPick(yys, (v) => yyWeight(`yy:${pad2(v)}`));

  const years = [];
  for (let y = firstYear(yy); y <= range.end; y += 100) years.push(y);
  const months = MONTH_ITEMS.filter(
    (m) => m.month > 2 || years.some((y) => isLeapYear(y) === m.leap),
  );
  const monthWeight = makeWeightFn(history, monthKeyOf);
  const m = weightedPick(months, (item) => monthWeight(monthItemKey(item.month, item.leap)));

  const fitting = m.month > 2 ? years : years.filter((y) => isLeapYear(y) === m.leap);
  const year = fitting[randomInt(0, fitting.length - 1)];
  const daysInMonth = makeDate(year, m.month, 0).getUTCDate();
  return makeDate(year, m.month - 1, randomInt(1, daysInMonth));
}

const drill = runDrill({
  storageKey: STORAGE_KEYS.history,
  exportName: "doomsday_stats",
  instructions: "What day of the week is it?",
  answerType: "weekday",
  usesRange: true,
  generate: (range) => randomDateInRange(range.start, range.end),
  render: (date) => formatDate(date, formatConfig),
  answer: (date) => date.getUTCDay(),
  historyEntry: (date) => ({ date: date.toISOString() }),
  methods: true,
  explain: (date, method) => explainDate(date, method),
  statsGroups: [
    { label: "Year (YY)", keyOf: yyKeyOf },
    { label: "Month", keyOf: monthKeyOf },
    { label: "Century", keyOf: centuryKeyOf },
  ],
  weakGenerate: weakDate,
  toolbar: [
    {
      key: "t",
      label: "Tutorial",
      run: () => Panels.toggle("tutorial-panel"),
      isActive: () => Panels.isOpen("tutorial-panel"),
    },
    {
      key: "f",
      label: "Formats",
      run: () => Panels.toggle("format-panel"),
      isActive: () => Panels.isOpen("format-panel"),
    },
  ],
});

// Format panel
document.getElementById("fmt-locale").value = formatConfig.locale;
document.getElementById("fmt-day").value = formatConfig.options.day;
document.getElementById("fmt-month").value = formatConfig.options.month;

function updateFormatSettings() {
  formatConfig = {
    locale: document.getElementById("fmt-locale").value,
    options: {
      day: document.getElementById("fmt-day").value,
      month: document.getElementById("fmt-month").value,
    },
  };
  saveFormatConfig(formatConfig);
  drill.rerender();
}
