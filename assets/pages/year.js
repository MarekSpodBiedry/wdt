// Year drill: find the year's Doomsday.

runDrill({
  storageKey: "doomsday_drill_year",
  exportName: "doomsday_year",
  instructions: "What is this year's Doomsday?",
  answerType: "weekday",
  usesRange: true,
  generate: (range) => randomInt(range.start, range.end),
  keys: (year) => yearKeys(year),
  weakGenerate: (range, weightOf) => weakYear(range, weightOf),
  render: (year) => String(year),
  answer: (year) => doomsdaySteps(makeDate(year, 0, 1)).yearDoomsday,
  methods: true,
  explain: (year, method) => explainYearDoomsday(year, method),
});
