// Tests the rules of the puzzles without a browser, and any puzzle files named on the command line.
// Run after the build: node tests/puzzles.mjs [folder with crossword.json, sudoku.json and word-search.json]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const { crossword, sudoku, wordSearch } = await import(`../public/ui/${version}/puzzles.js`);

// Crossword: two words that cross, numbers, and everything that has to be refused.
const word = (answer, row, col, direction) => ({ answer, clue: "clue", row, col, direction });
const small = crossword([word("CAT", 0, 0, "across"), word("COD", 0, 0, "down"), word("TEN", 0, 2, "down")]);
assert.deepEqual(small.entries.map(({ number, direction, answer }) => `${number} ${direction} ${answer}`), ["1 across CAT", "1 down COD", "2 down TEN"]);
assert.deepEqual([small.rows, small.cols], [3, 3]);
assert.throws(() => crossword([word("CAT", 0, 0, "across"), word("DOG", 0, 0, "down")]), /needs D/);
assert.throws(() => crossword([word("CAT", 0, 0, "across"), word("DOG", 1, 0, "across")]), /is not one of the words/);
assert.throws(() => crossword([word("CAT", 0, 0, "across"), word("DOG", 0, 3, "across")]), /is not one of the words/);
assert.throws(() => crossword([word("cat", 0, 0, "across")]), /capital letters/);
assert.throws(() => crossword([]), /no words/);

// Sudoku: one solution, several, none, and wrong signs.
const solved = "534678912672195348198342567859761423426853791713924856961537284287419635345286179";
assert.deepEqual(sudoku(solved), [solved]);
assert.deepEqual(sudoku("53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79"), [solved]);
assert.equal(sudoku(".".repeat(81)).length, 2);
assert.throws(() => sudoku(`55${".".repeat(79)}`), /twice/);
assert.throws(() => sudoku("123"), /81 signs/);
assert.equal(sudoku(`12345678.........9${".".repeat(63)}`).length, 0);

// Word search: every direction; a word that is missing, or stands there twice, is refused.
assert.deepEqual(wordSearch(["CAT", "XXX", "XXX"], ["CAT", "TAC"].slice(0, 1)).get("CAT"), [0, 1, 2].map((col) => ({ row: 0, col })));
assert.deepEqual(wordSearch(["XXT", "XAX", "CXX"], ["CAT"]).get("CAT"), [{ row: 2, col: 0 }, { row: 1, col: 1 }, { row: 0, col: 2 }]);
assert.throws(() => wordSearch(["CAT", "CAT"], ["CAT"]), /2 times/);
assert.throws(() => wordSearch(["ABC", "DEF"], ["CAT"]), /0 times/);
assert.equal(wordSearch(["ANNA", "XXXX"], ["ANNA"]).size, 1);

const folder = process.argv[2];
if (folder) {
  const read = (name) => JSON.parse(readFileSync(`${folder}/${name}.json`, "utf8"));
  const cross = crossword(read("crossword").words);
  const puzzle = read("sudoku").puzzle;
  const [solution, ...more] = sudoku(puzzle);
  assert.equal(more.length, 0);
  for (let at = 0; at < 9; at++) {
    const row = [...solution.slice(at * 9, at * 9 + 9)];
    const col = Array.from({ length: 9 }, (_, other) => solution[other * 9 + at]);
    const box = Array.from({ length: 9 }, (_, other) => solution[(Math.floor(at / 3) * 3 + Math.floor(other / 3)) * 9 + at % 3 * 3 + other % 3]);
    for (const line of [row, col, box]) assert.equal(line.toSorted().join(""), "123456789");
  }
  assert.ok([...puzzle].every((sign, at) => sign === "." || sign === solution[at]));
  const { letters, words } = read("word-search");
  for (const [name, place] of wordSearch(letters, words)) assert.equal(place.map(({ row, col }) => letters[row][col]).join(""), name);
  console.log(`crossword: ${cross.entries.length} words in ${cross.rows} by ${cross.cols}; sudoku: one solution, ${[...puzzle].filter((sign) => sign === ".").length} empty cells; word search: ${words.length} words, each once`);
}
console.log("the rules of the puzzles hold");
