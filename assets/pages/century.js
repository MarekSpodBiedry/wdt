// Century drill: name the anchor weekday of a century in the year range.

runDrill({
  storageKey: "doomsday_drill_century",
  exportName: "doomsday_century",
  instructions: "What is this century's anchor day?",
  answerType: "weekday",
  bucketSeconds: 1,
  generate(range) {
    const centuries = centuriesInRange(range);
    return centuries[randomInt(0, centuries.length - 1)];
  },
  render: (century) => `${century}s`,
  answer: (century) => centuryAnchor(century),
  keys: (century) => [`c:${century}`],
  weakGenerate: (range, weightOf) => weightedPick(centuriesInRange(range), (c) => weightOf(`c:${c}`)),
  explain(century) {
    const s = doomsdaySteps(makeDate(century, 0, 1));
    return (
      explainCentury(s, 1) +
      `<p>The cycle repeats every 400 years: 2000s Tuesday, 2100s Sunday,
       2200s Friday, 2300s Wednesday, then Tuesday again in the 2400s.</p>`
    );
  },
});
