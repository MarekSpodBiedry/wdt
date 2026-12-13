// Century drill: name the anchor weekday of a century.

const CENTURY_MIN = 1500;
const CENTURY_MAX = 2900;

runDrill({
  storageKey: "doomsday_drill_century",
  exportName: "doomsday_century",
  instructions: "What is this century's anchor day?",
  answerType: "weekday",
  bucketSeconds: 1,
  generate: () => randomInt(CENTURY_MIN / 100, CENTURY_MAX / 100) * 100,
  render: (century) => `${century}s`,
  answer: (century) => centuryAnchor(century),
  keys: (century) => [`c:${century}`],
  weakGenerate: (range, weightOf) =>
    weightedPick(
      Array.from({ length: (CENTURY_MAX - CENTURY_MIN) / 100 + 1 }, (_, i) => CENTURY_MIN + i * 100),
      (c) => weightOf(`c:${c}`),
    ),
  explain(century) {
    const s = doomsdaySteps(makeDate(century, 0, 1));
    return (
      explainCentury(s, 1) +
      `<p>The cycle repeats every 400 years: 2000s Tuesday, 2100s Sunday,
       2200s Friday, 2300s Wednesday, then Tuesday again in the 2400s.</p>`
    );
  },
});
