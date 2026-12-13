// Stats page (stats.html): every drill's answers in charts, built on ECharts.
//
// One filter row (drill, date range) scopes everything below it. Every chart
// has a table view with the same numbers. Colors: the app's emerald accent for
// single series, one emerald ramp (dark = low, light = high) for heatmaps.

renderNav();

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------

const INK = "#efefef";
const INK2 = "#9c9c9c";
const GRID = "#303030";
const AXIS = "#474747";
const SURFACE = "#111111";
const EMPTY = "#1c1c1c";
const ACCENT = "#10b981";
const RAMP = ["#064e3b", "#065f46", "#047857", "#059669", "#10b981", "#34d399", "#6ee7b7", "#a7f3d0"];
const FONT = "Manrope, sans-serif";

const baseText = { color: INK2, fontFamily: FONT, fontSize: 11 };
const tooltip = (extra = {}) => ({
  backgroundColor: "#191919",
  borderColor: "rgba(255,255,255,0.10)",
  textStyle: { color: INK, fontFamily: FONT, fontSize: 12 },
  ...extra,
});
const valueAxis = (extra = {}) => ({
  type: "value",
  axisLabel: { ...baseText, formatter: (v) => v.toLocaleString(appLocale()) },
  splitLine: { lineStyle: { color: GRID, width: 1 } },
  axisLine: { show: false },
  ...extra,
});
const categoryAxis = (data, extra = {}) => ({
  type: "category",
  data,
  axisLabel: { ...baseText },
  axisLine: { lineStyle: { color: AXIS } },
  axisTick: { show: false },
  splitLine: { show: false },
  ...extra,
});
const timeAxis = () => ({
  type: "time",
  axisLabel: { ...baseText, hideOverlap: true },
  axisLine: { lineStyle: { color: AXIS } },
  splitLine: { show: false },
});

const seconds = (ms) => (ms === null || ms === undefined ? "–" : `${localNumber(ms / 1000, 2)}s`);
const percent = (x) => (x === null || x === undefined ? "–" : `${Math.round(x * 100)}%`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

// Every drill's answers, tagged with their drill. Filled once the answer
// store has loaded (see the end of this file).
let allEntries = [];

const RANGES = [
  { id: "all", label: "All time", days: null },
  { id: "90", label: "90 days", days: 90 },
  { id: "30", label: "30 days", days: 30 },
  { id: "7", label: "7 days", days: 7 },
];

const params = new URLSearchParams(location.search);
const filter = {
  drill: DRILLS.some((d) => d.storageKey === params.get("drill")) ? params.get("drill") : "all",
  range: "all",
  metric: "bias",
};

function filtered() {
  const r = RANGES.find((x) => x.id === filter.range);
  const since = r.days ? Date.now() - r.days * DAY_MS : null;
  return allEntries.filter(
    (e) =>
      (filter.drill === "all" || e.drill.storageKey === filter.drill) &&
      (since === null || (e.at !== undefined && e.at >= since)),
  );
}

const currentDrill = () => DRILLS.find((d) => d.storageKey === filter.drill) || null;
const meanTime = (list) => {
  const c = list.filter((e) => e.correct);
  return c.length ? c.reduce((s, e) => s + e.time, 0) / c.length : null;
};
const accuracyOf = (list) => (list.length ? list.filter((e) => e.correct).length / list.length : null);

// ---------------------------------------------------------------------------
// Components: chart card with a table view, stat tile, segmented control
// ---------------------------------------------------------------------------

const charts = new Set();
window.addEventListener("resize", () => charts.forEach((c) => c.resize()));

function segmented(options, value, onChange) {
  const wrap = document.createElement("div");
  wrap.className = "inline-flex gap-1 p-1 rounded-xl bg-coal-950 border border-coal-800";
  wrap.setAttribute("role", "radiogroup");
  const render = () => {
    wrap.innerHTML = "";
    for (const o of options) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = o.label;
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(o.id === value));
      b.className =
        "px-3 py-1.5 rounded-lg text-xs font-medium transition " +
        (o.id === value ? "bg-emerald-500 text-black" : "text-gray-400 hover:text-gray-200 hover:bg-coal-800");
      b.onclick = () => {
        value = o.id;
        render();
        onChange(o.id);
      };
      wrap.appendChild(b);
    }
  };
  render();
  return wrap;
}

// A card: title, subtitle, chart area (or a message), and a Table toggle.
function chartCard(parent, { title, subtitle = "", height = 260, wide = false }) {
  const card = document.createElement("section");
  card.className =
    "bg-coal-900 border border-coal-700 rounded-2xl p-5 space-y-3 text-left min-w-0" +
    (wide ? " lg:col-span-2" : "");
  card.innerHTML = `
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h3 class="text-sm font-semibold text-gray-100"></h3>
        <p data-sub class="text-xs text-gray-500 mt-0.5"></p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <div data-controls></div>
        <button type="button" data-toggle class="px-2.5 py-1 rounded-lg text-xs font-medium bg-coal-800 text-gray-400 hover:text-gray-200 transition">Table</button>
      </div>
    </div>
    <div data-chart style="height:${height}px"></div>
    <div data-message class="hidden text-sm text-gray-500 py-10 text-center"></div>
    <div data-table class="hidden max-h-96 overflow-auto custom-scroll rounded-xl border border-coal-800"></div>`;
  card.querySelector("h3").textContent = title;
  card.querySelector("[data-sub]").textContent = subtitle;
  parent.appendChild(card);

  const chartEl = card.querySelector("[data-chart]");
  const tableEl = card.querySelector("[data-table]");
  const msgEl = card.querySelector("[data-message]");
  const toggle = card.querySelector("[data-toggle]");
  const chart = echarts.init(chartEl, null, { renderer: "canvas" });
  charts.add(chart);
  let showTable = false;
  let hasData = false;

  const layout = () => {
    chartEl.classList.toggle("hidden", !hasData || showTable);
    tableEl.classList.toggle("hidden", !hasData || !showTable);
    msgEl.classList.toggle("hidden", hasData);
    toggle.classList.toggle("hidden", !hasData);
    toggle.textContent = showTable ? "Chart" : "Table";
    if (hasData && !showTable) chart.resize();
  };
  toggle.onclick = () => {
    showTable = !showTable;
    layout();
  };

  return {
    controls: card.querySelector("[data-controls]"),
    setSubtitle: (s) => (card.querySelector("[data-sub]").textContent = s),
    empty(message) {
      hasData = false;
      chart.clear();
      msgEl.textContent = message;
      layout();
    },
    show(option, head, rows) {
      hasData = true;
      layout();
      chart.setOption(option, true);
      const table = document.createElement("table");
      table.className = "w-full text-sm text-left";
      const thead = table.createTHead().insertRow();
      head.forEach((h, i) => {
        const th = document.createElement("th");
        th.textContent = h;
        th.className = `sticky top-0 bg-coal-950 px-3 py-2 text-xs font-medium text-gray-500 uppercase ${i ? "text-right" : ""}`;
        thead.appendChild(th);
      });
      const tbody = table.createTBody();
      for (const r of rows) {
        const tr = tbody.insertRow();
        tr.className = "border-t border-coal-800";
        r.forEach((v, i) => {
          const td = tr.insertCell();
          td.textContent = v;
          td.className = `px-3 py-1.5 ${i ? "text-right text-gray-300 tabular-nums" : "text-gray-200"}`;
        });
      }
      tableEl.innerHTML = "";
      tableEl.appendChild(table);
    },
  };
}

function statTile(label, value, note = "") {
  return `<div class="bg-coal-900 border border-coal-700 rounded-2xl p-4 text-left">
    <div class="text-xs text-gray-500">${esc(label)}</div>
    <div class="text-2xl font-semibold text-gray-100 mt-1">${esc(value)}</div>
    ${note ? `<div class="text-xs text-gray-500 mt-0.5">${esc(note)}</div>` : ""}
  </div>`;
}

// ---------------------------------------------------------------------------
// Page layout
// ---------------------------------------------------------------------------

const app = document.getElementById("app");
app.innerHTML = `
  <div class="w-full max-w-6xl mx-auto px-4 py-8 space-y-6">
    <div class="space-y-1">
      <h1 class="text-3xl font-semibold tracking-tight">Stats</h1>
      <p class="text-sm text-gray-500">Every answer from every drill. Filters apply to everything below them.</p>
    </div>
    <div data-filters class="flex flex-wrap items-center gap-3"></div>
    <div data-kpis class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"></div>
    <div data-section="drills"></div>
    <h2 class="text-lg font-bold text-gray-100 pt-2">Progress</h2>
    <div data-section="progress" class="grid grid-cols-1 lg:grid-cols-2 gap-4"></div>
    <h2 class="text-lg font-bold text-gray-100 pt-2">When you practice</h2>
    <div data-section="when" class="grid grid-cols-1 lg:grid-cols-2 gap-4"></div>
    <div class="flex flex-wrap items-end justify-between gap-3 pt-2">
      <div>
        <h2 class="text-lg font-bold text-gray-100">Question parts</h2>
        <p class="text-xs text-gray-500">Each part of a question on its own: century, YY, month, day, Mod 7 sum.</p>
      </div>
      <div data-metric></div>
    </div>
    <div data-section="parts" class="grid grid-cols-1 lg:grid-cols-2 gap-4"></div>
    <h2 class="text-lg font-bold text-gray-100 pt-2">Answers</h2>
    <div data-section="answers" class="grid grid-cols-1 lg:grid-cols-2 gap-4"></div>
  </div>`;
const $ = (sel) => app.querySelector(sel);

// Filter row.
const drillSelect = document.createElement("select");
drillSelect.className =
  "bg-coal-900 border border-coal-700 rounded-xl px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-emerald-500";
drillSelect.setAttribute("aria-label", "Drill");
drillSelect.innerHTML =
  `<option value="all">All drills</option>` +
  DRILLS.map((d) => `<option value="${d.storageKey}">${esc(d.label)}</option>`).join("");
drillSelect.value = filter.drill;
drillSelect.onchange = () => {
  filter.drill = drillSelect.value;
  history.replaceState(null, "", filter.drill === "all" ? location.pathname : `?drill=${filter.drill}`);
  renderAll();
};
$("[data-filters]").append(
  drillSelect,
  segmented(RANGES, filter.range, (id) => {
    filter.range = id;
    renderAll();
  }),
);

// Data: the same controls as every drill's Stats panel. "This drill" is the
// drill picked in the filter.
const dataCard = document.createElement("section");
dataCard.className = "bg-coal-900 border border-coal-700 rounded-2xl p-5 space-y-3";
dataCard.innerHTML = `<h2 class="text-lg font-bold text-gray-100">Data</h2><div data-data></div>`;
$("[data-section='answers']").after(dataCard);
const dataControls = createDataControls(dataCard.querySelector("[data-data]"), {
  drillKey: () => (filter.drill === "all" ? null : filter.drill),
});
drillSelect.addEventListener("change", () => dataControls.refresh());

const METRICS = [
  { id: "bias", label: "Weak-spot bias" },
  { id: "mean", label: "Mean time" },
  { id: "accuracy", label: "Accuracy" },
  { id: "count", label: "Answers" },
];
$("[data-metric]").appendChild(
  segmented(METRICS, filter.metric, (id) => {
    filter.metric = id;
    renderParts(filtered());
  }),
);

// Cards, created once and refilled on every filter change.
const cards = {
  drills: chartCard($('[data-section="drills"]'), { title: "Drills", subtitle: "Answers and averages per drill", height: 280 }),
  rolling: chartCard($('[data-section="progress"]'), { title: "Rolling ao12", subtitle: "", wide: true, height: 280 }),
  dailyMean: chartCard($('[data-section="progress"]'), { title: "Mean time per day", subtitle: "Correct answers only" }),
  dailyAcc: chartCard($('[data-section="progress"]'), { title: "Accuracy per day" }),
  calendar: chartCard($('[data-section="when"]'), { title: "Answers per day", wide: true, height: 150 }),
  hours: chartCard($('[data-section="when"]'), { title: "Weekday and hour", subtitle: "Answers by local time", height: 300 }),
  histogram: chartCard($('[data-section="when"]'), { title: "Time distribution", subtitle: "Correct answers, 1-second bins", height: 300 }),
  mixups: chartCard($('[data-section="answers"]'), { title: "Mix-ups", subtitle: "Wrong answers: what you picked against the right answer", height: 340 }),
  slowest: chartCard($('[data-section="answers"]'), { title: "Slowest parts", subtitle: "Mean of the last 5 correct answers", height: 340 }),
};

// ---------------------------------------------------------------------------
// KPIs and per-drill comparison
// ---------------------------------------------------------------------------

function renderKpis(list) {
  const drill = currentDrill();
  const days = new Set(list.filter((e) => e.at !== undefined).map((e) => localDayKey(e.at)));
  const totalMs = list.reduce((s, e) => s + e.time, 0);
  const avg = rollingAverages(list);
  const minutes = Math.round(totalMs / 60000);
  $("[data-kpis]").innerHTML = [
    statTile("Answers", list.length.toLocaleString(appLocale())),
    statTile("Accuracy", percent(accuracyOf(list))),
    statTile("Best single", seconds(avg.pb)),
    drill
      ? statTile("Current ao12", formatSeconds(avg[12].current), `best ${formatSeconds(avg[12].best)}`)
      : statTile("Mean time", seconds(meanTime(list)), "correct answers"),
    statTile("Days practiced", String(days.size)),
    statTile("Time answering", minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`),
  ].join("");
}

function renderDrills(list) {
  const card = cards.drills;
  if (currentDrill()) {
    $('[data-section="drills"]').classList.add("hidden");
    return;
  }
  $('[data-section="drills"]').classList.remove("hidden");
  const rows = DRILLS.map((d) => {
    const own = list.filter((e) => e.drill === d);
    const avg = rollingAverages(own);
    return { d, n: own.length, acc: accuracyOf(own), mean: meanTime(own), avg };
  });
  if (!rows.some((r) => r.n)) return card.empty("No answers yet.");
  const labels = rows.map((r) => r.d.label);
  card.show(
    {
      textStyle: baseText,
      grid: { left: 8, right: 48, top: 8, bottom: 8, containLabel: true },
      tooltip: tooltip({
        trigger: "axis",
        axisPointer: { type: "shadow", shadowStyle: { color: "rgba(255,255,255,0.04)" } },
        formatter: (ps) => {
          const r = rows[ps[0].dataIndex];
          return `<b>${r.n}</b> answers<br>${esc(r.d.label)}<br>
            Accuracy <b>${percent(r.acc)}</b> · Mean <b>${seconds(r.mean)}</b><br>
            ao12 <b>${formatSeconds(r.avg[12].current)}</b>`;
        },
      }),
      xAxis: valueAxis({ minInterval: 1 }),
      yAxis: categoryAxis(labels, { inverse: true }),
      series: [
        {
          type: "bar",
          data: rows.map((r) => r.n),
          barMaxWidth: 20,
          itemStyle: { color: ACCENT, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: "right", ...baseText, color: INK2 },
          emphasis: { itemStyle: { color: "#34d399" } },
        },
      ],
    },
    ["Drill", "Answers", "Accuracy", "Mean time", "ao5", "ao12", "ao100", "Best ao12"],
    rows.map((r) => [
      r.d.label, r.n, percent(r.acc), seconds(r.mean),
      formatSeconds(r.avg[5].current), formatSeconds(r.avg[12].current),
      formatSeconds(r.avg[100].current), formatSeconds(r.avg[12].best),
    ]),
  );
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

function renderRolling(list) {
  const card = cards.rolling;
  const drill = currentDrill();
  if (!drill) {
    card.setSubtitle("");
    return card.empty("Pick one drill to see its rolling average.");
  }
  card.setSubtitle(`${drill.label}: ao12 after each answer (a wrong answer is a DNF; weak-spot practice left out)`);
  const values = list.filter(isBenchmarkEntry).map((e) => (e.correct ? e.time : Infinity));
  if (values.length < 12) return card.empty("Needs 12 answers.");
  const points = [];
  let best = Infinity;
  for (let end = 12; end <= values.length; end++) {
    const a = averageOf(values.slice(end - 12, end), 1);
    best = Math.min(best, a);
    points.push([end, a === Infinity ? null : +(a / 1000).toFixed(3)]);
  }
  const last = points[points.length - 1];
  card.show(
    {
      textStyle: baseText,
      grid: { left: 8, right: 70, top: 16, bottom: 8, containLabel: true },
      tooltip: tooltip({
        trigger: "axis",
        axisPointer: { type: "line", lineStyle: { color: AXIS } },
        formatter: (ps) =>
          `<b>${ps[0].value[1] === null ? "DNF" : localNumber(ps[0].value[1], 2) + "s"}</b><br>ao12 at answer ${ps[0].value[0]}`,
      }),
      xAxis: valueAxis({ name: "Answer", nameLocation: "middle", nameGap: 26, nameTextStyle: baseText, min: 12, splitLine: { show: false }, axisLine: { show: true, lineStyle: { color: AXIS } } }),
      yAxis: valueAxis({ axisLabel: { ...baseText, formatter: (v) => `${v.toLocaleString(appLocale())}s` } }),
      series: [
        {
          type: "line",
          data: points,
          showSymbol: false,
          connectNulls: false,
          lineStyle: { color: ACCENT, width: 2, cap: "round", join: "round" },
          itemStyle: { color: ACCENT },
          // The label follows the line while it animates, so it also sees DNF gaps.
          endLabel: {
            show: last[1] !== null,
            formatter: (p) => (p.value[1] === null ? "" : `${localNumber(p.value[1], 2)}s`),
            ...baseText,
            color: INK,
          },
          markLine:
            best === Infinity
              ? undefined
              : {
                  symbol: "none",
                  silent: true,
                  lineStyle: { color: INK2, type: [6, 4], width: 1.5 },
                  label: { formatter: `Best ${localNumber(best / 1000, 2)}s`, position: "insideEndTop", ...baseText },
                  data: [{ yAxis: +(best / 1000).toFixed(3) }],
                },
        },
      ],
    },
    ["Answer", "ao12"],
    points.map(([n, v]) => [n, v === null ? "DNF" : `${localNumber(v, 2)}s`]).reverse(),
  );
}

const dayMs = (day) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
};

function renderDaily(list) {
  const days = dailyTrend(list);
  const lineOption = (data, name, fmt, extra = {}) => ({
    textStyle: baseText,
    grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
    tooltip: tooltip({
      trigger: "axis",
      axisPointer: { type: "line", lineStyle: { color: AXIS } },
      formatter: (ps) => `<b>${fmt(ps[0].value[1])}</b><br>${new Date(ps[0].value[0]).toLocaleDateString(appLocale())}`,
    }),
    xAxis: timeAxis(),
    yAxis: valueAxis(extra),
    series: [
      {
        type: "line",
        name,
        data,
        symbol: "circle",
        symbolSize: 8,
        showSymbol: data.length <= 40,
        lineStyle: { color: ACCENT, width: 2 },
        itemStyle: { color: ACCENT, borderColor: SURFACE, borderWidth: 2 },
        areaStyle: { color: "rgba(16,185,129,0.10)" },
      },
    ],
  });
  if (days.length < 2) {
    cards.dailyMean.empty("Needs answers on 2 different days.");
    cards.dailyAcc.empty("Needs answers on 2 different days.");
    return;
  }
  const meanData = days.filter((d) => d.mean !== null).map((d) => [dayMs(d.day), +(d.mean / 1000).toFixed(3)]);
  cards.dailyMean.show(
    lineOption(meanData, "Mean time", (v) => `${localNumber(v, 2)}s`, { axisLabel: { ...baseText, formatter: (v) => `${v.toLocaleString(appLocale())}s` } }),
    ["Day", "Mean time", "Accuracy", "Answers"],
    days.map((d) => [d.day, seconds(d.mean), percent(d.accuracy), d.count]).reverse(),
  );
  cards.dailyAcc.show(
    lineOption(days.map((d) => [dayMs(d.day), Math.round(d.accuracy * 100)]), "Accuracy", (v) => `${v}%`, {
      min: 0, max: 100, axisLabel: { ...baseText, formatter: (v) => `${v.toLocaleString(appLocale())}%` },
    }),
    ["Day", "Accuracy", "Answers"],
    days.map((d) => [d.day, percent(d.accuracy), d.count]).reverse(),
  );
}

// ---------------------------------------------------------------------------
// When you practice
// ---------------------------------------------------------------------------

function visualMap(min, max, text, extra = {}) {
  return {
    min,
    max: Math.max(max, min + 1e-9),
    calculable: false,
    orient: "horizontal",
    left: "center",
    bottom: 0,
    itemWidth: 12,
    itemHeight: 140,
    text,
    textStyle: baseText,
    inRange: { color: RAMP },
    ...extra,
  };
}

function renderCalendar(list) {
  const card = cards.calendar;
  const timed = list.filter((e) => e.at !== undefined);
  if (!timed.length) return card.empty("No answers with a date yet (older answers have none).");
  const counts = new Map();
  for (const e of timed) counts.set(localDayKey(e.at), (counts.get(localDayKey(e.at)) || 0) + 1);
  const r = RANGES.find((x) => x.id === filter.range);
  const end = new Date();
  const start = new Date(end.getTime() - (r.days ? r.days - 1 : 364) * DAY_MS);
  card.setSubtitle(r.days ? `Last ${r.days} days` : "Last 12 months");
  const data = [...counts].map(([day, n]) => [day, n]);
  const max = Math.max(...counts.values());
  card.show(
    {
      textStyle: baseText,
      tooltip: tooltip({ formatter: (p) => `<b>${p.value[1]}</b> answers<br>${p.value[0]}` }),
      visualMap: visualMap(1, max, ["More", "Fewer"], { show: false }),
      calendar: {
        top: 24,
        left: 36,
        right: 8,
        cellSize: ["auto", 16],
        range: [localDayKey(start.getTime()), localDayKey(end.getTime())],
        itemStyle: { color: EMPTY, borderColor: SURFACE, borderWidth: 2 },
        splitLine: { show: false },
        dayLabel: { ...baseText, firstDay: 1, nameMap: [0, 1, 2, 3, 4, 5, 6].map((d) => weekdayName(d, "short")) },
        monthLabel: { ...baseText, nameMap: Array.from({ length: 12 }, (_, i) => monthName(i, "short")) },
        yearLabel: { show: false },
      },
      series: [{ type: "heatmap", coordinateSystem: "calendar", data }],
    },
    ["Day", "Answers"],
    data.sort((a, b) => (a[0] < b[0] ? 1 : -1)),
  );
}

function renderHours(list) {
  const card = cards.hours;
  const timed = list.filter((e) => e.at !== undefined);
  if (!timed.length) return card.empty("No answers with a time yet.");
  const DAYS = MONDAY_FIRST.map((d) => weekdayName(d, "short"));
  const grid = Array.from({ length: 7 }, () => new Array(24).fill(0));
  for (const e of timed) {
    const d = new Date(e.at);
    grid[(d.getDay() + 6) % 7][d.getHours()]++;
  }
  const data = [];
  grid.forEach((row, day) => row.forEach((n, h) => data.push([h, day, n || "-"])));
  const max = Math.max(...grid.flat());
  card.show(
    {
      textStyle: baseText,
      grid: { left: 8, right: 8, top: 8, bottom: 40, containLabel: true },
      tooltip: tooltip({ formatter: (p) => `<b>${p.value[2]}</b> answers<br>${DAYS[p.value[1]]} ${pad2(p.value[0])}:00–${pad2(p.value[0])}:59` }),
      xAxis: categoryAxis(Array.from({ length: 24 }, (_, h) => pad2(h)), { axisLabel: { ...baseText, interval: 2 } }),
      yAxis: categoryAxis(DAYS, { inverse: true }),
      visualMap: visualMap(1, max, ["More", "Fewer"]),
      series: [{ type: "heatmap", data, itemStyle: { borderColor: SURFACE, borderWidth: 2, borderRadius: 2 } }],
    },
    ["Weekday", "Hour", "Answers"],
    data.filter((d) => d[2] !== "-").map(([h, day, n]) => [DAYS[day], `${pad2(h)}:00`, n]),
  );
}

function renderHistogram(list) {
  const card = cards.histogram;
  const correct = list.filter((e) => e.correct);
  if (!correct.length) return card.empty("No correct answers yet.");
  const top = Math.min(20, Math.max(5, Math.ceil(Math.max(...correct.map((e) => e.time)) / 1000)));
  const bins = new Array(top).fill(0);
  for (const e of correct) bins[Math.min(Math.floor(e.time / 1000), top - 1)]++;
  const labels = bins.map((_, i) => (i < top - 1 ? `${i}–${i + 1}s` : `${i}s+`));
  card.show(
    {
      textStyle: baseText,
      grid: { left: 8, right: 8, top: 16, bottom: 8, containLabel: true },
      tooltip: tooltip({
        trigger: "axis",
        axisPointer: { type: "shadow", shadowStyle: { color: "rgba(255,255,255,0.04)" } },
        formatter: (ps) => `<b>${ps[0].value}</b> answers<br>${ps[0].name}`,
      }),
      xAxis: categoryAxis(labels, { axisLabel: { ...baseText, hideOverlap: true } }),
      yAxis: valueAxis({ minInterval: 1 }),
      series: [{ type: "bar", data: bins, barMaxWidth: 24, itemStyle: { color: ACCENT, borderRadius: [4, 4, 0, 0] } }],
    },
    ["Time", "Answers"],
    labels.map((l, i) => [l, bins[i]]),
  );
}

// ---------------------------------------------------------------------------
// Question parts: one heatmap per dimension
// ---------------------------------------------------------------------------

// Cells of each part's map: key, label, x, y. Grids for YY (tens x ones) and
// days (row = weeks, column = day mod 7); strips for the rest.
function partLayout(dim, seenKeys) {
  if (dim === "yy") {
    return {
      xs: Array.from({ length: 10 }, (_, i) => String(i)),
      ys: Array.from({ length: 10 }, (_, i) => `${i}_`),
      cells: Array.from({ length: 100 }, (_, yy) => ({ key: `yy:${pad2(yy)}`, label: `YY ${pad2(yy)}`, x: yy % 10, y: Math.floor(yy / 10) })),
      height: 330,
    };
  }
  if (dim === "d") {
    return {
      xs: ["mod 0", "1", "2", "3", "4", "5", "6"],
      ys: ["0–6", "7–13", "14–20", "21–27", "28–31"],
      cells: Array.from({ length: 31 }, (_, i) => i + 1).map((d) => ({ key: `d:${d}`, label: `Day ${d}`, x: d % 7, y: Math.floor(d / 7) })),
      height: 230,
    };
  }
  let keys;
  if (dim === "c") {
    const set = new Set(Array.from({ length: 15 }, (_, i) => `c:${1500 + i * 100}`));
    seenKeys.filter((k) => keyDim(k) === "c").forEach((k) => set.add(k));
    keys = [...set].sort((a, b) => parseInt(a.slice(2), 10) - parseInt(b.slice(2), 10));
  } else if (dim === "m") {
    keys = MONTH_ITEMS.map((m) => monthItemKey(m.month, m.leap));
  } else {
    // Mod 7 totals: 0-18 always, plus any other totals answered (realistic
    // and custom modes go higher, Doomsday days can go below 0).
    const seen = seenKeys.filter((k) => keyDim(k) === "s").map((k) => parseInt(k.slice(2), 10));
    const low = Math.min(0, ...seen);
    const top = Math.max(18, ...seen);
    keys = Array.from({ length: top - low + 1 }, (_, i) => `s:${low + i}`);
  }
  // Axis labels: months in the Settings month style (full names shortened
  // to fit), Jan/Feb marked L (leap) or C (common).
  const monthStyle = loadFormatConfig().options.month;
  const short = (k) => {
    if (dim === "s") return k.slice(2);
    if (dim !== "m") return itemLabel(k);
    const v = k.slice(2);
    const name = monthName(parseInt(v, 10) - 1, monthStyle === "long" ? "short" : monthStyle);
    return v.endsWith("L") ? `${name} L` : v.endsWith("C") ? `${name} C` : name;
  };
  return {
    xs: keys.map(short),
    ys: [""],
    cells: keys.map((k, i) => ({ key: k, label: itemLabel(k), x: i, y: 0 })),
    height: 130,
    rotate: 0,
  };
}

const partCards = new Map();

function renderParts(list) {
  const drill = currentDrill();
  const section = $('[data-section="parts"]');
  // Bias is the current state, so it ignores the date range. All drills:
  // the shared bias. One drill: that drill's own bias.
  const biasOf = drill
    ? historyWeightFn(allEntries.filter((e) => e.drill === drill))
    : weakWeightFn(null, [], true);
  const metric = METRICS.find((m) => m.id === filter.metric);

  const byKey = new Map();
  for (const e of list) {
    for (const k of entryKeys(e)) {
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(e);
    }
  }
  const seenKeys = [...byKey.keys()];
  const dims = DIMENSIONS.filter((d) => seenKeys.some((k) => keyDim(k) === d.id));

  // One card per part, made once in a fixed order: wide strips first, then
  // the YY and day grids side by side.
  if (!partCards.size) {
    for (const id of ["c", "m", "s", "yy", "d"]) {
      const holder = document.createElement("div");
      holder.className = id === "yy" || id === "d" ? "" : "lg:col-span-2";
      section.appendChild(holder);
      const title = DIMENSIONS.find((d) => d.id === id).label;
      partCards.set(id, { el: holder, card: chartCard(holder, { title, height: partLayout(id, []).height }) });
    }
  }
  for (const [id, c] of partCards) c.el.classList.toggle("hidden", !dims.some((d) => d.id === id));
  if (!dims.length) {
    section.querySelector("[data-parts-empty]")?.remove();
    const p = document.createElement("p");
    p.dataset.partsEmpty = "";
    p.className = "text-sm text-gray-500";
    p.textContent = "No answers in this range yet.";
    section.appendChild(p);
    return;
  }
  section.querySelector("[data-parts-empty]")?.remove();

  for (const dim of dims) {
    const layout = partLayout(dim.id, seenKeys);
    const { card } = partCards.get(dim.id);

    const stat = (key) => {
      const es = byKey.get(key) || [];
      const recent = es.filter((e) => e.correct).slice(-5);
      return {
        count: es.length,
        accuracy: es.length ? es.filter((e) => e.correct).length / es.length : null,
        mean: meanTime(es),
        recent: recent.length ? recent.reduce((s, e) => s + e.time, 0) / recent.length : null,
        bias: biasOf(key),
      };
    };
    const cells = layout.cells.map((c) => ({ ...c, s: stat(c.key) }));
    const valueOf = (s) =>
      metric.id === "bias" ? s.bias
      : metric.id === "count" ? (s.count || null)
      : metric.id === "accuracy" ? (s.accuracy === null ? null : Math.round(s.accuracy * 100))
      : s.mean === null ? null : +(s.mean / 1000).toFixed(2);
    const values = cells.map((c) => valueOf(c.s)).filter((v) => v !== null);
    const fmt = (v) =>
      v === null ? "–" : metric.id === "bias" ? localNumber(v, 2) : metric.id === "accuracy" ? `${v}%` : metric.id === "mean" ? `${localNumber(v, 2)}s` : String(v);
    const legend =
      metric.id === "bias" ? ["Comes up more", "Less"]
      : metric.id === "mean" ? ["Slower", "Faster"]
      : metric.id === "accuracy" ? ["More accurate", "Less"]
      : ["More", "Fewer"];
    card.setSubtitle(
      metric.id === "bias"
        ? drill ? `This drill's bias, all time` : "Shared bias from every drill, all time"
        : `${metric.label}${metric.id === "mean" ? ", correct answers" : ""}`,
    );
    card.show(
      {
        textStyle: baseText,
        grid: { left: 8, right: 8, top: 8, bottom: 40, containLabel: true },
        tooltip: tooltip({
          formatter: (p) => {
            const c = cells[p.dataIndex];
            return `<b>${esc(fmt(valueOf(c.s)))}</b> ${esc(metric.label.toLowerCase())}<br>${esc(c.label)}<br>
              ${c.s.count} answers · ${percent(c.s.accuracy)} · mean ${seconds(c.s.mean)}<br>
              Weak-spot bias ${localNumber(c.s.bias, 2)}`;
          },
        }),
        xAxis: categoryAxis(layout.xs, { position: "top", axisLine: { show: false }, axisLabel: { ...baseText, rotate: layout.rotate || 0 } }),
        yAxis: categoryAxis(layout.ys, { inverse: true, axisLine: { show: false } }),
        visualMap: values.length ? visualMap(Math.min(...values), Math.max(...values), legend) : visualMap(0, 1, legend),
        series: [
          {
            type: "heatmap",
            data: cells.map((c) => {
              const v = valueOf(c.s);
              return { value: [c.x, c.y, v === null ? "-" : v] };
            }),
            itemStyle: { borderColor: SURFACE, borderWidth: 2, borderRadius: 3 },
            emphasis: { itemStyle: { borderColor: INK, borderWidth: 1 } },
          },
        ],
        // Cells without data: a quiet gray underneath.
        graphic: [],
        backgroundColor: "transparent",
      },
      ["Part", "Answers", "Accuracy", "Mean time", "Last 5 correct", "Bias"],
      [...cells]
        .sort((a, b) => (valueOf(b.s) ?? -Infinity) - (valueOf(a.s) ?? -Infinity))
        .map((c) => [c.label, c.s.count, percent(c.s.accuracy), seconds(c.s.mean), seconds(c.s.recent), localNumber(c.s.bias, 2)]),
    );
  }
}

// ---------------------------------------------------------------------------
// Answers: mix-ups and slowest parts
// ---------------------------------------------------------------------------

function renderMixups(list) {
  const card = cards.mixups;
  const drill = currentDrill();
  if (!drill) return card.empty("Pick one drill to see which answers get mixed up.");
  const wrong = list.filter((e) => !e.correct && e.given !== undefined && e.expected !== undefined);
  if (!wrong.length) return card.empty("No wrong answers recorded yet (older answers didn't save the pick).");
  const weekday = drill.answerType === "weekday";
  const order = weekday ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  const names = weekday ? order.map((d) => weekdayName(d, "short")) : order.map(String);
  const counts = new Map();
  for (const e of wrong) {
    const k = `${e.expected},${e.given}`;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const data = [];
  order.forEach((exp, x) =>
    order.forEach((giv, y) => {
      const n = counts.get(`${exp},${giv}`) || 0;
      data.push([x, y, n || "-"]);
    }),
  );
  const max = Math.max(...counts.values());
  card.show(
    {
      textStyle: baseText,
      grid: { left: 30, right: 8, top: 24, bottom: 40, containLabel: true },
      tooltip: tooltip({ formatter: (p) => `<b>${p.value[2]}</b> times<br>Picked ${names[p.value[1]]}, right was ${names[p.value[0]]}` }),
      xAxis: categoryAxis(names, { position: "top", name: "Right answer", nameLocation: "middle", nameGap: 22, nameTextStyle: baseText, axisLine: { show: false } }),
      yAxis: categoryAxis(names, { inverse: true, name: "Picked", nameLocation: "middle", nameGap: 36, nameTextStyle: baseText, axisLine: { show: false } }),
      visualMap: visualMap(1, max, ["More", "Fewer"]),
      series: [{ type: "heatmap", data, itemStyle: { borderColor: SURFACE, borderWidth: 2, borderRadius: 3 } }],
    },
    ["Right answer", "Picked", "Times"],
    [...counts]
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => {
        const [exp, giv] = k.split(",").map(Number);
        return [names[order.indexOf(exp)], names[order.indexOf(giv)], n];
      }),
  );
}

function renderSlowest(list) {
  const card = cards.slowest;
  const rows = [];
  for (const d of DIMENSIONS) {
    for (const r of breakdownRows(list, (e) => entryKey(e, d.id))) if (r.recent !== null) rows.push(r);
  }
  if (!rows.length) return card.empty("No correct answers yet.");
  rows.sort((a, b) => b.recent - a.recent);
  const top = rows.slice(0, 15);
  card.show(
    {
      textStyle: baseText,
      grid: { left: 8, right: 56, top: 8, bottom: 8, containLabel: true },
      tooltip: tooltip({
        trigger: "axis",
        axisPointer: { type: "shadow", shadowStyle: { color: "rgba(255,255,255,0.04)" } },
        formatter: (ps) => {
          const r = top[ps[0].dataIndex];
          return `<b>${seconds(r.recent)}</b><br>${esc(itemLabel(r.key))}<br>${r.count} answers · ${percent(r.accuracy)}`;
        },
      }),
      xAxis: valueAxis({ axisLabel: { ...baseText, formatter: (v) => `${v.toLocaleString(appLocale())}s` } }),
      yAxis: categoryAxis(top.map((r) => itemLabel(r.key)), { inverse: true }),
      series: [
        {
          type: "bar",
          data: top.map((r) => +(r.recent / 1000).toFixed(2)),
          barMaxWidth: 16,
          itemStyle: { color: ACCENT, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: "right", ...baseText, formatter: (p) => `${localNumber(p.value, 2)}s` },
        },
      ],
    },
    ["Part", "Last 5 correct", "Answers", "Accuracy"],
    rows.map((r) => [itemLabel(r.key), seconds(r.recent), r.count, percent(r.accuracy)]),
  );
}

// ---------------------------------------------------------------------------

// Each section renders on its own, so one failing chart can't blank the rest.
function renderAll() {
  const list = filtered();
  const sections = [renderKpis, renderDrills, renderRolling, renderDaily, renderCalendar,
    renderHours, renderHistogram, renderParts, renderMixups, renderSlowest];
  for (const render of sections) {
    try {
      render(list);
    } catch (err) {
      console.error(`Stats: ${render.name} failed`, err);
    }
  }
}

whenStoreReady()
  .catch((err) => console.error("Answer store failed to load", err))
  .then(() => {
    allEntries = DRILLS.flatMap((drill) => loadHistory(drill.storageKey).map((e) => ({ ...e, drill })));
    renderAll();
  });
