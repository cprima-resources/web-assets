// Tests the calculation of the word cloud without a browser. Run after the build: node tests/cloud.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const { CELL, cloudOf, countWords, turned } = await import(`../public/ui/${version}/cloud.js`);

/** Letters without a typeface: most are rings, as an "o"; some are sticks. So there are holes to stand in. */
const draw = (text, size) => {
  const cell = (pixels) => Math.max(1, Math.round(pixels / CELL));
  const [wide, thin, thick, high] = [cell(size * .55), cell(size * .25), cell(size * .1), cell(size * .5)];
  const letters = [...text].map((sign) => /[il.,' ]/.test(sign) ? thin : wide);
  const columns = letters.reduce((sum, one) => sum + one, 0);
  const stride = (columns + 31 >> 5) || 1;
  const ink = { columns, rows: high, stride, bits: new Uint32Array(stride * high), x: 0, y: high * CELL };
  let from = 0;
  for (const letter of letters) {
    const to = from + letter - 1;
    for (let row = 0; row < high; row++) for (let column = from; column < to; column++) {
      if (letter === thin || row < thick || row >= high - thick || column < from + thick || column >= to - thick) ink.bits[row * stride + (column >> 5)] |= 1 << (column & 31);
    }
    from += letter;
  }
  return ink;
};
const box = { width: 800, height: 420 };
/** Made-up words with weights as they are in a text: few heavy ones, many light ones. */
const words = (count) => Array.from({ length: count }, (_, at) => ({ text: `${["table", "drawer", "mill", "wood", "plane", "measure", "oak"][at % 7]}${at > 6 ? String.fromCharCode(97 + at % 26) + at.toString(36) : ""}`, weight: 1000 / (at + 1) ** .75 }));

/** Paints every word again and looks at each dot: none has two owners, none is outside. */
const sound = (given, made, size, least, what) => {
  assert.equal(made.placed.length + made.left.length + made.rest, given.length, `${what}: no word is lost`);
  const [columns, rows] = [Math.floor(size.width / CELL), Math.floor(size.height / CELL)];
  const owner = new Array(columns * rows);
  for (const one of made.placed) {
    assert.ok(one.size >= least, `${what}: "${one.text}" is large enough to read`);
    const ink = one.upright ? turned(draw(one.text, one.size)) : draw(one.text, one.size);
    assert.deepEqual([one.x - ink.x, one.y - ink.y, ink.columns * CELL, ink.rows * CELL], [one.left, one.top, one.width, one.height]);
    for (let row = 0; row < ink.rows; row++) for (let column = 0; column < ink.columns; column++) {
      if (!(ink.bits[row * ink.stride + (column >> 5)] >>> (column & 31) & 1)) continue;
      const [x, y] = [one.left / CELL + column, one.top / CELL + row];
      assert.ok(x >= 0 && y >= 0 && x < columns && y < rows, `${what}: "${one.text}" stands in the box`);
      assert.equal(owner[y * columns + x], undefined, `${what}: "${one.text}" and "${owner[y * columns + x]}" share a dot`);
      owner[y * columns + x] = one.text;
    }
  }
};
const inside = ({ placed }) => placed.filter((a) => placed.some((b) => a !== b && a.left > b.left && a.top > b.top && a.left + a.width < b.left + b.width && a.top + a.height < b.top + b.height));

const times = {};
cloudOf(words(40), box, draw); // the first run is slower, because the program is still being translated
for (const count of [1, 5, 120, 300]) {
  for (const size of [box, { width: 340, height: 380 }]) {
    const given = words(count);
    const start = performance.now();
    const made = cloudOf(given, size, draw);
    const took = performance.now() - start;
    sound(given, made, size, 12, `${count} words in ${size.width}`);
    assert.deepEqual(cloudOf(given, size, draw), made, "the same twice");
    assert.deepEqual(cloudOf(given.toReversed(), size, draw), made, "the order of the input does not matter");
    assert.equal(made.rest, Math.max(0, count - 120), "not more words than asked for");
    assert.equal(made.placed[0].upright, false, "the heaviest word is never upright");
    times[`${count} in ${size.width}`] = `${took.toFixed(0)} ms, ${made.left.length} left, ${Math.round(made.filled * 100)} % ink`;
    assert.ok(took < 2000, `${count} words took ${took} ms`);
  }
}
const many = cloudOf(words(120), box, draw);
assert.ok(inside(many).length >= 1, "a word stands inside another one");
const upright = many.placed.filter((one) => one.upright).length;
assert.ok(upright > 20 && upright < 70, `${upright} of 120 are upright`);
assert.equal(cloudOf(words(40), box, draw, { vertical: 0 }).placed.filter((one) => one.upright).length, 0, "none is upright when nobody wants it");
assert.notDeepEqual(cloudOf(words(40), box, draw, { seed: 2 }), cloudOf(words(40), box, draw), "another seed, another picture");

// The weight: the power says how the size follows from it.
const sizes = (power) => cloudOf([{ text: "aaaa", weight: 4 }, { text: "bbbb", weight: 1 }], box, draw, { power }).placed.map(({ size }) => size);
for (const [power, times] of [[1, 4], [.5, 2], [0, 1]]) { const [a, b] = sizes(power); assert.ok(Math.abs(a / b - times) < .1, `power ${power}: ${a} and ${b}`); }
assert.ok(cloudOf(words(30), box, draw).placed[0].width <= .84 * box.width + 2 * CELL, "the heaviest word leaves room at its sides");
assert.equal(Math.max(...cloudOf(words(5), box, draw, { most: 40 }).placed.map(({ size }) => size)), 40, "not larger than asked for");

// An ellipse: the corners stay empty.
const round = cloudOf(words(60), box, draw, { shape: "ellipse" });
sound(words(60), round, box, 12, "ellipse");
for (const one of round.placed) assert.ok(Math.hypot((one.left + one.width / 2) / box.width * 2 - 1, (one.top + one.height / 2) / box.height * 2 - 1) < 1, `"${one.text}" stands in the ellipse`);

// Nearest to the middle: a second, equal word cannot be nearer than it is.
const pair = cloudOf([{ text: "oo", weight: 2 }, { text: "ll", weight: 1 }], box, draw, { vertical: 0, power: 1, most: 60 }).placed;
assert.ok(Math.abs(pair[0].left + pair[0].width / 2 - box.width / 2) <= CELL && Math.abs(pair[0].top + pair[0].height / 2 - box.height / 2) <= CELL, "the heaviest word is in the middle");

const long = { text: "Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen".repeat(2), weight: 9 };
const narrow = cloudOf([{ text: "first", weight: 10 }, long, { text: "last", weight: 1 }], { width: 300, height: 200 }, draw);
assert.deepEqual(narrow.left.map(({ text }) => text), [long.text], "what is too wide is named, and the others still find a place");
assert.equal(narrow.placed.length, 2);

const equal = words(20).map((word) => ({ ...word, weight: 3 }));
const same = cloudOf(equal, box, draw);
sound(equal, same, box, 12, "equal weights");
assert.equal(new Set(same.placed.map(({ size }) => size)).size, 1, "equal weights, equal sizes");
assert.deepEqual(cloudOf([], box, draw), { placed: [], left: [], rest: 0, raised: 0, filled: 0 });
assert.equal(cloudOf(words(3), { width: 0, height: 0 }, draw).left.length, 3, "a hidden box has no room");
assert.equal(cloudOf([{ text: "nothing", weight: 0 }, { text: "one", weight: 1 }], box, draw).left[0].text, "nothing");

assert.deepEqual(countWords("The drawer, the Drawer and a drawer. Don't! Don’t? 42 x"), [{ text: "drawer", weight: 3 }, { text: "Don't", weight: 2 }]);
assert.deepEqual(countWords("Die Öfen und der Ofen; die Öfen.", { language: "de" }), [{ text: "Öfen", weight: 2 }, { text: "Ofen", weight: 1 }]);
assert.deepEqual(countWords("mill-plane mill", { leaveOut: ["Mill"] }), [{ text: "mill-plane", weight: 1 }]);
assert.deepEqual(countWords(""), []);
console.log("word cloud:", Object.entries(times).map(([what, said]) => `${what}: ${said}`).join("; "));
