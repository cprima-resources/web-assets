// Visual journalism and small advertisements, each from data, built like the charts of charts.js:
//   <ui-plot>          a statistical chart: lines, plain bars or points, with labels, axes and source
//   <ui-timeline>      events in their order (contract timeline/1); side by side where there is room, otherwise below each other
//   <ui-diagram>       parts on a grid, and the connections between them
//   <ui-data-table>    figures that stand exactly below each other, with a sum if wanted
//   <ui-units>         "seven of ten" as ten signs
//   <ui-classifieds>   small advertisements in groups; one group with one entry is a single listing
//   <ui-directory>     names with what they do and how to reach them
import { type ChartData, DataError, UiChart, isText, list, must, number, said, svg, table, text, wide } from "./charts.js";
import { type ContractName, type Contracts, type History, ContractError, checked } from "./contracts.js";
import { define, element } from "./util.js";

const short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
type Point = [number, number];

// ------------------------------------------------ statistical chart
interface Axis { label: string; unit?: string }
export interface PlotData extends ChartData { kind: "line" | "bar" | "scatter"; x: Axis; y: Axis; series: { label: string; points: { x: number | string; y: number | null; label?: string }[] }[] }

/** A round step, so that an axis has three to six marks. */
function marks(from: number, to: number): number[] {
  if (to <= from) to = from + 1;
  const rough = (to - from) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((one) => one * power).find((one) => one >= rough * .999)!;
  const start = Math.floor(from / step + 1e-9);
  return Array.from({ length: Math.ceil(to / step - 1e-9) - start + 1 }, (_, at) => Number(((start + at) * step).toPrecision(12)));
}
/** The sign of a series: a circle, a square or a triangle. */
const sign = (which: number, x: number, y: number): SVGElement => which === 0 ? svg("circle", { class: "ui-sign-0", cx: x, cy: y, r: 5 })
  : which === 1 ? svg("rect", { class: "ui-sign-1", x: x - 5, y: y - 5, width: 10, height: 10 }) : svg("path", { class: "ui-sign-2", d: `M${x} ${y - 7}L${x + 7} ${y + 5}H${x - 7}Z` });

export class UiPlot extends UiChart<PlotData> {
  protected override readonly hint = "Point at a mark, touch it, or use the arrow keys.";

  protected check({ kind, x, y, series }: PlotData): void {
    must(["line", "bar", "scatter"].includes(kind), `"kind" is "${String(kind).slice(0, 30)}"; it can be line, bar or scatter`);
    must(x && isText(x.label) && y && isText(y.label), "both axes need a label");
    must(list(series, "series", 3) && (kind !== "bar" || series.length === 1), "plain bars show one series; use stacked bars for more");
    series.forEach((one, which) => {
      must(isText(one.label), `series ${which + 1} has no label`);
      const points = list(one.points, `points of "${one.label}"`, 200);
      points.forEach((point, at) => {
        const where = `"${one.label}", point ${at + 1}`;
        if (kind === "bar") must(isText(point.x), `${where}: x is the name of a bar`);
        else must(typeof point.x === "number" && Number.isFinite(point.x), `${where}: x is not a number`);
        number(point.y, `${where}: y`);
        if (kind === "line" && at) must((point.x as number) > (points[at - 1]!.x as number), `${where}: x is not larger than that of the point before`);
        if (kind === "scatter") must(point.y !== null, `${where}: a point without y cannot be drawn`);
      });
    });
  }

  protected draw({ kind, x, y, series }: PlotData, width: number): Node {
    const height = 280;
    const tops = marks(0, Math.max(0, ...series.flatMap(({ points }) => points.map((point) => point.y ?? 0))));
    const left = Math.max(...tops.map((value) => wide(short.format(value)))) + 12;
    const most = tops.at(-1)!;
    const atY = (value: number): number => 14 + height - height * value / most;
    const picture = svg("svg", { role: "group", "aria-label": `${y.label} by ${x.label}` });
    for (const value of tops) picture.append(svg("line", { class: "ui-grid", x1: left, x2: width, y1: atY(value), y2: atY(value) }), text(left - 8, atY(value) + 5, short.format(value), { "text-anchor": "end" }));
    const groups: SVGElement[] = [];
    const words: string[] = [];
    const unit = (axis: Axis, value: string): string => axis.unit ? `${value} ${axis.unit}` : value;
    if (kind === "bar") {
      const points = series[0]!.points;
      const slot = (width - left) / points.length;
      const slanted = points.some((point) => wide(String(point.x)) > slot - 6);
      points.forEach((point, at) => {
        const middle = left + slot * (at + .5);
        const bar = Math.min(slot * .68, 90);
        const group = svg("g", {}, svg("rect", { class: "ui-catch", x: left + slot * at, y: 14, width: slot, height }));
        if (point.y) group.append(svg("rect", { class: "ui-fill-full", x: middle - bar / 2, y: atY(point.y), width: bar, height: atY(0) - atY(point.y) }));
        const value = point.y === null ? "?" : short.format(point.y);
        group.append(text(middle, atY(point.y ?? 0) - 6, value, { "text-anchor": "middle", ...(point.y === null ? { class: "ui-missing" } : {}) }));
        // Names that do not fit get numbers, which the list below explains.
        group.append(text(middle, height + 34, slanted ? String(at + 1) : String(point.x), { "text-anchor": "middle" }));
        groups.push(group);
        words.push(`${point.x}: ${said(point.y, y.unit)}`);
      });
      picture.append(...groups);
      this.speak(groups, words);
      picture.append(svg("line", { class: "ui-base", x1: left, x2: width, y1: atY(0), y2: atY(0) }));
      return this.#whole(picture, width, height, y, x, slanted ? element("ol", { class: "ui-process-ways" }, ...points.map((point) => element("li", {}, String(point.x)))) : undefined);
    }
    const all = series.flatMap(({ points }) => points.map((point) => point.x as number));
    const [low, high] = [Math.min(...all), Math.max(...all)];
    const years = x.label.toLowerCase().includes("year");
    const across = marks(low, high).filter((value) => kind === "scatter" || (value >= low && value <= high));
    const [first, last] = kind === "scatter" ? [across[0]!, across.at(-1)!] : [low, high];
    const inner = width - left - 24;
    const atX = (value: number): number => left + 12 + (last === first ? inner / 2 : inner * (value - first) / (last - first));
    const every = Math.ceil(across.length * 52 / inner);
    across.forEach((value, at) => {
      if (at % every) return;
      picture.append(svg("line", { class: "ui-base", x1: atX(value), x2: atX(value), y1: atY(0), y2: atY(0) + 5 }), text(atX(value), height + 34, years ? String(value) : short.format(value), { "text-anchor": "middle" }));
    });
    series.forEach(({ label, points }, which) => {
      if (kind === "line") {
        // A missing value is a gap in the line, not a zero.
        let open = false;
        const d = points.map((point) => { if (point.y === null) { open = false; return ""; } const go = open ? "L" : "M"; open = true; return `${go}${atX(point.x as number).toFixed(1)} ${atY(point.y).toFixed(1)}`; }).join("");
        picture.append(svg("path", { class: `ui-line ui-line-${which}`, d }));
      }
      for (const point of points) {
        if (point.y === null) continue;
        const [cx, cy] = [atX(point.x as number), atY(point.y)];
        groups.push(svg("g", {}, svg("circle", { class: "ui-catch", cx, cy, r: 13 }), sign(which, cx, cy)));
        words.push(`${series.length > 1 ? `${label}, ` : ""}${point.label ? `${point.label}, ` : ""}${years ? point.x : unit(x, said(point.x as number))}: ${said(point.y, y.unit)}`);
      }
    });
    picture.append(svg("line", { class: "ui-base", x1: left, x2: width, y1: atY(0), y2: atY(0) }), ...groups);
    if (groups.length) this.speak(groups, words);
    const key = series.length > 1 ? element("ul", { class: "ui-chart-key" }, ...series.map(({ label }, which) => element("li", {}, svg("svg", { width: 34, height: 16, "aria-hidden": "true" }, ...(kind === "line" ? [svg("path", { class: `ui-line ui-line-${which}`, d: "M0 8H34" })] : []), sign(which, 17, 8)), label))) : undefined;
    return this.#whole(picture, width, height, y, x, undefined, key);
  }

  #whole(picture: SVGElement, width: number, height: number, y: Axis, x: Axis, below?: HTMLElement, key?: HTMLElement): Node {
    const named = ({ label, unit }: Axis): string => unit ? `${label} (${unit})` : label;
    picture.append(text(width, height + 58, named(x), { "text-anchor": "end", class: "ui-axis-name" }));
    picture.setAttribute("viewBox", `0 0 ${width} ${height + 66}`);
    const made = new DocumentFragment();
    made.append(...(key ? [key] : []), element("p", { class: "ui-chart-unit" }, named(y)), picture, ...(below ? [below] : []));
    return made;
  }

  protected rows({ x, y, series }: PlotData): { head: string[]; rows: string[][]; right: boolean[] } {
    const years = x.label.toLowerCase().includes("year");
    const name = ({ label, unit }: Axis): string => unit ? `${label} (${unit})` : label;
    return { head: [name(x), ...(series.length > 1 ? ["Series"] : []), name(y)], right: [false, ...(series.length > 1 ? [false] : []), true],
      rows: series.flatMap(({ label, points }) => points.map((point) => [`${typeof point.x === "string" || years ? point.x : said(point.x)}${point.label ? `, ${point.label}` : ""}`, ...(series.length > 1 ? [label] : []), said(point.y)])) };
  }
}

// ------------------------------------------------ timeline
/** What breaks the contract is said in the words of the contract. */
export function kept<Name extends ContractName>(name: Name, data: unknown): Contracts[Name] {
  try { return checked(name, data); } catch (error) { throw error instanceof ContractError ? new DataError(error.message) : error; }
}

/** timeline/1, with "direction" across or down as an attribute. Long ones show thirty events, and more when asked. */
export class UiTimeline extends UiChart<History & ChartData> {
  #most = 30;
  protected check(data: History & ChartData): void {
    const { events } = kept("timeline", data);
    const sorted = (way: 1 | -1): boolean => events.every(({ date }, at) => { const before = events[at - 1]?.date; if (!before) return true; const length = Math.min(before.length, date.length); return before.slice(0, length).localeCompare(date.slice(0, length)) * way <= 0; });
    must(sorted(1) || sorted(-1), "the events are in no order, neither the oldest first nor the newest first");
    this.#most = 30;
  }

  protected draw({ events }: History & ChartData, width: number): Node {
    const across = this.getAttribute("direction") === "across" && width / events.length >= 130;
    const shown = (date: string): string => date.length === 4 ? date : new Intl.DateTimeFormat("en", { timeZone: "UTC", year: "numeric", month: "long", ...(date.length > 7 ? { day: "numeric" } : {}), ...(date.length > 10 ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : {}) }).format(new Date(date));
    const entry = ({ date, title, text: more, kind, state, who, labels }: History["events"][number]): HTMLElement => element("li", {},
      element("time", { datetime: date }, shown(date)), element("strong", {}, title), ...(kind || state || who ? [element("small", {}, [kind, state, who && `by ${who}`].filter(Boolean).join(", "))] : []), ...(more ? [element("p", {}, more)] : []),
      ...(labels?.length ? [element("span", { class: "ui-tags" }, ...labels.map((word) => element("span", { class: "ui-tag" }, word)))] : []));
    const line = element("ol", { class: `ui-timeline ui-timeline-${across ? "across" : "down"}` }, ...events.slice(0, this.#most).map(entry));
    if (events.length <= this.#most) return line;
    const made = new DocumentFragment();
    const more = element("button", { type: "button", class: "ui-button" }, `Show ${Math.min(30, events.length - this.#most)} more`);
    more.addEventListener("click", () => {
      line.append(...events.slice(this.#most, this.#most += 30).map(entry));
      if (events.length <= this.#most) more.remove();
      else more.textContent = `Show ${Math.min(30, events.length - this.#most)} more`;
    });
    made.append(line, more);
    return made;
  }
  protected rows(): undefined { return undefined; } // it is a list of words
}

// ------------------------------------------------ diagram
export interface DiagramData extends ChartData { parts: { id: string; label: string; note?: string; col: number; row: number }[]; links: { from: string; to: string; label?: string; both?: boolean }[] }
let diagrams = 0;

export class UiDiagram extends UiChart<DiagramData> {
  protected override readonly hint = "Point at a part, touch it, or use the arrow keys.";

  protected check({ parts, links }: DiagramData): void {
    const ids = new Set<string>();
    const taken = new Set<string>();
    for (const [at, part] of list(parts, "parts", 20).entries()) {
      must(isText(part.id) && isText(part.label), `part ${at + 1} needs an id and a label`);
      must(Number.isInteger(part.col) && Number.isInteger(part.row) && (part.col as number) >= 0 && (part.row as number) >= 0 && (part.col as number) < 6 && (part.row as number) < 8, `"${part.label}" has no place; "col" is 0 to 5 and "row" is 0 to 7`);
      must(!ids.has(part.id as string), `two parts have the id "${part.id}"`);
      must(!taken.has(`${part.col},${part.row}`), `"${part.label}" stands where another part is`);
      ids.add(part.id as string);
      taken.add(`${part.col},${part.row}`);
    }
    must(Array.isArray(links), '"links" is not a list');
    links.forEach((link, at) => {
      for (const end of ["from", "to"] as const) must(ids.has(link[end]), `connection ${at + 1}: there is no part "${String(link[end]).slice(0, 30)}"`);
      const [a, b] = [link.from, link.to].map((id) => parts.find((part) => part.id === id)!) as [DiagramData["parts"][number], DiagramData["parts"][number]];
      must(a !== b, `connection ${at + 1} leads from "${a.label}" to itself`);
      // Straight lines only, and never through a third part: what cannot be drawn clearly is refused.
      must(a.col === b.col || a.row === b.row, `connection ${at + 1}: "${a.label}" and "${b.label}" stand neither in one row nor in one column`);
      must(!parts.some((part) => part !== a && part !== b && (a.row === b.row ? part.row === a.row && (part.col - a.col) * (part.col - b.col) < 0 : part.col === a.col && (part.row - a.row) * (part.row - b.row) < 0)), `connection ${at + 1}: another part stands between "${a.label}" and "${b.label}"`);
    });
  }

  protected draw({ parts, links }: DiagramData, width: number): Node {
    const arrow = `ui-diagram-${++diagrams}`;
    const cols = Math.max(...parts.map(({ col }) => col)) + 1;
    const rows = Math.max(...parts.map(({ row }) => row)) + 1;
    const beside = Math.max(0, ...links.filter((link) => { const at = (id: string): number => parts.find((part) => part.id === id)!.row; return link.label && at(link.from) === at(link.to); }).map(({ label }) => wide(label!)));
    const box = Math.max(...parts.map(({ label }) => wide(label) * 1.08)) + 24;
    const gap = Math.max(48, beside + 26);
    const needed = cols * box + (cols - 1) * gap + 4;
    const whole = Math.max(width, needed); // too narrow: the picture can be moved sideways inside its frame
    const space = cols > 1 ? Math.min(gap * 2, (whole - 4 - cols * box) / (cols - 1)) : 0;
    const [high, between] = [54, 62];
    const at = ({ col, row }: { col: number; row: number }): Point => [2 + col * (box + space), 2 + row * (high + between)];
    const picture = svg("svg", { role: "group", "aria-label": "Parts and their connections", viewBox: `0 0 ${whole} ${rows * high + (rows - 1) * between + 4}` }, svg("defs", {},
      svg("marker", { id: arrow, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: "auto-start-reverse" }, svg("path", { class: "ui-arrow-head", d: "M0 0L10 5L0 10z" }))));
    for (const { from, to, label, both } of links) {
      const [a, b] = [from, to].map((id) => parts.find((part) => part.id === id)!) as [DiagramData["parts"][number], DiagramData["parts"][number]];
      const [[ax, ay], [bx, by]] = [at(a), at(b)];
      const level = a.row === b.row;
      const [start, end]: [Point, Point] = level ? [[ax < bx ? ax + box : ax, ay + high / 2], [ax < bx ? bx - 2 : bx + box + 2, by + high / 2]] : [[ax + box / 2, ay < by ? ay + high : ay], [bx + box / 2, ay < by ? by - 2 : by + high + 2]];
      picture.append(svg("path", { class: "ui-way", d: `M${start}L${end}`, "marker-end": `url(#${arrow})`, ...(both ? { "marker-start": `url(#${arrow})` } : {}) }));
      if (label) picture.append(level ? text((start[0] + end[0]) / 2, start[1] - 9, label, { "text-anchor": "middle" }) : text(start[0] + 12, (start[1] + end[1]) / 2 + 5, label));
    }
    const groups = parts.map((part) => {
      const [x, y] = at(part);
      return svg("g", {}, svg("rect", { class: "ui-step", x, y, width: box, height: high, rx: 4 }), text(x + box / 2, y + high / 2 + 6, part.label, { "text-anchor": "middle" }));
    });
    picture.append(...groups);
    this.speak(groups, parts.map(({ id, label, note }) => {
      const name = (other: string): string => parts.find((part) => part.id === other)!.label;
      const all = links.filter((link) => link.from === id || link.to === id).map((link) => `${link.both ? "to and from" : link.from === id ? "to" : "from"} ${name(link.from === id ? link.to : link.from)}${link.label ? ` (${link.label})` : ""}`);
      return `${label}${note ? `, ${note}` : ""}: ${all.length ? all.join(", ") : "no connection"}`;
    }));
    if (whole <= width) return picture;
    picture.setAttribute("style", `width: ${whole}px`);
    return element("div", { class: "ui-wide-picture", tabindex: "0", role: "region", "aria-label": "Picture that can be moved sideways" }, picture);
  }

  protected rows({ parts, links }: DiagramData): { head: string[]; rows: string[][] } {
    const name = (id: string): string => parts.find((part) => part.id === id)!.label;
    return { head: ["From", "To", "What"], rows: links.length ? links.map(({ from, to, label, both }) => [name(from), name(to), `${label ?? ""}${both ? " (both ways)" : ""}`.trim()]) : parts.map(({ label }) => [label, "–", "no connection"]) };
  }
}

// ------------------------------------------------ data table
export interface TableData extends ChartData { columns: { id: string; label: string; unit?: string; decimals?: number }[]; rows: { label: string; values: Record<string, number | string | null> }[]; sum?: string }

export class UiDataTable extends UiChart<TableData> {
  protected check({ columns, rows, sum }: TableData): void {
    const ids = list(columns, "columns", 8).map(({ id, label, decimals }, at) => {
      must(isText(id) && isText(label), `entry ${at + 1} of "columns" needs an id and a label`);
      must(decimals === undefined || (Number.isInteger(decimals) && (decimals as number) >= 0 && (decimals as number) <= 6), `"${label}": decimals is 0 to 6`);
      return id as string;
    });
    for (const [at, row] of list(rows, "rows", 500).entries()) {
      must(isText(row.label), `row ${at + 1} has no label`);
      const values = (row.values ?? {}) as Record<string, unknown>;
      for (const id of ids) if (typeof values[id] !== "string") number(values[id], `row ${at + 1}, "${row.label}": the value "${id}"`);
    }
    must(sum === undefined || isText(sum), '"sum" is the label of the last line');
  }

  protected draw({ title, columns, rows, sum }: TableData): Node {
    // Numbers of a column have the same number of decimals, so that their points stand below each other.
    const places = columns.map(({ id, decimals }) => decimals ?? Math.max(0, ...rows.map((row) => typeof row.values[id] === "number" ? (String(row.values[id]).split(".")[1]?.length ?? 0) : 0)));
    const cell = (value: number | string | null, at: number): string => typeof value === "string" ? value : value === null ? "no value" : value.toLocaleString("en", { minimumFractionDigits: places[at]!, maximumFractionDigits: places[at]! });
    const numeric = columns.map(({ id }) => rows.some((row) => typeof row.values[id] === "number"));
    const made = table(title, ["", ...columns.map(({ label, unit }) => unit ? `${label} (${unit})` : label)], rows.map((row) => [row.label, ...columns.map(({ id }, at) => cell(row.values[id] ?? null, at))]), [false, ...numeric]);
    if (sum) {
      made.querySelector("table")!.append(element("tfoot", {}, element("tr", {}, element("th", { scope: "row" }, sum), ...columns.map(({ id }, at) => {
        const known = rows.map((row) => row.values[id]).filter((value) => typeof value === "number");
        return element("td", numeric[at] ? { class: "ui-number" } : {}, numeric[at] ? cell(known.reduce((all, value) => all + value, 0), at) : "");
      }))));
    }
    return made;
  }
  protected rows(): undefined { return undefined; } // it is a table
}

// ------------------------------------------------ so many of so many
/** <ui-units value="7" of="10" label="people read on a phone"></ui-units> */
export class UiUnits extends HTMLElement {
  connectedCallback(): void {
    const [value, of] = [Number(this.getAttribute("value")), Number(this.getAttribute("of") ?? 10)];
    const label = this.getAttribute("label") ?? "";
    if (!Number.isInteger(value) || !Number.isInteger(of) || value < 0 || of < 1 || value > of || of > 50 || !label) {
      this.replaceChildren(element("p", { class: "ui-chart-wrong", role: "alert" }, 'This needs "value" and "of", whole numbers up to 50, and "label".'));
      return;
    }
    const line = Math.min(of, 10);
    this.replaceChildren(element("p", {}, element("strong", {}, `${value} of ${of}`), ` ${label}`), svg("svg", { viewBox: `0 0 ${line * 24} ${Math.ceil(of / line) * 46}`, "aria-hidden": "true" },
      ...Array.from({ length: of }, (_, at) => svg("path", { class: at < value ? "ui-unit-full" : "ui-unit-empty", transform: `translate(${at % line * 24} ${Math.floor(at / line) * 46})`, d: "M12 3a5 5 0 1 0 .01 0zM5 42V21a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v21z" }))));
  }
}

// ------------------------------------------------ classifieds and directory
export interface ClassifiedsData extends ChartData { lang?: string; groups: { title: string; items: { title: string; text: string; price?: string; contact?: string }[] }[] }
const contact = (address: string): HTMLElement => address.includes("@") ? element("a", { href: `mailto:${address}` }, address) : element("span", {}, address);

export class UiClassifieds extends UiChart<ClassifiedsData> {
  protected check({ groups }: ClassifiedsData): void {
    for (const [at, group] of list(groups, "groups", 20).entries()) {
      must(isText(group.title), `group ${at + 1} has no title`);
      for (const [which, item] of list(group.items, `items of "${group.title}"`, 60).entries()) must(isText(item.title) && isText(item.text), `"${group.title}", entry ${which + 1} needs a title and a text`);
    }
  }
  protected draw({ groups, lang }: ClassifiedsData): Node {
    return element("div", { class: "ui-classifieds" }, ...groups.map(({ title, items }) => element("section", {}, element("h3", {}, title),
      ...items.map((item) => element("p", { class: "ui-ad" }, element("span", lang ? { lang } : {}, element("b", {}, item.title), ` ${item.text}`), ...(item.price ? [" ", element("span", { class: "ui-ad-price" }, item.price)] : []), ...(item.contact ? [" ", contact(item.contact)] : []))))));
  }
  protected rows(): undefined { return undefined; }
}

export interface DirectoryData extends ChartData { entries: { name: string; what: string; place?: string; contact: string }[] }

export class UiDirectory extends UiChart<DirectoryData> {
  protected check({ entries }: DirectoryData): void {
    for (const [at, entry] of list(entries, "entries", 300).entries()) must(isText(entry.name) && isText(entry.what) && isText(entry.contact), `entry ${at + 1} needs a name, what it is, and a contact`);
  }
  protected draw({ entries }: DirectoryData): Node {
    const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name, "en"));
    return element("dl", { class: "ui-directory" }, ...sorted.map(({ name, what, place, contact: address }) => element("div", {}, element("dt", {}, name), element("dd", {}, what), element("dd", {}, place ?? ""), element("dd", {}, contact(address)))));
  }
  protected rows(): undefined { return undefined; }
}

define("ui-plot", UiPlot);
define("ui-timeline", UiTimeline);
define("ui-diagram", UiDiagram);
define("ui-data-table", UiDataTable);
define("ui-units", UiUnits);
define("ui-classifieds", UiClassifieds);
define("ui-directory", UiDirectory);
declare global {
  interface HTMLElementTagNameMap { "ui-plot": UiPlot; "ui-timeline": UiTimeline; "ui-diagram": UiDiagram; "ui-data-table": UiDataTable; "ui-units": UiUnits; "ui-classifieds": UiClassifieds; "ui-directory": UiDirectory }
}
