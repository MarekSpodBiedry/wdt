// Year drill: find the year's Doomsday.

runDrill({
  storageKey: "doomsday_drill_year",
  exportName: "doomsday_year",
  instructions: "What is this year's Doomsday?",
  answerType: "weekday",
  usesRange: true,
  generate: (range) => randomInt(range.start, range.end),
  render: (year) => String(year),
  answer: (year) => doomsdaySteps(makeDate(year, 0, 1)).yearDoomsday,
  explain(year) {
    const s = doomsdaySteps(makeDate(year, 0, 1));
    return explainCentury(s, 1) + explainYear(s, 2);
  },
});
