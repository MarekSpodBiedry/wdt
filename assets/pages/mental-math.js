// Mental Math drill: + − × ÷, alone or combined, always finished with mod 7.
// Answers are 0-6, on the same buttons as the other drills.

const OPS = [
  { id: "add", label: "Addition (+)" },
  { id: "sub", label: "Subtraction (−)" },
  { id: "mul", label: "Multiplication (×)" },
  { id: "div", label: "Division (÷)" },
  { id: "mod", label: "A number mod 7" },
  { id: "sum7", label: "Three numbers 0–6 added" },
  { id: "combo", label: "Combined (two steps)" },
];
const OPS_KEY = "doomsday_mentalmath_ops";

function loadOps() {
  try {
    const ids = JSON.parse(localStorage.getItem(OPS_KEY));
    const valid = Array.isArray(ids) ? ids.filter((id) => OPS.some((o) => o.id === id)) : [];
    if (valid.length) return valid;
  } catch (_) {}
  return OPS.map((o) => o.id);
}

let enabledOps = loadOps();

const modStep = (n) => `${n} = ${n - (n % 7)} + ${n % 7}, so ${n} mod 7 = ${n % 7}`;

// Each generator returns { expr, value, steps }: the sum to work out, its
// value (0 or more) and the steps to it. The question is "(expr) mod 7".
const GENERATORS = {
  add() {
    const a = randomInt(10, 99);
    const b = randomInt(2, 99);
    const tens = b - (b % 10);
    const steps =
      tens && b % 10
        ? [`${a} + ${tens} = ${a + tens}`, `${a + tens} + ${b % 10} = ${a + b}`]
        : [`${a} + ${b} = ${a + b}`];
    return { expr: `${a} + ${b}`, value: a + b, steps };
  },
  sub() {
    const a = randomInt(20, 99);
    const b = randomInt(2, a);
    const tens = b - (b % 10);
    const steps =
      tens && b % 10
        ? [`${a} − ${tens} = ${a - tens}`, `${a - tens} − ${b % 10} = ${a - b}`]
        : [`${a} − ${b} = ${a - b}`];
    return { expr: `${a} − ${b}`, value: a - b, steps };
  },
  mul() {
    const a = randomInt(2, 12);
    const b = randomInt(2, 12);
    const steps =
      a > 10
        ? [`${a} × ${b} = 10 × ${b} + ${a - 10} × ${b}`, `${10 * b} + ${(a - 10) * b} = ${a * b}`]
        : [`${a} × ${b} = ${a * b}`];
    return { expr: `${a} × ${b}`, value: a * b, steps };
  },
  div() {
    const b = randomInt(2, 12);
    const q = randomInt(2, 12);
    return { expr: `${b * q} ÷ ${b}`, value: q, steps: [`${b} × ${q} = ${b * q}`] };
  },
  mod() {
    const a = randomInt(10, 99);
    return { expr: String(a), value: a, steps: [] };
  },
  sum7() {
    const [x, y, z] = [randomInt(0, 6), randomInt(0, 6), randomInt(0, 6)];
    return { expr: `${x} + ${y} + ${z}`, value: x + y + z, steps: [`${x} + ${y} + ${z} = ${x + y + z}`] };
  },
  combo() {
    const form = randomInt(1, 4);
    if (form === 1) {
      const a = randomInt(2, 20), b = randomInt(2, 20), c = randomInt(2, 9);
      return { expr: `(${a} + ${b}) × ${c}`, value: (a + b) * c,
        steps: [`${a} + ${b} = ${a + b}`, `${a + b} × ${c} = ${(a + b) * c}`] };
    }
    if (form === 2) {
      const a = randomInt(2, 12), b = randomInt(2, 12), c = randomInt(2, 50);
      return { expr: `${a} × ${b} + ${c}`, value: a * b + c,
        steps: [`${a} × ${b} = ${a * b}`, `${a * b} + ${c} = ${a * b + c}`] };
    }
    if (form === 3) {
      const a = randomInt(2, 12), b = randomInt(2, 12), c = randomInt(2, a * b);
      return { expr: `${a} × ${b} − ${c}`, value: a * b - c,
        steps: [`${a} × ${b} = ${a * b}`, `${a * b} − ${c} = ${a * b - c}`] };
    }
    const a = randomInt(10, 60), b = randomInt(10, 60), c = randomInt(2, a + b);
    return { expr: `${a} + ${b} − ${c}`, value: a + b - c,
      steps: [`${a} + ${b} = ${a + b}`, `${a + b} − ${c} = ${a + b - c}`] };
  },
};

function makeQuestion(op) {
  const { expr, value, steps } = GENERATORS[op]();
  return {
    op,
    text: op === "mod" ? `${expr} mod 7` : `(${expr}) mod 7`,
    answer: value % 7,
    steps: [...steps, modStep(value)],
  };
}

runDrill({
  storageKey: "doomsday_drill_mentalmath",
  exportName: "doomsday_mental_math",
  instructions: "Work it out, then mod 7",
  answerType: "residue",
  bucketSeconds: 2,
  generate: () => makeQuestion(enabledOps[randomInt(0, enabledOps.length - 1)]),
  weakGenerate: (range, weightOf) =>
    makeQuestion(weightedPick(enabledOps, (op) => weightOf(`op:${op}`))),
  render: (q) => q.text,
  answer: (q) => q.answer,
  keys: (q) => [`op:${q.op}`],
  explain: (q) =>
    `<p>${q.steps.map((s) => `&bull; ${s}.`).join("<br>")}</p>
     <p class="pt-2 border-t border-coal-800 text-base text-gray-300">
     <strong>Answer: ${q.answer}</strong>.</p>`,
  toolbar: [
    {
      key: "o",
      label: "Question Types",
      run: () => Panels.toggle("ops-panel"),
      isActive: () => Panels.isOpen("ops-panel"),
    },
  ],
});

// Question types panel. At least one type stays on.
const opsBody = createPanel(document.getElementById("panels"), "ops-panel", "Question Types");
opsBody.className = "space-y-2 text-sm";
opsBody.innerHTML = OPS.map(
  (o) => `<label class="flex items-center gap-3 cursor-pointer">
    <input type="checkbox" value="${o.id}" class="accent-emerald-500 w-4 h-4" />
    <span class="text-gray-300">${o.label}</span></label>`,
).join("") + `<p class="text-xs text-gray-500 pt-2">Changes apply from the next question.</p>`;
const boxes = [...opsBody.querySelectorAll("input")];
boxes.forEach((box) => {
  box.checked = enabledOps.includes(box.value);
  box.onchange = () => {
    const picked = boxes.filter((b) => b.checked).map((b) => b.value);
    if (!picked.length) {
      box.checked = true; // keep at least one type
      return;
    }
    enabledOps = picked;
    localStorage.setItem(OPS_KEY, JSON.stringify(enabledOps));
  };
});
