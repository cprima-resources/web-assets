// What a process and a decision have in common: reading XML safely, and a picture drawn at the coordinates of the file, with
// zoom, moving, keys along the flow, and words about the chosen part. Nothing is arranged anew, and nothing is executed.
import { svg } from "./charts.js";
import { element } from "./util.js";

const LARGEST = 5 * 1024 * 1024;

export interface Place { x: number; y: number; width: number; height: number }
export type Point = [x: number, y: number];
export type Outline = "box" | "circle" | "diamond";
/** One thing in the picture. "holder" is something that others lie in: a pool, a lane, a group. */
export interface Part { id: string; name: string; type: string; place: Place; outline: Outline; draw: (Element | string)[]; about: string[]; holder?: boolean }
export interface Way { id: string; name: string; type: string; points: Point[]; from?: string | undefined; to?: string | undefined; draw: Element[]; flow: boolean; label?: Place | undefined }
export interface Scene { title: string; parts: Part[]; ways: Way[] }

/** The XML of a file, or an error that says why not. A file with a DOCTYPE could load or multiply things, so it is refused. */
export function readXml(text: string, root: string, family: string): Element {
  if (text.length > LARGEST) throw new Error(`The file is larger than ${LARGEST / 1024 / 1024} MB`);
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error("The file has a document type of its own, which is not read here");
  const found = new DOMParser().parseFromString(text, "application/xml");
  const wrong = found.querySelector("parsererror");
  if (wrong) throw new Error(`The file is not complete XML: ${/line \d+[^:]*/i.exec(wrong.textContent ?? "")?.[0] ?? "it cannot be read"}`);
  const first = found.documentElement;
  if (first.localName !== root || !(first.namespaceURI ?? "").includes(family)) throw new Error(`The file is XML, but not ${family}`);
  return first;
}

export const inside = (parent: Element, ...names: string[]): Element[] => [...parent.children].filter(({ localName }) => names.includes(localName));
export const below = (parent: Element, ...names: string[]): Element[] => [...parent.getElementsByTagName("*")].filter(({ localName }) => names.includes(localName));
export const words = (parent: Element, name: string): string => inside(parent, name).map((one) => one.textContent!.trim()).filter(Boolean).join(" ");
/** "def:Task_1" and "#Task_1" both mean Task_1. */
export const bare = (reference: string | null): string => (reference ?? "").trim().replace(/^.*[#:]/, "");
const numberOf = (one: Element, name: string): number => { const value = Number(one.getAttribute(name)); return Number.isFinite(value) ? value : 0; };
export function placeOf(shape: Element): Place | undefined {
  const [bounds] = inside(shape, "Bounds");
  return bounds && { x: numberOf(bounds, "x"), y: numberOf(bounds, "y"), width: numberOf(bounds, "width"), height: numberOf(bounds, "height") };
}
export const labelOf = (shape: Element): Place | undefined => { const [label] = inside(shape, "BPMNLabel", "DMNLabel"); return label && placeOf(label); };
export const pointsOf = (edge: Element): Point[] => inside(edge, "waypoint").map((one) => [numberOf(one, "x"), numberOf(one, "y")]);

// ------------------------------------------------ text in a shape
const LETTERS = 13;
const LINE = 16;
let pen: CanvasRenderingContext2D | undefined;
function long(text: string): number {
  pen ??= document.createElement("canvas").getContext("2d")!;
  pen.font = `${LETTERS}px ${getComputedStyle(document.documentElement).getPropertyValue("--ui-font-control") || "sans-serif"}`;
  return pen.measureText(text).width;
}
/** Words in lines. What does not fit ends with "…"; the whole name stands in the words about the part. */
export function inLines(text: string, width: number, most: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && long(`${last} ${word}`) <= width) { lines[lines.length - 1] = `${last} ${word}`; continue; }
    let rest = word;
    while (long(rest) > width && rest.length > 1) {
      let end = rest.length - 1;
      while (end > 1 && long(rest.slice(0, end)) > width) end--;
      lines.push(rest.slice(0, end));
      rest = rest.slice(end);
    }
    lines.push(rest);
  }
  if (lines.length <= most) return lines;
  const kept = lines.slice(0, Math.max(1, most));
  let end = kept.at(-1)!;
  while (end && long(`${end}…`) > width) end = end.slice(0, -1);
  return [...kept.slice(0, -1), `${end}…`];
}
export function label(text: string, { x, y, width, height }: Place, { align = "middle", from = "middle" }: { align?: "middle" | "start"; from?: "middle" | "top" } = {}): SVGTextElement {
  const lines = inLines(text, width, Math.max(1, Math.floor(height / LINE)));
  const at = align === "middle" ? x + width / 2 : x;
  const first = (from === "middle" ? y + height / 2 - (lines.length - 1) * LINE / 2 : y + LINE / 2) + LETTERS * .35;
  return svg("text", { "text-anchor": align }, ...lines.map((line, index) => svg("tspan", { x: at, y: first + index * LINE }, line)));
}

// ------------------------------------------------ lines
const unit = ([ax, ay]: Point, [bx, by]: Point): Point => { const far = Math.hypot(bx - ax, by - ay) || 1; return [(bx - ax) / far, (by - ay) / far]; };
export function line(points: Point[], kind: string): SVGElement { return svg("path", { class: `ui-line ui-line-${kind}`, d: points.map(([x, y], at) => `${at ? "L" : "M"}${x} ${y}`).join("") }); }
/** An arrow at the end of a line; "open" has two strokes, "full" is an area. */
export function arrow(points: Point[], kind: "open" | "full"): SVGElement[] {
  const end = points.at(-1);
  const before = points.findLast(([x, y]) => end && (x !== end[0] || y !== end[1]));
  if (!end || !before) return [];
  const [u, v] = unit(before, end);
  const [x, y] = end;
  const wing = (side: number): string => `${x - u * 10 + v * 5 * side} ${y - v * 10 - u * 5 * side}`;
  return [svg("path", { class: `ui-arrow-${kind}`, d: `M${wing(1)}L${x} ${y}L${wing(-1)}${kind === "full" ? "Z" : ""}` })];
}
/** The point in the middle of a line, for its name. */
function middle(points: Point[]): Point {
  const long = points.slice(1).map((point, at) => Math.hypot(point[0] - points[at]![0], point[1] - points[at]![1]));
  let rest = long.reduce((sum, one) => sum + one, 0) / 2;
  for (const [at, one] of long.entries()) {
    if (rest <= one) { const [u, v] = unit(points[at]!, points[at + 1]!); return [points[at]![0] + u * rest, points[at]![1] + v * rest]; }
    rest -= one;
  }
  return points[0] ?? [0, 0];
}
/** How far a point is from the edge of a shape. */
export function beside([px, py]: Point, { place: { x, y, width, height }, outline }: Pick<Part, "place" | "outline">): number {
  const [cx, cy, rx, ry] = [x + width / 2, y + height / 2, width / 2, height / 2];
  if (outline === "circle") return Math.abs(Math.hypot(px - cx, py - cy) - (rx + ry) / 2);
  if (outline === "diamond") return Math.abs(Math.abs(px - cx) / rx + Math.abs(py - cy) / ry - 1) * (rx * ry) / Math.hypot(rx, ry);
  const out = Math.hypot(Math.max(x - px, 0, px - x - width), Math.max(y - py, 0, py - y - height));
  return out || Math.min(px - x, x + width - px, py - y, y + height - py);
}

// ------------------------------------------------ the picture
const TOUCH = 3; // programs that draw round their numbers
export class Picture {
  readonly element: HTMLElement;
  readonly order: string[];
  /** Lines whose ends do not touch the part that the file names. */
  readonly missed: string[];
  readonly #scene: Scene;
  readonly #place: HTMLElement;
  readonly #drawing: SVGSVGElement;
  readonly #about: HTMLOutputElement;
  readonly #groups = new Map<string, SVGGElement>();
  readonly #ways = new Map<string, SVGGElement>();
  readonly #size: { width: number; height: number };
  #scale = 1;
  #came?: string | undefined;

  constructor(scene: Scene, open?: (id: string) => void) {
    this.#scene = scene;
    const { parts, ways, title } = scene;
    const corners = [...parts.flatMap(({ place: { x, y, width, height } }): Point[] => [[x, y], [x + width, y + height]]), ...ways.flatMap(({ points, label: at }): Point[] => [...points, ...(at ? [[at.x, at.y], [at.x + at.width, at.y + at.height]] as Point[] : [])])];
    const [left, top] = [0, 1].map((side) => corners.reduce((least, one) => Math.min(least, one[side]!), Infinity) - 30) as Point;
    const [right, bottom] = [0, 1].map((side) => corners.reduce((most, one) => Math.max(most, one[side]!), -Infinity) + 30) as Point;
    this.#size = { width: right - left, height: bottom - top };
    this.#drawing = svg("svg", { viewBox: `${left} ${top} ${this.#size.width} ${this.#size.height}`, role: "group", "aria-label": title });
    this.#about = element("output", { class: "ui-chart-value" }, "Choose a part, or walk along the flow with the arrow keys.");
    this.#place = element("div", { class: "ui-diagram-place" }, this.#drawing);

    const drawPart = (part: Part, first: boolean): SVGGElement => {
      const group = svg("g", { class: `ui-part${part.holder ? " ui-holder" : ""}`, "data-id": part.id, role: "img", "aria-label": this.#words(part), tabindex: first ? "0" : "-1" }, ...part.draw);
      group.addEventListener("focus", () => this.choose(part.id));
      group.addEventListener("click", () => { group.focus({ preventScroll: true }); open?.(part.id); });
      group.addEventListener("keydown", (event) => { if ((event as KeyboardEvent).key === "Enter") open?.(part.id); });
      this.#groups.set(part.id, group);
      return group;
    };
    const drawWay = (way: Way): SVGGElement => {
      const group = svg("g", { class: "ui-line-group", "data-id": way.id }, ...way.draw);
      if (way.name) {
        const [x, y] = middle(way.points);
        const at = way.label ?? { x: x - 60, y: y - 22, width: 120, height: 32 };
        // The name is never cut because a program left too little room for it.
        group.append(label(way.name, { ...at, width: Math.max(at.width, 90), height: 64, x: at.x - Math.max(0, 90 - at.width) / 2 }, { from: "top" }));
      }
      this.#ways.set(way.id, group);
      return group;
    };
    this.order = this.#walk();
    const holders = parts.filter(({ holder }) => holder);
    // Boxes first, so that no box covers the name that stands below a small shape.
    const things = parts.filter(({ holder }) => !holder).sort((a, b) => Number(a.outline !== "box") - Number(b.outline !== "box"));
    const start = this.order[0] ?? things[0]?.id;
    this.#drawing.append(...holders.map((one) => drawPart(one, false)), ...ways.map(drawWay), ...things.map((one) => drawPart(one, one.id === start)));
    const known = new Map(parts.map((part) => [part.id, part]));
    this.missed = ways.filter(({ points, from, to }) => [[points[0], from], [points.at(-1), to]].some(([point, id]) => { const part = known.get(id as string); return point && part && beside(point as Point, part) > TOUCH; })).map(({ id }) => id);

    const zoom = (title: string, icon: string, to: () => number): HTMLButtonElement => {
      const button = element("button", { type: "button", class: "ui-button", "aria-label": title, title }, element("i", { class: `fa-solid fa-${icon}`, "aria-hidden": "true" }));
      button.addEventListener("click", () => this.zoom(to()));
      return button;
    };
    const bar = element("div", { class: "ui-diagram-bar", role: "group", "aria-label": "Size" },
      zoom("Smaller", "magnifying-glass-minus", () => this.#scale / 1.25), zoom("Larger", "magnifying-glass-plus", () => this.#scale * 1.25), zoom("The whole picture", "expand", () => this.#fitting()));
    this.#place.addEventListener("keydown", (event) => this.#key(event));
    this.#place.addEventListener("wheel", (event) => { if (event.ctrlKey) { event.preventDefault(); this.zoom(this.#scale * (event.deltaY < 0 ? 1.1 : 1 / 1.1)); } }, { passive: false });
    this.#drag();
    this.element = element("div", { class: "ui-diagram" }, bar, this.#place, this.#about);
  }

  #words(part: Part): string {
    const ways = this.#scene.ways;
    const named = (id?: string): string => { const other = this.#scene.parts.find((one) => one.id === id); return other ? other.name || other.type : "something that is not drawn"; };
    const list = (all: string[]): string => all.join(", ");
    const to = ways.filter(({ from, to: end }) => from === part.id && end).map((way) => named(way.to) + (way.name ? ` (${way.name})` : ""));
    const from = ways.filter(({ to: end, from: start }) => end === part.id && start).map((way) => named(way.from));
    return [`${part.name || "Without a name"} (${part.type}).`, ...part.about, ...(from.length ? [`From ${list(from)}.`] : []), ...(to.length ? [`To ${list(to)}.`] : [])].join(" ");
  }

  /** The parts in the order of the flow, beginning where nothing leads to. */
  #walk(): string[] {
    const ways = this.#scene.ways.filter(({ flow }) => flow);
    const things = this.#scene.parts.filter(({ holder }) => !holder);
    const open = things.filter(({ id }) => ways.some(({ from }) => from === id) && !ways.some(({ to }) => to === id)).map(({ id }) => id);
    const seen = new Set<string>();
    for (let id = open.shift(); id !== undefined; id = open.shift()) {
      if (seen.has(id)) continue;
      seen.add(id);
      open.unshift(...ways.filter(({ from, to }) => from === id && to && things.some((one) => one.id === to)).map(({ to }) => to!));
    }
    return [...seen];
  }

  choose(id: string): void {
    const part = this.#scene.parts.find((one) => one.id === id);
    if (!part) return;
    for (const [other, group] of this.#groups) { group.toggleAttribute("data-chosen", other === id); group.setAttribute("tabindex", other === id ? "0" : "-1"); }
    for (const way of this.#scene.ways) this.#ways.get(way.id)!.toggleAttribute("data-chosen", way.from === id || way.to === id);
    this.#about.textContent = this.#words(part);
  }

  /** For slides: the first "count" parts of the flow have been walked through; 0 shows everything as usual. */
  walkTo(count: number): void {
    const walked = this.order.slice(0, count);
    this.element.toggleAttribute("data-walking", count > 0);
    for (const [id, group] of this.#groups) { group.toggleAttribute("data-walked", walked.includes(id)); group.toggleAttribute("data-chosen", id === walked.at(-1)); }
    for (const way of this.#scene.ways) this.#ways.get(way.id)!.toggleAttribute("data-walked", walked.includes(way.from ?? "") && walked.includes(way.to ?? ""));
    const part = this.#scene.parts.find(({ id }) => id === walked.at(-1));
    this.#about.textContent = part ? this.#words(part) : "";
  }

  #key(event: KeyboardEvent): void {
    if (event.key === "+" || event.key === "-") { event.preventDefault(); this.zoom(this.#scale * (event.key === "+" ? 1.25 : .8)); return; }
    const id = (event.target as Element).closest<SVGGElement>(".ui-part")?.dataset.id;
    if (!id || !/^(Arrow|Home$|End$)/.test(event.key)) return;
    event.preventDefault();
    const ways = this.#scene.ways.filter((way) => way.from && way.to && this.#groups.has(way.from) && this.#groups.has(way.to));
    const before = ways.filter(({ to }) => to === id).map(({ from }) => from!);
    let next: string | undefined;
    if (event.key === "Home") next = this.order[0];
    else if (event.key === "End") next = this.order.at(-1);
    else if (event.key === "ArrowRight") next = ways.find(({ from }) => from === id)?.to;
    else if (event.key === "ArrowLeft") next = this.#came !== undefined && before.includes(this.#came) ? this.#came : before[0];
    else {
      // Up and down: the other ways that leave the same part; otherwise what lies nearest in that direction.
      const down = event.key === "ArrowDown" ? 1 : -1;
      const place = (one: string): Place => this.#scene.parts.find((part) => part.id === one)!.place;
      const sides = ways.filter(({ from }) => from === before[0]).map(({ to }) => to!).sort((a, b) => place(a).y - place(b).y);
      next = sides.length > 1 ? sides[sides.indexOf(id) + down] : undefined;
      if (!next) {
        const own = place(id);
        const far = (one: Place): number => (one.y + one.height / 2 - own.y - own.height / 2) * down + Math.abs(one.x + one.width / 2 - own.x - own.width / 2) * 2;
        next = this.#scene.parts.filter((part) => !part.holder && part.id !== id && (part.place.y + part.place.height / 2 - own.y - own.height / 2) * down > 4).sort((a, b) => far(a.place) - far(b.place))[0]?.id;
      }
    }
    if (!next) return;
    if (event.key === "ArrowRight") this.#came = id;
    const group = this.#groups.get(next)!;
    group.focus({ preventScroll: true });
    group.scrollIntoView({ block: "nearest", inline: "center" });
  }

  #drag(): void {
    let from: { x: number; y: number; left: number; top: number } | undefined;
    this.#place.addEventListener("pointerdown", (event) => { if (event.pointerType === "mouse" && event.button === 0 && !(event.target as Element).closest(".ui-part:not(.ui-holder)")) from = { x: event.clientX, y: event.clientY, left: this.#place.scrollLeft, top: this.#place.scrollTop }; });
    this.#place.addEventListener("pointermove", (event) => { if (from) this.#place.scrollTo(from.left + from.x - event.clientX, from.top + from.y - event.clientY); });
    for (const end of ["pointerup", "pointerleave"]) this.#place.addEventListener(end, () => { from = undefined; });
  }

  #fitting(): number {
    const { clientWidth, clientHeight } = this.#place;
    const high = parseFloat(getComputedStyle(this.#place).maxHeight) || clientHeight || Infinity;
    return Math.min((clientWidth || 800) / this.#size.width, high / this.#size.height);
  }
  /** The scale: 1 is the size of the file. */
  zoom(scale: number): void {
    this.#scale = Math.min(4, Math.max(.1, scale));
    this.#drawing.style.width = `${this.#size.width * this.#scale}px`;
    this.#drawing.style.height = `${this.#size.height * this.#scale}px`;
    this.element.dataset.scale = this.#scale.toFixed(2);
  }
  /** As a whole when it can be read then; otherwise in the size of the file, to be moved. On a slide always as a whole. */
  begin(whole = false): void { const fit = this.#fitting(); this.zoom(whole ? Math.min(fit, 2) : Math.min(1.25, Math.max(1, fit))); }
}
