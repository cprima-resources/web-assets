// Three more ways to show data, built like the charts of charts.js:
//   <ui-strata>     layers on top of each other, the newest above, each as thick as its number
//   <ui-incident>   what happened when: a scale with true distances, and the events in words
//   <ui-checklist>  a card to work through: "challenge-response" (one asks, one answers) or "read-do" (read it, do it, tick it)
import { chances } from "./art.js";
import { type ChartData, UiChart, isText, list, must, number, said, svg, text, wide } from "./charts.js";
import { define, element } from "./util.js";

let patterns = 0;

// ------------------------------------------------ strata
export interface StrataData extends ChartData { unit?: string; layers: { label: string; value: number | null }[]; omitted?: string }

export class UiStrata extends UiChart<StrataData> {
  protected override readonly hint = "Point at a layer, touch it, or use the arrow keys.";
  #id = `ui-strata-${++patterns}`;

  protected check({ layers, omitted }: StrataData): void {
    for (const [at, layer] of list(layers, "layers", 14).entries()) {
      must(isText(layer.label), `layer ${at + 1} has no label`);
      number(layer.value, `layer ${at + 1}, "${layer.label}"`);
    }
    must(omitted === undefined || isText(omitted), '"omitted" says in words what is left out');
  }

  protected draw({ layers, unit, omitted }: StrataData, width: number): Node {
    const total = layers.reduce((sum, { value }) => sum + (value ?? 0), 0);
    const words = layers.map(({ label, value }) => `${label}: ${said(value, unit)}`);
    const side = Math.min(Math.max(...words.map(wide)) + 34, width * .6);
    const ground = width - side;
    const height = 320;
    const pitch = 24;
    const picture = svg("svg", { role: "group", "aria-label": "Layers, the first one above" }, svg("defs", {},
      svg("pattern", { id: `${this.#id}-1`, width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, svg("line", { class: "ui-hatch", x1: 0, y1: 0, x2: 0, y2: 7 })),
      svg("pattern", { id: `${this.#id}-2`, width: 9, height: 9, patternUnits: "userSpaceOnUse" }, svg("circle", { class: "ui-dot", cx: 4, cy: 4, r: 1.6 })),
      svg("pattern", { id: `${this.#id}-3`, width: 12, height: 6, patternUnits: "userSpaceOnUse" }, svg("path", { class: "ui-brick", d: "M0 .5H12M3 .5V6" }))));

    // The border below a layer waves a little, and less where the layer is thin, so that layers never cross.
    const thick = layers.map(({ value }) => total ? height * (value ?? 0) / total : 0);
    const border = (at: number, y: number): [number, number][] => {
      const swing = Math.min(5, (thick[at] ?? 99) / 3, (thick[at + 1] ?? 99) / 3);
      const r = chances(`${layers[at]?.label ?? ""}-${at}`, 2) as [number, number];
      return Array.from({ length: 25 }, (_, i) => [ground * i / 24, y + (at < 0 || at === layers.length - 1 ? 0 : swing * Math.sin(i / 24 * (5 + 5 * r[0]) + 6 * r[1]))]);
    };
    const line = (points: [number, number][]): string => points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L");
    const groups: SVGElement[] = [];
    let y = 2;
    let above = border(-1, y);
    let free = 0;
    layers.forEach(({ value }, at) => {
      const end = y + thick[at]!;
      const below = border(at, end);
      const shape = `M${line(above)}L${line([...below].reverse())}Z`;
      const middle = (y + end) / 2;
      // Labels keep their distance; a thin line leads from the layer to its words.
      const place = Math.max(free + pitch / 2, Math.min(middle, 2 + height - (layers.length - at - .5) * pitch));
      free = place + pitch / 2;
      const group = svg("g", {});
      if (value) {
        group.append(svg("path", { class: `ui-layer ui-layer-${at % 4}`, d: shape }));
        if (at % 4) group.append(svg("path", { d: shape, fill: `url(#${this.#id}-${at % 4})` }));
      }
      group.append(svg("path", { class: value ? "ui-lead-line" : "ui-lead-line ui-lead-empty", d: `M${ground} ${middle}L${ground + 16} ${place}H${ground + 24}` }),
        svg("rect", { class: "ui-catch", x: ground + 22, y: place - pitch / 2, width: side - 22, height: pitch }), text(ground + 28, place + 5.5, words[at]!, value === null ? { class: "ui-missing" } : {}));
      groups.push(group);
      above = below;
      y = end;
    });
    picture.append(...groups);
    picture.setAttribute("viewBox", `0 0 ${width} ${Math.max(y, free) + 4}`);
    this.speak(groups, words.map((one, at) => layers[at]!.value && total ? `${one}, ${Math.round(100 * layers[at]!.value! / total)} % of all` : one));
    const made = new DocumentFragment();
    made.append(picture, ...(omitted ? [element("p", { class: "ui-chart-unit" }, `Left out: ${omitted}`)] : []));
    return made;
  }

  protected rows({ layers, unit }: StrataData): { head: string[]; rows: string[][]; right: boolean[] } {
    return { head: ["Layer", unit ?? "Number"], rows: layers.map(({ label, value }) => [label, said(value)]), right: [false, true] };
  }
}

// ------------------------------------------------ incident timeline
export interface IncidentData extends ChartData { events: { time: string; title: string; text?: string }[] }
const minutes = (time: string): number => { const [hour = 0, minute = 0] = time.split(":").map(Number); return hour * 60 + minute; };
const span = (length: number): string => length < 60 ? `${length} min` : `${Math.floor(length / 60)} h${length % 60 ? ` ${length % 60} min` : ""}`;

export class UiIncident extends UiChart<IncidentData> {
  protected check({ events }: IncidentData): void {
    let before = -1;
    for (const [at, event] of list(events, "events", 20).entries()) {
      must(typeof event.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(event.time), `event ${at + 1} has no time such as 09:14`);
      must(isText(event.title), `event ${at + 1}, at ${String(event.time)}, has no title`);
      const now = minutes(event.time as string);
      must(now >= before, `event ${at + 1}, at ${String(event.time)}, is earlier than the one before it`);
      before = now;
    }
  }

  protected draw({ events }: IncidentData, width: number): Node {
    const [start, end] = [minutes(events[0]!.time), minutes(events.at(-1)!.time)];
    const x = (time: string): number => end === start ? width / 2 : 14 + (width - 28) * (minutes(time) - start) / (end - start);
    // Events close together stand above each other.
    const levels: number[] = [];
    const level = events.map(({ time }) => {
      const at = levels.findIndex((right) => x(time) - right >= 26);
      const mine = at < 0 ? levels.length : at;
      levels[mine] = x(time);
      return mine;
    });
    const base = levels.length * 26 + 8;
    const scale = svg("svg", { viewBox: `0 0 ${width} ${base + 28}`, role: "img", "aria-label": `Scale from ${events[0]!.time} to ${events.at(-1)!.time}: ${events.length} events in ${span(end - start)}` },
      svg("line", { class: "ui-base", x1: 0, x2: width, y1: base, y2: base }),
      ...events.flatMap(({ time }, at) => {
        const y = base - 18 - level[at]! * 26;
        return [svg("line", { class: "ui-way", x1: x(time), x2: x(time), y1: y, y2: base }), svg("circle", { class: "ui-event", cx: x(time), cy: y, r: 11 }), text(x(time), y + 5.5, String(at + 1), { "text-anchor": "middle", class: "ui-event-number" })];
      }),
      text(0, base + 20, events[0]!.time), ...(end > start ? [text(width, base + 20, events.at(-1)!.time, { "text-anchor": "end" })] : []));
    const made = new DocumentFragment();
    made.append(scale, element("ol", { class: "ui-events" }, ...events.map(({ time, title, text: more }, at) => element("li", {},
      element("p", {}, element("time", { datetime: time }, time), ...(at ? [element("small", {}, ` ${span(minutes(time) - minutes(events[at - 1]!.time))} later`)] : [])),
      element("div", {}, element("strong", {}, title), ...(more ? [element("p", {}, more)] : []))))));
    return made;
  }

  protected rows({ events }: IncidentData): { head: string[]; rows: string[][] } {
    return { head: ["Time", "Event", "More"], rows: events.map(({ time, title, text: more }) => [time, title, more ?? ""]) };
  }
}

// ------------------------------------------------ checklist
export interface ChecklistData extends ChartData {
  mode: "challenge-response" | "read-do"; code?: string; revision?: string;
  /** When to use it, for "read-do". */
  condition?: string;
  items: ({ challenge: string; response: string } | { action: string })[];
}

export class UiChecklist extends UiChart<ChecklistData> {
  protected check({ mode, items, condition }: ChecklistData): void {
    must(mode === "challenge-response" || mode === "read-do", `"mode" is "${String(mode).slice(0, 30)}"; it can be challenge-response or read-do`);
    must(condition === undefined || isText(condition), "the condition is empty");
    for (const [at, item] of list(items, "items", 20).entries()) {
      for (const field of mode === "read-do" ? ["action"] : ["challenge", "response"]) must(isText(item[field]), `item ${at + 1} has no "${field}"`);
    }
  }

  protected draw({ mode, code, revision, condition, items }: ChecklistData): Node {
    const how = mode === "read-do" ? "Read it, do it, tick it" : "One asks, the other answers";
    const lines = mode === "read-do"
      ? element("ol", { class: "ui-todo" }, ...items.map((item) => element("li", {}, element("label", {}, element("span", {}, (item as { action: string }).action), element("input", { type: "checkbox" })))))
      : element("dl", { class: "ui-answers" }, ...items.map((item) => {
        const { challenge, response } = item as { challenge: string; response: string };
        return element("div", {}, element("dt", {}, challenge), element("dd", {}, response));
      }));
    const left = element("p", { class: "ui-check-end", role: "status" }, "End of the checklist");
    lines.addEventListener("change", () => {
      const open = lines.querySelectorAll("input:not(:checked)").length;
      left.textContent = open ? `${open} of ${items.length} still to do` : "All done. End of the checklist";
    });
    return element("div", { class: "ui-check-card" }, element("p", { class: "ui-check-head" }, element("strong", {}, how), ...(code || revision ? [element("span", {}, [code, revision].filter(Boolean).join(", "))] : [])),
      ...(condition ? [element("p", { class: "ui-check-when" }, element("strong", {}, "When: "), condition)] : []), lines, left);
  }

  protected rows(): undefined { return undefined; } // it is a list of words already
}

define("ui-strata", UiStrata);
define("ui-incident", UiIncident);
define("ui-checklist", UiChecklist);
declare global { interface HTMLElementTagNameMap { "ui-strata": UiStrata; "ui-incident": UiIncident; "ui-checklist": UiChecklist } }
