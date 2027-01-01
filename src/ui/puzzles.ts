// The rules of the puzzles, without any page: they say whether a puzzle is right, and what its solution is.
// games.js uses them, and so do the tests.

export class PuzzleError extends Error {}
const must = (fine: unknown, what: string): void => { if (!fine) throw new PuzzleError(what); };

// ------------------------------------------------ crossword
export interface Entry { answer: string; clue: string; row: number; col: number; direction: "across" | "down" }
export interface Cell { letter: string; number?: number; across?: number; down?: number }
export interface Crossword { rows: number; cols: number; cells: Map<string, Cell>; entries: (Entry & { number: number })[] }

/** Puts the words into a grid and numbers them. Throws when crossing words disagree, or letters stand together that are no word. */
export function crossword(entries: Entry[]): Crossword {
  must(Array.isArray(entries) && entries.length, "there are no words");
  const cells = new Map<string, Cell>();
  const key = (row: number, col: number): string => `${row},${col}`;
  let [rows, cols] = [0, 0];
  for (const { answer, clue, row, col, direction } of entries) {
    must(typeof answer === "string" && /^[A-Z]{2,15}$/.test(answer), `"${String(answer).slice(0, 20)}" is not a word of 2 to 15 capital letters`);
    must(typeof clue === "string" && clue.trim(), `"${answer}" has no clue`);
    must(Number.isInteger(row) && Number.isInteger(col) && row >= 0 && col >= 0, `"${answer}" has no place`);
    must(direction === "across" || direction === "down", `"${answer}" runs neither across nor down`);
    [...answer].forEach((letter, at) => {
      const [r, c] = direction === "across" ? [row, col + at] : [row + at, col];
      const there = cells.get(key(r, c));
      must(!there || there.letter === letter, `"${answer}" needs ${letter} in row ${r + 1}, column ${c + 1}, and another word has ${there?.letter} there`);
      if (!there) cells.set(key(r, c), { letter });
      [rows, cols] = [Math.max(rows, r + 1), Math.max(cols, c + 1)];
    });
  }
  must(rows <= 15 && cols <= 15, `the grid has ${rows} rows and ${cols} columns; 15 are the most`);
  const wanted = new Set(entries.map(({ answer, row, col, direction }) => `${direction} ${key(row, col)} ${answer}`));
  must(wanted.size === entries.length, "a word stands there twice");
  // Every run of letters has to be one of the words, and the cell where it begins gets a number.
  const numbered: Crossword["entries"] = [];
  let number = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cell = cells.get(key(row, col));
      if (!cell) continue;
      const begins: Entry[] = [];
      for (const direction of ["across", "down"] as const) {
        const [down, right] = direction === "across" ? [0, 1] : [1, 0];
        if (cells.has(key(row - down, col - right)) || !cells.has(key(row + down, col + right))) continue;
        let run = "";
        for (let at = 0; cells.has(key(row + down * at, col + right * at)); at++) run += cells.get(key(row + down * at, col + right * at))!.letter;
        must(wanted.has(`${direction} ${key(row, col)} ${run}`), `"${run}", ${direction} from row ${row + 1}, column ${col + 1}, is not one of the words`);
        begins.push(entries.find((entry) => entry.direction === direction && entry.row === row && entry.col === col)!);
      }
      if (!begins.length) continue;
      cell.number = ++number;
      for (const entry of begins) {
        numbered.push({ ...entry, number });
        [...entry.answer].forEach((_, at) => {
          const one = cells.get(entry.direction === "across" ? key(row, col + at) : key(row + at, col))!;
          one[entry.direction] = number;
        });
      }
    }
  }
  must(numbered.length === entries.length, "a word runs into another one");
  return { rows, cols, cells, entries: numbered };
}

// ------------------------------------------------ sudoku
/** Up to "most" solutions of a sudoku, given as 81 signs, line after line; a dot is an empty cell. */
export function sudoku(puzzle: string, most = 2): string[] {
  must(typeof puzzle === "string" && /^[1-9.]{81}$/.test(puzzle), "a sudoku has 81 signs, 1 to 9 or a dot");
  const cells = [...puzzle].map((sign) => sign === "." ? 0 : Number(sign));
  const [rows, cols, boxes] = [0, 1, 2].map(() => new Array<number>(9).fill(0)) as [number[], number[], number[]];
  const place = (at: number): [number, number, number] => [Math.floor(at / 9), at % 9, Math.floor(at / 27) * 3 + Math.floor(at % 9 / 3)];
  cells.forEach((value, at) => {
    if (!value) return;
    const [row, col, box] = place(at);
    const bit = 1 << value;
    must(!((rows[row]! | cols[col]! | boxes[box]!) & bit), `${value} stands twice in a row, a column or a block`);
    rows[row]! |= bit; cols[col]! |= bit; boxes[box]! |= bit;
  });
  const found: string[] = [];
  const count = (bits: number): number => { let all = 0; for (; bits; bits &= bits - 1) all++; return all; };
  const search = (): void => {
    let [best, free, fewest] = [-1, 0, 10];
    for (let at = 0; at < 81; at++) {
      if (cells[at]) continue;
      const [row, col, box] = place(at);
      const open = ~(rows[row]! | cols[col]! | boxes[box]!) & 0x3fe;
      const many = count(open);
      if (many < fewest) [best, free, fewest] = [at, open, many];
      if (!many) return;
    }
    if (best < 0) { found.push(cells.join("")); return; }
    const [row, col, box] = place(best);
    for (let value = 1; value <= 9 && found.length < most; value++) {
      const bit = 1 << value;
      if (!(free & bit)) continue;
      cells[best] = value; rows[row]! |= bit; cols[col]! |= bit; boxes[box]! |= bit;
      search();
      cells[best] = 0; rows[row]! &= ~bit; cols[col]! &= ~bit; boxes[box]! &= ~bit;
    }
  };
  search();
  return found;
}

// ------------------------------------------------ word search
export type Place = { row: number; col: number }[];

/** Every place where the word stands in the letters: across, down or slanting, forwards or backwards. */
export function places(grid: string[], word: string): Place[] {
  const found: Place[] = [];
  const same = new Set<string>();
  grid.forEach((line, row) => [...line].forEach((_, col) => {
    for (let down = -1; down <= 1; down++) {
      for (let right = -1; right <= 1; right++) {
        if (!down && !right) continue;
        const place = [...word].map((_, at) => ({ row: row + down * at, col: col + right * at }));
        if (!place.every((one, at) => grid[one.row]?.[one.col] === word[at])) continue;
        // A word that reads the same backwards stands in one place, not in two.
        const name = place.map((one) => `${one.row},${one.col}`).sort().join(" ");
        if (!same.has(name)) found.push(place);
        same.add(name);
      }
    }
  }));
  return found;
}

/** The place of every word. Throws when a word is missing or stands there more than once. */
export function wordSearch(grid: string[], words: string[]): Map<string, Place> {
  must(Array.isArray(grid) && grid.length >= 2 && grid.length <= 16, "the letters need 2 to 16 lines");
  grid.forEach((line, at) => must(typeof line === "string" && /^[A-Z]+$/.test(line) && line.length === grid[0]!.length && line.length <= 16, `line ${at + 1} is not as long as the first one, or has other signs than capital letters`));
  must(Array.isArray(words) && words.length, "there are no words to find");
  return new Map(words.map((word) => {
    must(typeof word === "string" && /^[A-Z]{2,}$/.test(word), `"${String(word).slice(0, 20)}" is not a word in capital letters`);
    const found = places(grid, word);
    must(found.length === 1, `"${word}" stands there ${found.length} times, and not once`);
    return [word, found[0]!];
  }));
}
