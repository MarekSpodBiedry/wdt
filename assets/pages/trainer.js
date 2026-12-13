// Main trainer (index.html): full dates, answer the weekday.

runDrill({
  storageKey: STORAGE_KEYS.history,
  exportName: "doomsday_stats",
  instructions: "What day of the week is it?",
  answerType: "weekday",
  generate: (range) => randomDateInRange(range.start, range.end),
  render: (date) => formatDate(date),
  answer: (date) => date.getUTCDay(),
  historyEntry: (date) => ({ date: date.toISOString() }),
  methods: true,
  explain: (date, method) => explainDate(date, method),
  keys: (date) => dateKeys(date),
  weakGenerate: (range, weightOf) => weakDate(range, weightOf),
});
