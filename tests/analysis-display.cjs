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
const results = (tree) => byClass(tree, "stock-exam-results")[0];
const resultRows = (tree) => nodes(results(tree), (node) => node.type === "tbody").flatMap((node) => React.Children.toArray(node.props.children));
function fixture(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `exam-${index}`, title: `시험 ${index + 1}`, subject: "기타", date: `2026-10-${String(index % 21 + 1).padStart(2, "0")}`,
    score: 60 + index % 40, usedMinutes: 40, totalMinutes: 50,
    resultType: index % 3 === 0 ? "rank" : "grade", rank: index % 3 === 0 ? index + 1 : undefined,
    grade: index % 3 === 0 ? undefined : index % 5 + 1, gradingSystem: index % 2 ? 5 : 9,
  })).reverse();
}

for (const count of [0, 1, 2, 9, 10, 11, 20, 21, 35, 40, 100]) {
  records = fixture(count);
  state = ["기타"];
  const tree = render();
  assert.equal(byClass(tree, "trend-page-picker").length, 0, "no ten-exam pagination");
  assert.doesNotThrow(() => renderToStaticMarkup(tree));
  if (!count) {
    assert.equal(results(tree), undefined);
    assert.equal(byClass(tree, "stock-chart-frame").length, 0);
    continue;
  }
  const rows = resultRows(tree);
  assert.equal(rows.length, count, "the table keeps every exam");
  assert.equal(new Set(rows.map((row) => row.key)).size, count);
  assert.match(renderToStaticMarkup(rows[0]), />1회</);
  assert.match(renderToStaticMarkup(rows.at(-1)), new RegExp(`>${count}회<`));
  const points = byClass(tree, "stock-trend-point");
  assert.equal(points.length, count, "the chart plots every exam at once");
  assert.match(renderToStaticMarkup(points[0]), /시험 1 ·/);
  assert.match(renderToStaticMarkup(points.at(-1)), new RegExp(`시험 ${count} ·`));
  const ticks = React.Children.toArray(byClass(tree, "stock-x-axis")[0].props.children).map((node) => node.props.children.join(""));
  const expectedTicks = ["1회", ...Array.from({ length: Math.floor(count / 10) }, (_, index) => `${(index + 1) * 10}회`)];
  if (count > 1 && count < 10) expectedTicks.push(`${count}회`);
  assert.deepEqual(ticks, expectedTicks, "only endpoints for short histories and ten-exam ticks");
  assert.equal(nodes(tree, (node) => node.type === "details" && !node.props.open).length, 3, "all detailed lists start collapsed");
}

records = fixture(21);
records[0] = { ...records[0], resultType: "none", grade: 2, rank: 4 };
state = ["기타"];
let tree = render();
assert.match(renderToStaticMarkup(resultRows(tree).at(-1)), /<td>—<\/td>/, "score-only records hide stale results");
assert.equal(byClass(tree, "stock-grade-point").length, records.filter((record) => record.resultType === "grade").length);
const markup = renderToStaticMarkup(results(tree));
assert.match(markup, />1등</);
assert.match(markup, /2등급 · 5등급제/);
assert.match(markup, /9등급제/);
assert.equal(React.Children.count(byClass(tree, "stock-grade-axis")[0].props.children), 9);
records = records.slice(0, 1);
tree = render();
assert.equal(resultRows(tree).length, 1, "removed exams immediately update the chart");
assert.equal(byClass(tree, "stock-grade-axis").length, 0, "score-only histories have no grade axis");
records = fixture(21).map((record) => ({ ...record, subject: "영어" }));
state[0] = "영어";
assert.equal(byClass(render(), "stock-trend-point").length, 21, "switching subject shows its whole history");

records = fixture(5).map((record) => ({ ...record, resultType: "grade", rank: undefined, grade: 1, gradingSystem: 5 }));
state = ["기타"];
tree = render();
assert.equal(React.Children.count(byClass(tree, "stock-grade-axis")[0].props.children), 5);
assert.equal((byClass(tree, "stock-grade-line")[0].props.d.match(/M /g) ?? []).length, 1, "consecutive grades form one line");
assert.ok(byClass(tree, "stock-grade-point").every((point) => point.props.d.includes(" 4 h")), "first grade is at the top");
records[2] = { ...records[2], resultType: "none" };
records[0] = { ...records[0], grade: 5 };
tree = render();
assert.equal((byClass(tree, "stock-grade-line")[0].props.d.match(/M /g) ?? []).length, 2, "missing grades break the line");
assert.ok(byClass(tree, "stock-grade-point").at(-1).props.d.includes(" 52 h"), "last grade is at the bottom");
records[0] = { ...records[0], gradingSystem: 9 };
tree = render();
assert.equal((byClass(tree, "stock-grade-line")[0].props.d.match(/M /g) ?? []).length, 3, "different grading systems break the line");
records = [{ ...records[0], resultType: undefined, rank: undefined }];
assert.equal(byClass(render(), "stock-grade-point").length, 1, "legacy grades remain visible");
records[0] = { ...records[0], rank: 3 };
assert.equal(byClass(render(), "stock-grade-point").length, 0, "legacy ranks do not plot stale grades");
records[0] = { ...records[0], resultType: "rank", rank: undefined };
assert.equal(byClass(render(), "stock-grade-point").length, 0, "rank-only records do not plot stale grades");
records[0] = { ...records[0], resultType: "grade", rank: 3 };
assert.equal(byClass(render(), "stock-grade-point").length, 1, "grade records ignore stale ranks");

if (process.env.MOSIS_ANALYSIS_PREVIEW) {
  records = fixture(45).map((record) => ({ ...record, resultType: "grade", rank: undefined, grade: (Number(record.id.slice(5)) % 5) + 1, gradingSystem: 5 }));
  state = ["기타"];
  fs.writeFileSync(process.env.MOSIS_ANALYSIS_PREVIEW, `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${fs.readFileSync("src/app/globals.css", "utf8")}</style><main class="page-content">${renderToStaticMarkup(render())}</main></html>`);
}
console.log("Analysis display checks passed: full histories, ten-exam ticks, subject changes, removed records, collapsed tables, grade scales, gaps and legacy results.");
