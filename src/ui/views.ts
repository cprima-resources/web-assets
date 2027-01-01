// Renderers for the data contracts of contracts.js. None of them knows where its data comes from.
//   <ui-dictionary>   terms by letter, with a search and related terms         dictionary/1
//   <ui-catalog>      packages: filter box, sorting, one package whole         catalog/1
//   <ui-graph>        what needs what, from left to right                       graph/1
//   <ui-tracker>      entries with filters, as a timeline or as a board         timeline/1
//   <ui-code-explorer>  files with the parts they consist of, and findings        code/1
//   <ui-comparison>   two states, below each other or side by side              comparison/1
//   <ui-trace>        a procedure, step by step                                 trace/1
// assessment/1 is drawn by <ui-quiz> of games.js, and timeline/1 also by <ui-timeline> of press.js.
// Each takes data from the attribute "src" or the property "data". Data that breaks its contract is refused, with the place of the fault.
import { checked, type Catalog, type CodeFile, type CodeNode, type Dictionary, type Graph, type History, type Package, type Trace, type Code, type Comparison, type DataRecord, type RecordField } from "./contracts.js";
import { svg, table } from "./charts.js";
import { dictionaryOf } from "./definition.js";
import "./filter.js";
import { type UiTimeline } from "./press.js";
import { define, element, fits } from "./util.js";
import { View } from "./view.js";

const grouped = <Item, Key>(items: Item[], key: (item: Item) => Key): Map<Key, Item[]> => {
  const all = new Map<Key, Item[]>();
  for (const item of items) { const name = key(item); all.set(name, [...(all.get(name) ?? []), item]); }
  return all;
};
const plural = (count: number, one: string, many = `${one}s`): string => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;
const button = (words: string, run: () => void, more: Record<string, string> = {}): HTMLButtonElement => {
  const made = element("button", { type: "button", class: "ui-button", ...more }, words);
  made.addEventListener("click", run);
  return made;
};
const field = (label: string, control: HTMLElement): HTMLElement => element("label", { class: "ui-field" }, element("span", {}, label), control);
const search = (label: string, change: () => void): [HTMLElement, HTMLInputElement] => {
  const input = element("input", { type: "search", autocomplete: "off", spellcheck: "false" });
  input.addEventListener("input", change);
  return [field(label, input), input];
};
const choice = (label: string, options: [string, string][], change: () => void): [HTMLElement, HTMLSelectElement] => {
  const select = element("select", {}, ...options.map(([value, words]) => element("option", { value }, words)));
  select.addEventListener("change", change);
  return [field(label, select), select];
};
export const counted = (values: string[]): [string, number][] => {
  const all = new Map<string, number>();
  for (const value of values) all.set(value, (all.get(value) ?? 0) + 1);
  return [...all].sort(([a], [b]) => a.localeCompare(b, "en"));
};
const nothing = (words: string, reset: () => void): HTMLElement => element("div", { class: "ui-nothing" }, element("p", {}, words), button("Show all", reset));

// ------------------------------------------------ dictionary
export class UiDictionary extends View<"dictionary"> {
  protected readonly contract = "dictionary";
  /** Definitions with sources are a dictionary, too. */
  protected override accept(data: unknown): Dictionary {
    return (data as { contract?: unknown } | null)?.contract === "definitions/1" ? dictionaryOf(checked("definitions", data)) : super.accept(data);
  }
  protected draw({ title, terms }: Dictionary): void {
    const sorted = [...terms].sort((a, b) => a.term.localeCompare(b.term, "en"));
    const [line, input] = search("Find a term", () => show());
    const categories = counted(terms.flatMap(({ category }) => category ?? []));
    const [group, select] = choice("Subject", [["", "All subjects"], ...categories.map(([name, count]): [string, string] => [name, `${name} (${count})`])], () => show());
    const state = element("p", { role: "status", class: "ui-view-state" });
    const place = element("div", {});
    const go = (id: string): void => {
      if (!place.querySelector(`[data-term="${CSS.escape(id)}"]`)) { input.value = ""; select.value = ""; show(); }
      const target = place.querySelector<HTMLElement>(`[data-term="${CSS.escape(id)}"]`)!;
      target.focus();
      target.scrollIntoView({ block: "center" });
    };
    const show = (): void => {
      const found = sorted.filter(({ term, definition, category, also = [] }) => (!select.value || category === select.value) && fits([term, definition, ...also].join(" "), input.value));
      state.textContent = found.length === terms.length ? plural(terms.length, "term") : `${found.length} of ${plural(terms.length, "term")}`;
      const letters = grouped(found, ({ term }) => term[0]!.toUpperCase());
      place.replaceChildren(...(found.length ? [...letters].map(([letter, entries]) => element("section", { class: "ui-letter" }, element("h3", {}, letter), element("dl", {}, ...entries.map(({ id, term, definition, category, also, related, source }) => element("div", { "data-term": id, tabindex: "-1" },
        element("dt", {}, term, ...(also?.length ? [element("small", {}, ` also: ${also.join(", ")}`)] : [])),
        element("dd", {}, definition, ...(category ? [" ", element("span", { class: "ui-tag" }, category)] : []), ...(source ? [element("small", {}, ` Source: ${source}`)] : [])),
        ...(related?.length ? [element("dd", { class: "ui-related" }, "See also: ", ...related.flatMap((other, at) => [...(at ? [", "] : []), button(terms.find((one) => one.id === other)!.term, () => go(other), { class: "ui-link" })]))] : [])))))) : [nothing("No term fits.", () => { input.value = ""; select.value = ""; show(); input.focus(); })]));
    };
    this.replaceChildren(element("section", { class: "ui-view", "aria-label": title }, element("div", { class: "ui-view-bar" }, line, group), state, place));
    show();
  }
}

/** The box for filter expressions, for the items of a view. "left" gives the items that remain. */
function filterBox<Item>(view: HTMLElement, title: string, items: Item[], fields: RecordField[], record: (item: Item) => DataRecord, examples: [string, string][], change: () => void): { box: HTMLElementTagNameMap["ui-filter-box"]; left: () => Item[] } {
  const box = document.createElement("ui-filter-box");
  const param = view.getAttribute("param");
  if (param) box.setAttribute("param", param);
  const query = view.getAttribute("query");
  if (query) box.setAttribute("value", query);
  const of = new Map(items.map((item) => [record(item), item]));
  box.data = { contract: "records/1", title, fields, records: [...of.keys()], examples: examples.map(([filter, text]) => ({ filter, text })) };
  box.addEventListener("ui-filtered", change);
  box.addEventListener("ui-view", (event) => event.stopPropagation()); // the view reports for itself
  return { box, left: () => box.records.map((one) => of.get(one)!) };
}
const column = (name: string, label: string, type: RecordField["type"] = "text"): RecordField => ({ name, label, type });

// ------------------------------------------------ catalog
const newest = (one: Package): Package["releases"][number] => one.releases.find(({ state }) => state === "current") ?? one.releases[0]!;
const number = (value: number | null): string => value === null ? "not known" : value.toLocaleString("en");

/** The packages a package needs, directly or through others, as a graph. What is not in the catalog stands there, too, and is called so. */
export function graphOf(catalog: Catalog, id: string): Graph {
  const byName = new Map(catalog.packages.flatMap((one): [string, Package][] => [[one.id.toLowerCase(), one], [one.name.toLowerCase(), one]]));
  const start = byName.get(id.toLowerCase());
  if (!start) throw new Error(`there is no package "${id}"`);
  const nodes = new Map<string, Graph["nodes"][number]>();
  const edges: Graph["edges"] = [];
  const open = [start];
  nodes.set(start.id, { id: start.id, label: start.name, kind: "start", note: newest(start).version });
  for (let one = open.shift(); one; one = open.shift()) {
    const seen = new Set<string>();
    for (const { name, range } of newest(one).dependencies) {
      const other = byName.get(name.toLowerCase());
      const key = other?.id ?? name;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!nodes.has(key)) {
        nodes.set(key, { id: key, label: other?.name ?? name, note: other ? newest(other).version : "not in this catalog" });
        if (other) open.push(other);
      }
      edges.push({ from: one.id, to: key, ...(range ? { label: range } : {}) });
    }
  }
  return { contract: "graph/1", title: `What ${start.name} needs`, nodes: [...nodes.values()], edges };
}

export class UiCatalog extends View<"catalog"> {
  protected readonly contract = "catalog";
  #open?: (id: string) => void;
  /** Shows one package; nothing shows the list again. */
  show(id?: string): void { this.#open?.(id ?? ""); }

  protected draw(catalog: Catalog): void {
    const { title, source, packages } = catalog;
    let most = 20;
    const change = (): void => { most = 20; show(); };
    const often = counted(packages.flatMap((one) => one.tags))[0]?.[0];
    const { box, left } = filterBox(this, "packages", packages,
      [column("name", "Name"), column("summary", "What it does"), column("version", "Newest version"), column("released", "Day of the newest version"), column("state", "State of the newest version"), column("licence", "Licence"),
        column("author", "Authors", "list"), column("tag", "Tags", "list"), column("needs", "Packages it needs", "list"), column("downloads", "Downloads", "number"), column("releases", "Number of versions", "number")],
      (one) => { const release = newest(one); return { name: one.name, summary: one.summary, version: release.version, released: release.date, state: release.state ?? null, licence: one.license, author: one.authors, tag: one.tags, needs: release.dependencies.map(({ name }) => name), downloads: one.downloads, releases: one.releases.length }; },
      [...(often ? [[`tag == "${often}"`, "Packages with this tag"] as [string, string]] : []), ["downloads > 100000 and not needs", "Many downloads, and it needs no other package"], ["released ~ 2026", "The newest version is from 2026"], ["not licence", "No licence is stated"]], change);
    const [orders, order] = choice("Order", [["downloads", "Most downloads"], ["date", "Newest release"], ["name", "Name"]], change);
    const state = element("p", { class: "ui-view-state" }, `Source: ${source}.`);
    const place = element("div", {});
    const bar = element("div", { class: "ui-view-bar" }, orders, state);
    const whole = element("section", { class: "ui-view", "aria-label": title }, box, bar, place);
    const reset = (): void => { box.value = ""; box.focus(); };
    const order_ = { downloads: (a: Package, b: Package): number => (b.downloads ?? -1) - (a.downloads ?? -1), date: (a: Package, b: Package): number => (newest(b).date ?? "").localeCompare(newest(a).date ?? ""), name: (): number => 0 };
    const show = (): void => {
      const found = left()
        .sort((a, b) => order_[order.value as keyof typeof order_](a, b) || a.name.localeCompare(b.name, "en"));
      const entries = found.slice(0, most).map((one) => {
        const release = newest(one);
        return element("li", {}, element("h3", {}, button(one.name, () => open(one.id), { class: "ui-link" }), " ", element("span", { class: "ui-version" }, release.version), ...(release.state && release.state !== "current" ? [" ", element("span", { class: "ui-tag" }, release.state)] : [])),
          element("p", {}, one.summary || element("em", {}, "No description.")),
          element("dl", { class: "ui-facts-line" }, ...([["Downloads", number(one.downloads)], ["Released", release.date ?? "not known"], ["Licence", one.license ?? "not stated"], ["Needs", String(new Set(release.dependencies.map(({ name }) => name)).size)]] as const).map(([name, value]) => element("div", {}, element("dt", {}, name), element("dd", {}, value)))),
          ...(one.tags.length ? [element("p", { class: "ui-tags" }, ...one.tags.map((word) => element("span", { class: "ui-tag" }, word)))] : []));
      });
      place.replaceChildren(...(entries.length ? [element("ol", { class: "ui-packages" }, ...entries)] : [nothing("No package fits.", reset)]), ...(found.length > most ? [button(`Show ${Math.min(20, found.length - most)} more`, () => {
        const before = most;
        most += 20;
        show();
        place.querySelectorAll<HTMLElement>(".ui-packages h3 button")[before]?.focus();
      }, { class: "ui-button ui-more" })] : []));
      bar.hidden = box.hidden = false;
    };
    const open = (id: string, asked = true): void => {
      const one = packages.find((other) => other.id === id);
      this.dispatchEvent(new CustomEvent("ui-open", { bubbles: true, detail: { id } }));
      if (!one) { show(); box.focus(); return; }
      bar.hidden = box.hidden = true;
      const view = this.#package(catalog, one, open);
      place.replaceChildren(view);
      if (asked) view.querySelector<HTMLElement>("h2")!.focus(); // not when the page opens: it would jump here
    };
    this.#open = open;
    this.replaceChildren(whole);
    show();
    const first = this.getAttribute("package");
    if (first) open(first, false);
  }

  #package(catalog: Catalog, one: Package, open: (id: string) => void): HTMLElement {
    const release = newest(one);
    const known = new Map(catalog.packages.flatMap((other): [string, Package][] => [[other.id.toLowerCase(), other], [other.name.toLowerCase(), other]]));
    const link = (name: string): Node | string => { const other = known.get(name.toLowerCase()); return other ? button(name, () => open(other.id), { class: "ui-link" }) : `${name} (not in this catalog)`; };
    const needed = catalog.packages.filter((other) => newest(other).dependencies.some(({ name }) => known.get(name.toLowerCase()) === one));
    const groups = grouped(release.dependencies, ({ group }) => group ?? "");
    const lines = (rows: (Node | string)[][], head: string[], label: string): HTMLElement => {
      const made = table(label, head, rows.map((row) => row.map((cell) => typeof cell === "string" ? cell : "")));
      // Cells with links: the table of the charts knows only text, so they are put in afterwards.
      made.querySelectorAll("tbody tr").forEach((line, at) => [...line.children].forEach((cell, which) => { const content = rows[at]![which]!; if (typeof content !== "string") cell.replaceChildren(content); }));
      return made;
    };
    return element("article", { class: "ui-package" }, button("All packages", () => open("")),
      element("h2", { tabindex: "-1" }, one.name, " ", element("span", { class: "ui-version" }, release.version)),
      element("p", {}, one.summary || element("em", {}, "No description.")),
      ...(release.state && release.state !== "current" ? [element("p", { class: "ui-warning" }, element("strong", {}, `This release is ${release.state}. `), release.note ?? "")] : []),
      element("dl", { class: "ui-facts-line" }, ...([["Downloads", number(one.downloads)], ["Licence", one.license ?? "not stated"], ["By", one.authors.join(", ") || "not stated"], ["Released", release.date ?? "not known"]] as const).map(([name, value]) => element("div", {}, element("dt", {}, name), element("dd", {}, value)))),
      ...(one.tags.length ? [element("p", { class: "ui-tags" }, ...one.tags.map((word) => element("span", { class: "ui-tag" }, word)))] : []),
      element("h3", {}, "Needs"), ...(release.dependencies.length ? [...groups].map(([group, entries]) => element("div", {}, ...(group ? [element("h4", {}, group)] : []), lines(entries.map(({ name, range }) => [link(name), range || "any"]), ["Package", "Versions"], `What ${one.name} needs${group ? ` with ${group}` : ""}`))) : [element("p", {}, "Nothing else.")]),
      element("h3", {}, "Needed by"), needed.length ? element("ul", { class: "ui-names" }, ...needed.map((other) => element("li", {}, link(other.name)))) : element("p", {}, "No package of this catalog."),
      element("h3", {}, "Versions"), lines(one.releases.map(({ version, date, state, note }) => [version, date ?? "not known", [state ?? "", note ?? ""].filter(Boolean).join(": ") || "–"]), ["Version", "Released", "State"], `Versions of ${one.name}`));
  }
}

// ------------------------------------------------ graph
export class UiGraph extends View<"graph"> {
  protected readonly contract = "graph";
  protected draw({ title, nodes, edges }: Graph): void {
    const name = (id: string): string => nodes.find((node) => node.id === id)!.label;
    const list = element("details", nodes.length > 60 ? { open: "" } : {}, element("summary", {}, "The connections as a table"), table(title, ["From", "To", "What"], edges.length ? edges.map(({ from, to, label }) => [name(from), name(to), label ?? ""]) : nodes.map(({ label }) => [label, "–", "needs nothing"])));
    const around = cycles(nodes.map(({ id }) => id), edges);
    const notes = around.length ? [element("p", { class: "ui-warning" }, element("strong", {}, "This goes in a circle: "), [...around[0]!, around[0]![0]!].map(name).join(" → "))] : [];
    if (nodes.length > 60) { this.replaceChildren(element("section", { class: "ui-view", "aria-label": title }, element("h3", {}, title), element("p", {}, `${nodes.length} things are too many for a picture that can be read; here is the table.`), ...notes, list)); return; }

    // Each node stands one column right of the last one that leads to it; lines back to the left belong to a circle.
    const back = new Set(around.flatMap((circle) => [`${circle.at(-1)}\n${circle[0]}`]));
    const forward = edges.filter(({ from, to }) => from !== to && !back.has(`${from}\n${to}`));
    const column = new Map(nodes.map(({ id }) => [id, 0]));
    for (let round = 0, moved = true; moved && round <= nodes.length; round++) {
      moved = false;
      for (const { from, to } of forward) if (column.get(to)! <= column.get(from)!) { column.set(to, column.get(from)! + 1); moved = true; }
    }
    const columns = [...grouped(nodes, ({ id }) => column.get(id)!)].sort(([a], [b]) => a - b).map(([, all]) => all);
    const row = new Map<string, number>();
    for (const all of columns) { // near the middle of what leads to them, so that fewer lines cross
      const wish = new Map(all.map(({ id }, at) => { const before = forward.filter(({ to }) => to === id).map(({ from }) => row.get(from)).filter((one) => one !== undefined); return [id, before.length ? before.reduce((sum, one) => sum + one, 0) / before.length : at]; }));
      all.sort((a, b) => wish.get(a.id)! - wish.get(b.id)!);
      all.forEach(({ id }, at) => row.set(id, at - (all.length - 1) / 2));
    }
    const [wide, high, gap, space] = [190, 50, 70, 16];
    const tall = Math.max(...columns.map((all) => all.length)) * (high + space) - space + 4;
    const at = (id: string): [number, number] => [2 + columns.findIndex((all) => all.some((node) => node.id === id)) * (wide + gap), tall / 2 + row.get(id)! * (high + space) - high / 2];
    const below = back.size ? 30 : 0; // room for the line that leads back below the boxes
    const picture = svg("svg", { viewBox: `0 0 ${columns.length * (wide + gap) - gap + 4} ${tall + below}`, style: `width: ${columns.length * (wide + gap) - gap + 4}px`, role: "group", "aria-label": title });
    const ways = edges.map(({ from, to }) => {
      const [[ax, ay], [bx, by]] = [at(from), at(to)];
      const [x, y, u, v] = [ax + wide, ay + high / 2, bx, by + high / 2];
      const d = bx > ax ? `M${x} ${y}C${x + gap / 2} ${y} ${u - gap / 2} ${v} ${u} ${v}` : `M${ax + wide / 2} ${ay + high}C${ax + wide / 2} ${ay + high + 30} ${bx + wide / 2} ${by + high + 30} ${bx + wide / 2} ${by + high}`;
      return svg("path", { class: `ui-way${bx > ax ? "" : " ui-way-back"}`, d });
    });
    const said = element("output", { class: "ui-chart-value" }, "Point at a part, touch it, or use the arrow keys.");
    const clip = (words: string, most: number): string => words.length > most ? `…${words.slice(1 - most)}` : words; // the end of a name tells more than its beginning
    const parts = nodes.map(({ id, label, note }, which) => {
      const [x, y] = at(id);
      const to = edges.filter((edge) => edge.from === id).map((edge) => name(edge.to));
      const from = edges.filter((edge) => edge.to === id).map((edge) => name(edge.from));
      const words = `${label}${note ? `, ${note}` : ""}. ${to.length ? `Needs ${to.join(", ")}.` : "Needs nothing."}${from.length ? ` Needed by ${from.join(", ")}.` : ""}`;
      const part = svg("g", { class: "ui-chart-part", role: "img", "aria-label": words, tabindex: which ? "-1" : "0" }, svg("rect", { class: "ui-step", x, y, width: wide, height: high, rx: 4 }), svg("text", { x: x + 10, y: note ? y + 21 : y + 30 }, clip(label, 21)), ...(note ? [svg("text", { class: "ui-node-note", x: x + 10, y: y + 40 }, clip(note, 24))] : []));
      const choose = (): void => {
        parts.forEach((other) => { other.toggleAttribute("data-chosen", other === part); other.setAttribute("tabindex", other === part ? "0" : "-1"); });
        edges.forEach((edge, index) => ways[index]!.toggleAttribute("data-chosen", edge.from === id || edge.to === id));
        said.textContent = words;
      };
      part.addEventListener("pointerenter", choose);
      part.addEventListener("focus", choose);
      part.addEventListener("click", () => { part.focus(); this.dispatchEvent(new CustomEvent("ui-open", { bubbles: true, detail: { id } })); });
      return part;
    });
    const near = (from: number, key: string): number => {
      const [x, y] = at(nodes[from]!.id);
      const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[key];
      if (!way) return -1;
      let [best, least] = [-1, Infinity];
      nodes.forEach(({ id }, other) => {
        const [u, v] = at(id);
        const [along, across] = way[0] ? [(u - x) * way[0]!, Math.abs(v - y)] : [(v - y) * way[1]!, Math.abs(u - x)];
        const far = along + across * (way[0] ? 1 : 100);
        if (along > 1 && far < least) [best, least] = [other, far];
      });
      return best;
    };
    picture.append(...ways, ...parts);
    picture.addEventListener("keydown", (event) => {
      const from = parts.findIndex((part) => part.contains(event.target as Node));
      const to = near(from, (event as KeyboardEvent).key);
      if (to >= 0) { event.preventDefault(); parts[to]!.focus(); parts[to]!.scrollIntoView({ block: "nearest", inline: "nearest" }); } else if (/^Arrow/.test((event as KeyboardEvent).key)) event.preventDefault();
    });
    this.replaceChildren(element("section", { class: "ui-view", "aria-label": title }, element("h3", {}, title), ...notes, element("div", { class: "ui-wide-picture", tabindex: "0", role: "region", "aria-label": "Picture that can be moved sideways" }, picture), said, list));
  }
}

/** Ways that come back to where they began; each as the list of what lies on it. */
export function cycles(ids: string[], edges: { from: string; to: string }[]): string[][] {
  const found: string[][] = [];
  const state = new Map<string, "open" | "done">();
  const way: string[] = [];
  const walk = (id: string): void => {
    state.set(id, "open");
    way.push(id);
    for (const { to } of edges.filter(({ from }) => from === id)) {
      if (state.get(to) === "open") found.push(way.slice(way.indexOf(to)));
      else if (!state.has(to)) walk(to);
    }
    way.pop();
    state.set(id, "done");
  };
  for (const id of ids) if (!state.has(id)) walk(id);
  return found;
}

// ------------------------------------------------ tracker
export class UiTracker extends View<"timeline"> {
  protected readonly contract = "timeline";
  protected draw(history: History): void {
    const { title, events } = history;
    const change = (): void => show();
    const { box, left } = filterBox(this, "entries", events,
      [column("title", "Title"), column("id", "Number"), column("kind", "Kind"), column("state", "State"), column("who", "Who"), column("date", "Day"), column("text", "Text"), column("label", "Labels", "list")],
      (one) => ({ title: one.title, id: one.id, kind: one.kind ?? null, state: one.state ?? null, who: one.who ?? null, date: one.date, text: one.text ?? null, label: one.labels ?? [] }),
      [...counted(events.flatMap((one) => one.state ?? [])).slice(0, 1).map(([name]): [string, string] => [`state == "${name}"`, "Entries in this state"]), ...counted(events.flatMap((one) => one.labels ?? [])).slice(0, 1).map(([name]): [string, string] => [`label == "${name}"`, "Entries with this label"]), ["not label", "Nobody has sorted these yet"]], change);
    const [forms, form] = choice("Show as", [["timeline", "Timeline"], ["board", "Board"]], change);
    form.value = this.getAttribute("form") === "board" ? "board" : "timeline";
    const place = element("div", {});
    const reset = (): void => { box.value = ""; box.focus(); };
    const show = (): void => {
      const found = left();
      if (!found.length) { place.replaceChildren(nothing("No entry fits.", reset)); return; }
      if (form.value === "timeline") {
        const line = document.createElement("ui-timeline") as UiTimeline;
        line.data = { ...history, events: found };
        place.replaceChildren(line);
        return;
      }
      const columns = grouped(found, (one) => one.state ?? "without a state");
      place.replaceChildren(element("div", { class: "ui-board", tabindex: "0", role: "region", "aria-label": "Board, can be moved sideways" }, ...[...columns].map(([name, all]) => element("section", {}, element("h3", {}, `${name} (${all.length})`), element("ul", {}, ...all.slice(0, 15).map((one) => element("li", {}, element("strong", {}, one.title), element("small", {}, `${one.id}${one.who ? `, ${one.who}` : ""}, ${one.date.slice(0, 10)}`), ...(one.labels?.length ? [element("span", { class: "ui-tags" }, ...one.labels.map((word) => element("span", { class: "ui-tag" }, word)))] : [])))), ...(all.length > 15 ? [element("p", {}, `and ${all.length - 15} more; use the filters`)] : [])))));
    };
    this.replaceChildren(element("section", { class: "ui-view", "aria-label": title }, box, element("div", { class: "ui-view-bar" }, forms), place));
    show();
  }
}

// ------------------------------------------------ code
export class UiCodeExplorer extends View<"code"> {
  protected readonly contract = "code";
  protected draw({ title, files }: Code): void {
    const place = element("div", { class: "ui-code-parts" });
    const [picker, select] = choice("File", files.map(({ path, findings }, at): [string, string] => [String(at), `${path}${findings.length ? ` (${plural(findings.length, "finding")})` : ""}`]), () => show(files[Number(select.value)]!));
    const show = (file: CodeFile): void => {
      const lines = file.text.split("\n").map((text, at) => element("li", { "data-line": String(at + 1) }, element("code", {}, text || " ")));
      const text = element("ol", { class: "ui-lines", tabindex: "0", "aria-label": `Text of ${file.path}` }, ...lines);
      const state = element("p", { role: "status", class: "ui-view-state" }, `${plural(lines.length, "line")}, ${file.language}`);
      const mark = (from: number, to: number, words: string): void => {
        lines.forEach((line, at) => line.toggleAttribute("data-chosen", at + 1 >= from && at + 1 <= to));
        text.scrollTo({ top: lines[from - 1]!.offsetTop - text.offsetTop - 40 });
        state.textContent = words;
      };
      for (const { line, severity, code } of file.findings) { lines[line - 1]!.dataset.severity = severity; lines[line - 1]!.append(element("small", {}, ` ${severity}: ${code}`)); }
      // The parts inside are made when a part is opened: a program has thousands of them.
      const branch = (nodes: CodeNode[]): HTMLElement => element("ul", {}, ...nodes.map((node) => {
        const words = [element("span", {}, node.label), ...(node.label === node.kind ? [] : [" ", element("small", {}, node.kind)])];
        const where = (): void => mark(node.from, node.to, `${node.label}, ${node.kind}: ${node.from === node.to ? `line ${node.from}` : `lines ${node.from} to ${node.to}`}`);
        if (!node.children?.length) { const leaf = element("button", { type: "button", class: "ui-leaf" }, ...words); leaf.addEventListener("click", where); return element("li", {}, leaf); }
        const inside = element("details", {}, element("summary", {}, ...words));
        inside.addEventListener("toggle", () => { if (inside.open && inside.children.length === 1) inside.append(branch(node.children!)); });
        inside.firstElementChild!.addEventListener("click", where);
        return element("li", {}, inside);
      }));
      const sorted = [...file.findings].sort((a, b) => a.line - b.line);
      place.replaceChildren(element("nav", { class: "ui-branches", "aria-label": "Parts of the file" }, file.tree.length ? branch(file.tree) : element("p", {}, "No parts are known.")), element("div", {}, state, text),
        element("section", { class: "ui-findings", "aria-label": "Findings" }, element("h3", {}, plural(sorted.length, "finding")), ...(sorted.length ? [element("ul", {}, ...sorted.map(({ line, severity, code, message }) => {
          const jump = element("button", { type: "button", "data-severity": severity }, element("strong", {}, `${severity[0]!.toUpperCase()}${severity.slice(1)}, line ${line}`), " ", element("small", {}, code), element("span", {}, message));
          jump.addEventListener("click", () => mark(line, line, `Line ${line}: ${message}`));
          return element("li", {}, jump);
        }))] : [element("p", {}, "Nothing was found.")])));
    };
    this.replaceChildren(element("section", { class: "ui-view", "aria-label": title }, element("div", { class: "ui-view-bar" }, picker), place));
    show(files[0]!);
  }
}

// ------------------------------------------------ comparison
export class UiComparison extends View<"comparison"> {
  protected readonly contract = "comparison";
  protected draw({ title, before, after, files }: Comparison): void {
    const count = (lines: string[], sign: string): number => lines.filter((line) => line.startsWith(sign)).length;
    const sums = files.map(({ hunks }) => { const lines = hunks.flatMap((hunk) => hunk.lines); return [count(lines, "+"), count(lines, "-")] as const; });
    const [forms, form] = choice("Show", [["below", "Below each other"], ["beside", "Side by side"]], () => show());
    form.value = this.getAttribute("form") === "beside" ? "beside" : "below";
    const place = element("div", {});
    const cell = (line: number | undefined, sign: string, text: string | undefined): HTMLElement[] => [element("td", { class: "ui-line-number" }, line === undefined ? "" : String(line)), element("td", { class: "ui-diff-text", ...(text === undefined ? { "data-sign": "none" } : sign === "+" ? { "data-sign": "plus" } : sign === "-" ? { "data-sign": "minus" } : {}) }, ...(text === undefined ? [] : [element("span", { class: "ui-sign" }, sign), element(sign === "+" ? "ins" : sign === "-" ? "del" : "span", {}, text)]))];
    const rows = (hunk: Comparison["files"][number]["hunks"][number], beside: boolean): HTMLElement[] => {
      let [old, now] = [hunk.oldStart, hunk.newStart];
      const made = [element("tr", { class: "ui-hunk" }, element("th", { colspan: beside ? "4" : "3", scope: "colgroup" }, `From line ${hunk.oldStart || hunk.newStart}${hunk.heading ? `: ${hunk.heading}` : ""}`))];
      const [minus, plus]: [string[], string[]] = [[], []];
      const flush = (): void => { // lines that went and lines that came stand beside each other
        for (let at = 0; at < Math.max(minus.length, plus.length); at++) made.push(element("tr", {}, ...cell(at < minus.length ? old + at : undefined, "-", minus[at]), ...cell(at < plus.length ? now + at : undefined, "+", plus[at])));
        old += minus.length; now += plus.length;
        minus.length = plus.length = 0;
      };
      for (const line of hunk.lines) {
        const [sign, text] = [line[0]!, line.slice(1)];
        if (beside) {
          if (sign === "-") minus.push(text);
          else if (sign === "+") plus.push(text);
          else { flush(); made.push(element("tr", {}, ...cell(old++, " ", text), ...cell(now++, " ", text))); }
          continue;
        }
        const [, content] = cell(undefined, sign, text);
        made.push(element("tr", {}, element("td", { class: "ui-line-number" }, sign === "+" ? "" : String(old++)), element("td", { class: "ui-line-number" }, sign === "-" ? "" : String(now++)), content!));
      }
      flush();
      return made;
    };
    const show = (): void => {
      const beside = form.value === "beside";
      place.replaceChildren(...files.map(({ path, before: old, state, hunks }, at) => element("details", { open: "", class: "ui-changed" }, element("summary", {}, element("strong", {}, path), ` ${state}${old ? `, was ${old}` : ""} `, element("span", { class: "ui-version" }, `+${sums[at]![0]} −${sums[at]![1]}`)),
        hunks.length ? element("div", { class: "ui-diff", tabindex: "0", role: "region", "aria-label": `Changes in ${path}` }, element("table", { "data-form": beside ? "beside" : "below" }, element("caption", { class: "ui-for-readers" }, `Changes in ${path}`), element("thead", { class: "ui-for-readers" }, element("tr", {}, ...(beside ? ["Line before", before, "Line after", after] : ["Line before", "Line after", "Text"]).map((words) => element("th", { scope: "col" }, words)))), element("tbody", {}, ...hunks.flatMap((hunk) => rows(hunk, beside))))) : element("p", {}, state === "renamed" ? "Only the name changed." : "No lines to show."))));
    };
    const [plus, minus] = [0, 1].map((which) => sums.reduce((all, one) => all + one[which as 0 | 1], 0));
    this.replaceChildren(element("section", { class: "ui-view", "aria-label": title }, element("div", { class: "ui-view-bar" }, forms), element("p", { class: "ui-view-state" }, `${plural(files.length, "file")} changed between ${before} and ${after}: ${plural(plus!, "line")} came, ${plural(minus!, "line")} went.`), place));
    show();
  }
}

// ------------------------------------------------ trace
export class UiTrace extends View<"trace"> {
  protected readonly contract = "trace";
  protected draw({ title, summary, lines, steps }: Trace): void {
    let at = 0;
    const code = lines.map((text) => element("li", {}, element("code", {}, text)));
    const names = [...new Set(steps.flatMap(({ values }) => Object.keys(values)))];
    const state = element("p", { role: "status", class: "ui-view-state" });
    const values = element("div", {});
    const range = element("input", { type: "range", min: "1", max: String(steps.length), value: "1" });
    const go = (to: number): void => {
      at = Math.max(0, Math.min(steps.length - 1, to));
      const step = steps[at]!;
      code.forEach((line, which) => { line.toggleAttribute("data-chosen", which + 1 === step.line); if (which + 1 === step.line) line.setAttribute("aria-current", "step"); else line.removeAttribute("aria-current"); });
      state.textContent = `Step ${at + 1} of ${steps.length}, line ${step.line}. ${step.text}`;
      const before = steps[at - 1]?.values ?? {};
      values.replaceChildren(table("Values in this step", ["Name", "Value", "Change"], names.map((name) => [name, step.values[name] === null || step.values[name] === undefined ? "–" : String(step.values[name]), at && (step.values[name] ?? null) !== (before[name] ?? null) ? `was ${before[name] ?? "–"}` : ""])));
      range.value = String(at + 1);
      back.disabled = first.disabled = at === 0;
      next.disabled = last.disabled = at === steps.length - 1;
    };
    const first = button("First", () => go(0));
    const back = button("Back", () => go(at - 1));
    const next = button("Next", () => go(at + 1));
    const last = button("Last", () => go(steps.length - 1));
    range.addEventListener("input", () => go(Number(range.value) - 1));
    this.replaceChildren(element("section", { class: "ui-view", "aria-label": title }, element("h3", {}, title), element("p", {}, summary), element("div", { class: "ui-trace" }, element("ol", { class: "ui-lines", "aria-label": "The procedure" }, ...code), values),
      element("div", { class: "ui-game-controls" }, first, back, next, last, field("Step", range)), state));
    go(0);
  }
}

define("ui-dictionary", UiDictionary);
define("ui-catalog", UiCatalog);
define("ui-graph", UiGraph);
define("ui-tracker", UiTracker);
define("ui-code-explorer", UiCodeExplorer);
define("ui-comparison", UiComparison);
define("ui-trace", UiTrace);
declare global {
  interface HTMLElementTagNameMap { "ui-dictionary": UiDictionary; "ui-catalog": UiCatalog; "ui-graph": UiGraph; "ui-tracker": UiTracker; "ui-code-explorer": UiCodeExplorer; "ui-comparison": UiComparison; "ui-trace": UiTrace }
}
