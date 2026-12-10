// Days drill: given one day's weekday, find another day's in the same month.

runDrill({
  storageKey: "doomsday_drill_days",
  exportName: "doomsday_days",
  instructions: "Same month. What day of the week is the second date?",
  answerType: "weekday",
  generate() {
    const anchorDay =
      DOOMSDAY_ANCHOR_DAYS[randomInt(0, DOOMSDAY_ANCHOR_DAYS.length - 1)];
    const lastDay = anchorDay >= 28 ? anchorDay : 31; // February
    let targetDay;
    do targetDay = randomInt(1, lastDay);
    while (targetDay === anchorDay);
    return { anchorDay, anchorWd: randomInt(0, 6), targetDay };
  },
  render: (q) =>
    `${ordinal(q.anchorDay)} is ${DAYS_SUN_FIRST[q.anchorWd]} → ${ordinal(q.targetDay)}?`,
  answer: (q) => mod(q.anchorWd + q.targetDay - q.anchorDay, 7),
  explain: (q) => explainDistance(q.anchorDay, q.anchorWd, q.targetDay),
});
