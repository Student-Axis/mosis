const assert = require("node:assert/strict");
const fs = require("node:fs");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const ts = require("typescript");

let records = [];
let state = [];
let cursor = 0;
const cache = new Map();
function load(path) {
  if (cache.has(path)) return cache.get(path);
  const { outputText } = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const exports = {};
  function resolve(id) {
    if (id === "react") return {
      ...React,
      useMemo: (fn) => fn(),
      useState: (initial) => {
        const index = cursor++;
        if (!(index in state)) state[index] = initial;
        return [state[index], (value) => { state[index] = value; }];
      },
    };
    if (id === "@/components/app-provider") return { useApp: () => ({ records, goalScores: { 기타: 80, 영어: 90 }, goalGrades: {} }) };
    if (id === "next/link") return { default: (props) => React.createElement("a", props) };
    if (id.startsWith("@/")) return load(`src/${id.slice(2)}.${id.includes("components/") ? "tsx" : "ts"}`);
    return require(id);
  }
  new Function("require", "exports", outputText)(resolve, exports);
  cache.set(path, exports);
  return exports;
}
const AnalysisPage = load("src/app/analysis/page.tsx").default;
function render() { cursor = 0; return AnalysisPage(); }
function nodes(node, predicate) {
  if (!React.isValidElement(node)) return [];
  return [ ...(predicate(node) ? [node] : []), ...React.Children.toArray(node.props.children).flatMap((child) => nodes(child, predicate)) ];
}
const byClass = (tree, className) => nodes(tree, (node) => node.props.className === className);
const picker = (tree) => byClass(tree, "trend-page-picker").flatMap((node) => nodes(node, (child) => child.type === "select"))[0];
const results = (tree) => byClass(tree, "stock-exam-results")[0];
function fixture(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `exam-${index}`, title: `시험 ${index + 1}`, subject: "기타", date: `2026-10-${String(index % 21 + 1).padStart(2, "0")}`,
    score: 60 + index % 40, usedMinutes: 40, totalMinutes: 50,
    resultType: index % 3 === 0 ? "rank" : "grade", rank: index % 3 === 0 ? index + 1 : undefined,
    grade: index % 3 === 0 ? undefined : index % 5 + 1, gradingSystem: index % 2 ? 5 : 9,
  })).reverse();
}

for (const count of [0, 1, 10, 11, 20, 21, 35]) {
  records = fixture(count);
  state = ["기타", null];
  let tree = render();
  if (!count) {
    assert.equal(picker(tree), undefined);
    assert.doesNotThrow(() => renderToStaticMarkup(tree));
    continue;
  }
  assert.equal(picker(tree).props.value, Math.ceil(count / 10) - 1, "opens the latest group");
  const ids = [];
  for (let page = 0; page < Math.ceil(count / 10); page++) {
    picker(tree).props.onChange({ target: { value: String(page) } });
    tree = render();
    const cells = React.Children.toArray(results(tree).props.children);
    assert.equal(cells.length, Math.min(10, count - page * 10));
    assert.match(renderToStaticMarkup(cells[0]), new RegExp(`>${page * 10 + 1}회<`));
    ids.push(...cells.map((cell) => cell.key));
  }
  assert.equal(new Set(ids).size, count, "all exams remain reachable exactly once");
  assert.equal(nodes(tree, (node) => node.type === "details" && !node.props.open).length, 2, "both lists start collapsed");
}

records = fixture(21);
records[0] = { ...records[0], resultType: "none", grade: 2, rank: 4 };
state = ["기타", null];
let tree = render();
assert.match(renderToStaticMarkup(results(tree)), /<span>—<\/span>/, "score-only records hide stale results");
picker(tree).props.onChange({ target: { value: "0" } });
tree = render();
const markup = renderToStaticMarkup(results(tree));
assert.match(markup, />1등</);
assert.match(markup, />2등급</);
assert.match(markup, />5등급제</);
assert.match(markup, />9등급제</);
records = records.slice(0, 1);
state[1] = { subject: "기타", index: 2 };
assert.equal(picker(render()).props.value, 0, "removed exams clamp the group");
records = fixture(21).map((record) => ({ ...record, subject: "영어" }));
state[0] = "영어";
assert.equal(picker(render()).props.value, 2, "a different subject opens its latest group");

if (process.env.MOSIS_ANALYSIS_PREVIEW) {
  records = fixture(30);
  state = ["기타", null];
  fs.writeFileSync(process.env.MOSIS_ANALYSIS_PREVIEW, `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${fs.readFileSync("src/app/globals.css", "utf8")}</style><main class="page-content">${renderToStaticMarkup(render())}</main></html>`);
}
console.log("Analysis display checks passed: ten-exam groups, latest defaults, subject changes, removed records, collapsed lists, grades and ranks.");
