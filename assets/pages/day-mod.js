// Day mod 7 drill: the day of the month, mod 7.

runDrill({
  storageKey: "doomsday_drill_daymod",
  exportName: "doomsday_day_mod",
  instructions: "Day of the month, mod 7",
  answerType: "residue",
  bucketSeconds: 1,
  generate: () => randomInt(1, 31),
  render: (d) => String(d),
  answer: (d) => d % 7,
  keys: (d) => [`d:${d}`],
  weakGenerate: (range, weightOf) =>
    weightedPick(Array.from({ length: 31 }, (_, i) => i + 1), (d) => weightOf(`d:${d}`)),
  explain(d) {
    const weeks = Math.floor(d / 7) * 7;
    return `<p>&bull; The nearest multiple of 7 at or below ${d} is ${weeks}.<br>
      &bull; ${d} &minus; ${weeks} = ${d % 7}.</p>
      <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
      <strong>${d} mod 7 = ${d % 7}</strong>.</p>`;
  },
});
