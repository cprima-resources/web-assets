// <ui-decision src="discount.dmn"> shows a DMN file: its decision tables as tables, other rules as text, and the picture of
// what needs what when the file has coordinates. Nothing is calculated, executed or sent.
//   choose       adds a button to open a file of the visitor
//   decision="id"  shows only this decision, without the picture: for a slide
import { svg } from "./charts.js";
import { arrow, bare, below, inside, label, line, type Part, Picture, placeOf, type Place, pointsOf, readXml, type Scene, type Way, words } from "./diagram.js";
import { FileView, remarks } from "./process-diagram.js";
import { define, element, slug } from "./util.js";

const POLICIES: Record<string, string> = {
  UNIQUE: "Exactly one rule fits.", FIRST: "The first rule that fits counts, from the top.", ANY: "Several rules may fit, and all of them say the same.",
  PRIORITY: "Several rules may fit; the result that is most important counts.", COLLECT: "All rules that fit count.",
  "RULE ORDER": "All rules that fit count, in the order of the table.", "OUTPUT ORDER": "All rules that fit count, the most important result first.",
};
const TOGETHER: Record<string, string> = { SUM: "Their results are added up.", MIN: "The smallest result counts.", MAX: "The largest result counts.", COUNT: "The number of results counts." };
const KINDS: Record<string, string> = { decision: "decision", inputData: "input", businessKnowledgeModel: "rule to use again", knowledgeSource: "source of knowledge", decisionService: "decision service", textAnnotation: "note" };
const WAYS: Record<string, [words: string, kind: string]> = { informationRequirement: ["needs", "flow"], knowledgeRequirement: ["uses", "message"], authorityRequirement: ["rests on", "note"], association: ["belongs to", "note"] };

const nameOf = (one: Element): string => one.localName === "textAnnotation" ? words(one, "text") : one.getAttribute("name") ?? one.getAttribute("label") ?? "";
const code = (text: string): HTMLElement => element("code", {}, text);
const entry = (one: Element): HTMLElement | string => { const text = words(one, "text"); return text === "" || text === "-" ? "any" : code(text); };

function decisionTable(one: Element, name: string, notes: string[]): HTMLElement[] {
  const [inputs, outputs, notesOf, rules] = [inside(one, "input"), inside(one, "output"), inside(one, "annotation"), inside(one, "rule")];
  const policy = one.getAttribute("hitPolicy") ?? "UNIQUE";
  const together = one.getAttribute("aggregation");
  const more = Math.max(notesOf.length, ...rules.map((rule) => inside(rule, "annotationEntry").length));
  const type = (text: string | null): HTMLElement[] => text ? [element("small", {}, ` ${bare(text)}`)] : [];
  const head = (title: string, kind: string, ...below_: (Node | string)[]): HTMLElement => element("th", { scope: "col", "data-kind": kind }, title, ...below_);
  const allowed = (values: Element | undefined): HTMLElement[] => { const text = values && words(values, "text"); return text ? [element("small", { class: "ui-allowed" }, code(text))] : []; };
  const columns = [head("Rule", "number"),
    ...inputs.map((input) => { const [expression] = inside(input, "inputExpression"); const text = expression ? words(expression, "text") : ""; const title = input.getAttribute("label") || text || "Without a name"; return head(title, "input", ...type(expression?.getAttribute("typeRef") ?? null), ...(text && text !== title ? [element("small", { class: "ui-allowed" }, code(text))] : []), ...allowed(inside(input, "inputValues")[0])); }),
    ...outputs.map((output) => head(output.getAttribute("label") || output.getAttribute("name") || name, "output", ...type(output.getAttribute("typeRef")), ...allowed(inside(output, "outputValues")[0]))),
    ...Array.from({ length: more }, (_, at) => head(notesOf[at]?.getAttribute("name") ?? "Note", "note"))];
  const rows = rules.map((rule, at) => {
    const [given, results, remark] = [inside(rule, "inputEntry"), inside(rule, "outputEntry"), inside(rule, "annotationEntry")];
    if (given.length !== inputs.length || results.length !== outputs.length) notes.push(`Rule ${at + 1} of "${name}" has ${given.length} conditions and ${results.length} results, and the table has ${inputs.length} and ${outputs.length}.`);
    return element("tr", {}, element("th", { scope: "row" }, String(at + 1)),
      ...inputs.map((_, which) => element("td", { "data-kind": "input" }, given[which] ? entry(given[which]) : "missing")),
      ...outputs.map((_, which) => element("td", { "data-kind": "output" }, results[which] ? (words(results[which], "text") ? code(words(results[which], "text")) : "nothing") : "missing")),
      ...Array.from({ length: more }, (_, which) => element("td", { "data-kind": "note" }, remark[which] ? words(remark[which], "text") : "")));
  });
  const groups = element("tr", {}, element("td", {}), ...(inputs.length ? [element("th", { scope: "colgroup", colspan: String(inputs.length) }, "When")] : []), ...(outputs.length ? [element("th", { scope: "colgroup", colspan: String(outputs.length), "data-kind": "output" }, "Then")] : []), ...(more ? [element("td", { colspan: String(more) })] : []));
  const standard = outputs.flatMap((output) => inside(output, "defaultOutputEntry").map((other) => words(other, "text"))).filter(Boolean);
  return [element("p", { class: "ui-policy" }, element("strong", {}, `${POLICIES[policy] ?? `The file names a way to choose that is not known here: ${policy}.`}${together ? ` ${TOGETHER[together] ?? together}` : ""}`), " ", element("small", {}, `${policy}${together ? `, ${together}` : ""}`),
    ...(standard.length ? [` If none fits: `, code(standard.join(", ")), "."] : [])),
  element("div", { class: "ui-table", tabindex: "0", role: "region", "aria-label": `Table ${name}` }, element("table", { class: "ui-decision-table" }, element("thead", {}, groups, element("tr", {}, ...columns)), element("tbody", {}, ...rows)))];
}

/** A rule of any kind. What has no form here is named, and its text shown. */
function expression(one: Element, name: string, notes: string[]): HTMLElement[] {
  const inner = (parent: Element): Element | undefined => [...parent.children].find(({ localName }) => !["variable", "description", "extensionElements", "formalParameter", "parameter"].includes(localName));
  const rest = (parent: Element): HTMLElement[] => { const found = inner(parent); return found ? expression(found, name, notes) : [element("p", {}, "There is no rule in it.")]; };
  switch (one.localName) {
    case "decisionTable": return decisionTable(one, name, notes);
    case "literalExpression": { const text = inside(one, "text")[0]?.textContent ?? ""; return [element("pre", { class: "ui-rule", tabindex: "0", role: "region", "aria-label": `Rule ${name}` }, code(text.trim() || "nothing"))]; }
    case "context": return [element("dl", { class: "ui-context" }, ...inside(one, "contextEntry").map((item) => element("div", {}, element("dt", {}, inside(item, "variable")[0]?.getAttribute("name") ?? "Result"), element("dd", {}, ...rest(item)))))];
    case "list": return [element("ol", {}, ...[...one.children].map((item) => element("li", {}, ...expression(item, name, notes))))];
    case "relation": return [element("div", { class: "ui-table", tabindex: "0", role: "region", "aria-label": `Table ${name}` }, element("table", {}, element("thead", {}, element("tr", {}, ...inside(one, "column").map((column) => element("th", { scope: "col" }, column.getAttribute("name") ?? "")))), element("tbody", {}, ...inside(one, "row").map((row) => element("tr", {}, ...[...row.children].map((cell) => element("td", {}, ...expression(cell, name, notes))))))))];
    case "encapsulatedLogic": case "functionDefinition": return [element("p", {}, "Given: ", ...inside(one, "formalParameter").flatMap((given, at) => [...(at ? [", "] : []), code(given.getAttribute("name") ?? "")]), "."), ...rest(one)];
    case "invocation": return [element("p", {}, "It uses ", ...inside(one, "literalExpression").map((used) => code(words(used, "text"))), " with:"), element("dl", { class: "ui-context" }, ...inside(one, "binding").map((item) => element("div", {}, element("dt", {}, inside(item, "parameter")[0]?.getAttribute("name") ?? ""), element("dd", {}, ...rest(item)))))];
    default: notes.push(`"${name}" has a rule of the kind "${one.localName}", which has no form here; its text is shown.`); return [element("pre", { class: "ui-rule" }, code(one.textContent!.replace(/\s+/g, " ").trim()))];
  }
}

function drawn(one: Element | undefined, place: Place): (Element | string)[] {
  const { x, y, width, height } = place;
  const text = label(one ? nameOf(one) : "?", { x: x + 8, y: y + 4, width: width - 16, height: height - 8 });
  const path = (d: string, name = "ui-shape"): SVGElement => svg("path", { class: name, d });
  switch (one?.localName) {
    case "decision": return [path(`M${x} ${y}h${width}v${height}h${-width}Z`), text];
    case "inputData": return [svg("rect", { class: "ui-shape", x, y, width, height, rx: height / 2 }), text];
    case "businessKnowledgeModel": return [path(`M${x + 14} ${y}H${x + width}V${y + height - 14}L${x + width - 14} ${y + height}H${x}V${y + 14}Z`), text];
    case "knowledgeSource": return [path(`M${x} ${y}h${width}v${height - 8}q${-width / 4} ${-12} ${-width / 2} 0t${-width / 2} 0Z`), text];
    case "decisionService": return [svg("rect", { class: "ui-shape ui-shape-strong", x, y, width, height, rx: 16 }), label(nameOf(one), { x: x + 12, y: y + 8, width: width - 24, height: 32 }, { from: "top" })];
    case "textAnnotation": return [path(`M${x + 12} ${y}H${x}V${y + height}h12`, "ui-shape-line"), label(nameOf(one), { x: x + 6, y: y + 2, width: width - 8, height: height - 4 }, { align: "start" })];
    default: return [path(`M${x} ${y}h${width}v${height}h${-width}Z`, "ui-shape ui-shape-dotted"), text];
  }
}

export interface DecisionReading { title: string; scene?: Scene; notes: string[]; inFile: number; drawn: number; tables: number; rules: number; unknown: number }

export class UiDecision extends FileView {
  protected readonly endings = ".dmn,.xml";
  #picture?: Picture | undefined;
  reading?: DecisionReading;

  protected draw(text: string, file: string): HTMLElement[] {
    const root = readXml(text, "definitions", "DMN");
    const things = [...root.children].filter(({ localName }) => KINDS[localName]);
    const byId = new Map(things.map((one) => [one.getAttribute("id") ?? "", one]));
    const title = root.getAttribute("name") || "Decision";
    const notes: string[] = [];
    const only = this.getAttribute("decision");
    const logic = things.filter(({ localName }) => localName === "decision" || localName === "businessKnowledgeModel");
    if (only !== null && !logic.some((one) => one.getAttribute("id") === only)) throw new Error(`There is no decision "${only}" in ${file}`);
    if (!things.length) throw new Error(`There is no decision in ${file}`);

    const needs = (one: Element): { kind: string; id: string }[] => inside(one, "informationRequirement", "knowledgeRequirement", "authorityRequirement").flatMap((need) => [...need.children].filter(({ localName }) => localName.startsWith("required")).map((other) => ({ kind: need.localName, id: bare(other.getAttribute("href")) })));
    const called = (id: string): string => { const one = byId.get(id); return one ? nameOf(one) || KINDS[one.localName]! : `something that is not in the file (${id})`; };
    const anchor = (one: Element): string => `${this.id || "decision"}-${slug(one.getAttribute("id") ?? nameOf(one))}`;
    const go = (id: string): void => { const target = this.querySelector<HTMLElement>(`#${CSS.escape(anchor(byId.get(id)!))}`); target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: "start" }); };

    const sections = logic.filter((one) => only === null || one.getAttribute("id") === only).map((one) => {
      const name = nameOf(one) || "Without a name";
      const rule = [...one.children].find(({ localName }) => ["decisionTable", "literalExpression", "context", "list", "relation", "invocation", "encapsulatedLogic", "functionDefinition", "conditional", "filter", "for", "every", "some"].includes(localName));
      const needed = needs(one);
      return element("div", { class: "ui-rules", id: anchor(one), tabindex: "-1" }, element("h4", {}, name, ...(one.localName === "decision" ? [] : [element("small", {}, ` ${KINDS[one.localName]}`)])),
        ...[words(one, "question"), words(one, "description")].filter(Boolean).map((text_) => element("p", {}, text_)),
        ...(needed.length && only === null ? [element("p", { class: "ui-needs" }, "Needs: ", ...needed.flatMap(({ id }, at) => {
          const target = byId.get(id);
          const link = target && logic.includes(target) ? element("button", { type: "button", class: "ui-link" }, called(id)) : called(id);
          if (typeof link !== "string") link.addEventListener("click", () => go(id));
          return [...(at ? [", "] : []), link];
        }), ".")] : []),
        ...(rule ? expression(rule, name, notes) : [element("p", {}, "The file has no rule for it.")]));
    });

    const scene = this.#scene(root, byId, title, notes);
    const shapes = below(root, "DMNShape", "DMNEdge").length;
    this.reading = { title, ...(scene ? { scene } : {}), notes, inFile: shapes, drawn: (scene?.parts.length ?? 0) + (scene?.ways.length ?? 0), tables: this.#count(root, "decisionTable"), rules: this.#count(root, "rule"), unknown: scene?.parts.filter(({ about }) => about.length).length ?? 0 };
    if (only !== null) return [element("div", { class: "ui-view" }, ...sections, ...remarks(notes))];
    this.#picture = scene && new Picture(scene, (id) => { const one = byId.get(id); if (one && logic.includes(one)) go(id); });
    if (this.#picture?.missed.length) this.dataset.missed = String(this.#picture.missed.length); else delete this.dataset.missed;
    if (!logic.length) notes.push("There is no decision in it, only what decisions would need.");
    if (!scene) notes.unshift(`${file} has no coordinates, so there is no picture of what needs what. It stands in the list.`);
    const types = new Map(inside(root, "itemDefinition").map((one) => [one.getAttribute("name") ?? "", one]));
    const typed = (one: Element): string => {
      const type = bare(inside(one, "variable")[0]?.getAttribute("typeRef") ?? null);
      const known = types.get(type);
      if (!known) return type;
      const values = inside(known, "allowedValues")[0];
      return [type, known.getAttribute("isCollection") === "true" && "a list of", words(known, "typeRef") && `(${bare(words(known, "typeRef"))})`, values && words(values, "text")].filter(Boolean).join(" ");
    };
    const list = element("details", { class: "ui-diagram-list", ...(scene ? {} : { open: "" }) }, element("summary", {}, "Everything as a list"),
      element("div", { class: "ui-table", tabindex: "0", role: "region", "aria-label": "Everything as a list" }, element("table", {}, element("caption", {}, title), element("thead", {}, element("tr", {}, ...["What", "Name", "Values", "Needs"].map((one) => element("th", { scope: "col" }, one)))),
        element("tbody", {}, ...things.map((one) => element("tr", {}, element("td", {}, KINDS[one.localName]!), element("th", { scope: "row" }, nameOf(one)), element("td", {}, typed(one)), element("td", {}, needs(one).map(({ id }) => called(id)).join(", "))))))));
    return [element("div", { class: "ui-view", role: "region", "aria-label": title }, element("h3", {}, title), ...(words(root, "description") ? [element("p", {}, words(root, "description"))] : []), ...(this.#picture ? [this.#picture.element] : []), ...remarks(notes), list, ...sections)];
  }
  #count(root: Element, name: string): number { return below(root, name).length; }

  #scene(root: Element, byId: Map<string, Element>, title: string, notes: string[]): Scene | undefined {
    const all = new Map(below(root, "informationRequirement", "knowledgeRequirement", "authorityRequirement", "association").map((one) => [one.getAttribute("id") ?? "", one]));
    const unknown = new Set<string>();
    const parts = below(root, "DMNShape").flatMap((shape, at): Part[] => {
      const id = bare(shape.getAttribute("dmnElementRef"));
      const one = byId.get(id);
      const place = placeOf(shape);
      if (!place) { notes.push(`"${one ? nameOf(one) : id}" has no place, and is not drawn.`); return []; }
      if (!one) unknown.add(id || "without a name");
      return [{ id: id || `shape-${at}`, name: one ? nameOf(one) : id, type: one ? KINDS[one.localName]! : "something the file does not explain", place, outline: "box", draw: drawn(one, place), about: one ? [] : ["This has no drawing of its own here."], holder: one?.localName === "decisionService" }];
    });
    const ways = below(root, "DMNEdge").flatMap((edge, at): Way[] => {
      const id = bare(edge.getAttribute("dmnElementRef"));
      const one = all.get(id);
      const points = pointsOf(edge);
      if (points.length < 2) { notes.push(`A line has fewer than two points, and is not drawn.`); return []; }
      const [type, kind] = WAYS[one?.localName ?? ""] ?? ["a line the file does not explain", "note"];
      const required = one && [...one.children].find(({ localName }) => localName.startsWith("required"));
      const from = one?.localName === "association" ? bare(inside(one, "sourceRef")[0]?.getAttribute("href") ?? null) : bare(required?.getAttribute("href") ?? null);
      const to = one?.localName === "association" ? bare(inside(one, "targetRef")[0]?.getAttribute("href") ?? null) : one?.parentElement?.getAttribute("id") ?? "";
      const end = points.at(-1)!;
      const draw = [line(points, kind), ...(one?.localName === "authorityRequirement" ? [svg("circle", { class: "ui-arrow-full", cx: end[0], cy: end[1], r: 4 })] : one?.localName === "association" ? [] : arrow(points, one?.localName === "knowledgeRequirement" ? "open" : "full"))];
      return [{ id: id || `line-${at}`, name: "", type, points, from, to, draw, flow: one?.localName !== "association" }];
    });
    if (unknown.size) notes.push(`The picture shows something that the file does not explain: ${[...unknown].join(", ")}. It is a labelled box.`);
    return parts.length ? { title, parts, ways } : undefined;
  }
  protected override drawn(): void { this.#picture?.begin(); }
}

define("ui-decision", UiDecision);
declare global { interface HTMLElementTagNameMap { "ui-decision": UiDecision } }
