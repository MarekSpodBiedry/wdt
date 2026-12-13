// Month Code drill: the weekday offset of a month's "0th" day.

runDrill({
  storageKey: "doomsday_drill_monthcode",
  exportName: "doomsday_month_code",
  instructions: "Month code: weekday offset of the 0th",
  answerType: "residue",
  bucketSeconds: 1,
  generate: () => MONTH_ITEMS[randomInt(0, MONTH_ITEMS.length - 1)],
  render: (q) => monthItemLabel(q.month, q.leap),
  answer: (q) => monthCode(q.month, q.leap),
  keys: (q) => [monthItemKey(q.month, q.leap)],
  weakGenerate: (range, weightOf) =>
    weightedPick(MONTH_ITEMS, (q) => weightOf(monthItemKey(q.month, q.leap))),
  explain(q) {
    // Any year with the right leap status gives the same Doomsday day.
    const anchor = monthAnchorDay(q.leap ? 2000 : 2001, q.month);
    const code = monthCode(q.month, q.leap);
    return `<p>&bull; Doomsday is the ${ordinal(anchor)}.<br>
      &bull; &minus;${anchor} mod 7 = ${code}: the "0th" of the month is ${anchor} days
      before Doomsday.</p>
      <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
      <strong>${monthItemLabel(q.month, q.leap)}: ${code}</strong>.</p>`;
  },
});
