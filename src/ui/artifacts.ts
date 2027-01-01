// Forms of the engineering catalogue that no other file has, built like the charts of charts.js:
//   <ui-genealogy>  who descends from whom: one origin, its children, their children
//   <ui-topology>   zones, what stands in them, and what is connected with what
//   <ui-market>     a list of values with a small line for each, and one of them large
import { type ChartData, UiChart, isText, list, must, number, said, svg, table, text } from "./charts.js";
import { define, element } from "./util.js";

// ------------------------------------------------ genealogy
export interface Ancestor { name: string; years?: string; note?: string; ended?: boolean; children?: Ancestor[] }
export interface GenealogyData extends ChartData { origin: Ancestor }

export class UiGenealogy extends UiChart<GenealogyData> {
  protected check({ origin }: GenealogyData): void {
    let count = 0;
    const walk = (one: Ancestor, level: number): void => {
      must(one && typeof one === "object" && isText(one.name), `a member in generation ${level} has no name`);
      must(++count <= 60, "there are more than 60 members; show a part of them");
      must(level <= 8, `"${one.name}" is in generation ${level}; more than eight cannot be read`);
      must(one.children === undefined || Array.isArray(one.children), `the children of "${one.name}" are no list`);
      for (const child of one.children ?? []) walk(child, level + 1);
    };
    walk(origin, 1);
  }

  protected draw({ origin }: GenealogyData): Node {
    const branch = ({ name, years, note, ended, children }: Ancestor): HTMLElement => element("li", ended ? { "data-ended": "" } : {},
      element("div", {}, element("strong", {}, name), ...(years ? [" ", element("small", {}, years)] : []), ...(ended ? [" ", element("em", {}, "ended")] : []), ...(note ? [element("p", {}, note)] : [])),
      ...(children?.length ? [element("ul", {}, ...children.map(branch))] : []));
    return element("ul", { class: "ui-family" }, branch(origin));
  }

  protected rows(): undefined { return undefined; } // it is a list of words already
}

// ------------------------------------------------ topology
export interface TopologyData extends ChartData {
  zones: { id: string; label: string; nodes: { id: string; label: string; note?: string }[] }[];
  links: { from: string; to: string; label: string; state?: "works" | "weak" | "broken" }[];
}
const STATES = ["works", "weak", "broken"] as const;

export class UiTopology extends UiChart<TopologyData> {
  protected check({ zones, links }: TopologyData): void {
    const ids = new Set<string>();
    for (const [at, zone] of list(zones, "zones", 6).entries()) {
      must(isText(zone.label), `zone ${at + 1} has no label`);
      for (const node of list(zone.nodes, `nodes of "${String(zone.label)}"`, 8)) {
        must(isText(node.id) && isText(node.label), `something in the zone "${String(zone.label)}" has no id or no label`);
        must(!ids.has(node.id as string), `the id "${String(node.id)}" is there twice`);
        ids.add(node.id as string);
      }
    }
    for (const link of list(links, "links", 40)) {
      for (const end of [link.from, link.to]) must(ids.has(end as string), `a link names "${String(end)}", which is in no zone`);
      must(isText(link.label), `the link from "${String(link.from)}" to "${String(link.to)}" does not say what goes there`);
      must(link.state === undefined || STATES.includes(link.state as typeof STATES[number]), `the state "${String(link.state)}" is not works, weak or broken`);
    }
  }

  protected draw({ title, zones, links }: TopologyData, width: number): Node {
    const [gap, high, space, head] = [56, 46, 18, 34];
    const wide = Math.max(150, Math.min(230, (width - gap * (zones.length - 1)) / zones.length - 2));
    const tall = head + Math.max(...zones.map(({ nodes }) => nodes.length)) * (high + space) + 4;
    const places = new Map<string, [number, number, number]>();
    zones.forEach(({ nodes }, column) => nodes.forEach(({ id }, row) => places.set(id, [1 + column * (wide + gap), head + row * (high + space), column])));
    const all = zones.length * (wide + gap) - gap + 2;
    const short = (words: string, room: number): string => words.length * 7.6 > room ? `${words.slice(0, Math.floor(room / 7.6) - 1)}…` : words;
    const lines = links.map(({ from, to, state = "works" }) => {
      const [[ax, ay, a], [bx, by, b]] = [places.get(from)!, places.get(to)!];
      const [y, v] = [ay + high / 2, by + high / 2];
      if (a === b) { const x = ax + wide; return svg("path", { class: `ui-link ui-link-${state}`, d: `M${x} ${y}C${x + 30} ${y} ${x + 30} ${v} ${x} ${v}` }); }
      const [x, u] = b > a ? [ax + wide, bx] : [ax, bx + wide];
      const bend = (u - x) / 2;
      return svg("path", { class: `ui-link ui-link-${state}`, d: `M${x} ${y}C${x + bend} ${y} ${u - bend} ${v} ${u} ${v}` });
    });
    const picture = svg("svg", { viewBox: `0 0 ${all} ${tall}`, style: `width: ${all}px; max-width: none`, role: "img", "aria-label": `${title}: ${zones.length} zones, ${links.length} links; they stand below as a list` },
      ...zones.map(({ label }, column) => svg("g", {}, svg("rect", { class: "ui-zone", x: column * (wide + gap) + .5, y: .5, width: wide + 1, height: tall - 1, rx: 4 }), text(column * (wide + gap) + 10, 22, short(label, wide - 20), { class: "ui-zone-name" }))),
      ...lines,
      ...zones.flatMap(({ nodes }) => nodes.map(({ id, label, note }) => {
        const [x, y] = places.get(id)!;
        return svg("g", {}, svg("title", {}, note ? `${label}: ${note}` : label), svg("rect", { class: "ui-step", x: x + 8, y, width: wide - 16, height: high, rx: 4 }), text(x + 18, y + (note ? 20 : 28), short(label, wide - 36)), ...(note ? [text(x + 18, y + 37, short(note, wide - 30), { class: "ui-small" })] : []));
      })));
    // The boxes are drawn 8 px inside their zone; the links end at the zone, so a short bridge closes the distance.
    const bridges = links.flatMap(({ from, to, state = "works" }) => {
      const [[ax, ay, a], [bx, by, b]] = [places.get(from)!, places.get(to)!];
      const end = (x: number, y: number, right: boolean): SVGElement => svg("path", { class: `ui-link ui-link-${state}`, d: right ? `M${x + wide - 8} ${y + high / 2}h8` : `M${x} ${y + high / 2}h8` });
      return [end(ax, ay, b >= a), end(bx, by, b <= a)];
    });
    picture.append(...bridges);
    const made = new DocumentFragment();
    made.append(element("div", { class: "ui-wide-picture", tabindex: "0", role: "region", "aria-label": `${title}, can be moved sideways` }, picture),
      element("p", { class: "ui-chart-unit" }, "Full line: works. Dashed: weak. Dotted: broken."));
    return made;
  }

  protected rows({ zones, links }: TopologyData): { head: string[]; rows: string[][] } {
    const name = new Map(zones.flatMap(({ label: zone, nodes }) => nodes.map(({ id, label }) => [id, `${label} (${zone})`])));
    return { head: ["From", "To", "What goes there", "State"], rows: links.map(({ from, to, label, state = "works" }) => [name.get(from)!, name.get(to)!, label, state]) };
  }
}

// ------------------------------------------------ market report
export interface MarketData extends ChartData {
  /** What the numbers count, and the names of the points in time, oldest first. */
  unit: string; times: string[];
  rows: { name: string; values: (number | null)[] }[];
  /** The name of the row that is drawn large; the first one otherwise. */
  large?: string;
}
type Point = [number, number];

export class UiMarket extends UiChart<MarketData> {
  protected check({ unit, times, rows, large }: MarketData): void {
    must(isText(unit), 'it is not said what the numbers count ("unit")');
    must(Array.isArray(times) && times.length >= 2 && times.length <= 60 && times.every(isText), '"times" has to be a list of 2 to 60 names');
    for (const [at, row] of list(rows, "rows", 40).entries()) {
      must(isText(row.name), `row ${at + 1} has no name`);
      must(Array.isArray(row.values) && row.values.length === times.length, `row ${at + 1}, "${String(row.name)}", has not one value for each of the ${times.length} times`);
      (row.values as unknown[]).forEach((value, which) => number(value, `row ${at + 1}, "${String(row.name)}", ${times[which]}`));
    }
    must(large === undefined || rows.some(({ name }) => name === large), `there is no row "${String(large)}"`);
  }

  /** The pieces of a line: where a value is missing, the line has a gap. */
  #line(values: (number | null)[], left: number, top: number, width: number, height: number): { ways: SVGElement[]; points: (Point | null)[] } {
    const known = values.filter((value) => value !== null);
    const [low, top1] = [Math.min(...known), Math.max(...known)];
    const points = values.map((value, at): Point | null => value === null ? null : [left + width * at / (values.length - 1), top1 === low ? top + height / 2 : top + height * (top1 - value) / (top1 - low)]);
    const pieces: Point[][] = [[]];
    for (const point of points) if (point) pieces.at(-1)!.push(point); else if (pieces.at(-1)!.length) pieces.push([]);
    const ways = pieces.filter((piece) => piece.length).map((piece) => piece.length === 1
      ? svg("circle", { class: "ui-trend-dot", cx: piece[0]![0], cy: piece[0]![1], r: 2 })
      : svg("path", { class: "ui-trend", d: `M${piece.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}` }));
    return { ways, points };
  }

  protected draw({ unit, times, rows, large, title }: MarketData, width: number): Node {
    const main = rows.find(({ name }) => name === large) ?? rows[0]!;
    const known = main.values.filter((value) => value !== null);
    const made = new DocumentFragment();
    if (known.length) {
      const [low, high] = [Math.min(...known), Math.max(...known)];
      const side = 12 + 9 * Math.max(said(low).length, said(high).length);
      const { ways, points } = this.#line(main.values, side, 14, width - side - 10, 130);
      const last = points.findLast((point) => point !== null)!;
      made.append(element("p", { class: "ui-market-name" }, element("strong", {}, main.name), `, ${unit}`),
        svg("svg", { viewBox: `0 0 ${width} 178`, role: "img", "aria-label": `${main.name}, ${unit}: from ${said(main.values[0]!)} (${times[0]}) to ${said(main.values.at(-1)!)} (${times.at(-1)}); lowest ${said(low)}, highest ${said(high)}` },
          ...(high === low ? [[79, high]] : [[14, high], [144, low]]).flatMap(([y, value]) => [svg("line", { class: "ui-grid-line", x1: side, x2: width, y1: y!, y2: y! }), text(side - 8, y! + 5, said(value!), { "text-anchor": "end" })]),
          ...ways, svg("circle", { class: "ui-trend-dot", cx: last[0], cy: last[1], r: 4 }),
          text(side, 170, times[0]!), text(width - 2, 170, times.at(-1)!, { "text-anchor": "end" })));
    }
    const list = table(title, ["Name", times.at(-1)!, `Since ${times.at(-2)}`, `Since ${times[0]}`, "Course"], rows.map(({ name, values }) => {
      const since = (from: number | null, to: number | null): string => from === null || to === null ? "not known" : to === from ? "unchanged" : `${to > from ? "▲ +" : "▼ −"}${said(Math.abs(to - from))}`;
      return [name, said(values.at(-1)!), since(values.at(-2)!, values.at(-1)!), since(values[0]!, values.at(-1)!), ""];
    }), [false, true, true, true, false]);
    list.querySelectorAll("tbody tr").forEach((row, at) => {
      const { values } = rows[at]!;
      row.lastElementChild!.replaceChildren(...(values.some((value) => value !== null) ? [svg("svg", { class: "ui-spark", viewBox: "0 0 96 24", role: "img", "aria-label": values.map((value) => said(value)).join(", ") }, ...this.#line(values, 2, 3, 92, 18).ways)] : ["no value"]));
    });
    made.append(list);
    return made;
  }

  protected rows({ times, rows }: MarketData): { head: string[]; rows: string[][]; right: boolean[] } {
    return { head: ["Name", ...times], rows: rows.map(({ name, values }) => [name, ...values.map((value) => said(value))]), right: [false, ...times.map(() => true)] };
  }
}

define("ui-genealogy", UiGenealogy);
define("ui-topology", UiTopology);
define("ui-market", UiMarket);
declare global { interface HTMLElementTagNameMap { "ui-genealogy": UiGenealogy; "ui-topology": UiTopology; "ui-market": UiMarket } }
