// <ui-symbols> shows one entry of an API: its signature, its parameters, what it gives back, and its members.    symbols/1
//   list.data = { contract: "symbols/1", ... };   list.show("mill.readers.BoardsReader");   list.link = (id) => `#/${id}`;
// Which generator the data comes from makes no difference; it only has to keep the contract.
import type { ApiSymbol, Symbols } from "./contracts.js";
import { table } from "./charts.js";
import "./code.js";
import { define, element } from "./util.js";
import { View } from "./view.js";

const capital = (word: string): string => word[0]!.toUpperCase() + word.slice(1);

export class UiSymbols extends View<"symbols"> {
  protected readonly contract = "symbols";
  /** How the address of an entry is written. */
  link: (id: string) => string = (id) => `#/${encodeURIComponent(id)}`;
  #id = "";

  /** Shows one entry; without a name the overview. */
  show(id = ""): void {
    this.#id = id;
    if (this.data) this.draw(this.data);
  }

  protected draw(data: Symbols): void {
    const id = this.#id || this.getAttribute("symbol") || "";
    const all = new Map(data.symbols.map((one) => [one.id, one]));
    const one = all.get(id);
    if (id && !one) {
      this.replaceChildren(element("h1", { tabindex: "-1" }, "Not found"), element("p", {}, "There is no entry ", element("code", {}, id), "."));
      return;
    }
    const to = (other: ApiSymbol, words = other.name): HTMLElement => element("a", { href: this.link(other.id) }, element("code", {}, words));
    const named = (name: string): Node => { const other = all.get(name); return other ? to(other, other.id) : element("code", {}, name); };
    const rows = (label: string, head: string[], lines: (Node | string)[][]): HTMLElement => {
      const made = table(label, head, lines.map((line) => line.map((cell) => typeof cell === "string" ? cell : "")));
      made.querySelectorAll("tbody tr").forEach((line, at) => [...line.children].forEach((cell, which) => { const content = lines[at]![which]!; if (typeof content !== "string") cell.replaceChildren(content); }));
      return made;
    };
    const section = (name: string, ...content: (Node | string)[]): HTMLElement => element("section", { id: `part-${name.toLowerCase().replace(/[^a-z]+/g, "-")}` }, element("h2", {}, name), ...content);
    const members = (parent: string | undefined): HTMLElement[] => {
      const kinds = new Map<string, ApiSymbol[]>();
      for (const other of data.symbols) if (other.parent === parent) kinds.set(other.kind, [...(kinds.get(other.kind) ?? []), other]);
      return [...kinds].map(([kind, entries]) => section(({ class: "Classes", property: "Properties" } as Record<string, string>)[kind] ?? `${capital(kind)}s`, rows(`${capital(kind)}: ${entries.length}`, ["Name", "What it is"], entries.map((other) => [to(other), `${other.deprecated ? "Deprecated. " : ""}${other.summary || "No description."}`]))));
    };
    if (!one) {
      this.replaceChildren(element("h1", { tabindex: "-1" }, data.title), element("p", { class: "ui-lead" }, data.summary), element("p", { class: "ui-view-state" }, `Version ${data.version}, ${data.symbols.length.toLocaleString("en")} entries.`), ...members(undefined));
      return;
    }
    const heading = element("h1", { tabindex: "-1", class: "ui-symbol" }, element("span", {}, one.name), " ", element("small", {}, one.kind));
    const signature = element("ui-code", { label: `Signature of ${one.name}` });
    if (one.signature) signature.code = one.signature;
    const example = element("ui-code", { label: `Example for ${one.name}` });
    if (one.example) example.code = one.example;
    this.replaceChildren(heading,
      ...(one.deprecated ? [element("p", { class: "ui-warning" }, element("strong", {}, "Deprecated. "), one.deprecated)] : []),
      element("p", { class: "ui-lead" }, one.summary || "No description."),
      ...(one.signature ? [signature] : []),
      ...(one.text ?? []).map((words) => element("p", {}, words)),
      element("dl", { class: "ui-facts-line" }, ...([["Full name", one.id], ["Since", one.since], ["Defined in", one.source]] as const).filter(([, value]) => value).map(([name, value]) => element("div", {}, element("dt", {}, name), element("dd", {}, element("code", {}, value!))))),
      ...(one.parameters?.length ? [section("Parameters", rows(`Parameters of ${one.name}`, ["Name", "Type", "Standard", "What it is"], one.parameters.map(({ name, type, standard, text }) => [element("code", {}, name), named(type), standard === undefined ? "needed" : element("code", {}, standard), text || "No description."])))] : []),
      ...(one.returns ? [section("Returns", element("p", {}, named(one.returns.type), one.returns.text ? `: ${one.returns.text}` : ""))] : []),
      ...(one.throws?.length ? [section("Throws", rows(`What ${one.name} throws`, ["Type", "When"], one.throws.map(({ type, text }) => [named(type), text])))] : []),
      ...(one.example ? [section("Example", example)] : []),
      ...members(one.id),
      ...(one.related?.length ? [section("See also", element("ul", { class: "ui-names" }, ...one.related.map((name) => element("li", {}, named(name)))))] : []));
  }
}

define("ui-symbols", UiSymbols);
declare global { interface HTMLElementTagNameMap { "ui-symbols": UiSymbols } }
