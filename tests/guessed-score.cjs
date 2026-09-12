const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

// Run the existing TypeScript modules without adding a test dependency.
function load(name) {
  const source = fs.readFileSync(`src/lib/${name}.ts`, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  new Function("require", "exports", outputText)((id) => load(id.replace("@/lib/", "")), exports);
  return exports;
}

const { getExpectedScore } = load("analytics");
assert.equal(getExpectedScore({ score: 88, guessedScore: 8 }), 80);
assert.equal(getExpectedScore({ score: 26, guessedScore: 4 }), 22);
assert.equal(getExpectedScore({ score: 7, guessedScore: 7 }), 0);
assert.equal(getExpectedScore({ score: 0, guessedScore: 0 }), 0);
assert.equal(getExpectedScore({ score: 88, guessedScore: 0 }), 88);
assert.equal(getExpectedScore({ score: 88 }), null);
for (const guessedScore of [-1, 89, NaN, Infinity, "8"]) {
  assert.equal(getExpectedScore({ score: 88, guessedScore }), null);
}
console.log("Guessed-score checks passed: subtraction, different maxima, zero, missing and invalid input.");
