// Month's 0th Day drill: the weekday of the day before the 1st (Y + M).

runDrill({
  storageKey: "doomsday_drill_monthzero",
  exportName: "doomsday_month_zero",
  instructions: "What weekday is the 0th of this month?",
  answerType: "weekday",
  methods: "date",
  generate: (range) => ({ year: randomInt(range.start, range.end), month: randomInt(1, 12) }),
  render: (q) => formatMonthYear(q.year, q.month),
  answer: (q) => makeDate(q.year, q.month - 1, 0).getUTCDay(),
  keys: (q) => [...yearKeys(q.year), monthItemKey(q.month, isLeapYear(q.year))],
  weakGenerate(range, weightOf) {
    const year = weakYear(range, weightOf);
    return { year, month: weakMonth(year, weightOf) };
  },
  explain: (q, methods) => explainMonthZero(q.year, q.month, methods),
});
