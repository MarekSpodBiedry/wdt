// The Doomsday method tutorial, shown by the Tutorial panel (key T) on
// every drill page.

const TUTORIAL_HTML = `
<div>
  <h3 class="text-gray-200 font-semibold mb-2">0. Core Concept</h3>
  <p>
    Every year maps an anchor weekday called its
    <strong>Doomsday</strong>. Weekdays translate directly to
    numerical indices:
    <code class="text-gray-300 font-mono"
      >Sun=0, Mon=1, Tue=2, Wed=3, Thu=4, Fri=5, Sat=6</code
    >.
  </p>
</div>

<div>
  <h3 class="text-gray-200 font-semibold mb-2">
    1. Century Anchors (The 0-5-3-2 Mapping)
  </h3>
  <p class="mb-3">
    Century anchors follow a straightforward timeline sequence of
    <strong>0, 5, 3, 2</strong> that loops indefinitely every 400
    years:
  </p>
  <table
    class="w-full text-left bg-coal-950 rounded-lg p-2 border border-coal-800 text-xs sm:text-sm"
  >
    <thead>
      <tr class="border-b border-coal-800 text-gray-300">
        <th class="p-2">Century</th>
        <th class="p-2">Anchor Day</th>
        <th class="p-2 font-mono">Key Value</th>
        <th class="p-2">Logical Anchor Rule</th>
      </tr>
    </thead>
    <tbody>
      <tr class="border-b border-coal-800">
        <td class="p-2 font-mono">1700s</td>
        <td class="p-2">Sunday</td>
        <td class="p-2 font-mono text-gray-200">0</td>
        <td class="p-2 text-xs">The index starts at 0</td>
      </tr>
      <tr class="border-b border-coal-800">
        <td class="p-2 font-mono">1800s</td>
        <td class="p-2">Friday</td>
        <td class="p-2 font-mono text-gray-200">5</td>
        <td class="p-2 text-xs">Steps to 5</td>
      </tr>
      <tr class="border-b border-coal-800">
        <td class="p-2 font-mono">1900s</td>
        <td class="p-2">Wednesday</td>
        <td class="p-2 font-mono text-gray-200">3</td>
        <td class="p-2 text-xs">Steps to 3</td>
      </tr>
      <tr
        class="border-b border-coal-800 bg-coal-900/60 font-semibold"
      >
        <td class="p-2 font-mono text-emerald-400">2000s</td>
        <td class="p-2 text-emerald-400">Tuesday</td>
        <td class="p-2 font-mono text-emerald-400">2</td>
        <td class="p-2 text-xs text-gray-400">
          Current Century is locked to 2 ("Y2K Tuesday")
        </td>
      </tr>
      <tr>
        <td class="p-2 font-mono text-gray-600">2100s</td>
        <td class="p-2 text-gray-600">Sunday</td>
        <td class="p-2 font-mono text-gray-600">0</td>
        <td class="p-2 text-xs text-gray-600">
          The 0-5-3-2 map loop resets completely
        </td>
      </tr>
    </tbody>
  </table>
</div>

<div>
  <h3 class="text-gray-200 font-semibold mb-2">
    2. Year Doomsday: the ÷12 Method
  </h3>
  <p>
    Take the last two digits of the year (<code class="text-gray-300"
      >YY</code
    >) and execute the standard algorithm:
  </p>
  <ol class="list-decimal pl-5 space-y-1">
    <li>
      Divide <code class="text-gray-300">YY</code> by 12 to find
      <strong class="text-gray-300">a</strong> (the quotient).
    </li>
    <li>
      Find the remainder of that division,
      <strong class="text-gray-300">b</strong>.
    </li>
    <li>
      Divide <code class="text-gray-300">b</code> by 4 to get
      <strong class="text-gray-300">c</strong> (drop decimals).
    </li>
    <li>
      Add
      <code class="text-gray-300">Century Anchor + a + b + c</code>.
      Simplify this sum <code class="text-gray-300">mod 7</code> to
      track your final localized Year Doomsday.
    </li>
  </ol>
</div>

<div>
  <h3 class="text-gray-200 font-semibold mb-2">
    3. Year Doomsday: the Odd + 11 Method
  </h3>
  <p>
    Another way to get the same number from
    <code class="text-gray-300">YY</code>, with no division by 12:
  </p>
  <ol class="list-decimal pl-5 space-y-1">
    <li>If <code class="text-gray-300">YY</code> is odd, add 11.</li>
    <li>Halve it.</li>
    <li>If the result is odd, add 11.</li>
    <li>
      Take it <code class="text-gray-300">mod 7</code>, then subtract
      that from 7.
    </li>
    <li>
      Count that many days forward from the century anchor. That's the
      Year Doomsday.
    </li>
  </ol>
  <p class="mt-2">
    Example, 2026: 26 is even → 26. Half → 13. Odd → 13 + 11 = 24.
    24 mod 7 = 3, and 7 − 3 = 4. Anchor 2 + 4 = 6 (Saturday).
  </p>
</div>

<div>
  <h3 class="text-gray-200 font-semibold mb-2">
    4. Year Doomsday: Lookup
  </h3>
  <p>
    The fastest way: know each YY's year offset by heart, a number 0&ndash;6
    (it equals <code class="text-gray-300">(YY + YY ÷ 4) mod 7</code>). Then
    Year Doomsday = century anchor + offset, mod 7. Train it with the Year
    Offset drill; the Cheat Sheet has all 100.
  </p>
  <p class="mt-2">Example, 2026: offset of 26 is 4. Anchor 2 + 4 = 6 (Saturday).</p>
</div>

<div>
  <h3 class="text-gray-200 font-semibold mb-2">
    5. Fixed Month Anchors
  </h3>
  <p>These benchmark days always fall directly on Doomsday:</p>
  <ul class="list-disc pl-5 space-y-1">
    <li>
      <strong>Even Months: </strong> 4/4, 6/6, 8/8, 10/10, 12/12.
    </li>
    <li>
      <strong>"I work 9-to-5 at the 7-11": </strong> 5/9, 9/5, 7/11,
      11/7.
    </li>
    <li><strong>March: </strong> "Pi Day" (March 14).</li>
    <li>
      <strong>January / February (The Leap Year Shifters): </strong>
      <br />&bull; Common Year: Jan 3, Feb 28. <br />&bull; Leap Year:
      Jan 4, Feb 29.
    </li>
  </ul>
</div>

<div>
  <h3 class="text-gray-200 font-semibold mb-2">
    6. The Codes Method (Y + M + D)
  </h3>
  <p>
    Instead of counting from the month's Doomsday, add three numbers
    and take <code class="text-gray-300">mod 7</code>:
  </p>
  <p class="my-2 text-center font-mono text-gray-200">
    weekday = (Y + M + D) mod 7
  </p>
  <ul class="list-disc pl-5 space-y-1">
    <li>
      <strong>Y</strong>: the Year Doomsday, from any method above.
    </li>
    <li>
      <strong>M</strong>: the month code from the table below.
    </li>
    <li><strong>D</strong>: the day of the month, mod 7.</li>
  </ul>
  <p class="mt-2">
    A month code is the weekday offset of the month's "0th" day (the
    day before the 1st). The 0th is 7, 14, 21 and 28 days before the
    7th, 14th, 21st and 28th, so it lands on the same weekday. The
    code is just minus the month's Doomsday day, mod 7. March's
    Doomsday is the 14th, and &minus;14 mod 7 = 0.
  </p>
  <table
    class="w-full text-center bg-coal-950 rounded-lg border border-coal-800 text-xs sm:text-sm mt-3 font-mono"
  >
    <thead>
      <tr class="border-b border-coal-800 text-gray-300">
        <th class="p-1">Jan</th><th class="p-1">Feb</th><th class="p-1">Mar</th><th class="p-1">Apr</th><th class="p-1">May</th><th class="p-1">Jun</th>
        <th class="p-1">Jul</th><th class="p-1">Aug</th><th class="p-1">Sep</th><th class="p-1">Oct</th><th class="p-1">Nov</th><th class="p-1">Dec</th>
      </tr>
    </thead>
    <tbody>
      <tr class="text-gray-200">
        <td class="p-1">4</td><td class="p-1">0</td><td class="p-1">0</td><td class="p-1">3</td><td class="p-1">5</td><td class="p-1">1</td>
        <td class="p-1">3</td><td class="p-1">6</td><td class="p-1">2</td><td class="p-1">4</td><td class="p-1">0</td><td class="p-1">2</td>
      </tr>
      <tr class="text-gray-500 text-xs">
        <td class="p-1">leap 3</td><td class="p-1">leap 6</td><td colspan="10"></td>
      </tr>
    </tbody>
  </table>
  <p class="mt-2">
    Example, 13 December 2026: Y = 6, M = 2, D = 13 mod 7 = 6.
    (6 + 2 + 6) mod 7 = 0, so it's a Sunday.
  </p>
</div>

<div
  class="p-4 bg-coal-950 rounded-xl border border-coal-800 text-xs text-gray-500 space-y-5"
>
  <div>
    <strong class="text-gray-300 block mb-2 text-sm">
      Historical Calendar Modes (COMING SOON)
    </strong>
  </div>

  <div class="border-t border-coal-900 pt-4 space-y-4">
    <div>
      <strong class="text-gray-300 block mb-1">
        1. Gregorian (Proleptic)
      </strong>

      <p>
        This mode uses the modern Gregorian calendar for all years,
        including historical dates before 1582 - its creation.
      </p>

      <div class="mt-2 text-gray-600">
        <strong class="text-gray-500">Leap Rule:</strong>
        Every 4th year is leap, except centuries not divisible by 400.
      </div>

      <div class="mt-1 text-gray-600">
        <strong class="text-gray-500">Century Pattern:</strong>
        The repeating 0-5-3-2 anchor cycle.
      </div>
    </div>

    <div>
      <strong class="text-gray-300 block mb-1">
        2. Historical Europe (1582 Reform)
      </strong>

      <p>
        Continental Catholic Europe switched from the Julian calendar
        to the Gregorian calendar in October 1582.
      </p>

      <div class="mt-2 text-gray-600">
        <strong class="text-gray-500">Calendar Split:</strong>
        <br />
        Julian calendar: up to Thursday, October 4, 1582.
        <br />
        Gregorian calendar: beginning Friday, October 15, 1582.
      </div>

      <div class="mt-2 text-gray-600">
        <strong class="text-gray-500">Missing Dates:</strong>
        October 5-14, 1582 never existed.
      </div>
    </div>

    <div>
      <strong class="text-gray-300 block mb-1">
        3. Historical Britain (1752 Reform)
      </strong>

      <p>
        Britain and the American colonies remained on the Julian
        calendar much longer than continental Europe.
      </p>

      <div class="mt-2 text-gray-600">
        <strong class="text-gray-500">Calendar Split:</strong>
        <br />
        Julian calendar: up to Wednesday, September 2, 1752.
        <br />
        Gregorian calendar: beginning Thursday, September 14, 1752.
      </div>

      <div class="mt-2 text-gray-600">
        <strong class="text-gray-500">Missing Dates:</strong>
        September 3-13, 1752 never existed.
      </div>
    </div>

    <div>
      <strong class="text-gray-300 block mb-1"> 4. Julian </strong>

      <div class="mt-2 text-gray-600">
        <strong class="text-gray-500">Julian Leap Rule:</strong>
        Every year divisible by 4 is leap.
      </div>

      <div class="mt-2 text-gray-600">
        <strong class="text-gray-500">Julian Century Anchors:</strong>
        Julian century anchors move backward by 1 weekday every
        century. A simple mental sequence is: 1600s → 6 (Saturday)<br />
        1700s → 5 (Friday)<br />
        1800s → 4 (Thursday)<br />
        1900s → 3 (Wednesday)<br />
        2000s → 2 (Tuesday) The cycle continues backward mod 7.
      </div>
    </div>

    <div class="border-t border-coal-900 pt-4">
      <strong class="text-gray-300 block mb-2">
        Mental Calculation Notes
      </strong>

      <ul class="list-disc pl-5 space-y-2">
        <li>
          Gregorian dates use the standard modern 0-5-3-2
          century-anchor cycle.
        </li>

        <li>
          Julian dates use different century anchors because the
          Julian calendar overcounts leap years compared to Gregorian
          rules.
        </li>
      </ul>
    </div>
  </div>
</div>
`;
