// Month's 0th Day drill: the weekday of the day before the 1st (Y + M).

runDrill({
  storageKey: "doomsday_drill_monthzero",
  exportName: "doomsday_month_zero",
  instructions: "What weekday is the 0th of this month?",
  answerType: "weekday",
  usesRange: true,
  methods: true,
  generate: (range) => ({ year: randomInt(range.start, range.end), month: randomInt(1, 12) }),
  render: (q) => `${monthName(q.month - 1)} ${q.year}`,
  answer: (q) => makeDate(q.year, q.month - 1, 0).getUTCDay(),
  keys: (q) => [...yearKeys(q.year), monthItemKey(q.month, isLeapYear(q.year))],
  weakGenerate(range, weightOf) {
    const year = weakYear(range, weightOf);
    return { year, month: weakMonth(year, weightOf) };
  },
  explain: (q, method) => explainMonthZero(q.year, q.month, method),
});
