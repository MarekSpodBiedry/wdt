// Year Offset drill: what the last two digits add to the century anchor.

runDrill({
  storageKey: "doomsday_drill_yearoffset",
  exportName: "doomsday_year_offset",
  instructions: "Year offset: (YY + YY ÷ 4) mod 7",
  answerType: "residue",
  bucketSeconds: 1,
  methods: true,
  generate: () => randomInt(0, 99),
  render: (yy) => pad2(yy),
  answer: (yy) => yearOffset(yy),
  itemKey: (yy) => `yy:${pad2(yy)}`,
  items: () => Array.from({ length: 100 }, (_, yy) => yy),
  explain: (yy, method) => explainYearOffset(yy, method),
});
