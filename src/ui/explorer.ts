// The layout "explorer": many records to search, filter and inspect. The parts are looked up in the page; every part that
// is not there is left out. Addresses: "#/" all records, "#/in/<category>", "#/record/<id>".
import { element, escape, region, slug } from "./util.js";
import { matches } from "./search.js";
import type { Facet } from "./search.js";
import { notify } from "./notify.js";
import "./tree.js";
import "./toc.js";
import "./breadcrumbs.js";
import "./status.js";
import "./console.js";
import "./state.js";
import "./code.js";

export interface ExplorerRecord {
  id: string;
  title: string;
  summary: string;
  category: string;
  /** Shown in the inspector, and used by the filters. */
  properties: Record<string, string | string[]>;
  sections: { title: string; text: string; code?: string }[];
}
export interface Explorer {
  /** One and many of them, for instance ["rule", "rules"]. */
  noun: [string, string];
  records: () => Promise<ExplorerRecord[]>;
  /** The properties to filter by: key and title. */
  filters: Record<string, string>;
  /** Instead of the usual look: what stands for a record in the list, and the record itself. */
  card?: (record: ExplorerRecord) => Node;
  article?: (record: ExplorerRecord) => HTMLElement;
}

export function startExplorer({ noun, records: load, filters: wanted, card, article: whole }: Explorer): void {
  const main = region("main")!;
  const sidebar = region("sidebar");
  const aside = region("aside");
  const toolbar = region("toolbar");
  const search = sidebar?.querySelector("ui-search");
  const tree = sidebar?.querySelector("ui-tree");
  const filters = sidebar?.querySelector("ui-filters");
  const crumbs = toolbar?.querySelector("ui-breadcrumbs");
  const sort = toolbar?.querySelector<HTMLSelectElement>("select[data-ui-sort]");
  const status = document.querySelector("ui-status");
  const log = document.querySelector("ui-console");
  let records: ExplorerRecord[] = [];
  let listed: ExplorerRecord[] = [];

  const searchable = (record: ExplorerRecord): string =>
    [record.id, record.title, record.summary, record.category, ...Object.values(record.properties).flat(),
      ...record.sections.map((section) => section.text)].join(" ");
  const counted = (count: number): string => `${count} ${noun[count === 1 ? 0 : 1]}`;
  const place = (): { kind: string; name: string } => {
    const [, kind = "", name = ""] = location.hash.match(/^#\/(in|record)\/([\w.-]+)$/) ?? [];
    return { kind, name };
  };
  const inCategory = (record: ExplorerRecord, name: string): boolean => !name || slug(record.category) === name;

  function facets(name: string): Facet[] {
    return Object.entries(wanted).map(([key, title]) => {
      const counts = new Map<string, number>();
      for (const record of records) {
        if (!inCategory(record, name)) continue;
        for (const value of [record.properties[key] ?? []].flat()) counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      return { key, title, values: [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([value, count]) => ({ value, title: value, count })) };
    });
  }

  function showList(name: string): void {
    const query = search?.query ?? "";
    const chosen = filters?.chosen ?? {};
    listed = records.filter((record) => inCategory(record, name) && matches(searchable(record), record.properties, query, chosen));
    const by = sort?.value ?? "title";
    const key = (record: ExplorerRecord): string => String(by === "title" ? record.title : by === "category" ? record.category : record.properties[by] ?? "");
    listed.sort((a, b) => key(a).localeCompare(key(b), "en") || a.title.localeCompare(b.title, "en"));
    const category = records.find((record) => slug(record.category) === name)?.category;
    if (crumbs) crumbs.items = category ? [{ title: `All ${noun[1]}`, href: "#/" }, { title: category }] : [{ title: `All ${noun[1]}` }];
    main.replaceChildren(element("h1", { tabindex: "-1" }, category ?? `All ${noun[1]}`));
    if (listed.length) {
      main.append(element("div", { class: "ui-records" }, ...listed.map((record) => card?.(record) ?? element("article", {},
        element("h2", {}, element("a", { href: `#/record/${record.id}` }, record.title)),
        element("p", {}, record.summary),
        element("p", { class: "ui-facts" }, element("code", {}, record.id), ...Object.keys(wanted).map((fact) =>
          element("span", {}, [record.properties[fact] ?? []].flat().join(", "))))))));
    } else {
      const again = element("button", { type: "button", class: "ui-button" }, "Show all again");
      again.addEventListener("click", () => { if (search) search.query = ""; filters?.clear(); });
      main.append(element("ui-state", { kind: "empty", heading: `No ${noun[0]} fits` }, element("p", {}, "Use fewer words, or remove a filter."), again));
    }
    search?.say(query.trim() ? `${listed.length} of ${records.length} found` : "");
    aside?.replaceChildren(element("h2", {}, "Inspector"), element("p", {}, `Choose one of the ${noun[1]} to see its properties.`));
    status?.set("records", `${listed.length} of ${counted(records.length)}`);
    status?.set("place", category ?? "");
  }

  function showRecord(id: string): void {
    const record = records.find((entry) => entry.id === id);
    if (!record) {
      main.replaceChildren(element("h1", { tabindex: "-1" }, "Not found"),
        element("ui-state", { kind: "empty", heading: `There is no ${noun[0]} "${id}"` }, element("a", { href: "#/" }, `Show all ${noun[1]}`)));
      aside?.replaceChildren();
      return;
    }
    if (crumbs) crumbs.items = [{ title: `All ${noun[1]}`, href: "#/" }, { title: record.category, href: `#/in/${slug(record.category)}` }, { title: record.title }];
    const article = whole?.(record) ?? element("article", {}, element("h1", { tabindex: "-1" }, record.title), element("p", { class: "ui-lead" }, record.summary),
      ...record.sections.map((section) => {
        const part = element("section", { id: `section-${slug(section.title)}` }, element("h2", {}, section.title), element("p", {}, section.text));
        if (section.code) part.insertAdjacentHTML("beforeend", `<ui-code label="${escape(section.title)}">${escape(section.code)}</ui-code>`);
        return part;
      }));
    main.replaceChildren(article);
    if (aside) {
      const facts = element("dl", {}, ...Object.entries({ Name: record.id, Category: record.category, ...record.properties }).flatMap(([key, value]) =>
        [element("dt", {}, wanted[key] ?? key), element("dd", {}, [value].flat().join(", "))]));
      const outline = element("ui-toc", { for: main.id, label: "Outline" });
      outline.link = (part) => `#${part}`;
      // The address names the record, so the outline scrolls by itself.
      outline.addEventListener("click", (event) => {
        const link = (event.target as Element).closest("a");
        if (!link) return;
        event.preventDefault();
        document.getElementById(link.hash.slice(1))?.scrollIntoView();
      });
      aside.replaceChildren(element("h2", {}, "Inspector"), facts, outline);
      outline.refresh();
    }
    status?.set("place", record.id);
  }

  function show(): void {
    const { kind, name } = place();
    if (kind === "record") showRecord(name);
    else {
      if (filters) filters.facets = facets(name);
      showList(name);
    }
    if (tree) tree.current = kind === "record" ? `#/in/${slug(records.find((record) => record.id === name)?.category ?? "")}` : kind ? location.hash : "#/";
    const at = kind === "record" ? listed.findIndex((record) => record.id === name) : -1;
    for (const [step, move] of [[previous, -1], [next, 1]] as const) {
      const other = at >= 0 ? listed[at + move] : undefined;
      if (step) { step.disabled = !other; step.onclick = () => { if (other) location.hash = `#/record/${other.id}`; }; }
    }
    document.documentElement.dataset.ready = kind ? `${kind}/${name}` : "all";
  }
  const previous = toolbar?.querySelector<HTMLButtonElement>("button[data-ui-previous]");
  const next = toolbar?.querySelector<HTMLButtonElement>("button[data-ui-next]");
  toolbar?.querySelector<HTMLButtonElement>("button[data-ui-link]")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      void notify("The address was copied.", { kind: "success" });
    } catch { void notify("The browser did not allow copying.", { kind: "error" }); }
  });

  // Searching and filtering belongs to the list; from a record it leads back there.
  function narrowed(text: string): void {
    log?.write("output", `${text}: ${listed.length} of ${records.length}`);
  }
  const relist = (text: string): void => {
    if (place().kind === "record") { history.pushState(null, "", "#/"); show(); } else showList(place().name);
    narrowed(text);
  };
  search?.addEventListener("ui-search", () => relist(`Search for "${search.query}"`));
  filters?.addEventListener("ui-filter", () => relist("Filter"));
  sort?.addEventListener("change", () => relist("Sort"));
  addEventListener("hashchange", () => {
    show();
    main.scrollTop = 0;
    main.querySelector("h1")?.focus({ preventScroll: true });
    log?.write("output", `Opened ${location.hash}`);
  });

  main.replaceChildren(element("ui-state", { kind: "loading", heading: `Loading the ${noun[1]}` }));
  load().then((loaded) => {
    records = loaded;
    const categories = [...new Set(records.map((record) => record.category))].sort();
    if (tree) {
      tree.items = [{ title: `All ${noun[1]}`, href: "#/", count: records.length }, {
        title: "Categories", items: categories.map((category) => ({
          title: category, href: `#/in/${slug(category)}`, count: records.filter((record) => record.category === category).length })),
      }];
    }
    if (filters) filters.facets = facets("");
    showList(""); // also what "previous" and "next" of a record go through
    show();
    log?.write("info", `${counted(records.length)} loaded`);
  }).catch((error: Error) => {
    main.replaceChildren(element("h1", {}, `All ${noun[1]}`),
      element("ui-state", { kind: "error", heading: `The ${noun[1]} could not be loaded` }, element("p", {}, error.message)));
    log?.write("error", error.message);
    document.documentElement.dataset.ready = "error";
  });
}
