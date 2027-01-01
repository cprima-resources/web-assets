// A box for expressions in the display-filter style, and a table of what is left.
//   <ui-filter-box id="box" src="records.json" param="filter"></ui-filter-box>
//   <ui-filter-table for="box"></ui-filter-table>
//   <ui-filter-box compact>      only the field, the number and the message, for narrow places
// The data keeps the contract records/1: it says which fields exist, and holds the records. "param" is the name under which
// the expression stands in the address (?filter=...), so that a filter can be linked; without it the address stays as it is.
// The language is the package @cpmf/filter, served unchanged below packages/filter/; here is only its vocabulary, made from
// the description of the fields. An expression is never run as a program.
// The event "ui-filtered" carries { value, error, records }. While an expression is wrong, records are those of the last right one.
import { type FieldSpec, type PredicateFieldSpec, tryCompile } from "@cpmf/filter";
import { type DataRecord, type RecordField, type Records } from "./contracts.js";
import { define, element } from "./util.js";
import { View } from "./view.js";

const texts = (value: unknown): string[] => value === null || value === undefined ? [] : [value].flat().map(String);
const objects = (value: unknown): Record<string, string | number | null>[] => Array.isArray(value) ? value as Record<string, string | number | null>[] : [];
const OPERATORS: Record<RecordField["type"], string> = { text: "==  !=  ~  !~", list: "==  !=  ~  !~", number: "==  !=  >  <  >=  <=", objects: "[ … ]" };
const KINDS: Record<RecordField["type"], string> = { text: "text", list: "several texts", number: "number", objects: "several entries" };

/** The vocabulary of the package, made from the description of the fields. */
export function specOf(fields: RecordField[]): FieldSpec<DataRecord> {
  const plain = fields.filter(({ type }) => type !== "objects");
  const nested = fields.filter(({ type }) => type === "objects");
  const numbers = (all: { name: string; type: string }[]): Set<string> => new Set(all.filter(({ type }) => type === "number").map(({ name }) => name));
  return {
    fields: Object.fromEntries(plain.map(({ name }) => [name, (one: DataRecord) => texts(one[name])])),
    predicateFields: Object.fromEntries(nested.map(({ name, fields: inside = [] }): [string, PredicateFieldSpec<DataRecord>] => [name, {
      get: (one) => objects(one[name]).map((entry) => Object.fromEntries(Object.entries(entry).map(([key, value]) => [key, value === null ? "" : String(value)]))),
      subfields: new Set(inside.map((field) => field.name)), numeric: numbers(inside),
    }])),
    numeric: numbers(plain),
    anyText: (one) => [...plain.flatMap(({ name }) => texts(one[name])), ...nested.flatMap(({ name }) => objects(one[name]).flatMap((entry) => Object.values(entry).flatMap(texts)))].join("\n"),
  };
}

// On the way back, the filter and the page behind "#" may change in one step. A browser then does not report the change of the
// page, and a website that waits for it would go on showing the other page; so it is reported here.
let here = new URL(location.href);
let reported = false;
addEventListener("hashchange", () => { reported = true; });
addEventListener("popstate", () => {
  const before = here;
  here = new URL(location.href);
  reported = false;
  if (before.search !== here.search && before.hash !== here.hash) setTimeout(() => { if (!reported) dispatchEvent(new HashChangeEvent("hashchange", { oldURL: before.href, newURL: location.href })); });
});

/** What stands under this name in the address, and a way to change it without a new step in the history of the browser. */
export const addressed = (name: string): string | null => new URL(location.href).searchParams.get(name);
export function keepInAddress(name: string, text: string): void {
  if ((addressed(name) ?? "") === text) return;
  const address = new URL(location.href);
  if (text) address.searchParams.set(name, text); else address.searchParams.delete(name);
  history.replaceState(history.state, "", address);
  here = address;
}

let boxes = 0;

export class UiFilterBox extends View<"records"> {
  protected readonly contract = "records";
  #input?: HTMLInputElement;
  #error = "";
  #left: DataRecord[] = [];
  #again: () => void = () => {};

  /** The records that the last right expression leaves. */
  get records(): DataRecord[] { return this.#left; }
  get error(): string { return this.#error; }
  get value(): string { return this.#input?.value ?? this.getAttribute("value") ?? ""; }
  set value(text: string) {
    if (!this.#input) { this.setAttribute("value", text); return; }
    this.#input.value = text;
    this.#again();
  }
  override focus(): void { this.#input?.focus(); }

  #linked(): string | null {
    const name = this.getAttribute("param");
    return name ? addressed(name) : null;
  }
  #link(text: string): void {
    const name = this.getAttribute("param");
    if (name) keepInAddress(name, text);
  }
  #moved = (): void => { if (this.isConnected && (this.#linked() ?? "") !== this.value) this.value = this.#linked() ?? ""; };

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.getAttribute("param")) addEventListener("popstate", this.#moved);
  }
  disconnectedCallback(): void {
    removeEventListener("popstate", this.#moved);
    this.#link(""); // the page that comes next has nothing to do with this filter
  }

  protected draw({ title, fields, records, examples = [] }: Records): void {
    const spec = specOf(fields);
    const id = `ui-filter-${++boxes}`;
    const input = element("input", { id, type: "text", autocomplete: "off", autocapitalize: "none", spellcheck: "false", "aria-describedby": `${id}-error ${id}-count`, placeholder: this.hasAttribute("compact") ? "Filter" : examples[0]?.filter ?? "" });
    const clear = element("button", { type: "button", class: "ui-button" }, "Clear");
    const count = element("p", { id: `${id}-count`, role: "status", class: "ui-view-state" });
    const error = element("p", { id: `${id}-error`, class: "ui-filter-error", "aria-live": "polite" });
    let last = "";

    const buttons = examples.map(({ filter, text }) => {
      const made = element("button", { type: "button", class: "ui-filter-example", "aria-description": text }, element("code", {}, filter));
      made.addEventListener("click", () => { this.value = filter; input.focus(); });
      return made;
    });
    const about = element("p", { class: "ui-filter-about" });
    const run = (): void => {
      const text = input.value.trim();
      const { pred, error: wrong } = tryCompile(text, spec);
      this.#error = wrong;
      if (!wrong) { this.#left = pred ? records.filter((one) => pred(one, undefined)) : records; last = text; }
      input.setAttribute("aria-invalid", String(Boolean(wrong)));
      error.replaceChildren(...(wrong ? [element("strong", {}, "Not understood: "), `${wrong}.`] : []));
      error.hidden = !wrong;
      count.textContent = this.hasAttribute("compact") ? `${this.#left.length} of ${records.length}` : `${this.#left.length} of ${records.length} ${title.toLowerCase()}${wrong ? last ? `, still for: ${last}` : ", still without a filter" : ""}`;
      clear.disabled = !input.value;
      buttons.forEach((one, at) => one.setAttribute("aria-pressed", String(examples[at]!.filter === text)));
      about.textContent = examples.find(({ filter }) => filter === text)?.text ?? "Choose an example, or type.";
      this.#link(text);
      this.dispatchEvent(new CustomEvent("ui-filtered", { bubbles: true, detail: { value: text, error: wrong, records: this.#left } }));
    };
    const insert = (name: string): void => {
      const [from, to] = [input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length];
      const gap = from && !/[\s([]$/.test(input.value.slice(0, from)) ? " " : "";
      input.setRangeText(`${gap}${name}`, from, to, "end");
      input.focus();
      run();
    };
    input.addEventListener("input", run);
    input.addEventListener("keydown", (event) => { if (event.key === "Escape" && input.value) { event.preventDefault(); event.stopPropagation(); this.value = ""; } });
    clear.addEventListener("click", () => { this.value = ""; input.focus(); });

    const row = (name: string, whole: string, type: RecordField["type"], label: string): HTMLElement => {
      const pick = element("button", { type: "button", class: "ui-link", "aria-label": `Put ${whole} into the filter` }, element("code", {}, name));
      pick.addEventListener("click", () => insert(type === "objects" ? `${name}[` : name));
      return element("tr", {}, element("th", { scope: "row" }, pick), element("td", {}, label), element("td", {}, KINDS[type]), element("td", {}, element("code", {}, OPERATORS[type])));
    };
    const head = element("tr", {}, ...["Field", "What it is", "Kind", "Operators"].map((words) => element("th", { scope: "col" }, words)));
    const table = element("table", {}, element("thead", {}, head), element("tbody", {}, ...fields.flatMap(({ name, type, label, fields: inside = [] }) =>
      [row(name, name, type, label), ...inside.map((one) => { const made = row(one.name, `${one.name} of ${name}`, one.type, `${one.label}, inside ${name}[ … ]`); made.className = "ui-filter-inside"; return made; })])));
    const sign = (name: string): HTMLElement => element("code", {}, name);
    const help = element("details", { class: "ui-filter-fields" }, element("summary", {}, `Fields: ${fields.map(({ name }) => name).join(", ")}`),
      element("div", { class: "ui-table", tabindex: "0", role: "region", "aria-label": "Fields and operators" }, table),
      element("p", {}, sign("~"), " means “contains”. Join with ", sign("and"), ", ", sign("or"), ", ", sign("not"), " and ( ). A field alone asks whether there is a value; any other word is looked for everywhere. Put a value with spaces into quotes. Capital letters do not matter."));

    this.#input = input;
    this.#again = run;
    input.value = this.#linked() ?? this.getAttribute("value") ?? "";
    this.replaceChildren(element("section", { class: "ui-view ui-filter", "aria-label": `Filter for ${title.toLowerCase()}` },
      element("label", { for: id }, "Filter"), element("div", { class: "ui-filter-line" }, input, clear), error, count,
      ...(this.hasAttribute("compact") ? [] : [...(buttons.length ? [element("div", { class: "ui-filter-examples", role: "group", "aria-label": "Examples" }, ...buttons), about] : []), help])));
    run();
  }
}

/** The records of the box it names, one line each; the columns are the fields. */
export class UiFilterTable extends HTMLElement {
  #lines = new Map<DataRecord, HTMLElement>();
  #shown?: Records;
  #box: UiFilterBox | null = null;
  #draw = (): void => {
    const box = this.#box;
    const data = box?.data;
    if (!box || !data) { this.replaceChildren(); this.#shown = undefined; return; }
    if (this.#shown !== data) {
      this.#shown = data;
      this.#lines = new Map(data.records.map((one) => [one, element("tr", {}, ...data.fields.map((field, at) => this.#cell(field, one[field.name], !at)))]));
      const head = element("tr", {}, ...data.fields.map(({ label, type }) => element("th", { scope: "col", ...(type === "number" ? { class: "ui-number" } : {}) }, label)));
      this.replaceChildren(element("div", { class: "ui-table ui-filter-table", tabindex: "0", role: "region", "aria-label": data.title }, element("table", {}, element("thead", {}, head), element("tbody"))));
    }
    const none = element("tr", {}, element("td", { colspan: String(data.fields.length) }, "Nothing fits this filter."));
    this.querySelector("tbody")!.replaceChildren(...(box.records.length ? box.records.map((one) => this.#lines.get(one)!) : [none]));
  };

  #cell({ type }: RecordField, value: unknown, first: boolean): HTMLElement {
    const content: (Node | string)[] = type === "objects" ? objects(value).map((entry) => element("span", { class: "ui-filter-entry" }, Object.values(entry).filter((one) => one !== null).join(": ")))
      : type === "list" ? [element("span", { class: "ui-tags" }, ...texts(value).map((one) => element("span", { class: "ui-tag" }, one)))]
      : typeof value === "number" ? [value.toLocaleString("en")] : texts(value);
    return element(first ? "th" : "td", { ...(first ? { scope: "row" } : {}), ...(type === "number" ? { class: "ui-number" } : {}) }, ...(texts(value).length ? content : ["–"]));
  }

  connectedCallback(): void {
    this.#box = document.getElementById(this.getAttribute("for") ?? "") as UiFilterBox | null;
    for (const name of ["ui-filtered", "ui-view"]) this.#box?.addEventListener(name, this.#draw);
    this.#draw();
  }
  disconnectedCallback(): void { for (const name of ["ui-filtered", "ui-view"]) this.#box?.removeEventListener(name, this.#draw); }
}

define("ui-filter-box", UiFilterBox);
define("ui-filter-table", UiFilterTable);
declare global { interface HTMLElementTagNameMap { "ui-filter-box": UiFilterBox; "ui-filter-table": UiFilterTable } }
