// Main trainer (index.html): full dates, answer the weekday.

let formatConfig = loadFormatConfig();

Panels.register("tutorial-panel");
Panels.register("format-panel");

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
  // Breakdown from the saved ISO date, so it works on old answers too.
  statsGroups: [
    {
      label: "Year (YY)",
      keyOf: (e) => e.date && `yy:${pad2(mod(new Date(e.date).getUTCFullYear(), 100))}`,
    },
    {
      label: "Month",
      keyOf(e) {
        if (!e.date) return null;
        const d = new Date(e.date);
        return monthItemKey(d.getUTCMonth() + 1, isLeapYear(d.getUTCFullYear()));
      },
    },
    {
      label: "Century",
      keyOf(e) {
        if (!e.date) return null;
        const y = new Date(e.date).getUTCFullYear();
        return `c:${y - mod(y, 100)}`;
      },
    },
  ],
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
