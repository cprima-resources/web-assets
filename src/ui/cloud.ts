// The calculation behind a word cloud: words with weights and a box in, places, sizes and directions out. It knows neither a
// page nor slides; which dots a word covers says a function that is passed in. Words collide as the shapes of their letters, not
// as boxes, so small words stand inside large letters. Chance has a seed: the same input gives the same picture.
export interface CloudWord { text: string; weight: number; group?: string; link?: string }
export interface CloudBox { width: number; height: number }
/** The dots a word covers, in cells of 2 x 2 pixels; bit n of a row is cell n. x and y: where its writing begins, in pixels from the upper left corner. */
export interface Ink { columns: number; rows: number; stride: number; bits: Uint32Array; x: number; y: number }
export type Draw = (text: string, size: number) => Ink;
/** x and y: where the writing begins, on the base line; the box around the ink is left, top, width and height. "rank" counts from the heaviest word, 0. */
export interface PlacedWord extends CloudWord { rank: number; size: number; upright: boolean; x: number; y: number; left: number; top: number; width: number; height: number }
export interface Cloud {
  placed: PlacedWord[];
  /** Words for which there was no room. */ left: CloudWord[];
  /** How many lighter words were not tried, because "words" says how many there may be. */ rest: number;
  /** Words that would be too small to read and stand in the least size. */ raised: number;
  /** Which part of the used area the ink covers, 0 to 1. */ filled: number;
}
export interface CloudOptions {
  /** Size = weight to this power: 1 in proportion, 0.5 the square root, 0 all equal. */ power?: number;
  /** The share of words that are written upwards, 0 to 1. */ vertical?: number;
  seed?: number;
  /** So many words at most. */ words?: number;
  /** The smallest and the largest size of a letter, in pixels. */ least?: number; most?: number;
  /** Pixels between two words. */ spacing?: number;
  shape?: "rectangle" | "ellipse";
}

export const CELL = 2;

/** Heaviest first; equal weights in the order of the alphabet, by the numbers of the signs, so that no language setting matters. */
export const ranked = (words: CloudWord[]): CloudWord[] => words.toSorted((a, b) => b.weight - a.weight || (a.text < b.text ? -1 : a.text > b.text ? 1 : 0));

/** Numbers from 0 to 1 that look like chance and are the same for the same seed (mulberry32). */
export function chance(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = state + 0x6d2b79f5 | 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

const empty = (columns: number, rows: number, x = 0, y = 0): Ink => {
  const stride = (columns + 31 >> 5) || 1;
  return { columns, rows, stride, bits: new Uint32Array(stride * rows), x, y };
};

/** The same word written upwards. */
export function turned(ink: Ink): Ink {
  const made = empty(ink.rows, ink.columns, ink.y, ink.columns * CELL - ink.x);
  for (let row = 0; row < ink.rows; row++) for (let column = 0; column < ink.columns; column++) {
    if (ink.bits[row * ink.stride + (column >> 5)]! >>> (column & 31) & 1) made.bits[(ink.columns - 1 - column) * made.stride + (row >> 5)]! |= 1 << (row & 31);
  }
  return made;
}

/** The ink with a border of so many cells around every dot. */
function thick(ink: Ink, by: number): Ink {
  const made = empty(ink.columns + 2 * by, ink.rows + 2 * by);
  const { stride, bits } = made;
  for (let row = 0; row < ink.rows; row++) for (let at = 0; at < ink.stride; at++) {
    const value = ink.bits[row * ink.stride + at]!;
    for (let aside = 0; aside <= 2 * by; aside++) {
      const [word, shift] = [at + (aside >> 5), aside & 31];
      const [low, high] = [value << shift, shift ? value >>> 32 - shift : 0];
      for (let line = row; line <= row + 2 * by; line++) {
        if (word < stride) bits[line * stride + word]! |= low;
        if (high && word + 1 < stride) bits[line * stride + word + 1]! |= high;
      }
    }
  }
  return made;
}

/** All places of a box, the nearest to the middle first; the distance follows the proportions of the box. Kept for the last box. */
let known: { key: string; across: Int16Array; down: Int16Array } | undefined;
function places(columns: number, rows: number): { across: Int16Array; down: Int16Array } {
  const key = `${columns} ${rows}`;
  if (known?.key === key) return known;
  const count = columns * rows;
  const order = new Float64Array(count);
  const flat = rows / columns;
  for (let at = 0; at < count; at++) {
    const [x, y] = [(at % columns - columns / 2) * flat, Math.floor(at / columns) - rows / 2];
    order[at] = Math.round((x * x + y * y) * 16) * count + at;
  }
  order.sort();
  const [across, down] = [new Int16Array(count), new Int16Array(count)];
  for (let at = 0; at < count; at++) {
    const place = order[at]! % count;
    across[at] = place % columns;
    down[at] = Math.floor(place / columns);
  }
  known = { key, across, down };
  return known;
}

/** What is taken already. There is a margin around it, so that the border of a word may reach over the edge. */
class Board {
  static readonly EDGE = 32;
  readonly #stride: number;
  readonly #bits: Int32Array;
  ink = 0;

  constructor(readonly columns: number, readonly rows: number, ellipse: boolean) {
    this.#stride = (columns + 31 >> 5) + 3;
    this.#bits = new Int32Array(this.#stride * (rows + 2 * Board.EDGE));
    if (!ellipse) return;
    for (let row = 0; row < rows; row++) {
      const half = Math.sqrt(Math.max(0, 1 - ((row + .5) / rows * 2 - 1) ** 2)) * columns / 2;
      for (let column = 0; column < columns; column++) if (Math.abs(column + .5 - columns / 2) > half) this.#bits[(row + Board.EDGE) * this.#stride + (column + Board.EDGE >> 5)]! |= 1 << (column & 31);
    }
  }

  /** The first free place for the upper left corner of the ink, or nothing. "border" is the same ink, thickened by "by". */
  find(ink: Ink, border: Ink, by: number): [number, number] | undefined {
    const [mostX, mostY] = [this.columns - ink.columns, this.rows - ink.rows];
    if (mostX < 0 || mostY < 0) return undefined;
    const { across, down } = places(this.columns, this.rows);
    const [halfX, halfY] = [ink.columns >> 1, ink.rows >> 1];
    const [bits, stride] = [this.#bits, this.#stride];
    // Only the parts of the word that have ink, the fullest first, and among them those far from each other: so most places are
    // refused by the first one or two.
    const parts: number[] = [];
    for (let at = 0; at < border.bits.length; at++) if (border.bits[at]) parts.push(at);
    const count = parts.length;
    let step = Math.max(1, Math.round(count * .382));
    const common = (a: number, b: number): number => (b ? common(b, a % b) : a);
    while (common(step, count) !== 1) step++;
    // Signed numbers and no small arrays in the loop: it runs some ten million times.
    const masks = new Int32Array(count);
    const cells = new Int32Array(count);
    const mixed = parts.map((_, at) => parts[((count >> 1) + at * step) % count]!);
    const full = mixed.map((part) => { let dots = 0; for (let bits = border.bits[part]!; bits; bits &= bits - 1) dots++; return dots >> 2; });
    const first = mixed.map((_, at) => at).sort((a, b) => full[b]! - full[a]! || a - b);
    for (let at = 0; at < count; at++) {
      const part = mixed[first[at]!]!;
      masks[at] = border.bits[part]!;
      cells[at] = Math.floor(part / border.stride) * stride + part % border.stride;
    }
    const firstMask = masks[0]!;
    const firstCell = cells[0]!;
    const sideways = Board.EDGE - by;
    next: for (let place = 0; place < across.length; place++) {
      const x = across[place]! - halfX;
      const y = down[place]! - halfY;
      if (x < 0 || y < 0 || x > mostX || y > mostY) continue;
      const from = x + sideways;
      const shift = from & 31;
      const start = (y + sideways) * stride + (from >> 5);
      if (bits[start + firstCell]! & firstMask << shift) continue;
      for (let at = 0; at < count; at++) {
        const cell = start + cells[at]!;
        if (bits[cell]! & masks[at]! << shift) continue next;
        if (shift && bits[cell + 1]! & masks[at]! >>> 32 - shift) continue next;
      }
      return [x, y];
    }
    return undefined;
  }

  take(ink: Ink, x: number, y: number): void {
    const from = x + Board.EDGE;
    const shift = from & 31;
    for (let row = 0; row < ink.rows; row++) for (let at = 0; at < ink.stride; at++) {
      const value = ink.bits[row * ink.stride + at]!;
      if (!value) continue;
      const cell = (row + y + Board.EDGE) * this.#stride + (from >> 5) + at;
      this.#bits[cell]! |= value << shift;
      if (shift) this.#bits[cell + 1]! |= value >>> 32 - shift;
      for (let rest = value; rest; rest &= rest - 1) this.ink++;
    }
  }
}

/**
 * Every word, the heaviest first, goes to the free place nearest to the middle; where it does not fit in its direction, the other
 * one is tried. The largest scale at which all words find a place is taken. No word becomes smaller than "least".
 */
export function cloudOf(words: CloudWord[], box: CloudBox, draw: Draw, options: CloudOptions = {}): Cloud {
  const { power = .7, vertical = .35, seed = 1, words: limit = 120, least = 12, most = Infinity, spacing = 2, shape = "rectangle" } = options;
  const all = ranked(words.filter(({ weight }) => weight > 0));
  const order = all.slice(0, limit);
  const nothing = words.filter(({ weight }) => !(weight > 0));
  const [columns, rows] = [Math.floor(box.width / CELL), Math.floor(box.height / CELL)];
  const rest = all.length - order.length;
  if (!order.length || columns < 1 || rows < 1) return { placed: [], left: [...order, ...nothing], rest, raised: 0, filled: 0 };
  const shares = order.map(({ weight }) => (weight / order[0]!.weight) ** power);
  const dice = chance(seed);
  // The dice are thrown for every word, so that another share changes as few words as possible.
  const upwards = order.map((_, rank) => dice() < vertical && rank > 0);
  const by = Math.max(0, Math.round(spacing / CELL));
  const drawn = new Map<string, { ink: Ink; border: Ink }>();
  const inkOf = (text: string, size: number, upright: boolean): { ink: Ink; border: Ink } => {
    const key = `${size} ${upright} ${text}`;
    let found = drawn.get(key);
    if (!found) {
      const ink = upright ? turned(inkOf(text, size, false).ink) : draw(text, size);
      drawn.set(key, found = { ink, border: thick(ink, by) });
    }
    return found;
  };
  const sizesAt = (scale: number): number[] => shares.map((share) => Math.max(least, Math.round(scale * share)));

  const attempt = (scale: number, whole: boolean): Cloud | undefined => {
    const board = new Board(columns, rows, shape === "ellipse");
    const made: Cloud = { placed: [], left: [], rest, raised: 0, filled: 0 };
    const sizes = sizesAt(scale);
    for (const [rank, word] of order.entries()) {
      const size = sizes[rank]!;
      const ways = rank && vertical > 0 ? [upwards[rank]!, !upwards[rank]!] : [false];
      let found = false;
      for (const upright of ways) {
        const { ink, border } = inkOf(word.text, size, upright);
        const place = board.find(ink, border, by);
        if (!place) continue;
        const [left, top] = [place[0] * CELL, place[1] * CELL];
        board.take(ink, ...place);
        made.placed.push({ ...word, rank, size, upright, x: left + ink.x, y: top + ink.y, left, top, width: ink.columns * CELL, height: ink.rows * CELL });
        if (scale * shares[rank]! < least - .5) made.raised++;
        found = true;
        break;
      }
      if (found) continue;
      if (whole) return undefined;
      made.left.push(word);
    }
    const edge = (of: (word: PlacedWord) => number, which: (...values: number[]) => number): number => which(...made.placed.map(of));
    const used = (edge((one) => one.left + one.width, Math.max) - edge((one) => one.left, Math.min)) * (edge((one) => one.top + one.height, Math.max) - edge((one) => one.top, Math.min));
    made.filled = made.placed.length ? board.ink * CELL * CELL / used : 0;
    return made;
  };

  // The heaviest word takes five sixths of the width at most.
  const sample = inkOf(order[0]!.text, 100, false).ink;
  const top = Math.max(least, Math.floor(Math.min(most, .84 * box.width / (sample.columns * CELL) * 100, box.height / (sample.rows * CELL) * 100)));
  // Below this the heaviest word is hardly larger than the lightest, and the picture says nothing: then light words go instead.
  const bottom = Math.min(top, Math.max(least, Math.round(2.5 * least)));
  // A good guess saves attempts: at this scale the ink would cover half of the box, if all letters had as much as those of the heaviest word.
  let dots = 0;
  for (const value of sample.bits) for (let bits = value; bits; bits &= bits - 1) dots++;
  const weightOfInk = order.reduce((sum, { text }, rank) => sum + dots / order[0]!.text.length * text.length * shares[rank]! ** 2, 0);
  let high = top + 1;
  let low = bottom;
  let made: Cloud | undefined;
  let next = Math.min(top, Math.max(bottom, Math.round(100 * Math.sqrt(.5 * columns * rows * (shape === "ellipse" ? Math.PI / 4 : 1) / weightOfInk))));
  let back = .03;
  while (low < high) {
    const tried = attempt(next, true);
    if (tried) [made, low] = [tried, next]; else high = next;
    if (high - low <= Math.max(1, Math.round(low * .03)) && (made || high <= bottom)) break;
    // Small steps down from the guess first, each twice as long as the one before: mostly the second attempt fits. Then halves.
    const middle = Math.round((low + high) / 2);
    next = tried ? Math.min(middle, Math.ceil(next * 1.1)) : made ? middle : Math.max(bottom, Math.min(next - 1, Math.round(next * (1 - back))));
    if (!tried) back *= 2;
  }
  made ??= attempt(bottom, false)!;
  made.left.push(...nothing);
  return made;
}

/** Words that say little by themselves. Written for this purpose, and short on purpose: add your own with "leaveOut". */
export const SMALL_WORDS: Record<"en" | "de", readonly string[]> = {
  en: "a about after all also an and any are as at be because been before but by can could did do does for from had has have he her his how i if in into is it its just may more most my no not of on one only or other our out over s she should so some such t than that the their them then there these they this those to too up us very was we were what when where which who why will with would you your".split(" "),
  de: "aber alle als also am an auch auf aus bei bin bis da damit dann das dass dein dem den denn der des die dies diese dieser dieses doch du durch ein eine einem einen einer eines er es für hat haben hier ich ihr ihre im in ist ja jede jeder jedes kann kein keine man mehr mein mit nach nicht noch nur ob oder ohne sein seine sich sie sind so über um und uns unser unter vom von vor war waren was weil wenn wer werden wie wir wird wo zu zum zur".split(" "),
};

/**
 * Counts the words of a text. Capital and small letters count together, and the most frequent way of writing is shown.
 * Different forms of a word (house, houses) stay apart. Numbers and single letters are not counted.
 */
export function countWords(text: string, { language = "en", leaveOut = [], most = 100, least = 1 }: { language?: "en" | "de"; leaveOut?: string[]; most?: number; least?: number } = {}): CloudWord[] {
  const out = new Set([...SMALL_WORDS[language], ...leaveOut.map((word) => word.toLowerCase())]);
  const found = new Map<string, Map<string, number>>();
  for (const [word] of text.normalize("NFC").replaceAll("’", "'").matchAll(/\p{L}[\p{L}\p{M}\p{N}]*(?:['-][\p{L}\p{N}]+)*/gu)) {
    const key = word.toLowerCase();
    if (key.length < 2 || out.has(key)) continue;
    const ways = found.get(key) ?? new Map<string, number>();
    ways.set(word, (ways.get(word) ?? 0) + 1);
    found.set(key, ways);
  }
  const counted = [...found.values()].map((ways) => ({ text: [...ways].sort(([a, x], [b, y]) => y - x || (a > b ? -1 : 1))[0]![0], weight: [...ways.values()].reduce((sum, one) => sum + one, 0) }));
  return ranked(counted.filter(({ weight }) => weight >= least)).slice(0, most);
}
