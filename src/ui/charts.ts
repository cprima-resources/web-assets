// Charts from data, without a library. Each is an element that gets its data as an object or from a JSON file:
//   <ui-bars src="visits.json"></ui-bars>      or      document.querySelector("ui-bars").data = { title, summary, ... }
// Every chart shows a title, one sentence that says what is to be seen, the picture, and the same data as a table.
// Values can be read with the arrow keys, by pointing and by touching. null is a missing value, and is shown as missing.
// Data that does not fit gives a sentence that says what is wrong and where, never an empty picture.
import { define, element } from "./util.js";

const SVG = "http://www.w3.org/2000/svg";
const MISSING = "no value";
const numbers = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
let patterns = 0;

export interface ChartData { title: string; summary: string; source?: string }
type Row = Record<string, unknown>;

export class DataError extends Error {}
export const must = (fine: unknown, what: string): void => { if (!fine) throw new DataError(what); };
export const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
export const list = (value: unknown, name: string, most: number): Row[] => {
  must(Array.isArray(value), `"${name}" is not a list`);
  const entries = value as Row[];
  must(entries.length, `"${name}" is empty`);
  must(entries.length <= most, `"${name}" has ${entries.length} entries, and ${most} are the most that can be read`);
  entries.forEach((entry, at) => must(entry && typeof entry === "object", `entry ${at + 1} of "${name}" is not an object`));
  return entries;
};
export const number = (value: unknown, where: string): number | null => {
  if (value === null) return null;
  must(typeof value === "number" && Number.isFinite(value), `${where} is ${value === undefined ? "not there" : `"${String(value).slice(0, 30)}"`}, and not a number; a missing value is null`);
  must((value as number) >= 0, `${where} is below zero`);
  return value as number;
};
export const said = (value: number | null, unit = ""): string => value === null ? MISSING : numbers.format(value) + (unit ? ` ${unit}` : "");

export function svg<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number> = {}, ...content: (Node | string)[]): SVGElementTagNameMap[K] {
  const made = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, String(value));
  made.append(...content);
  return made;
}

/** A table with a heading for every row and column. */
export function table(caption: string, head: string[], rows: string[][], right: boolean[] = []): HTMLElement {
  const side = (at: number): Record<string, string> => right[at] ? { class: "ui-number" } : {};
  return element("div", { class: "ui-table", tabindex: "0", role: "region", "aria-label": caption }, element("table", {}, element("caption", {}, caption),
    element("thead", {}, element("tr", {}, ...head.map((words, at) => element("th", { scope: "col", ...side(at) }, words)))),
    element("tbody", {}, ...rows.map((row) => element("tr", {}, ...row.map((words, at) => at ? element("td", side(at), words) : element("th", { scope: "row" }, words)))))));
}

/** What all charts have in common: loading, the message for wrong data, title, summary, table, source and drawing again. */
export abstract class UiChart<Data extends ChartData> extends HTMLElement {
  #data?: Data;
  #place = element("div", { class: "ui-chart-place" });
  #said = element("output", { class: "ui-chart-value" });
  #width = 0;
  #watch = new ResizeObserver(() => {
    if (!this.#data || !this.#place.clientWidth || Math.abs(this.#place.clientWidth - this.#width) < 2) return;
    this.#width = this.#place.clientWidth;
    this.#paint();
  });

  /** Throws a DataError when something does not fit. */
  protected abstract check(data: Data): void;
  protected abstract draw(data: Data, width: number): Node;
  /** The same data as a table; nothing when the chart is one. */
  protected abstract rows(data: Data): { head: string[]; rows: string[][]; right?: boolean[] } | undefined;
  protected readonly hint: string = "";
  /** Makes data out of the text of a file; JSON, if nothing else is said. */
  protected read(text: string, src: string): Data { try { return JSON.parse(text) as Data; } catch { throw new DataError(`${src} is not JSON`); } }
  /** The data as it is checked and drawn; for elements that know more than one form of it. */
  protected prepare(data: Data): Data { return data; }

  get data(): Data | undefined { return this.#data; }
  set data(data: Data) { this.#show(data); }

  connectedCallback(): void {
    const src = this.getAttribute("src");
    if (src && !this.#data) void this.#load(src);
    else if (this.#data) this.#watch.observe(this.#place);
  }
  disconnectedCallback(): void { this.#watch.disconnect(); }

  async #load(src: string): Promise<void> {
    this.setAttribute("aria-busy", "true");
    try {
      const answer = await fetch(src);
      if (!answer.ok) throw new DataError(`${src} was not found (${answer.status})`);
      this.#show(this.read(await answer.text(), src));
    } catch (error) { this.#fail(error); } finally { this.removeAttribute("aria-busy"); }
  }

  #fail(error: unknown): void {
    this.#data = undefined;
    this.dataset.state = "wrong";
    const words = error instanceof DataError || error instanceof TypeError ? error.message : String(error);
    this.replaceChildren(element("p", { class: "ui-chart-wrong", role: "alert" }, element("strong", {}, "This cannot be drawn. "), `${words[0]!.toUpperCase()}${words.slice(1)}.`));
    this.#settled();
  }

  #show(given: Data): void {
    let data = given;
    try {
      must(data && typeof data === "object", "there is no data");
      data = this.prepare(data);
      must(isText(data.title), "the title is missing");
      must(isText(data.summary), "the sentence that says what is to be seen (summary) is missing");
      this.check(data);
    } catch (error) { this.#fail(error); return; }
    this.#data = data;
    this.dataset.state = "drawn";
    const same = this.rows(data);
    this.#said.textContent = this.hint;
    this.replaceChildren(element("figure", { class: "ui-chart" },
      element("figcaption", {}, element("strong", {}, data.title), element("span", {}, data.summary)),
      this.#place, ...(this.hint ? [this.#said] : []),
      ...(same ? [element("details", {}, element("summary", {}, "The data as a table"), table(data.title, same.head, same.rows, same.right))] : []),
      ...(data.source ? [element("p", { class: "ui-chart-source" }, `Source: ${data.source}`)] : [])));
    this.#width = this.#place.clientWidth;
    this.#paint();
    this.#watch.observe(this.#place);
    this.#settled();
  }

  /** Draws once more, when something else than the data or the width has changed. */
  protected again(): void { if (this.#data && this.#place.clientWidth) { this.#width = this.#place.clientWidth; this.#paint(); } }

  #settled(): void { this.dispatchEvent(new CustomEvent("ui-chart", { bubbles: true, detail: { state: this.dataset.state } })); }
  #paint(): void { this.#place.replaceChildren(this.draw(this.#data!, Math.max(this.#width, 200))); }

  /** Makes parts readable one by one: arrow keys, pointing and touching say their words below the picture. */
  protected speak(parts: SVGElement[], words: string[]): void {
    const choose = (at: number, focus: boolean): void => {
      parts.forEach((part, index) => {
        part.setAttribute("tabindex", index === at ? "0" : "-1");
        part.toggleAttribute("data-chosen", index === at);
      });
      this.#said.textContent = words[at]!;
      if (focus) parts[at]!.focus();
    };
    parts.forEach((part, at) => {
      part.setAttribute("role", "img");
      part.setAttribute("aria-label", words[at]!);
      part.setAttribute("tabindex", at ? "-1" : "0");
      part.classList.add("ui-chart-part");
      part.addEventListener("pointerenter", () => choose(at, false));
      part.addEventListener("click", () => choose(at, true));
      part.addEventListener("focus", () => choose(at, false));
      part.addEventListener("keydown", (event) => {
        const last = parts.length - 1;
        const to = { ArrowRight: Math.min(at + 1, last), ArrowDown: Math.min(at + 1, last), ArrowLeft: Math.max(at - 1, 0), ArrowUp: Math.max(at - 1, 0), Home: 0, End: last }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        choose(to, true);
      });
    });
  }
}

export const text = (x: number, y: number, words: string, attributes: Record<string, string | number> = {}): SVGTextElement => svg("text", { x, y, ...attributes }, words);
/** About how wide words are in the typeface of controls, at 16 pixels. */
export const wide = (words: string): number => words.length * 8.2;
/** A round step so that the axis has three to six lines. */
function steps(most: number): number[] {
  if (most <= 0) return [0, 1];
  const rough = most / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((one) => one * power).find((one) => one >= rough * .999)!;
  return Array.from({ length: Math.ceil(most / step - 1e-9) + 1 }, (_, at) => at * step);
}

// ------------------------------------------------ stacked bars
export interface BarsData extends ChartData { unit?: string; series: { id: string; label: string }[]; rows: { label: string; values: Record<string, number | null> }[] }

/** Full, hatched, dark, dotted: the parts of a bar differ by more than their colour. */
const FILLS = ["full", "hatched", "dark", "dotted"] as const;

export class UiBars extends UiChart<BarsData> {
  protected override readonly hint = "Point at a bar, touch it, or use the arrow keys.";
  #id = `ui-pattern-${++patterns}`;

  protected check({ series, rows }: BarsData): void {
    const ids = list(series, "series", FILLS.length).map(({ id, label }, at) => {
      must(isText(id) && isText(label), `entry ${at + 1} of "series" needs an id and a label`);
      return id as string;
    });
    must(new Set(ids).size === ids.length, "two series have the same id");
    for (const [at, row] of list(rows, "rows", 60).entries()) {
      must(isText(row.label), `row ${at + 1} has no label`);
      must(row.values && typeof row.values === "object", `row ${at + 1}, "${row.label}", has no values`);
      const values = row.values as Row;
      for (const id of ids) number(values[id], `row ${at + 1}, "${row.label}": the value "${id}"`);
      for (const id of Object.keys(values)) must(ids.includes(id), `row ${at + 1}, "${row.label}": "${id}" is not one of the series`);
    }
  }

  #sum(row: BarsData["rows"][number]): number { return Object.values(row.values).reduce<number>((sum, value) => sum + (value ?? 0), 0); }

  #patterns(): SVGDefsElement {
    return svg("defs", {},
      svg("pattern", { id: `${this.#id}-hatched`, width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, svg("line", { class: "ui-hatch", x1: 0, y1: 0, x2: 0, y2: 7 })),
      svg("pattern", { id: `${this.#id}-dotted`, width: 8, height: 8, patternUnits: "userSpaceOnUse" }, svg("circle", { class: "ui-dot", cx: 4, cy: 4, r: 1.8 })));
  }

  /** One part of a bar, with its value when there is room for it. */
  #part(x: number, y: number, width: number, height: number, at: number, value: number): SVGElement[] {
    const fill = FILLS[at]!;
    const box = { x, y, width, height };
    const drawn: SVGElement[] = [svg("rect", { ...box, class: `ui-fill-${fill}` })];
    if (fill === "hatched" || fill === "dotted") drawn.push(svg("rect", { ...box, fill: `url(#${this.#id}-${fill})` }));
    const words = value >= 1e4 ? short.format(value) : numbers.format(value);
    if (height >= 20 && width >= wide(words) + 8) {
      const [cx, cy, half] = [x + width / 2, y + height / 2, wide(words) / 2 + 3];
      if (fill === "hatched" || fill === "dotted") drawn.push(svg("rect", { class: "ui-plate", x: cx - half, y: cy - 9, width: half * 2, height: 18 }));
      drawn.push(text(cx, cy + 5.5, words, { class: `ui-value-${fill}`, "text-anchor": "middle" }));
    }
    return drawn;
  }

  protected draw({ series, rows, unit }: BarsData, width: number): Node {
    const scale = steps(Math.max(...rows.map((row) => this.#sum(row))));
    const top = scale.at(-1)!;
    const key = element("ul", { class: "ui-chart-key" }, ...series.map(({ label }, at) => element("li", {},
      svg("svg", { width: 22, height: 14, "aria-hidden": "true" }, ...this.#part(1, 1, 20, 12, at, 0).slice(0, 2)), label)));
    const axis = Math.max(...scale.map((value) => wide(short.format(value)))) + 10;
    const slot = (width - axis) / rows.length;
    const upright = rows.every(({ label }) => wide(label) <= slot - 4) && slot >= 34;
    const groups: SVGElement[] = [];
    const words = rows.map((row) => `${row.label}: ${series.map(({ id, label }) => `${label} ${said(row.values[id] ?? null, unit)}`).join(", ")}; together ${said(this.#sum(row), unit)}${Object.values(row.values).includes(null) ? ", without the missing value" : ""}`);
    const picture = svg("svg", { role: "group", "aria-label": "Bars, one for each row of the table" }, this.#patterns());
    if (upright) {
      const height = 300;
      const y = (value: number): number => 12 + height - height * value / top;
      for (const value of scale) picture.append(svg("line", { class: "ui-grid", x1: axis, x2: width, y1: y(value), y2: y(value) }), text(axis - 8, y(value) + 5, short.format(value), { "text-anchor": "end" }));
      rows.forEach((row, at) => {
        const bar = Math.min(slot * .68, 90);
        const x = axis + slot * at + (slot - bar) / 2;
        const group = svg("g", {}, svg("rect", { class: "ui-catch", x: axis + slot * at, y: 12, width: slot, height: height + 26 }));
        let below = 0;
        series.forEach(({ id }, which) => {
          const value = row.values[id] ?? null;
          if (value) group.append(...this.#part(x, y(below + value), bar, y(below) - y(below + value), which, value));
          below += value ?? 0;
        });
        if (Object.values(row.values).includes(null)) group.append(text(x + bar / 2, y(below) - 6, "?", { "text-anchor": "middle", class: "ui-missing" }));
        else if (!below) group.append(text(x + bar / 2, y(0) - 6, "0", { "text-anchor": "middle" }));
        group.append(text(x + bar / 2, height + 32, row.label, { "text-anchor": "middle" }));
        groups.push(group);
      });
      picture.append(...groups, svg("line", { class: "ui-base", x1: axis, x2: width, y1: y(0), y2: y(0) }));
      picture.setAttribute("viewBox", `0 0 ${width} ${height + 42}`);
    } else {
      // Many rows, long labels or a small screen: the bars lie, each below its label.
      const line = 56;
      const x = (value: number): number => 2 + (width - 30) * value / top;
      const end = rows.length * line;
      for (const value of scale) picture.append(svg("line", { class: "ui-grid", x1: x(value), x2: x(value), y1: 0, y2: end }));
      // Only as many numbers as fit beside each other.
      const every = Math.ceil(scale.length * (Math.max(...scale.map((value) => wide(short.format(value)))) + 10) / width);
      scale.forEach((value, at) => { if (at % every === 0) picture.append(text(Math.max(x(value), 6), end + 18, short.format(value), { "text-anchor": at ? "middle" : "start" })); });
      const room = Math.floor((width - 14) / 8.2);
      rows.forEach((row, at) => {
        const label = row.label.length > room ? `${row.label.slice(0, room - 1)}…` : row.label;
        const group = svg("g", {}, svg("rect", { class: "ui-catch", x: 0, y: at * line, width, height: line }), text(8, at * line + 17, label));
        let before = 0;
        series.forEach(({ id }, which) => {
          const value = row.values[id] ?? null;
          if (value) group.append(...this.#part(x(before), at * line + 24, x(before + value) - x(before), 24, which, value));
          before += value ?? 0;
        });
        if (Object.values(row.values).includes(null)) group.append(text(x(before) + 6, at * line + 42, "?", { class: "ui-missing" }));
        else if (!before) group.append(text(x(0) + 6, at * line + 42, "0"));
        groups.push(group);
      });
      picture.append(...groups, svg("line", { class: "ui-base", x1: x(0), x2: x(0), y1: 0, y2: end }));
      picture.setAttribute("viewBox", `0 0 ${width} ${end + 24}`);
    }
    this.speak(groups, words);
    const made = new DocumentFragment();
    made.append(key, ...(unit ? [element("p", { class: "ui-chart-unit" }, `In ${unit}`)] : []), picture);
    return made;
  }

  protected rows({ series, rows, unit }: BarsData): { head: string[]; rows: string[][]; right: boolean[] } {
    return {
      head: ["", ...series.map(({ label }) => unit ? `${label} (${unit})` : label), "Together"], right: [false, ...series.map(() => true), true],
      rows: rows.map((row) => [row.label, ...series.map(({ id }) => said(row.values[id] ?? null)), said(this.#sum(row))]),
    };
  }
}

// ------------------------------------------------ scorecard
export interface ScoreData extends ChartData { scores: { value: number | string | null; label: string; unit?: string; note?: string }[] }

export class UiScores extends UiChart<ScoreData> {
  #said({ value, unit }: ScoreData["scores"][number]): string { return typeof value === "string" ? value : said(value, unit); }

  protected check({ scores }: ScoreData): void {
    for (const [at, score] of list(scores, "scores", 8).entries()) {
      must(isText(score.label), `entry ${at + 1} has no label`);
      if (typeof score.value === "string") must(isText(score.value), `"${score.label}" is empty`);
      else number(score.value, `"${score.label}"`);
    }
  }

  protected draw({ scores }: ScoreData): Node {
    return element("dl", { class: "ui-scores" }, ...scores.map((score) => {
      const value = element("dd", {}, this.#said(score));
      if (score.value === null) value.className = "ui-missing";
      return element("div", {}, element("dt", {}, score.label), value, ...(score.note ? [element("dd", { class: "ui-score-note" }, score.note)] : []));
    }));
  }

  protected rows({ scores }: ScoreData): { head: string[]; rows: string[][]; right: boolean[] } {
    return { head: ["What", "Value", "Note"], rows: scores.map((score) => [score.label, this.#said(score), score.note ?? ""]), right: [false, true, false] };
  }
}

// ------------------------------------------------ ranked table
export interface RankData extends ChartData { by: string; columns: { id: string; label: string; unit?: string }[]; rows: { label: string; values: Record<string, number | string | null> }[] }

export class UiRank extends UiChart<RankData> {
  protected check({ by, columns, rows }: RankData): void {
    const ids = list(columns, "columns", 6).map(({ id, label }, at) => {
      must(isText(id) && isText(label), `entry ${at + 1} of "columns" needs an id and a label`);
      return id as string;
    });
    must(ids.includes(by), `"by" names "${String(by).slice(0, 30)}", and that is not a column`);
    for (const [at, row] of list(rows, "rows", 200).entries()) {
      must(isText(row.label), `row ${at + 1} has no label`);
      const values = (row.values ?? {}) as Row;
      number(values[by], `row ${at + 1}, "${row.label}": the value "${by}"`);
      for (const id of ids) must(typeof values[id] === "string" || number(values[id], `row ${at + 1}, "${row.label}": the value "${id}"`) !== undefined, "");
    }
  }

  protected draw({ title, by, columns, rows }: RankData): Node {
    const value = (row: RankData["rows"][number]): number | null => row.values[by] as number | null;
    // The largest first; equal values share their place; a missing value has none and stands last.
    const sorted = [...rows].sort((a, b) => (value(b) ?? -1) - (value(a) ?? -1));
    const most = Math.max(...rows.map((row) => value(row) ?? 0)) || 1;
    const shown = table(title, ["Place", "", ...columns.map(({ label, unit }) => unit ? `${label} (${unit})` : label)], sorted.map((row) => [
      value(row) === null ? "–" : String(1 + sorted.filter((other) => (value(other) ?? -1) > value(row)!).length), row.label,
      ...columns.map(({ id }) => typeof row.values[id] === "string" ? row.values[id] as string : said(row.values[id] as number | null)),
    ]), [false, false, ...columns.map(() => true)]);
    shown.classList.add("ui-rank");
    const at = 2 + columns.findIndex(({ id }) => id === by);
    shown.querySelector("caption")!.textContent = `Sorted by ${columns[at - 2]!.label}, the largest first`;
    shown.querySelectorAll("thead th")[at]!.setAttribute("aria-sort", "descending");
    shown.querySelectorAll("tbody tr").forEach((line, index) => {
      const length = value(sorted[index]!);
      const cell = line.children[at]!;
      if (length !== null) cell.append(svg("svg", { class: "ui-rank-bar", viewBox: "0 0 100 6", preserveAspectRatio: "none", "aria-hidden": "true" }, svg("rect", { width: 100 * length / most, height: 6 })));
    });
    return shown;
  }

  protected rows(): undefined { return undefined; } // it is a table
}

// ------------------------------------------------ process
export interface ProcessData extends ChartData { steps: { id: string; label: string; note?: string }[]; arrows?: { from: string; to: string; label?: string }[] }

/** Steps in a row, each leading to the next. An arrow to an earlier step, or over a step, runs beside them. */
export class UiProcess extends UiChart<ProcessData> {
  protected override readonly hint = "Point at a step, touch it, or use the arrow keys.";

  protected check({ steps: all, arrows = [] }: ProcessData): void {
    const ids = list(all, "steps", 8).map(({ id, label }, at) => {
      must(isText(id) && isText(label), `entry ${at + 1} of "steps" needs an id and a label`);
      return id as string;
    });
    must(new Set(ids).size === ids.length, "two steps have the same id");
    must(Array.isArray(arrows), '"arrows" is not a list');
    must(arrows.length <= 12, `"arrows" has ${arrows.length} entries, and 12 are the most that can be read`);
    arrows.forEach((arrow, at) => {
      for (const end of ["from", "to"] as const) must(ids.includes(arrow[end]), `arrow ${at + 1}: there is no step "${String(arrow[end]).slice(0, 30)}"`);
      must(arrow.from !== arrow.to, `arrow ${at + 1} leads from "${arrow.from}" to itself`);
    });
  }

  /** All arrows: those the order gives, and those beside it. */
  #ways({ steps: all, arrows = [] }: ProcessData): { from: number; to: number; label: string }[] {
    const at = new Map(all.map(({ id }, index) => [id, index]));
    const given = arrows.map(({ from, to, label = "" }) => ({ from: at.get(from)!, to: at.get(to)!, label }));
    const order = all.slice(1).map((_, from) => given.find((way) => way.from === from && way.to === from + 1) ?? { from, to: from + 1, label: "" });
    return [...order, ...given.filter((way) => way.to !== way.from + 1)];
  }

  protected draw(data: ProcessData, width: number): Node {
    const all = data.steps;
    const ways = this.#ways(data);
    const beside = ways.filter((way) => way.to !== way.from + 1);
    const arrow = `ui-arrow-${++patterns}`;
    const longest = Math.max(...all.map(({ label }) => wide(label) * 1.08)) + 24;
    const aboveWords = Math.max(0, ...ways.filter((way) => way.to === way.from + 1).map(({ label }) => wide(label)));
    const gap = Math.max(44, aboveWords + 16);
    const picture = svg("svg", { role: "group", "aria-label": "Steps, in their order" }, svg("defs", {},
      svg("marker", { id: arrow, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: "auto-start-reverse" }, svg("path", { class: "ui-arrow-head", d: "M0 0L10 5L0 10z" }))));
    const groups: SVGElement[] = [];
    const go = (d: string): SVGElement => svg("path", { class: "ui-way", d, "marker-end": `url(#${arrow})` });
    const across = all.length * longest + (all.length - 1) * gap <= width;
    // Which step is the end that all lead to: it is filled.
    const box = (x: number, y: number, w: number, h: number, at: number): void => {
      const last = at === all.length - 1;
      const room = Math.floor((w - 16) / (8.2 * 1.08));
      const label = all[at]!.label.length > room ? `${all[at]!.label.slice(0, room - 1)}…` : all[at]!.label;
      const group = svg("g", last ? { class: "ui-step-last" } : {}, svg("rect", { class: "ui-step", x, y, width: w, height: h, rx: 4 }), text(x + w / 2, y + h / 2 + 6, label, { "text-anchor": "middle" }));
      groups.push(group);
    };
    if (across) {
      const w = Math.min(190, (width - 4 - (all.length - 1) * gap) / all.length);
      const space = all.length > 1 ? Math.min(150, (width - 4 - all.length * w) / (all.length - 1)) : 0;
      const [y, h] = [34, 56];
      const x = (at: number): number => 2 + at * (w + space);
      all.forEach((_, at) => box(x(at), y, w, h, at));
      for (const way of ways.filter((one) => !beside.includes(one))) {
        picture.append(go(`M${x(way.from) + w} ${y + h / 2}H${x(way.to) - 2}`));
        if (way.label) picture.append(text(x(way.from) + w + space / 2, y + h / 2 - 10, way.label, { "text-anchor": "middle" }));
      }
      beside.forEach((way, at) => {
        const low = y + h + 34 + at * 40;
        // Ways that share a step leave and arrive beside each other.
        const [a, b] = [x(way.from) + w * (at % 2 ? .65 : .5), x(way.to) + w * (at % 2 ? .35 : .5)];
        picture.append(go(`M${a} ${y + h}V${low}H${b}V${y + h + 2}`));
        if (way.label) picture.append(text((a + b) / 2, low + 19, way.label, { "text-anchor": "middle" }));
      });
      picture.setAttribute("viewBox", `0 0 ${width} ${y + h + 34 + beside.length * 40}`);
    } else {
      // A small screen: one below the other, and the ways beside them on the right, with numbers for their words.
      const lane = 26;
      const w = Math.max(110, Math.min(width - 12 - beside.length * lane - (beside.length ? 20 : 0), 320));
      const [h, space] = [50, 46];
      const y = (at: number): number => 2 + at * (h + space);
      all.forEach((_, at) => box(2, y(at), w, h, at));
      for (const way of ways.filter((one) => !beside.includes(one))) {
        picture.append(go(`M${2 + w / 2} ${y(way.from) + h}V${y(way.to) - 2}`));
        if (way.label) picture.append(text(2 + w / 2 + 12, y(way.from) + h + space / 2 + 5, way.label));
      }
      beside.forEach((way, at) => {
        const right = 2 + w + 20 + at * lane;
        picture.append(go(`M${2 + w} ${y(way.from) + h * .7}H${right}V${y(way.to) + h * .3}H${2 + w + 2}`),
          svg("circle", { class: "ui-plate", cx: right, cy: (y(way.from) + y(way.to) + h) / 2, r: 11 }), text(right, (y(way.from) + y(way.to) + h) / 2 + 5.5, String(at + 1), { "text-anchor": "middle" }));
      });
      picture.setAttribute("viewBox", `0 0 ${width} ${y(all.length - 1) + h + 4}`);
    }
    picture.append(...groups);
    this.speak(groups, all.map(({ label, note }, at) => {
      const on = ways.filter((way) => way.from === at).map((way) => `${way.to < at ? "back to" : "on to"} ${all[way.to]!.label}${way.label ? ` (${way.label})` : ""}`);
      return `${label}${note ? `, ${note}` : ""}: ${on.length ? on.join(", or ") : "the end"}`;
    }));
    const made = new DocumentFragment();
    made.append(picture);
    if (!across && beside.some(({ label }) => label)) made.append(element("ol", { class: "ui-process-ways" }, ...beside.map((way) => element("li", {}, `${all[way.from]!.label} to ${all[way.to]!.label}${way.label ? `: ${way.label}` : ""}`))));
    return made;
  }

  protected rows(data: ProcessData): { head: string[]; rows: string[][] } {
    const all = data.steps;
    const ways = this.#ways(data);
    return { head: ["From", "To", "When"], rows: ways.length ? ways.map((way) => [all[way.from]!.label, all[way.to]!.label, way.label || (way.to === way.from + 1 ? "next in order" : "")]) : [[all[0]!.label, "–", "the only step"]] };
  }
}

define("ui-bars", UiBars);
define("ui-scores", UiScores);
define("ui-rank", UiRank);
define("ui-process", UiProcess);
declare global { interface HTMLElementTagNameMap { "ui-bars": UiBars; "ui-scores": UiScores; "ui-rank": UiRank; "ui-process": UiProcess } }
