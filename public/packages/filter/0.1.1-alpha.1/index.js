/*! @cpmf/filter 0.1.1-alpha.1, Apache-2.0 */

// packages/filter/src/index.ts
var FilterError = class extends Error {
};
var OPS = [">=", "<=", "!=", "==", "!~", "~", ">", "<"];
var NEGATIVE = /* @__PURE__ */ new Set(["!=", "!~"]);
var CONTAINS = /* @__PURE__ */ new Set(["~", "!~"]);
var ORDER = /* @__PURE__ */ new Set([">", "<", ">=", "<="]);
var SIGNS = /* @__PURE__ */ new Set([...OPS, "=", "(", ")", "[", "]", "!", "&&", "||", "and", "or", "not"]);
function tokenize(text) {
  const re = /\s*("([^"]*)"|'([^']*)'|>=|<=|!=|==|!~|~|>|<|!|=|\(|\)|\[|\]|[^\s()[\]<>=!~]+)/g;
  const out = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m[2] !== void 0) out.push({ v: m[2], quoted: true });
    else if (m[3] !== void 0) out.push({ v: m[3], quoted: true });
    else out.push({ v: m[1] });
  }
  return out;
}
var asNumber = (text) => text.trim() === "" ? NaN : Number(text);
function namesOf(names, what) {
  const out = /* @__PURE__ */ new Map();
  for (const name of names) {
    const other = out.get(name.toLowerCase());
    if (other !== void 0) throw new Error(`${what} ${other} and ${name} differ in case only`);
    out.set(name.toLowerCase(), name);
  }
  return out;
}
var isNumeric = (numeric, name) => !!numeric && [...numeric].some((one) => one.toLowerCase() === name.toLowerCase());
function applyOp(op, raw, value, numeric) {
  const v = String(raw).toLowerCase();
  switch (op) {
    case "==":
    case "!=":
      return numeric ? asNumber(v) === asNumber(value) : v === value;
    case "~":
    case "!~":
      return v.includes(value);
    case ">":
      return asNumber(v) > asNumber(value);
    case "<":
      return asNumber(v) < asNumber(value);
    case ">=":
      return asNumber(v) >= asNumber(value);
    case "<=":
      return asNumber(v) <= asNumber(value);
  }
}
function compile(text, spec) {
  const fieldNames = namesOf(Object.keys(spec.fields), "the fields");
  const predicateNames = namesOf(Object.keys(spec.predicateFields ?? {}), "the fields");
  const tokens = tokenize(text);
  let i = 0;
  const peek = () => i < tokens.length ? tokens[i] : null;
  const eat = () => tokens[i++];
  const isWord = (t, w) => !!t && !t.quoted && t.v.toLowerCase() === w;
  const isSign = (t) => !t.quoted && SIGNS.has(t.v.toLowerCase());
  const open = tokens.find((t) => !t.quoted && /^["']/.test(t.v));
  if (open) throw new FilterError(`missing closing quote: ${open.v}`);
  function eatValue(op, name, numeric) {
    const t = eat();
    if (!t) throw new FilterError(`missing value after ${op}`);
    if (isSign(t)) throw new FilterError(`missing value after ${op}; to look for ${t.v} itself, write "${t.v}"`);
    if (ORDER.has(op) && !numeric) throw new FilterError(`${name} is text, and ${op} compares numbers`);
    if (numeric && !CONTAINS.has(op) && Number.isNaN(asNumber(t.v))) {
      throw new FilterError(`${name} is a number, and "${t.v}" is not`);
    }
    return t.v.toLowerCase();
  }
  function parseOr() {
    let left = parseAnd();
    while (isWord(peek(), "or") || isWord(peek(), "||")) {
      eat();
      const right = parseAnd();
      const l = left;
      left = (n, d) => l(n, d) || right(n, d);
    }
    return left;
  }
  function parseAnd() {
    let left = parseNot();
    while (isWord(peek(), "and") || isWord(peek(), "&&")) {
      eat();
      const right = parseNot();
      const l = left;
      left = (n, d) => l(n, d) && right(n, d);
    }
    return left;
  }
  function parseNot() {
    if (isWord(peek(), "not") || isWord(peek(), "!")) {
      eat();
      const inner = parseNot();
      return (n, d) => !inner(n, d);
    }
    return parsePrimary();
  }
  function parsePrimary() {
    const t = eat();
    if (!t) throw new FilterError("unexpected end of filter");
    if (!t.quoted && t.v === "(") {
      const inner = parseOr();
      const close = eat();
      if (!close || close.quoted || close.v !== ")") throw new FilterError("missing )");
      return inner;
    }
    if (isSign(t)) throw new FilterError(`unexpected: ${t.v}; to look for it, write "${t.v}"`);
    if (isWord(peek(), "=")) throw new FilterError(`write == to compare, e.g. ${t.v} == x`);
    const field = t.quoted ? void 0 : fieldNames.get(t.v.toLowerCase());
    const predicateName = t.quoted ? void 0 : predicateNames.get(t.v.toLowerCase());
    const predicateSpec = predicateName === void 0 ? void 0 : spec.predicateFields?.[predicateName];
    const next = peek();
    if (predicateSpec && next && !next.quoted && next.v === "[") {
      eat();
      return parsePredicate(t.v, predicateSpec);
    }
    if (predicateSpec) {
      throw new FilterError(`${t.v} needs a predicate, e.g. ${t.v}[name==x]`);
    }
    const op = next && !next.quoted && OPS.includes(next.v) ? eat().v : null;
    if (field !== void 0 && !op) {
      return (n, d) => spec.fields[field](n, d).some((v) => v !== "");
    }
    if (op) {
      if (field === void 0) throw new FilterError(`unknown field: ${t.v}`);
      const numeric = isNumeric(spec.numeric, field);
      const value = eatValue(op, field, numeric);
      const negative = NEGATIVE.has(op);
      const matches = (raw) => applyOp(op, raw, value, numeric);
      return (n, d) => {
        const vals = spec.fields[field](n, d);
        return negative ? !vals.some(matches) : vals.some(matches);
      };
    }
    const needle = t.v.toLowerCase();
    return (n, d) => spec.anyText(n, d).toLowerCase().includes(needle);
  }
  function parseSubComparison(fieldLabel, ps) {
    const subTok = eat();
    if (!subTok || subTok.quoted) throw new FilterError(`expected subfield name in ${fieldLabel}[...]`);
    const subfield = namesOf(ps.subfields, "the subfields").get(subTok.v.toLowerCase());
    if (subfield === void 0) throw new FilterError(`unknown subfield: ${subTok.v}`);
    const opTok = peek();
    if (isWord(opTok, "=")) throw new FilterError(`write == to compare, e.g. ${subTok.v} == x`);
    if (!opTok || opTok.quoted || !OPS.includes(opTok.v)) {
      throw new FilterError(`expected operator after ${subTok.v}`);
    }
    const op = eat().v;
    const numeric = isNumeric(ps.numeric, subfield);
    const value = eatValue(op, subfield, numeric);
    const negative = NEGATIVE.has(op);
    return (obj) => {
      const positive = applyOp(op, obj[subfield] ?? "", value, numeric);
      return negative ? !positive : positive;
    };
  }
  function parsePredicate(fieldLabel, ps) {
    const closeNext = peek();
    if (closeNext && !closeNext.quoted && closeNext.v === "]") {
      throw new FilterError(`empty predicate: ${fieldLabel}[]`);
    }
    const tests = [parseSubComparison(fieldLabel, ps)];
    while (isWord(peek(), "and") || isWord(peek(), "&&")) {
      eat();
      tests.push(parseSubComparison(fieldLabel, ps));
    }
    const close = eat();
    if (!close || close.quoted || close.v !== "]") {
      throw new FilterError(`missing ] in ${fieldLabel}[...]`);
    }
    return (n, d) => ps.get(n, d).some((obj) => tests.every((test) => test(obj)));
  }
  const pred = parseOr();
  if (i < tokens.length) throw new FilterError(`unexpected: ${tokens[i].v}`);
  return pred;
}
function tryCompile(text, spec) {
  if (!text.trim()) return { pred: null, error: "" };
  try {
    return { pred: compile(text, spec), error: "" };
  } catch (err) {
    return { pred: null, error: err instanceof Error ? err.message : String(err) };
  }
}
export {
  FilterError,
  compile,
  tokenize,
  tryCompile
};
