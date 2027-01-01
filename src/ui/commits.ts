// <ui-commits src="commits.json" param="commit" filter-param="filter"></ui-commits> shows a history with its lanes: a row for each
// commit, the newest on top, the lines of branches and merges at the left, and the details of the chosen commit.
//   data        the contract commits/1. The commits stand in the order of the rows, each one above its parents.
//   param       the name under which the chosen commit stands in the address; filter-param the same for the filter. Without
//               them the address stays as it is.
//   selected    the id of the chosen commit, to read and to set. The event "ui-commit" carries { id }.
//   max-height  of the list, for example "30rem"; then it scrolls in its own frame.
// What does not fit the filter becomes quiet and stays where it is, because without it the lines would lead nowhere.
// The lanes are calculated in lanes.ts. The element follows the width of the place it stands in.
import type { Commit, Commits, DataRecord } from "./contracts.js";
import { addressed, keepInAddress, type UiFilterBox } from "./filter.js";
import { ancestryOf, type Lanes, lanesOf, pathOf } from "./lanes.js";
import { define, element } from "./util.js";
import { View } from "./view.js";

const SVG = "http://www.w3.org/2000/svg";
const svg = (name: string, attributes: Record<string, string | number>): SVGElement => {
  const made = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, String(value));
  return made;
};
const WORDS = { branch: "Branch", tag: "Tag", head: "Checked out" };
const COLOURS = 4;
const SHORT = 7;
const first = (message: string): string => message.split("\n", 1)[0]!;
const day = (date: string): string => date.slice(0, 10);

let lists = 0;

export class UiCommits extends View<"commits"> {
  protected readonly contract = "commits";
  #commits: Commit[] = [];
  #lanes: Lanes = { width: 1, dots: [], lines: [] };
  #rows = new Map<string, { row: HTMLElement; dot: SVGElement }>();
  #paths: { child: string; path: SVGElement }[] = [];
  #children = new Map<string, string[]>();
  #selected?: string;
  #near = "";
  #shown = new Set<string>();
  #size = "";
  #picture = svg("svg", { class: "ui-commits-lines", "aria-hidden": "true" });
  #list = element("div", { class: "ui-commits-list", role: "grid" });
  #details = element("section", { class: "ui-commits-details", "aria-label": "The chosen commit" });
  #watcher?: ResizeObserver;

  get selected(): string | undefined { return this.#selected; }
  set selected(id: string | undefined) { this.#choose(id, false); }

  #moved = (): void => { const name = this.getAttribute("param"); if (name) this.#choose(addressed(name) ?? undefined, false); };
  override connectedCallback(): void {
    super.connectedCallback();
    addEventListener("popstate", this.#moved);
    this.#watcher = new ResizeObserver(() => this.#drawLines());
    this.#watcher.observe(this);
  }
  disconnectedCallback(): void {
    removeEventListener("popstate", this.#moved);
    this.#watcher?.disconnect();
    const name = this.getAttribute("param");
    if (name) keepInAddress(name, ""); // the page that comes next has nothing to do with this commit
  }

  protected draw(data: Commits): void {
    this.#commits = data.commits;
    this.#lanes = lanesOf(data.commits);
    this.#children = new Map(data.commits.map(({ id }) => [id, []]));
    for (const { id, parents } of data.commits) for (const parent of new Set(parents)) this.#children.get(parent)?.push(id);
    this.#shown.clear();
    this.#size = "";
    const name = `ui-commits-${++lists}`;
    const heads = element("div", { role: "row", class: "ui-commits-heads" }, ...["Lines", "Message", "Commit", "Author", "Date"].map((words, at) => element("div", { role: "columnheader", class: ["graph", "message", "number", "who", "when"][at]! }, words)));
    this.#rows = new Map(data.commits.map((commit, at) => [commit.id, { row: this.#row(commit, at), dot: this.#dot(commit, at) }]));
    this.#paths = this.#lanes.lines.map((line) => ({ child: line.child, path: svg("path", { "data-kind": line.kind, "data-colour": line.lane % COLOURS, ...(line.kind === "cut" ? { "stroke-dasharray": "2 3" } : {}) }) }));
    this.#picture.replaceChildren(...this.#paths.map(({ path }) => path), ...[...this.#rows.values()].map(({ dot }) => dot));
    this.#list = element("div", { class: "ui-commits-list", id: name, role: "grid", "aria-label": data.title, "aria-rowcount": String(data.commits.length + 1) }, heads, element("div", { class: "ui-commits-body", role: "rowgroup" }, this.#picture, ...[...this.#rows.values()].map(({ row }) => row)));
    const height = this.getAttribute("max-height");
    if (height) this.#list.style.maxHeight = height;
    this.#list.addEventListener("click", ({ target }) => { const row = (target as Element).closest<HTMLElement>("[data-commit]"); if (row) this.#choose(row.dataset.commit, true); });
    this.#list.addEventListener("keydown", (event) => this.#key(event));
    this.#list.addEventListener("mouseover", ({ target }) => this.#highlight((target as Element).closest<HTMLElement>("[data-commit]")?.dataset.commit));
    this.#list.addEventListener("mouseleave", () => this.#highlight(undefined));
    this.replaceChildren(this.#filter(data), element("div", { class: "ui-commits-parts" }, this.#list, this.#details));
    this.#stop(data.commits[0]?.id);
    this.#drawLines();
    const wanted = this.getAttribute("param") ? addressed(this.getAttribute("param")!) ?? undefined : undefined;
    this.#selected = undefined;
    this.#choose(wanted ?? this.getAttribute("selected") ?? undefined, false);
    if (!this.#selected) this.#detail();
  }

  #filter(data: Commits): UiFilterBox {
    const param = this.getAttribute("filter-param");
    const box = element("ui-filter-box", { compact: "", ...(param ? { param } : {}) }) as UiFilterBox;
    const back = new Map<DataRecord, string>();
    box.addEventListener("ui-filtered", () => {
      const left = new Set(box.records.map((record) => back.get(record)));
      for (const [id, { row, dot }] of this.#rows) for (const one of [row, dot]) one.toggleAttribute("data-out", !left.has(id));
      for (const [id, { row }] of this.#rows) if (left.has(id)) row.removeAttribute("aria-description"); else row.setAttribute("aria-description", "does not fit the filter");
    });
    const records = data.commits.map(({ id, message, author, date, refs = [], parents, files = [] }) => ({ id, message, author, date: day(date), day: Number(day(date).replaceAll("-", "")), ref: refs.map((ref) => ref.name), parents: parents.length, file: files.map(({ path }) => path) }));
    records.forEach((record) => back.set(record, record.id));
    box.data = {
      contract: "records/1", title: data.title, records, fields: [{ name: "id", label: "Commit", type: "text" }, { name: "message", label: "Message", type: "text" }, { name: "author", label: "Author", type: "text" },
        { name: "date", label: "Date", type: "text" }, { name: "day", label: "Date as a number, 20261231", type: "number" }, { name: "ref", label: "Branch or tag", type: "list" }, { name: "parents", label: "Number of parents", type: "number" }, { name: "file", label: "Changed file", type: "list" }],
    };
    return box;
  }

  #refs({ refs = [] }: Commit, at: number): HTMLElement[] {
    const colour = String(this.#lanes.dots[at]! % COLOURS);
    return refs.map(({ name, kind }) => element("span", { class: "ui-commits-ref", "data-kind": kind, "data-colour": colour, title: `${WORDS[kind]}: ${name}` }, element("span", { class: "ui-commits-hidden" }, `${WORDS[kind]}: `), name));
  }
  #row(commit: Commit, at: number): HTMLElement {
    const { id, message, author, date } = commit;
    const cell = (name: string, ...content: (Node | string)[]): HTMLElement => element("div", { role: "gridcell", class: name }, ...content);
    const when = element("time", { datetime: date }, day(date));
    return element("div", { role: "row", class: "ui-commits-row", "data-commit": id, tabindex: "-1", "aria-selected": "false", "aria-rowindex": String(at + 2) },
      cell("message", ...this.#refs(commit, at), element("span", { title: first(message) }, first(message))), cell("number", element("code", {}, id.slice(0, SHORT))), cell("who", author), cell("when", when));
  }
  #dot({ parents, refs = [] }: Commit, at: number): SVGElement {
    const kind = refs.some((ref) => ref.kind === "head") ? "head" : parents.length > 1 ? "merge" : parents.length ? "one" : "root";
    return svg(kind === "root" ? "rect" : "circle", { "data-dot": kind, "data-colour": this.#lanes.dots[at]! % COLOURS });
  }

  /** The lines follow the width: many lanes in a narrow place stand closer together. */
  #drawLines(): void {
    const width = this.clientWidth;
    if (!width || !this.#rows.size) return;
    const one = this.#rows.values().next().value!.row.getBoundingClientRect().height || 28;
    const lane = Math.max(6, Math.min(16, width * .4 / (this.#lanes.width + .5)));
    const size = `${lane} ${one}`;
    if (this.#size === size) return;
    this.#size = size;
    const radius = Math.min(4.5, lane * .36);
    const [x, y] = [(at: number): number => (at + .75) * lane, (at: number): number => (at + .5) * one];
    const whole = (this.#lanes.width + .5) * lane;
    this.style.setProperty("--graph", `${whole}px`);
    for (const [name, value] of Object.entries({ width: whole, height: one * this.#commits.length })) this.#picture.setAttribute(name, String(value));
    this.#paths.forEach(({ path }, at) => path.setAttribute("d", pathOf(this.#lanes.lines[at]!, x, y)));
    [...this.#rows.values()].forEach(({ dot }, at) => {
      const [left, top] = [x(this.#lanes.dots[at]!), y(at)];
      const places = dot.tagName === "rect" ? { x: left - radius, y: top - radius, width: 2 * radius, height: 2 * radius } : { cx: left, cy: top, r: dot.dataset.dot === "head" ? radius + 1 : radius };
      for (const [name, value] of Object.entries(places)) dot.setAttribute(name, String(Math.round(value * 100) / 100));
    });
  }

  /** What the commit under the pointer builds on, or else the chosen one. */
  #highlight(near: string | undefined): void {
    const id = near ?? this.#selected ?? "";
    if (id === this.#near) return;
    this.#near = id;
    const now = id ? ancestryOf(this.#commits, id) : new Set<string>();
    for (const one of new Set([...now, ...this.#shown])) {
      if (now.has(one) === this.#shown.has(one)) continue;
      const { row, dot } = this.#rows.get(one)!;
      for (const part of [row, dot]) part.toggleAttribute("data-line", now.has(one));
    }
    for (const { child, path } of this.#paths) if (now.has(child) !== this.#shown.has(child)) path.toggleAttribute("data-line", now.has(child));
    this.#picture.toggleAttribute("data-chosen", now.size > 0);
    this.#shown = now;
  }

  #stop(id: string | undefined): void { for (const [one, { row }] of this.#rows) { const to = one === id ? 0 : -1; if (row.tabIndex !== to) row.tabIndex = to; } }
  #choose(id: string | undefined, focus: boolean): void {
    if (id !== undefined && !this.#rows.has(id)) id = [...this.#rows.keys()].find((one) => id!.length >= 4 && one.startsWith(id!)); // an address may name the short number
    const before = this.#selected;
    if (before) this.#rows.get(before)?.row.setAttribute("aria-selected", "false");
    this.#selected = id;
    if (id) {
      const { row } = this.#rows.get(id)!;
      row.setAttribute("aria-selected", "true");
      this.#stop(id);
      if (focus) row.focus({ preventScroll: true });
      this.#seen(row, focus);
    }
    this.#highlight(undefined);
    if (before === id) return;
    this.#detail();
    const name = this.getAttribute("param");
    if (name) keepInAddress(name, id?.slice(0, SHORT) ?? "");
    this.dispatchEvent(new CustomEvent("ui-commit", { bubbles: true, detail: { id } }));
  }
  /** The list scrolls as far as needed, and not below its heads; the page itself scrolls only for somebody who uses the keys. */
  #seen(row: HTMLElement, page: boolean): void {
    const one = row.getBoundingClientRect();
    const top = this.#list.getBoundingClientRect().top + this.#list.clientTop;
    const bottom = top + this.#list.clientHeight;
    const head = this.#list.firstElementChild!.getBoundingClientRect().height;
    if (this.#list.scrollHeight > this.#list.clientHeight) {
      if (one.top < top + head) this.#list.scrollTop -= Math.ceil(top + head - one.top);
      else if (one.bottom > bottom) this.#list.scrollTop += Math.ceil(one.bottom - bottom);
    } else if (page) row.scrollIntoView({ block: "nearest" });
  }
  #key(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const all = this.#commits;
    const at = all.findIndex(({ id }) => id === (event.target as HTMLElement).dataset.commit);
    if (at < 0) return;
    const page = Math.max(1, Math.floor(Math.min(this.#list.clientHeight, innerHeight) / (event.target as HTMLElement).offsetHeight) - 2);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, PageDown: at + page, PageUp: at - page, Home: 0, End: all.length - 1, Enter: at, " ": at }[event.key];
    const along = { ArrowLeft: this.#children.get(all[at]!.id)?.at(-1), ArrowRight: all[at]!.parents.find((id) => this.#rows.has(id)) }[event.key]; // up and down the line itself
    if (to === undefined && !along) return;
    event.preventDefault();
    this.#choose(along ?? all[Math.max(0, Math.min(all.length - 1, to!))]!.id, true);
  }

  #detail(): void {
    const commit = this.#commits.find(({ id }) => id === this.#selected);
    if (!commit) { this.#details.replaceChildren(element("p", { class: "ui-commits-quiet" }, "Choose a commit to see its details.")); return; }
    const { id, message, author, date, parents, files } = commit;
    const [head, ...rest] = message.split("\n");
    const link = (to: string): HTMLElement => {
      const target = this.#commits.find((one) => one.id === to);
      if (!target) return element("li", {}, element("code", {}, to.slice(0, SHORT)), " is not in this file");
      const name = this.getAttribute("param");
      const address = new URL(location.href);
      if (name) address.searchParams.set(name, to.slice(0, SHORT));
      const made = element("a", { href: name ? address.href : `#${to}` }, element("code", {}, to.slice(0, SHORT)), ` ${first(target.message)}`);
      made.addEventListener("click", (event) => { if (event.ctrlKey || event.metaKey || event.shiftKey) return; event.preventDefault(); this.#choose(to, true); });
      return element("li", {}, made);
    };
    const row = (name: string, ...content: (Node | string)[]): HTMLElement[] => [element("dt", {}, name), element("dd", {}, ...content)];
    const all = (ids: string[], none: string): HTMLElement | string => ids.length ? element("ul", {}, ...ids.map(link)) : none;
    const refs = this.#refs(commit, this.#commits.indexOf(commit));
    this.#details.replaceChildren(element("h3", {}, head!), ...(rest.join("\n").trim() ? [element("p", { class: "ui-commits-text" }, rest.join("\n").trim())] : []),
      element("dl", {}, ...row("Commit", element("code", {}, id)), ...row("Author", author), ...row("Date", element("time", { datetime: date }, date.replace("T", " ").replace("Z", " UTC"))), ...(refs.length ? row("Names", ...refs) : []),
        ...row(parents.length > 1 ? `Parents: ${parents.length}` : "Parent", all([...new Set(parents)], "none, the history begins here")), ...row("Children", all(this.#children.get(id)!, "none")),
        ...(files ? row(files.length === 1 ? "1 file" : `${files.length} files`, element("ul", {}, ...files.map(({ path, added, removed }) => element("li", {}, element("code", {}, path), added === null || removed === null ? " not a text" : ` +${added} −${removed}`)))) : [])));
  }
}

define("ui-commits", UiCommits);
declare global { interface HTMLElementTagNameMap { "ui-commits": UiCommits } }
