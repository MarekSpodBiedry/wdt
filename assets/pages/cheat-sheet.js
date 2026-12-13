// Cheat Sheet (cheat-sheet.html): every table the drills use, on one page.
// All numbers are computed from the same functions the drills use.

renderNav();

const monthStyle = loadFormatConfig().options.month;


const card = (title, body, note = "") => `
  <section class="bg-coal-900 border border-coal-700 rounded-2xl p-5 sm:p-6 text-left space-y-3">
    <h2 class="text-lg font-bold text-gray-100">${title}</h2>
    ${note ? `<p class="text-sm text-gray-400 leading-relaxed">${note}</p>` : ""}
    ${body}
  </section>`;

const th = (text) => `<th class="p-1.5 text-gray-500 font-medium">${text}</th>`;
const td = (text, cls = "text-gray-200") => `<td class="p-1.5 ${cls}">${text}</td>`;
const table = (head, rows) => `
  <div class="overflow-x-auto">
    <table class="w-full text-center font-mono text-sm bg-coal-950 rounded-xl border border-coal-800">
      <thead><tr class="border-b border-coal-800">${head.map(th).join("")}</tr></thead>
      <tbody>${rows.map((r) => `<tr class="border-t border-coal-800">${r.join("")}</tr>`).join("")}</tbody>
    </table>
  </div>`;

// 10 x 10 grid: row = tens digit, column = ones digit.
function grid(valueOf, rowLabel) {
  const head = ["", ...Array.from({ length: 10 }, (_, c) => c)];
  const rows = Array.from({ length: 10 }, (_, r) => [
    td(rowLabel(r), "text-gray-500"),
    ...Array.from({ length: 10 }, (_, c) => td(valueOf(r * 10 + c))),
  ]);
  return table(head, rows);
}

const weekdays = table(
  [0, 1, 2, 3, 4, 5, 6].map((d) => weekdayName(d)),
  [[0, 1, 2, 3, 4, 5, 6].map((n) => td(n))],
);

const centuries = table(
  ["Century", "Anchor", "Weekday"],
  [1600, 1700, 1800, 1900, 2000, 2100, 2200, 2300, 2400].map((c) => [
    td(`${c}s`),
    td(centuryAnchor(c)),
    td(weekdayName(centuryAnchor(c)), "text-gray-400 font-sans"),
  ]),
);

const offsets = grid((yy) => yearOffset(yy), (r) => `${r}_`);

const yearTable = (century) =>
  `<h3 class="text-sm font-semibold text-gray-400">${century}–${century + 99}</h3>` +
  grid((yy) => (centuryAnchor(century) + yearOffset(yy)) % 7, (r) => `${century / 100}${r}_`);

const months = table(
  // Month style from Settings; full names shortened so 12 columns fit.
  ["", ...Array.from({ length: 12 }, (_, i) => monthName(i, monthStyle === "long" ? "short" : monthStyle))],
  [
    [td("Doomsday", "text-gray-500 font-sans"), ...Array.from({ length: 12 }, (_, i) => td(monthAnchorDay(2001, i + 1)))],
    [td("leap", "text-gray-500 font-sans"), td(monthAnchorDay(2000, 1)), td(monthAnchorDay(2000, 2)), ...Array(10).fill(td(""))],
    [td("Code", "text-gray-500 font-sans"), ...MONTH_CODES.map((c) => td(c, "text-emerald-400"))],
    [td("leap", "text-gray-500 font-sans"), td(monthCode(1, true), "text-emerald-400"), td(monthCode(2, true), "text-emerald-400"), ...Array(10).fill(td(""))],
  ],
);

const dayMod = table(
  ["mod 7", "Days of the month"],
  [0, 1, 2, 3, 4, 5, 6].map((r) => [
    td(r, "text-emerald-400"),
    td(
      Array.from({ length: 31 }, (_, i) => i + 1).filter((d) => d % 7 === r).join(", "),
      "text-gray-200 text-left",
    ),
  ]),
);

const sevens = `<p class="font-mono text-gray-200 text-sm leading-relaxed">${Array.from({ length: 14 }, (_, i) => 7 * (i + 1)).join(" · ")}</p>`;

document.getElementById("app").innerHTML = `
  <div class="w-full max-w-4xl mx-auto px-4 py-8 space-y-6">
    <div class="text-center space-y-1">
      <h1 class="text-3xl sm:text-4xl font-semibold tracking-tight">Cheat Sheet</h1>
      <p class="text-sm text-gray-500">Everything the drills ask, in one place.</p>
    </div>

    ${card("The Formulas", `
      <ul class="list-disc pl-5 space-y-2 text-sm text-gray-300 leading-relaxed">
        <li><strong>÷12:</strong> YY ÷ 12 = a remainder b, b ÷ 4 = c. Year Doomsday = (anchor + a + b + c) mod 7.
          Then count from the month's Doomsday day to the date.</li>
        <li><strong>Odd + 11:</strong> if YY is odd add 11, halve, if odd add 11, mod 7, then 7 minus that.
          Year Doomsday = anchor + that.</li>
        <li><strong>Lookup:</strong> know the year offset of every YY by heart (table below).
          Year Doomsday = anchor + offset.</li>
        <li><strong>Codes:</strong> weekday = (Y + M + D) mod 7. Y = Year Doomsday, M = month code, D = day mod 7.</li>
        <li><strong>Year offset:</strong> (YY + YY ÷ 4, rounded down) mod 7. Every year method gives this same number.</li>
        <li><strong>Month's 0th day:</strong> (Y + M) mod 7. The 0th is the day before the 1st.</li>
      </ul>`)}

    ${card("Weekday Numbers", weekdays)}

    ${card("Century Anchors", centuries, "The cycle 2, 0, 5, 3 repeats every 400 years.")}

    ${card("Year Offsets (00–99)", offsets, "Row = first digit of YY, column = second digit. Year Doomsday = (century anchor + offset) mod 7.")}

    ${card("Year Doomsday, 1900–2099", `<div class="space-y-4">${yearTable(1900)}${yearTable(2000)}</div>`, "Y for every year. Row = first three digits, column = last digit.")}

    ${card("Months", months, "Doomsday = the day of the month that falls on the Year Doomsday. Code = −Doomsday day mod 7 (the weekday offset of the 0th).")}

    ${card("Day mod 7", dayMod)}

    ${card("Multiples of 7", sevens, "For mod 7 in your head: subtract the biggest multiple that fits.")}
  </div>`;
