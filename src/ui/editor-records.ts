// <editor-records form="tree" heading="Outline" parent="parent"> shows many entries inside VS Code: as a tree with the details
// of the chosen entry, as a list with two lines for each, or as a table with the details beside it. Load editor-panel.css and
// editor-panel.js, and nothing else.
//   view.data = entries that keep the contract records/1
//   key, name, note, parent, path, line, text: which field holds what; left out, the field has that name itself ("key" is "id")
//   columns="name severity file line": the fields of the table, in this order
//   view.actions = { row: [{ id: "open", label: "Open", icon: "open" }], title: [...], more: [...] }     at most three in a row
//   view.empty = { text: "...", action: { id: "scan", label: "Look for problems" }, links: [{ id: "help", label: "What is this?" }] }
// It says "editor-select" { id }, "editor-open" { id, path, line }, "editor-action" { action, id } and "editor-state" { state }.
// A hidden view loses its content, so keep the state: view.addEventListener("editor-state", (e) => vscode.setState(e.detail.state)),
// and give it back with view.state = vscode.getState() before or after the data. The form follows from the size of the view
// itself, never from the place it stands in: a reader may drag it from the side bar to the panel.
import type { DataRecord, Records } from "./contracts.js";
import "./filter.js";
import { define, element } from "./util.js";

type Form = "tree" | "list" | "table";
export interface EditorAction { id: string; label: string; icon?: keyof typeof DRAWN }
export interface EditorActions { row?: EditorAction[]; title?: EditorAction[]; more?: EditorAction[] }
export interface EditorEmpty { text: string; action?: EditorAction; links?: EditorAction[] }
export interface EditorState { filter: string; selected?: string; closed: string[]; scroll: number; share: number; sort?: { field: string; down: boolean } }

const DRAWN = {
  open: "M9 2h5v5M14 2 7.5 8.5M12 9.5V14H2V4h4.5", copy: "M5.5 5.5h8v8h-8zM3.5 10.5h-1v-8h8v1", hide: "M2 8s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4zM3 13 13 3",
  again: "M13 8a5 5 0 1 1-1.5-3.5M13 2v3h-3", fold: "M3 3h10v10H3zM5.5 8h5", more: "M3.5 8h.01M8 8h.01M12.5 8h.01", clear: "M4 4l8 8M12 4l-8 8",
};
const drawn = (name: keyof typeof DRAWN): SVGElement => {
  const picture = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [key, value] of Object.entries({ viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true" })) picture.setAttribute(key, value);
  const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
  for (const [key, value] of Object.entries({ d: DRAWN[name], fill: "none", stroke: "currentColor", "stroke-width": name === "more" ? "2.4" : "1.2", "stroke-linecap": "round", "stroke-linejoin": "round" })) line.setAttribute(key, value);
  picture.append(line);
  return picture;
};
const shown = (value: unknown): string => value === null || value === undefined || value === "" ? "" : Array.isArray(value) ? value.map((one) => typeof one === "object" ? Object.values(one as object).join(": ") : String(one)).join(", ") : String(value);

interface Entry { id: string; record: DataRecord; level: number; above?: Entry; children: Entry[] }

export class EditorRecords extends HTMLElement {
  actions: EditorActions = {};
  empty: EditorEmpty = { text: "There is nothing here yet." };
  #data?: Records;
  #entries = new Map<string, Entry>();
  #tops: Entry[] = [];
  #rows: Entry[] = [];
  #state: EditorState = { filter: "", closed: [], scroll: 0, share: 0 };
  #told = 0;
  #filling = false;
  #watcher?: ResizeObserver;
  #made = false;
  readonly #head = element("header", { class: "records-head", "data-region": "toolbar" });
  readonly #filter = element("ui-filter-box", { compact: "" });
  readonly #list = element("div", { class: "records-list" });
  readonly #divider = element("div", { class: "records-divider", role: "separator", tabindex: "0", "aria-label": "Size of the details", "aria-valuemin": "15", "aria-valuemax": "85" });
  readonly #details = element("section", { class: "records-details", "aria-label": "Details" });
  readonly #body = element("main", { class: "records-body", "data-region": "main" });
  readonly #menu = element("div", { class: "records-menu", popover: "", role: "menu", "aria-label": "More actions" });

  get form(): Form { const form = this.getAttribute("form"); return form === "list" || form === "table" ? form : "tree"; }
  #field(role: string): string { return this.getAttribute(role) ?? (role === "key" ? "id" : role); }
  #value(entry: Entry, role: string): string { return shown(entry.record[this.#field(role)]); }
  #label(entry: Entry): string { return this.#value(entry, "name") || entry.id; }

  connectedCallback(): void {
    this.#watcher = new ResizeObserver(() => this.#turned());
    this.#watcher.observe(this);
    if (this.#made) return;
    this.#made = true;
    this.#body.append(this.#list, ...(this.form === "list" ? [] : [this.#divider, this.#details]));
    this.replaceChildren(this.#head, this.#body, this.#menu);
    this.#filter.addEventListener("ui-filtered", () => { if (this.#filling) return; this.#state.filter = this.#filter.value; this.#draw(); this.#tell(); });
    this.#list.addEventListener("click", (event) => this.#click(event));
    this.#list.addEventListener("dblclick", ({ target }) => { const entry = this.#at(target); if (entry && !(target as Element).closest("button, .records-fold")) this.#open(entry); });
    this.#list.addEventListener("keydown", (event) => this.#key(event));
    this.#list.addEventListener("scroll", () => { this.#state.scroll = this.#list.scrollTop; this.#tell(); }, { passive: true });
    this.#divided();
    this.#menu.addEventListener("keydown", (event) => {
      const all = [...this.#menu.querySelectorAll("button")];
      const to = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (!to) return;
      event.preventDefault();
      all[(all.indexOf(document.activeElement as HTMLButtonElement) + to + all.length) % all.length]!.focus();
    });
    if (!this.#data) this.wait(this.getAttribute("waiting") ?? "Reading…");
  }
  disconnectedCallback(): void { this.#watcher?.disconnect(); }

  // ------------------------------------------------ the four states
  #alone(name: string, ...content: (Node | string)[]): void {
    this.dataset.state = name;
    this.#body.toggleAttribute("aria-busy", false);
    if (name === "loading") this.#body.setAttribute("aria-busy", "true");
    this.#titled(name === "filled");
    this.#body.replaceChildren(element("div", { class: `records-alone records-${name}`, role: name === "error" ? "alert" : "status" }, ...content));
  }
  #asked(action: EditorAction, main: boolean): HTMLElement {
    const button = element("button", { type: "button", class: main ? "records-main" : "records-link" }, action.label);
    button.addEventListener("click", () => this.#act(action));
    return button;
  }
  /** One quiet line while the data is being read. */
  wait(text: string): void { this.#alone("loading", element("div", { class: "records-running", "aria-hidden": "true" }), element("p", {}, text)); }
  /** What went wrong, and a way to try again. */
  fail(text: string): void { this.#data = undefined; this.#alone("error", element("p", {}, text), this.#asked({ id: "retry", label: "Try again" }, true)); }

  get data(): Records | undefined { return this.#data; }
  set data(data: unknown) {
    this.#filling = true; // new data is no reason to forget the filter
    this.#filter.data = data as Records; // it measures the data by its contract
    this.#filling = false;
    if (this.#filter.dataset.state === "wrong") { this.fail(this.#filter.querySelector("[role=alert]")?.textContent ?? "The data cannot be read."); return; }
    const kept = this.#filter.data!;
    const [key, parent] = [this.#field("key"), this.#field("parent")];
    const entries = new Map(kept.records.map((record) => [shown(record[key]), { id: shown(record[key]), record, level: 1, children: [] } as Entry]));
    if (entries.size !== kept.records.length || entries.has("")) { this.fail(`Every entry needs its own "${key}".`); return; }
    const tops: Entry[] = [];
    for (const entry of entries.values()) {
      const above = this.form === "tree" ? shown(entry.record[parent]) : "";
      if (!above) { tops.push(entry); continue; }
      entry.above = entries.get(above);
      if (!entry.above) { this.fail(`"${entry.id}" belongs to "${above}", which does not exist.`); return; }
      entry.above.children.push(entry);
    }
    let reached = 0;
    const walk = (all: Entry[], level: number): void => { for (const entry of all) { reached++; entry.level = level; walk(entry.children, level + 1); } };
    walk(tops, 1);
    if (reached !== entries.size) { this.fail("Some entries belong to themselves."); return; }
    [this.#data, this.#entries, this.#tops] = [kept, entries, tops];
    if (!entries.size) {
      const { text, action, links = [] } = this.empty;
      this.#alone("empty", element("p", {}, text), ...(action ? [this.#asked(action, true)] : []), ...links.map((link) => this.#asked(link, false)));
      return;
    }
    this.dataset.state = "filled";
    this.#body.removeAttribute("aria-busy");
    this.#body.replaceChildren(this.#list, ...(this.form === "list" ? [] : [this.#divider, this.#details]));
    this.#titled(true);
    this.#restore();
  }

  get state(): EditorState { return structuredClone(this.#state); }
  set state(state: Partial<EditorState> | null | undefined) {
    const { filter = "", selected, closed = [], scroll = 0, share = 0, sort } = state ?? {};
    this.#state = { filter, closed, scroll, share, ...(selected === undefined ? {} : { selected }), ...(sort ? { sort } : {}) };
    if (this.#data && this.#entries.size) this.#restore();
  }
  #restore(): void {
    const { filter, scroll, selected } = this.#state;
    if (selected !== undefined && !this.#entries.has(selected)) delete this.#state.selected; // it is gone meanwhile
    this.#share(this.#state.share || (this.form === "table" ? 65 : 50)); // 0: nobody has moved the divider yet
    if (this.#filter.value !== filter) this.#filter.value = filter; else this.#draw();
    this.#list.scrollTop = scroll;
    this.#state.scroll = scroll;
  }
  #tell(): void {
    clearTimeout(this.#told);
    this.#told = setTimeout(() => this.dispatchEvent(new CustomEvent("editor-state", { bubbles: true, detail: { state: this.state } })), 100);
  }

  // ------------------------------------------------ the title row
  #icon(action: EditorAction, run: () => void): HTMLButtonElement {
    const button = element("button", { type: "button", class: "records-icon", title: action.label, "aria-label": action.label }, action.icon ? drawn(action.icon) : action.label);
    button.addEventListener("click", run);
    return button;
  }
  #act(action: EditorAction, entry?: Entry): void { this.dispatchEvent(new CustomEvent("editor-action", { bubbles: true, detail: { action: action.id, ...(entry ? { id: entry.id } : {}) } })); }
  #titled(filled: boolean): void {
    const title = [...(this.form === "tree" && filled ? [this.#icon({ id: "fold", label: "Close all", icon: "fold" }, () => { this.#state.closed = [...this.#entries.values()].filter(({ children }) => children.length).map(({ id }) => id); this.#draw(); this.#tell(); })] : []),
      ...(this.actions.title ?? []).map((action) => this.#icon(action, () => this.#act(action)))];
    const more = this.#icon({ id: "more", label: "More actions", icon: "more" }, () => {
      const box = more.getBoundingClientRect();
      this.#menu.showPopover();
      this.#menu.style.top = `${Math.max(0, Math.min(box.bottom, innerHeight - this.#menu.offsetHeight))}px`;
      this.#menu.style.left = `${Math.max(0, box.right - this.#menu.offsetWidth)}px`;
      this.#menu.querySelector("button")?.focus();
    });
    more.setAttribute("aria-haspopup", "menu");
    this.#menu.replaceChildren(...(this.actions.more ?? []).map((action) => {
      const item = element("button", { type: "button", role: "menuitem", tabindex: "-1" }, action.label);
      item.addEventListener("click", () => { this.#menu.hidePopover(); more.focus(); this.#act(action); });
      return item;
    }));
    this.#head.replaceChildren(element("h1", {}, this.getAttribute("heading") ?? "Entries"), ...(filled ? [this.#filter] : []), element("div", { class: "records-actions", role: "toolbar", "aria-label": "View" }, ...title, ...(this.actions.more?.length ? [more] : [])));
  }

  // ------------------------------------------------ rows
  #draw(): void {
    if (this.dataset.state !== "filled") return;
    const [form, { closed, sort }] = [this.form, this.#state];
    const hits = new Set(this.#filter.records);
    const narrowed = hits.size < this.#entries.size;
    const leads = new Set<Entry>();
    if (narrowed) for (const entry of this.#entries.values()) if (hits.has(entry.record)) for (let above = entry.above; above; above = above.above) leads.add(above);
    // What is chosen is always visible: what it stands in is open.
    const chosen = this.#state.selected === undefined ? undefined : this.#entries.get(this.#state.selected);
    for (let above = chosen?.above; above; above = above.above) { const at = closed.indexOf(above.id); if (at >= 0) closed.splice(at, 1); }
    const rows: Entry[] = [];
    const walk = (all: Entry[]): void => { for (const entry of all) { if (!hits.has(entry.record) && !leads.has(entry)) continue; rows.push(entry); if (leads.has(entry) || !closed.includes(entry.id)) walk(entry.children); } };
    const number = sort && this.#data!.fields.find(({ name }) => name === sort.field)?.type === "number";
    const order = (a: Entry, b: Entry): number => {
      const [one, two] = [a.record[sort!.field], b.record[sort!.field]];
      if (shown(one) === "" || shown(two) === "") return Number(shown(one) === "") - Number(shown(two) === ""); // what is not known stands last, in both directions
      return (number ? Number(one) - Number(two) : shown(one).localeCompare(shown(two), "en")) * (sort!.down ? -1 : 1);
    };
    walk(form === "table" && sort ? [...this.#tops].sort(order) : this.#tops);
    this.#rows = rows;
    const held = this.#list.contains(document.activeElement);
    const top = this.#list.scrollTop;
    this.#list.setAttribute("role", form === "tree" ? "treegrid" : "grid");
    this.#list.setAttribute("aria-label", this.getAttribute("heading") ?? "Entries");
    this.#list.setAttribute("aria-rowcount", String(rows.length));
    this.#list.dataset.form = form;
    if (!rows.length) {
      const again = element("button", { type: "button", class: "records-main" }, "Clear the filter");
      again.addEventListener("click", () => { this.#filter.value = ""; this.#filter.focus(); });
      this.#list.removeAttribute("role");
      this.#list.replaceChildren(element("div", { class: "records-alone" }, element("p", {}, "No entry fits the filter."), again));
    } else this.#list.replaceChildren(...(form === "table" ? [this.#columns()] : []), ...rows.map((entry) => this.#row(entry, leads.has(entry) && !hits.has(entry.record), closed)));
    this.#list.scrollTop = top;
    this.#stop(chosen && rows.includes(chosen) ? chosen : rows[0]);
    if (held) this.#element(chosen ?? rows[0])?.focus({ preventScroll: true });
    this.#detail();
  }

  #shownColumns(): string[] { return (this.getAttribute("columns") ?? this.#data!.fields.map(({ name }) => name).join(" ")).split(/\s+/).filter(Boolean); }
  #columns(): HTMLElement {
    const { sort } = this.#state;
    return element("div", { role: "row", class: "records-columns" }, ...this.#shownColumns().map((name) => {
      const now = sort?.field === name ? sort.down ? "descending" : "ascending" : "none";
      const button = element("button", { type: "button", tabindex: "-1" }, this.#data!.fields.find((field) => field.name === name)?.label ?? name, now === "none" ? "" : now === "ascending" ? " ↑" : " ↓");
      button.addEventListener("click", () => {
        this.#state.sort = { field: name, down: now === "ascending" };
        this.#draw();
        this.#tell();
        this.#list.querySelectorAll<HTMLElement>(".records-columns button")[this.#shownColumns().indexOf(name)]?.focus();
      });
      return element("div", { role: "columnheader", "aria-sort": now, "data-column": name }, button);
    }));
  }

  #row(entry: Entry, leading: boolean, closed: string[]): HTMLElement {
    const form = this.form;
    const open = leading || !closed.includes(entry.id);
    const name = this.#label(entry);
    const cells = form === "table" ? this.#shownColumns().map((column) => { const words = shown(entry.record[column]); return element("div", { role: "gridcell", "data-column": column, title: words }, words || "–"); })
      : [element("div", { role: "gridcell", class: "records-name", title: name }, name), element("div", { role: "gridcell", class: "records-note", title: this.#value(entry, "note") }, this.#value(entry, "note") || (form === "list" ? "–" : ""))];
    const actions = (this.actions.row ?? []).slice(0, 3).map((action) => this.#icon({ ...action }, () => this.#act(action, entry)));
    for (const button of actions) { button.tabIndex = -1; button.setAttribute("aria-label", `${button.title}: ${name}`); }
    return element("div", {
      role: "row", "data-id": entry.id, tabindex: "-1", "aria-selected": String(entry.id === this.#state.selected),
      ...(form === "tree" ? { "aria-level": String(entry.level), style: `--level: ${entry.level - 1}`, ...(entry.children.length ? { "aria-expanded": String(open) } : {}) } : {}), ...(leading ? { "data-leading": "" } : {}),
    }, ...(form === "tree" ? [element("span", { class: "records-fold", "aria-hidden": "true" }, entry.children.length ? open ? "▾" : "▸" : "")] : []), ...cells, ...(actions.length ? [element("div", { role: "gridcell", class: "records-row-actions" }, ...actions)] : []));
  }

  #element(entry?: Entry): HTMLElement | undefined { return entry && [...this.#list.querySelectorAll<HTMLElement>("[data-id]")].find(({ dataset }) => dataset.id === entry.id); }
  #at(target: EventTarget | null): Entry | undefined { return this.#entries.get((target as Element).closest<HTMLElement>("[data-id]")?.dataset.id ?? ""); }
  /** One row is the stop of the Tab key, and its actions come after it. */
  #stop(entry?: Entry): void {
    for (const row of this.#list.querySelectorAll<HTMLElement>("[data-id]")) {
      const here = row.dataset.id === entry?.id;
      row.tabIndex = here ? 0 : -1;
      for (const button of row.querySelectorAll("button")) button.tabIndex = here ? 0 : -1;
    }
    for (const button of this.#list.querySelectorAll<HTMLElement>(".records-columns button")) button.tabIndex = 0;
  }

  #choose(entry: Entry | undefined, focus = true): void {
    if (!entry) return;
    const before = this.#state.selected;
    this.#state.selected = entry.id;
    for (const row of this.#list.querySelectorAll<HTMLElement>("[data-id]")) row.setAttribute("aria-selected", String(row.dataset.id === entry.id));
    this.#stop(entry);
    const row = this.#element(entry);
    if (focus) row?.focus({ preventScroll: true });
    this.#seen(row);
    if (before === entry.id) return;
    this.#detail();
    this.#tell();
    this.dispatchEvent(new CustomEvent("editor-select", { bubbles: true, detail: { id: entry.id } }));
  }
  /** Scrolls only as far as needed, and not below the heads of the columns, which stay. */
  #seen(row?: HTMLElement): void {
    if (!row) return;
    const [one, frame, head] = [row.getBoundingClientRect(), this.#list.getBoundingClientRect(), this.#list.querySelector(".records-columns")?.getBoundingClientRect().height ?? 0];
    if (one.top < frame.top + head) this.#list.scrollTop -= frame.top + head - one.top;
    else if (one.bottom > frame.bottom) this.#list.scrollTop += one.bottom - frame.bottom;
  }
  #open(entry: Entry): void {
    const line = Number(this.#value(entry, "line"));
    this.dispatchEvent(new CustomEvent("editor-open", { bubbles: true, detail: { id: entry.id, ...(this.#value(entry, "path") ? { path: this.#value(entry, "path") } : {}), ...(line ? { line } : {}) } }));
  }
  #fold(entry: Entry, close: boolean): void {
    const { closed } = this.#state;
    const at = closed.indexOf(entry.id);
    if (close && at < 0) closed.push(entry.id);
    if (!close && at >= 0) closed.splice(at, 1);
    // What is chosen is never hidden: the entry that is closed takes its place.
    if (close) for (let one = this.#entries.get(this.#state.selected ?? "")?.above; one; one = one.above) if (one === entry) { this.#state.selected = entry.id; break; }
    this.#draw();
    this.#stop(entry);
    this.#element(entry)?.focus({ preventScroll: true });
    this.#tell();
  }

  #click({ target }: MouseEvent): void {
    const entry = this.#at(target);
    if (!entry || (target as Element).closest("button")) return;
    const row = this.#element(entry)!;
    if ((target as Element).closest(".records-fold") && row.ariaExpanded) this.#fold(entry, row.ariaExpanded === "true");
    else this.#choose(entry);
  }
  #key(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const row = event.target as HTMLElement;
    const entry = this.#at(row);
    if (!entry) return;
    if (!row.dataset.id) { if (event.key === "Escape") { event.preventDefault(); this.#element(entry)!.focus(); } return; } // on a button of the row
    const at = this.#rows.indexOf(entry);
    const page = Math.max(1, Math.floor(this.#list.clientHeight / row.offsetHeight) - 1);
    const go = (to: number): void => this.#choose(this.#rows[Math.max(0, Math.min(this.#rows.length - 1, to))]);
    const actions: Record<string, () => void> = {
      ArrowDown: () => go(at + 1), ArrowUp: () => go(at - 1), Home: () => go(0), End: () => go(this.#rows.length - 1), PageDown: () => go(at + page), PageUp: () => go(at - page),
      " ": () => this.#choose(entry), Enter: () => { this.#choose(entry); this.#open(entry); },
      ...(this.form === "tree" ? {
        ArrowRight: () => row.ariaExpanded === "false" ? this.#fold(entry, false) : row.ariaExpanded === "true" ? go(at + 1) : undefined,
        ArrowLeft: () => row.ariaExpanded === "true" && !row.hasAttribute("data-leading") ? this.#fold(entry, true) : this.#choose(entry.above),
      } : {}),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  // ------------------------------------------------ details and the divider
  #detail(): void {
    const entry = this.#entries.get(this.#state.selected ?? "");
    if (!entry) { this.#details.replaceChildren(element("p", { class: "records-quiet" }, "Choose an entry to see its details.")); return; }
    const hidden = new Set([this.#field("key"), this.#field("parent"), this.#field("name"), this.#field("text")]);
    const text = this.#value(entry, "text");
    const open = element("button", { type: "button", class: "records-main" }, "Open in the editor");
    open.addEventListener("click", () => this.#open(entry));
    this.#details.replaceChildren(element("h2", {}, this.#label(entry)), ...(text ? [element("p", {}, text)] : []),
      element("dl", {}, ...this.#data!.fields.filter(({ name }) => !hidden.has(name) && shown(entry.record[name])).flatMap(({ name, label }) => [element("dt", {}, label), element("dd", {}, shown(entry.record[name]))])), ...(this.#value(entry, "path") ? [open] : []));
    this.#details.scrollTop = 0;
  }

  #beside(): boolean { return getComputedStyle(this.#body).flexDirection === "row"; }
  #turned(): void {
    this.#divider.setAttribute("aria-orientation", this.#beside() ? "vertical" : "horizontal");
    // The size may change because the view was dragged to another place: what is chosen stays chosen, and in sight.
    const entry = this.#entries.get(this.#state.selected ?? "");
    if (entry && this.contains(document.activeElement)) this.#seen(this.#element(entry));
  }
  #share(share: number): void {
    this.#state.share = Math.round(Math.max(15, Math.min(85, share)));
    this.#body.style.setProperty("--share", `${this.#state.share}%`);
    this.#divider.setAttribute("aria-valuenow", String(this.#state.share));
  }
  #divided(): void {
    this.#divider.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.#divider.setPointerCapture(event.pointerId);
      const move = ({ clientX, clientY }: PointerEvent): void => {
        const box = this.#body.getBoundingClientRect();
        this.#share(this.#beside() ? 100 * (clientX - box.left) / box.width : 100 * (clientY - box.top) / box.height);
      };
      this.#divider.addEventListener("pointermove", move);
      this.#divider.addEventListener("lostpointercapture", () => { this.#divider.removeEventListener("pointermove", move); this.#tell(); }, { once: true });
    });
    this.#divider.addEventListener("keydown", (event) => {
      const step = { ArrowUp: -5, ArrowLeft: -5, ArrowDown: 5, ArrowRight: 5, Home: -100, End: 100 }[event.key];
      if (!step) return;
      event.preventDefault();
      this.#share(this.#state.share + step);
      this.#tell();
    });
  }
}

define("editor-records", EditorRecords);
declare global { interface HTMLElementTagNameMap { "editor-records": EditorRecords } }
