// The layout "documentation": many pages in one frame, each with an address of its own, "#/<page>" or "#/<page>/<section>".
// The content is plain HTML in files: one <page-content id="<page>"> per page. Inside,
//   <live-example title="..." text="..." layout="row|stack|block"> is shown live and as code, and
//   <code-block label="..."> only as code.
import { element, escape, region, slug } from "./util.js";
import { unindent } from "./code.js";
import "./shell.js";
import "./state.js";
import type { TreeItem } from "./tree.js";
import "./tree.js";
import "./search.js";
import "./toc.js";
import "./breadcrumbs.js";
import "./palette.js";

export interface Group {
  title: string;
  /** The file with the content of its pages. */
  file?: string;
  /** The titles of its pages. The address follows from the title: "Price tiers" stands at "#/price-tiers". */
  pages?: string[];
  /** Title: address, for pages outside this frame. */
  links?: Record<string, string>;
  /** Pages about the website itself: without "previous" and "next". */
  plain?: boolean;
  closed?: boolean;
  /** Groups with the same words here stand together under them, folded at the start. */
  under?: string;
}
interface Attribute { name: string; values: string; standard: string; text: string }
/** "moved" leads from names that pages had before to their present ones. */
export interface Documentation { site: string; groups: Group[]; attributes?: string; start?: string; moved?: Record<string, string> }
interface Page { id: string; title: string; group: Group }

const SHORT_TABLE = 8;
const attribute = (source: string, name: string): string => source.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";

const files = new Map<string, Promise<string>>();
function read(file: string): Promise<string> {
  let text = files.get(file);
  if (!text) {
    text = fetch(file).then((answer) => {
      if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
      return answer.text();
    });
    text.catch(() => files.delete(file)); // the next visit tries again
    files.set(file, text);
  }
  return text;
}

const code = (text: string, label: string): string =>
  `<ui-code label="${label}">${escape(text)}</ui-code>`;

const example = (_: string, attributes: string, source: string): string => {
  const title = attribute(attributes, "title");
  const text = attribute(attributes, "text");
  const inner = unindent(source);
  return `<section class="ui-example" id="section-${slug(title)}"><h2>${title}</h2>${text ? `<p>${text}</p>` : ""}
    <div class="ui-demo ${attribute(attributes, "layout") || "row"}">${inner}</div>${code(inner, `Code: ${title}`)}</section>`;
};

const table = (list: Attribute[], label: string): string => `
  <div class="ui-table" tabindex="0" role="region" aria-label="${label}"><table>
    <thead><tr><th scope="col">Name</th><th scope="col">What it does</th><th scope="col">Values</th><th scope="col">Standard</th></tr></thead>
    <tbody>${list.map((item) => `<tr><th scope="row"><code>${escape(item.name)}</code></th><td>${escape(item.text)}</td>
      <td>${escape(item.values)}</td><td>${item.standard ? `<code>${escape(item.standard)}</code>` : ""}</td></tr>`).join("")}</tbody></table></div>`;

export function startDocumentation({ site, groups, attributes, start = "start", moved = {} }: Documentation): void {
  const main = region("main")!;
  const sidebar = region("sidebar")!;
  const tree = sidebar.querySelector("ui-tree");
  const toc = region("aside")?.querySelector("ui-toc");
  const palette = document.querySelector("ui-palette");
  const pages: Page[] = groups.flatMap((group) => (group.pages ?? []).map((title) => ({ id: slug(title), title, group })));
  const inOrder = pages.filter((page) => !page.group.plain);

  if (tree) {
    const branch = (group: Group): TreeItem => ({
      title: group.title, closed: group.closed ?? Boolean(group.under),
      items: [...(group.pages ?? []).map((title) => ({ title, href: `#/${slug(title)}` })),
        ...Object.entries(group.links ?? {}).map(([title, href]) => ({ title, href }))],
    });
    const items: TreeItem[] = [];
    for (const group of groups) {
      if (!group.under) { items.push(branch(group)); continue; }
      let above = items.find((item) => item.title === group.under);
      if (!above) items.push(above = { title: group.under, closed: true, items: [] });
      above.items!.push(branch(group));
    }
    tree.items = items;
  }
  if (palette) {
    palette.commands = [
      ...pages.map(({ id, title, group }) => ({ title, group: group.title, href: `#/${id}` })),
      ...groups.flatMap((group) => Object.entries(group.links ?? {}).map(([title, href]) => ({ title, group: group.title, href }))),
      ...window.themes.list.map((theme) => ({ title: `Theme: ${theme.label}`, group: "Command", run: () => window.themes.choose(theme.id) })),
    ];
  }

  async function attributeTables(tags: string): Promise<string> {
    if (!tags || !attributes) return "";
    const known = JSON.parse(await read(attributes)).elements as Record<string, Attribute[]>;
    return `<section id="section-attributes"><h2>Attributes</h2>${tags.split(" ").map((tag) => {
      const list = known[tag] ?? [];
      const more = list.slice(SHORT_TABLE);
      return `<h3><code>&lt;${tag}&gt;</code></h3>
        ${list.length ? table(list.slice(0, SHORT_TABLE), `Attributes of ${tag}`) : "<p>It has no attributes of its own.</p>"}
        ${more.length ? `<details><summary>${more.length} more</summary>${table(more, `More attributes of ${tag}`)}</details>` : ""}`;
    }).join("")}</section>`;
  }

  function neighbours(page: Page): string {
    const at = inOrder.indexOf(page);
    if (at < 0) return "";
    const to = (other: Page | undefined, word: string, rel: string): string => other
      ? `<a rel="${rel}" href="#/${other.id}"><small>${word}</small> ${escape(other.title)}</a>` : "<span></span>";
    return `<nav class="ui-neighbours" aria-label="Previous and next page">
      ${to(inOrder[at - 1], "Previous", "prev")}${to(inOrder[at + 1], "Next", "next")}</nav>`;
  }

  async function build(page: Page): Promise<string> {
    const file = await read(page.group.file!);
    const part = file.match(new RegExp(`<page-content id="${page.id}"([^>]*)>([\\s\\S]*?)</page-content>`));
    if (!part) throw new Error(`${page.group.file} has no part "${page.id}"`);
    const body = part[2]!
      .replace(/<live-example([^>]*)>([\s\S]*?)<\/live-example>/g, example)
      .replace(/<code-block([^>]*)>([\s\S]*?)<\/code-block>/g, (_, given: string, text: string) =>
        code(unindent(text), attribute(given, "label") || "Code"));
    return `${page.group.plain ? "" : "<ui-breadcrumbs></ui-breadcrumbs>"}
      <h1 tabindex="-1">${escape(page.title)}</h1>
      ${body}${await attributeTables(attribute(part[1]!, "tags"))}${neighbours(page)}`;
  }

  /** Says which address was asked for, and offers the pages whose names are most like it. */
  function notFound(id: string): string {
    const pairs = (text: string): Set<string> => new Set([...` ${text.replaceAll("-", " ")} `].map((sign, at, all) => sign + (all[at + 1] ?? "")));
    const wanted = pairs(slug(id));
    const near = pages.map((page) => { const own = pairs(page.id); return { page, like: 2 * [...wanted].filter((pair) => own.has(pair)).length / (wanted.size + own.size) }; })
      .filter(({ like }) => like > .3).sort((a, b) => b.like - a.like).slice(0, 5);
    return `<h1 tabindex="-1">Page not found</h1><p class="ui-lead">There is no page with the address <code>#/${escape(id)}</code>.</p>
      ${near.length ? `<h2>Did you mean one of these?</h2><ul class="ui-near">${near.map(({ page }) => `<li><a href="#/${page.id}">${escape(page.title)}</a> in ${escape(page.group.title)}</li>`).join("")}</ul>` : ""}
      <p><a href="#/${start}">Go to the start page</a></p>`;
  }

  // Components load when they first appear. Until then they are invisible, and the page counts as not ready.
  async function components(): Promise<void> {
    const tags = new Set([...main.querySelectorAll(":not(:defined)")].map((part) => part.localName));
    await Promise.race([
      Promise.all([...tags].map((tag) => customElements.whenDefined(tag))),
      new Promise((done) => setTimeout(done, 10000)),
    ]);
  }

  let shown: string | undefined;
  let visit = 0;
  async function show(): Promise<void> {
    if (location.hash && !location.hash.startsWith("#/") && shown !== undefined) return; // a jump inside the page, such as the skip link
    const [, asked = "", section] = location.hash.match(/^#\/([^/]*)(?:\/(.*))?$/) ?? [];
    const id = Object.hasOwn(moved, asked) ? moved[asked]! : asked || start;
    if (id !== asked && asked) history.replaceState(history.state, "", `#/${id}${section ? `/${section}` : ""}`);
    const own = ++visit;
    if (id !== shown) {
      const first = shown === undefined;
      const page = pages.find((entry) => entry.id === id);
      delete document.documentElement.dataset.ready;
      let html: string;
      try {
        html = page ? await build(page)
          : notFound(id);
      } catch (error) {
        console.error(error);
        html = `<h1 tabindex="-1">${escape(page!.title)}</h1><ui-state kind="error" heading="The page could not be loaded">Reload it to try again.</ui-state>`;
      }
      if (own !== visit) return;
      shown = id;
      main.dataset.page = id;
      main.innerHTML = html;
      document.title = id === start ? site : `${page?.title ?? "Page not found"} – ${site}`;
      const crumbs = main.querySelector<HTMLElementTagNameMap["ui-breadcrumbs"]>(":scope > ui-breadcrumbs");
      if (crumbs) crumbs.items = [{ title: site, href: `#/${start}` }, { title: page!.group.title }, { title: page!.title }];
      // Scripts that come in as text do not run by themselves.
      for (const old of main.querySelectorAll<HTMLScriptElement>('script[type="module"]')) {
        old.replaceWith(element("script", { type: "module" }, old.textContent!));
      }
      if (tree) tree.current = `#/${id}`;
      if (toc) {
        toc.link = (part) => `#/${id}/${part.replace(/^section-/, "")}`;
        toc.refresh();
      }
      if (!first) main.querySelector("h1")!.focus({ preventScroll: true });
      if (!section) scrollTo({ top: 0, behavior: "instant" });
      await components();
      if (own !== visit) return;
      document.documentElement.dataset.ready = id;
    }
    if (section) document.getElementById(`section-${section}`)?.scrollIntoView();
  }

  main.addEventListener("submit", (event) => event.preventDefault()); // the example forms send nothing
  addEventListener("hashchange", show);
  void show();
}

declare global {
  interface Window {
    themes: { list: { id: string; label: string; scheme?: string }[]; choose(id: string): void; readonly shown: string };
  }
}
