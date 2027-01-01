// <ui-process-diagram src="order.bpmn"> draws a BPMN 2.0 file at the coordinates that are in it. Nothing is executed or sent.
//   choose       adds a button to open a file of the visitor; it stays in the browser
//   data-steps   on slides: walks along the flow, part by part
//   element.show(text, name) draws the text of a file
import { svg, table } from "./charts.js";
import { arrow, bare, below, inside, label, labelOf, line, type Outline, type Part, Picture, placeOf, type Place, type Point, pointsOf, readXml, type Scene, type Way, words } from "./diagram.js";
import { type SlidePart } from "./slide-parts.js";
import { define, element } from "./util.js";

// ------------------------------------------------ the signs, drawn in a square of 16
const SIGNS: Record<string, string> = {
  user: "M8 2a3 3 0 1 0 .01 0ZM2.5 14c0-3.500 2-5 5.500-5s5.500 1.500 5.500 5Z",
  service: "M8 5a3 3 0 1 0 .01 0ZM8 1v2.500M8 12.500v2.500M1 8h2.500M12.500 8h2.500M3 3l1.800 1.800M11.200 11.200l1.800 1.800M13 3l-1.800 1.800M4.800 11.200l-1.800 1.800",
  script: "M4 2h9c-3 4 2 8-1 12h-9c3-4-2-8 1-12ZM5.500 5.500h5M5.500 8h5M6 10.500h5",
  manual: "M2 8l4-4h3l-1.500 2h6v2h-5M13 8v2h-5M12.500 10v2h-5M12 12v1.500h-6l-4-2.500Z",
  businessRule: "M2 3h12v10h-12ZM2 6h12M2 9.500h12M6 6v7",
  message: "M2 4h12v9h-12ZM2 4l6 5l6-5",
  timer: "M8 1.500a6.500 6.500 0 1 0 .01 0ZM8 4v4l3 2",
  error: "M3 13l3-9l4 5l3-7l-3 9l-4-5Z",
  signal: "M8 2l6 11h-12Z",
  terminate: "M8 3a5 5 0 1 0 .01 0Z",
  conditional: "M3 2h10v12h-10ZM5 5h6M5 8h6M5 11h6",
  escalation: "M8 2l4.500 11l-4.500-4.500l-4.500 4.500Z",
  link: "M2 6h7v-3l5 5l-5 5v-3h-7Z",
  compensate: "M8 3v10l-6-5ZM14 3v10l-6-5Z",
  cancel: "M3 5l2-2l3 3l3-3l2 2l-3 3l3 3l-2 2l-3-3l-3 3l-2-2l3-3Z",
  multiple: "M8 2l6 4.500l-2.300 7h-7.400l-2.300-7Z",
  parallelMultiple: "M6.500 2h3v4.500h4.500v3h-4.500v4.500h-3v-4.500h-4.500v-3h4.500Z",
};
const sign = (name: string, x: number, y: number, size: number, full = false): SVGElement =>
  svg("path", { class: `ui-sign ui-sign-${name}${full ? " ui-sign-full" : ""}`, d: SIGNS[name]!, transform: `translate(${x} ${y}) scale(${size / 16})` });

const TASKS: Record<string, [words: string, sign?: string, full?: boolean]> = {
  task: ["task"], userTask: ["task for a person", "user"], serviceTask: ["task for a service", "service"], scriptTask: ["script", "script"], manualTask: ["task by hand", "manual"],
  businessRuleTask: ["task with rules", "businessRule"], sendTask: ["sends a message", "message", true], receiveTask: ["waits for a message", "message"], callActivity: ["calls another process"],
  subProcess: ["process inside", undefined], transaction: ["transaction"], adHocSubProcess: ["process inside without an order"],
};
const EVENTS: Record<string, string> = { startEvent: "start", endEvent: "end", intermediateCatchEvent: "waits", intermediateThrowEvent: "sends", boundaryEvent: "event at the edge" };
const GATEWAYS: Record<string, string> = {
  exclusiveGateway: "one way of several", parallelGateway: "all ways at once", inclusiveGateway: "one or more ways", eventBasedGateway: "the way of the first event", complexGateway: "a rule of its own",
};
const WAYS: Record<string, [words: string, kind: string]> = {
  sequenceFlow: ["flow", "flow"], messageFlow: ["message", "message"], association: ["belongs to", "note"], dataInputAssociation: ["data in", "note"], dataOutputAssociation: ["data out", "note"],
};
const DRAWN = new Set([...Object.keys(TASKS), ...Object.keys(EVENTS), ...Object.keys(GATEWAYS), "participant", "lane", "group", "textAnnotation", "dataObjectReference", "dataObject", "dataStoreReference", "dataInput", "dataOutput"]);

const box = ({ x, y, width, height }: Place, rx: number, name: string): SVGElement => svg("rect", { class: name, x, y, width, height, rx });
const ring = ({ x, y, width, height }: Place, less: number, name: string): SVGElement => svg("ellipse", { class: name, cx: x + width / 2, cy: y + height / 2, rx: Math.max(1, width / 2 - less), ry: Math.max(1, height / 2 - less) });
/** The name below a small shape, or where the file wants it. */
const under = (name: string, { x, y, width, height }: Place, at?: Place): SVGElement[] => {
  if (!name) return [];
  const room = Math.max(at?.width ?? 0, 96);
  const middle = at ? at.x + at.width / 2 : x + width / 2;
  const text = label(name, { x: middle - room / 2, y: at?.y ?? y + height + 4, width: room, height: 80 }, { from: "top" });
  text.classList.add("ui-beside");
  return [text];
};

function activity(one: Element, shape: Element, place: Place): Pick<Part, "draw" | "about" | "holder" | "type"> {
  const [type, picture, full] = TASKS[one.localName]!;
  const inner = /subProcess|transaction/i.test(one.localName);
  const open = inner && shape.getAttribute("isExpanded") === "true";
  const event = one.getAttribute("triggeredByEvent") === "true";
  const draw: SVGElement[] = [box(place, 8, `ui-shape${one.localName === "callActivity" ? " ui-shape-strong" : ""}${event ? " ui-shape-dotted" : ""}`)];
  if (one.localName === "transaction") draw.push(box({ x: place.x + 3, y: place.y + 3, width: place.width - 6, height: place.height - 6 }, 6, "ui-shape-line"));
  if (picture) draw.push(sign(picture, place.x + 5, place.y + 5, 16, full));
  const marks: SVGElement[] = [];
  const about: string[] = [];
  const mark = (d: string, text: string): void => { marks.push(svg("path", { class: "ui-sign", d })); about.push(text); };
  if (inner && !open) mark("M1 1h12v12h-12ZM7 3.500v7M3.500 7h7", "What is inside is not shown here.");
  if (inside(one, "standardLoopCharacteristics").length) mark("M4 12a5.500 5.500 0 1 1 5 .5M4 12v-4M4 12h-3.500", "It is repeated.");
  const [several] = inside(one, "multiInstanceLoopCharacteristics");
  if (several) { const row = several.getAttribute("isSequential") === "true"; mark(row ? "M2 3h10M2 7h10M2 11h10" : "M3 2v10M7 2v10M11 2v10", row ? "It is done several times, one after the other." : "It is done several times at once."); }
  if (one.getAttribute("isForCompensation") === "true") mark("M7 2v10l-6-5ZM13 2v10l-6-5Z", "It undoes something.");
  if (one.localName === "adHocSubProcess") mark("M1 8c2-5 4-4 6-1s4 4 6-1", "Its parts have no order.");
  const from = place.x + place.width / 2 - marks.length * 9 + 2;
  marks.forEach((one_, at) => { one_.setAttribute("transform", `translate(${from + at * 18} ${place.y + place.height - 18})`); draw.push(one_); });
  const name = one.getAttribute("name") ?? "";
  if (name) draw.push(open ? label(name, { x: place.x + 10, y: place.y + 6, width: place.width - 20, height: 32 }, { align: "start", from: "top" })
    : label(name, { x: place.x + 6, y: place.y + (picture ? 16 : 4), width: place.width - 12, height: place.height - (picture ? 20 : 8) - (marks.length ? 16 : 0) }));
  if (event) about.push("It begins with an event.");
  return { draw, about, holder: open, type };
}

function happening(one: Element, place: Place, at?: Place): Pick<Part, "draw" | "about" | "type"> {
  const sorts = [...one.children].filter(({ localName }) => localName.endsWith("EventDefinition")).map(({ localName }) => localName.replace("EventDefinition", ""));
  // What is defined elsewhere in the file counts as well.
  const known = new Map([...one.ownerDocument.documentElement.children].map((other) => [other.getAttribute("id"), other.localName.replace("EventDefinition", "")]));
  sorts.push(...inside(one, "eventDefinitionRef").flatMap((other) => known.get(bare(other.textContent)) ?? []));
  const kind = one.localName;
  const quiet = one.getAttribute("cancelActivity") === "false" || one.getAttribute("isInterrupting") === "false";
  const throws = kind === "endEvent" || kind === "intermediateThrowEvent";
  const sort = sorts.length > 1 ? (one.getAttribute("parallelMultiple") === "true" ? "parallelMultiple" : "multiple") : sorts[0];
  const draw: SVGElement[] = [ring(place, 0, `ui-shape${kind === "endEvent" ? " ui-shape-strong" : ""}${quiet ? " ui-shape-dashed" : ""}`)];
  if (!/^(start|end)Event$/.test(kind)) draw.push(ring(place, 3, `ui-shape-line${quiet ? " ui-shape-dashed" : ""}`));
  const size = Math.min(place.width, place.height) * .5;
  if (sort && SIGNS[sort]) draw.push(sign(sort, place.x + (place.width - size) / 2, place.y + (place.height - size) / 2, size, throws));
  const about = [...(sort && !SIGNS[sort] ? [`Its kind "${sort}" has no sign here.`] : []), ...(quiet ? ["What it belongs to goes on."] : [])];
  draw.push(...under(one.getAttribute("name") ?? "", place, at));
  const what: Record<string, string> = { compensate: "undoing", parallelMultiple: "several at once", multiple: "one of several", timer: "time", link: "jump" };
  return { draw, about, type: `${EVENTS[kind]}${sort ? `, ${what[sort] ?? sort}` : ""}` };
}

function gateway(one: Element, shape: Element, place: Place, at?: Place): Pick<Part, "draw" | "about" | "type"> {
  const { x, y, width, height } = place;
  const [cx, cy, r] = [x + width / 2, y + height / 2, Math.min(width, height) * .2];
  const draw: SVGElement[] = [svg("path", { class: "ui-shape", d: `M${cx} ${y}L${x + width} ${cy}L${cx} ${y + height}L${x} ${cy}Z` })];
  const cross = `M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx + r} ${cy - r}L${cx - r} ${cy + r}`;
  const plus = `M${cx} ${cy - r * 1.3}V${cy + r * 1.3}M${cx - r * 1.3} ${cy}H${cx + r * 1.3}`;
  const circle = (size: number): string => `M${cx} ${cy - size}a${size} ${size} 0 1 0 .01 0Z`;
  const d = { exclusiveGateway: shape.getAttribute("isMarkerVisible") === "false" ? "" : cross, parallelGateway: plus, inclusiveGateway: circle(r * 1.2), complexGateway: cross + plus,
    eventBasedGateway: `${circle(r * 1.7)}${circle(r * 1.35)}M${cx} ${cy - r * .9}l${r * .86} ${r * .62}l${-r * .33} ${r}h${-r * 1.06}l${-r * .33} ${-r}Z` }[one.localName] ?? "";
  if (d) draw.push(svg("path", { class: one.localName === "eventBasedGateway" ? "ui-sign" : "ui-sign ui-sign-thick", d }));
  return { draw: [...draw, ...under(one.getAttribute("name") ?? "", place, at)], about: [], type: GATEWAYS[one.localName]! };
}

/** Pools and lanes: a frame with its name at the side, or above. */
function lane(one: Element, shape: Element, place: Place, black: boolean): Pick<Part, "draw" | "about" | "type" | "holder"> {
  const flat = shape.getAttribute("isHorizontal") !== "false";
  const name = one.getAttribute("name") ?? "";
  const draw: SVGElement[] = [box(place, 0, one.localName === "lane" ? "ui-shape-line ui-lane" : "ui-shape ui-pool")];
  const { x, y, width, height } = place;
  if (black) draw.push(label(name, place));
  else if (flat) {
    draw.push(svg("path", { class: "ui-shape-line", d: `M${x + 30} ${y}v${height}` }));
    const turned = label(name, { x: -height / 2 + 4, y: -15, width: height - 8, height: 32 });
    turned.setAttribute("transform", `translate(${x + 15} ${y + height / 2}) rotate(-90)`);
    draw.push(turned);
  } else draw.push(svg("path", { class: "ui-shape-line", d: `M${x} ${y + 30}h${width}` }), label(name, { x: x + 4, y, width: width - 8, height: 30 }));
  return { draw, about: black ? ["What is inside is not shown."] : [], type: one.localName === "lane" ? "lane" : "pool", holder: !black };
}

function paper(one: Element, place: Place, at?: Place): Pick<Part, "draw" | "about" | "type" | "holder"> {
  const { x, y, width, height } = place;
  const name = one.getAttribute("name") ?? "";
  if (one.localName === "textAnnotation") return { draw: [svg("path", { class: "ui-shape-line", d: `M${x + 12} ${y}H${x}V${y + height}h12` }), label(words(one, "text"), { x: x + 6, y: y + 2, width: width - 8, height: height - 4 }, { align: "start" })], about: [], type: "note" };
  if (one.localName === "group") {
    const value = below(one.ownerDocument.documentElement, "categoryValue").find((other) => other.getAttribute("id") === bare(one.getAttribute("categoryValueRef")))?.getAttribute("value") ?? "";
    return { draw: [box(place, 8, "ui-shape-line ui-shape-mixed"), ...(value ? [label(value, { x: x + 8, y: y + 4, width: width - 16, height: 32 }, { from: "top" })] : [])], about: [], type: "group", holder: true };
  }
  if (one.localName === "dataStoreReference") {
    const r = height * .14;
    return { draw: [svg("path", { class: "ui-shape", d: `M${x} ${y + r}a${width / 2} ${r} 0 0 1 ${width} 0v${height - 2 * r}a${width / 2} ${r} 0 0 1 ${-width} 0ZM${x} ${y + r}a${width / 2} ${r} 0 0 0 ${width} 0` }), ...under(name, place, at)], about: [], type: "data store" };
  }
  const fold = Math.min(width, height) * .3;
  const draw: SVGElement[] = [svg("path", { class: "ui-shape", d: `M${x} ${y}h${width - fold}l${fold} ${fold}v${height - fold}h${-width}ZM${x + width - fold} ${y}v${fold}h${fold}` })];
  const source = below(one.ownerDocument.documentElement, "dataObject").find((other) => other.getAttribute("id") === bare(one.getAttribute("dataObjectRef")));
  const many = (source ?? one).getAttribute("isCollection") === "true";
  if (many) draw.push(svg("path", { class: "ui-sign", d: `M${x + width / 2 - 4} ${y + height - 12}v9M${x + width / 2} ${y + height - 12}v9M${x + width / 2 + 4} ${y + height - 12}v9` }));
  if (/^data(In|Out)put$/.test(one.localName)) draw.push(sign("link", x + 4, y + 4, 12, one.localName === "dataOutput"));
  const state = inside(one, "dataState")[0]?.getAttribute("name");
  return { draw: [...draw, ...under(state ? `${name} [${state}]` : name, place, at)], about: many ? ["There are several of it."] : [], type: { dataInput: "data that comes in", dataOutput: "data that goes out" }[one.localName] ?? "data" };
}

// ------------------------------------------------ reading
export interface ProcessReading { title: string; planes: { name: string; scene: Scene }[]; notes: string[]; list: [kind: string, name: string, to: string][]; inFile: number; drawn: number; unknown: number }

export function readProcess(text: string, file = "the file"): ProcessReading {
  const root = readXml(text, "definitions", "BPMN");
  const byId = new Map<string, Element>();
  for (const one of root.getElementsByTagName("*")) { const id = one.getAttribute("id"); if (id && !/^BPMN(Shape|Edge|Plane|Diagram|Label)/.test(one.localName)) byId.set(id, one); }
  const diagrams = below(root, "BPMNDiagram");
  const notes: string[] = [];
  const unknown = new Map<string, number>();
  const placed = new Set<string>();
  const typeOf = (one: Element): string => TASKS[one.localName]?.[0] ?? EVENTS[one.localName] ?? GATEWAYS[one.localName] ?? WAYS[one.localName]?.[0] ?? { participant: "pool", lane: "lane", textAnnotation: "note", group: "group", dataStoreReference: "data store", dataObjectReference: "data" }[one.localName] ?? one.localName;

  const planes = diagrams.map((diagram, number) => {
    const parts: Part[] = [];
    const ways: Way[] = [];
    for (const shape of below(diagram, "BPMNShape")) {
      const id = bare(shape.getAttribute("bpmnElement"));
      const one = byId.get(id);
      const place = placeOf(shape);
      if (!place) { notes.push(`A shape for "${one?.getAttribute("name") ?? id}" has no place, and is not drawn.`); continue; }
      placed.add(id);
      const at = labelOf(shape);
      const kind = one?.localName ?? "";
      const outline: Outline = EVENTS[kind] ? "circle" : GATEWAYS[kind] ? "diamond" : "box";
      const name = one?.getAttribute("name") ?? "";
      const base = { id: id || `shape-${parts.length}`, name: kind === "textAnnotation" ? words(one!, "text") : name, place, outline };
      if (!one || !DRAWN.has(kind)) {
        const type = one ? kind : "something the file does not explain";
        unknown.set(type, (unknown.get(type) ?? 0) + 1);
        parts.push({ ...base, type, about: ["This kind has no drawing of its own here."], draw: [box(place, 0, "ui-shape ui-shape-dotted"), label(name || type, { x: place.x + 4, y: place.y + 4, width: place.width - 8, height: place.height - 8 })] });
        continue;
      }
      const more = TASKS[kind] ? activity(one, shape, place) : EVENTS[kind] ? happening(one, place, at) : GATEWAYS[kind] ? gateway(one, shape, place, at)
        : kind === "participant" || kind === "lane" ? lane(one, shape, place, kind === "participant" && !one.getAttribute("processRef")) : paper(one, place, at);
      const about = [...more.about, ...(words(one, "documentation") ? [words(one, "documentation")] : [])];
      parts.push({ ...base, ...more, about });
    }
    for (const edge of below(diagram, "BPMNEdge")) {
      const id = bare(edge.getAttribute("bpmnElement"));
      const one = byId.get(id);
      const points = pointsOf(edge);
      if (points.length < 2) { notes.push(`The line "${one?.getAttribute("name") || id}" has fewer than two points, and is not drawn.`); continue; }
      placed.add(id);
      const [type, kind] = WAYS[one?.localName ?? ""] ?? [one?.localName ?? "a line the file does not explain", "note"];
      if (!one || !WAYS[one.localName]) unknown.set(type, (unknown.get(type) ?? 0) + 1);
      let from = bare(one?.getAttribute("sourceRef") ?? null);
      let to = bare(one?.getAttribute("targetRef") ?? null);
      if (one?.localName === "dataInputAssociation") { from = bare(words(one, "sourceRef")); to = one.parentElement!.getAttribute("id") ?? ""; }
      if (one?.localName === "dataOutputAssociation") { to = bare(words(one, "targetRef")); from = one.parentElement!.getAttribute("id") ?? ""; }
      const draw: SVGElement[] = [line(points, kind)];
      const [[x, y], [u, v]] = [points[0]!, points[1]!] as [Point, Point];
      const far = Math.hypot(u - x, v - y) || 1;
      const [dx, dy] = [(u - x) / far, (v - y) / far];
      const source = byId.get(from);
      if (kind === "flow") {
        draw.push(...arrow(points, "full"));
        if (source?.getAttribute("default") === id) draw.push(svg("path", { class: "ui-line", d: `M${x + dx * 12 - dy * 5 - dx * 4} ${y + dy * 12 + dx * 5 - dy * 4}L${x + dx * 12 + dy * 5 + dx * 4} ${y + dy * 12 - dx * 5 + dy * 4}` }));
        else if (one && inside(one, "conditionExpression").length && source && TASKS[source.localName]) draw.push(svg("path", { class: "ui-shape", d: `M${x} ${y}L${x + dx * 7 - dy * 4} ${y + dy * 7 + dx * 4}L${x + dx * 14} ${y + dy * 14}L${x + dx * 7 + dy * 4} ${y + dy * 7 - dx * 4}Z` }));
      } else if (kind === "message") draw.push(svg("circle", { class: "ui-shape", cx: x, cy: y, r: 4 }), ...arrow(points, "open"));
      else if (one && (/^data/.test(one.localName) || /One|Both/.test(one.getAttribute("associationDirection") ?? ""))) draw.push(...arrow(points, "open"));
      ways.push({ id: id || `line-${ways.length}`, name: one?.getAttribute("name") ?? "", type: source?.getAttribute("default") === id ? "flow, when nothing else fits" : type, points, from, to, draw, flow: kind === "flow" || kind === "message", label: labelOf(edge) });
    }
    const plane = byId.get(bare(below(diagram, "BPMNPlane")[0]?.getAttribute("bpmnElement") ?? null));
    const name = diagram.getAttribute("name") || plane?.getAttribute("name") || `Picture ${number + 1}`;
    return { name, scene: { title: name, parts, ways } };
  }).filter(({ scene }) => scene.parts.length || scene.ways.length);

  const things = [...byId].filter(([one_id, { localName }]) => DRAWN.has(localName) && localName !== "dataObject" && !/^data(In|Out)put$/.test(localName) || WAYS[localName] || placed.has(one_id)).map(([, one]) => one);
  const without = things.filter((one) => !placed.has(one.getAttribute("id")!));
  if (!planes.length) notes.push(`${file} has no coordinates, so there is no picture. What is in it stands in the list.`);
  else if (without.length) notes.push(`${without.length} ${without.length === 1 ? "element has" : "elements have"} no place in the picture: ${without.slice(0, 5).map((one) => one.getAttribute("name") || typeOf(one)).join(", ")}${without.length > 5 ? ", …" : ""}. They stand in the list.`);
  if (unknown.size) notes.push(`Without a drawing of their own, shown as labelled boxes or plain lines: ${[...unknown].map(([type, count]) => `${type} (${count})`).join(", ")}.`);
  const called = (id: string): string => { const one = byId.get(id); return one ? one.getAttribute("name") || typeOf(one) : ""; };
  const flows = things.filter(({ localName }) => localName === "sequenceFlow" || localName === "messageFlow");
  const list = things.filter(({ localName }) => !WAYS[localName]).map((one): [string, string, string] => [typeOf(one), one.localName === "textAnnotation" ? words(one, "text") : one.getAttribute("name") ?? "", flows.filter((flow) => bare(flow.getAttribute("sourceRef")) === one.getAttribute("id")).map((flow) => called(bare(flow.getAttribute("targetRef"))) + (flow.getAttribute("name") ? ` (${flow.getAttribute("name")})` : "")).join(", ")]);
  const title = below(root, "collaboration")[0]?.getAttribute("name") || root.getAttribute("name") || below(root, "process").map((one) => one.getAttribute("name")).find(Boolean) || "Process";
  return { title, planes, notes, list, inFile: below(root, "BPMNShape", "BPMNEdge").length, drawn: planes.reduce((sum, { scene }) => sum + scene.parts.length + scene.ways.length, 0), unknown: [...unknown.values()].reduce((sum, one) => sum + one, 0) };
}

// ------------------------------------------------ the element
/** What both viewers share: loading, a file of the visitor, and saying what is wrong. */
export abstract class FileView extends HTMLElement {
  protected abstract readonly endings: string;
  protected abstract draw(text: string, name: string): HTMLElement[];
  #place = element("div", {});

  connectedCallback(): void {
    if (this.contains(this.#place)) return;
    if (this.hasAttribute("choose")) {
      const input = element("input", { type: "file", accept: this.endings });
      input.addEventListener("change", async () => { const [file] = input.files ?? []; if (file) this.show(await file.text(), file.name); });
      this.append(element("p", { class: "ui-diagram-choose" }, element("label", {}, "Open a file of yours ", input), " ", element("small", {}, "It stays in this browser.")));
    }
    this.append(this.#place);
    const src = this.getAttribute("src");
    if (src) void this.#load(src);
  }
  async #load(src: string): Promise<void> {
    try {
      const answer = await fetch(src);
      if (!answer.ok) throw new Error(`${src} was not found (${answer.status})`);
      this.show(await answer.text(), src.split("/").at(-1)!);
    } catch (error) { this.#fail(error); }
  }
  show(text: string, name = "The file"): void {
    try {
      this.#place.replaceChildren(...this.draw(text, name));
      this.dataset.state = "drawn";
      this.drawn();
    } catch (error) { this.#fail(error); return; }
    this.#said();
  }
  protected drawn(): void { /* a picture can be measured now */ }
  #fail(error: unknown): void {
    this.dataset.state = "wrong";
    this.#place.replaceChildren(element("p", { class: "ui-chart-wrong", role: "alert" }, element("strong", {}, "This cannot be shown. "), `${error instanceof Error ? error.message : String(error)}.`));
    this.#said();
  }
  #said(): void { for (const name of ["ui-view", "ui-chart"]) this.dispatchEvent(new CustomEvent(name, { bubbles: true })); }
}

export const remarks = (notes: string[]): HTMLElement[] => notes.length ? [element("ul", { class: "ui-diagram-notes" }, ...notes.map((note) => element("li", {}, note)))] : [];

export class UiProcessDiagram extends FileView implements SlidePart {
  protected readonly endings = ".bpmn,.xml";
  #picture?: Picture | undefined;
  #shown = 0;
  reading?: ProcessReading;

  protected draw(text: string, name: string): HTMLElement[] {
    const reading = this.reading = readProcess(text, name);
    const place = element("div", {});
    const show = (at: number): void => {
      const plane = reading.planes[at];
      this.#picture = plane && new Picture(plane.scene);
      if (this.#picture?.missed.length) this.dataset.missed = String(this.#picture.missed.length); else delete this.dataset.missed;
      place.replaceChildren(...(this.#picture ? [this.#picture.element] : []));
    };
    show(0);
    const choice = element("select", {}, ...reading.planes.map((plane, at) => element("option", { value: String(at) }, plane.name)));
    choice.addEventListener("change", () => { show(Number(choice.value)); this.drawn(); });
    const missed = this.#picture?.missed.length;
    const list = element("details", { class: "ui-diagram-list", ...(reading.planes.length ? {} : { open: "" }) }, element("summary", {}, "Everything as a list"), table(reading.title, ["What", "Name", "Leads to"], reading.list));
    return [element("div", { class: "ui-view", role: "region", "aria-label": reading.title }, element("h3", {}, reading.title),
      ...(reading.planes.length > 1 ? [element("p", {}, element("label", {}, "Picture ", choice))] : []), place,
      ...remarks([...reading.notes, ...(missed ? [`${missed} ${missed === 1 ? "line does" : "lines do"} not end at the edge of the shape the file names. They are drawn as the file says.`] : [])]), list)];
  }
  protected override drawn(): void { this.#picture?.begin(Boolean(this.closest(".reveal"))); }

  ready(): void { this.#picture?.begin(true); }
  steps(): number { return this.#picture?.order.length ?? 0; }
  get shown(): number { return this.#shown; }
  set shown(shown: number) { this.#shown = shown; this.#picture?.walkTo(shown); }
}

define("ui-process-diagram", UiProcessDiagram);
declare global { interface HTMLElementTagNameMap { "ui-process-diagram": UiProcessDiagram } }
