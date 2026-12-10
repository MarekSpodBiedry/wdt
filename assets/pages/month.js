// Month drill: which day of the month is Doomsday?
// The year matters for January and February (leap years), so it's shown.
// Half the questions are January or February, since that's where the leap
// year rule comes in.

runDrill({
  storageKey: "doomsday_drill_month",
  exportName: "doomsday_month",
  instructions: "Which day of this month is Doomsday?",
  answerType: "number",
  bucketSeconds: 1,
  usesRange: true,
  generate(range) {
    const month = Math.random() < 0.5 ? randomInt(1, 2) : randomInt(3, 12);
    return { year: randomInt(range.start, range.end), month };
  },
  render: (q) => `${monthName(q.month - 1)} ${q.year}`,
  answer: (q) => monthAnchorDay(q.year, q.month),
  explain: (q) =>
    `<p>${monthAnchorRule(q.year, q.month)}</p>
     <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
       <strong>Answer:</strong> the ${ordinal(monthAnchorDay(q.year, q.month))}.</p>`,
});
