// <ui-search for="id-of-a-tree" label="Find an element"> filters while typing, and Enter opens the first entry left.
// Without "for" it only reports: the event "ui-search" carries { query }.
//
// <ui-filters> shows groups of values to tick, with their numbers; the event "ui-filter" carries { chosen }.
//   filters.facets = [{ key: "state", title: "State", values: [{ value: "open", title: "Open", count: 3 }] }];
import { define, element, fits, icon } from "./util.js";
import type { UiTree } from "./tree.js";

let number = 0;

export class UiSearch extends HTMLElement {
  #field!: HTMLInputElement;
  #found!: HTMLElement;

  connectedCallback(): void {
    if (this.#field) return;
    const label = this.getAttribute("label") ?? "Search";
    const id = `ui-search-${++number}`;
    this.#field = element("input", {
      type: "search", placeholder: label, "aria-label": label, "aria-describedby": id, autocomplete: "off",
    });
    this.#found = element("p", { id, role: "status" });
    const form = element("form", { role: "search" }, icon("magnifying-glass"), this.#field);
    this.append(form, this.#found);
    this.#field.addEventListener("input", () => this.#search());
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const first = this.#target?.first?.();
      if (!this.query.trim() || !first) return;
      first.click();
      this.query = "";
    });
  }

  get #target(): UiTree | null {
    return document.getElementById(this.getAttribute("for") ?? "") as UiTree | null;
  }

  get query(): string { return this.#field.value; }
  set query(text: string) {
    this.#field.value = text;
    this.#search();
  }

  /** The line below the field, for a page that searches by itself. */
  say(text: string): void { this.#found.textContent = text; }

  override focus(): void { this.#field.focus(); }

  #search(): void {
    const result = this.#target?.filter?.(this.query);
    if (result) this.say(this.query.trim() ? `${result.found} of ${result.total} found` : "");
    this.dispatchEvent(new CustomEvent("ui-search", { bubbles: true, detail: { query: this.query } }));
  }
}

export interface Facet { key: string; title: string; values: { value: string; title: string; count: number }[] }
export type Chosen = Record<string, string[]>;

export class UiFilters extends HTMLElement {
  #facets: Facet[] = [];

  get facets(): Facet[] { return this.#facets; }
  set facets(facets: Facet[]) {
    const before = this.chosen;
    this.#facets = facets;
    const clear = element("button", { type: "button", class: "ui-button" }, "Clear the filters");
    clear.addEventListener("click", () => this.clear());
    this.replaceChildren(...facets.map((facet) => element("fieldset", {}, element("legend", {}, facet.title),
      ...facet.values.map(({ value, title, count }) => {
        const box = element("input", { type: "checkbox", name: facet.key, value });
        box.checked = before[facet.key]?.includes(value) ?? false;
        return element("label", {}, box, element("span", {}, title), element("small", {}, String(count)));
      }))), clear);
    this.onchange = () => this.#report();
    clear.hidden = !Object.keys(this.chosen).length;
  }

  get chosen(): Chosen {
    const chosen: Chosen = {};
    for (const box of this.querySelectorAll<HTMLInputElement>("input:checked")) (chosen[box.name] ??= []).push(box.value);
    return chosen;
  }

  clear(): void {
    for (const box of this.querySelectorAll<HTMLInputElement>("input:checked")) box.checked = false;
    this.#report();
  }

  #report(): void {
    const chosen = this.chosen;
    this.querySelector<HTMLElement>(".ui-button")!.hidden = !Object.keys(chosen).length;
    this.dispatchEvent(new CustomEvent("ui-filter", { bubbles: true, detail: { chosen } }));
  }
}

/** Every word must occur, and of every group with ticks one of the ticked values must be there. */
export function matches(text: string, values: Record<string, string | string[]>, query: string, chosen: Chosen): boolean {
  return fits(text, query) && Object.entries(chosen).every(([key, wanted]) =>
    [values[key] ?? []].flat().some((value) => wanted.includes(value)));
}

define("ui-search", UiSearch);
define("ui-filters", UiFilters);
declare global { interface HTMLElementTagNameMap { "ui-search": UiSearch; "ui-filters": UiFilters } }
