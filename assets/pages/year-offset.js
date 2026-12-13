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
  keys: (yy) => [`yy:${pad2(yy)}`],
  weakGenerate: (range, weightOf) =>
    weightedPick(Array.from({ length: 100 }, (_, yy) => yy), (yy) => weightOf(`yy:${pad2(yy)}`)),
  explain: (yy, method) => explainYearOffset(yy, method),
});
