// The layout "newspaper": a front page, section fronts and articles, all from data files.
//   startNewspaper({ issue: "issue.json" });
// The issue names its articles; every article is a file of its own. To replace a sample by a real article, change its file.
// Addresses: "#/" the front page, "#/section/<id>" a section, "#/article/<id>" an article.
import "./art.js";
import "./charts.js";
import "./records.js";
import "./artifacts.js";
import "./state.js";
import { element, region } from "./util.js";

export interface Picture { art?: string; seed?: string; src?: string; width?: number; height?: number; ratio?: string; alt: string; caption: string }
export type Block =
  | string
  | { heading: string }
  | { quote: string }
  | { notice: { title: string; text: string } }
  | { items: { title?: string; text: string; by?: string }[] }
  | { chart: { element: string; src: string } };
export interface Article {
  id: string;
  /** The language of the text, such as "la" for filler. */
  lang: string;
  kicker: string; headline: string; deck?: string; author?: string;
  picture?: Picture;
  body: Block[];
}
export interface Issue {
  name: string; motto: string; edition: string; note: string;
  /** Where the article files are, seen from this file. */
  articles: string;
  front: { lead: string; side: string[]; below: string[]; paragraphs: number };
  sections: { id: string; title: string; line: string; pages: Record<string, number> }[];
  colophon: { title: string; text: string };
}

const plain = (text: unknown): text is string => typeof text === "string" && text.trim() !== "";

function checked(article: Article, name: string): Article {
  for (const key of ["id", "lang", "kicker", "headline"] as const) if (!plain(article[key])) throw new Error(`${name}: "${key}" is missing`);
  if (!Array.isArray(article.body) || !article.body.length) throw new Error(`${name}: "body" is empty`);
  if (article.picture && !plain(article.picture.alt)) throw new Error(`${name}: the picture has no description (alt)`);
  return article;
}

async function read<T>(address: URL): Promise<T> {
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`${address.pathname.split("/").pop()} was not found (${answer.status})`);
  return answer.json() as Promise<T>;
}

/** Text in several columns only where a whole column can be seen at once; otherwise one column of a good width. */
function fitColumns(root: ParentNode): void {
  const visible = innerHeight - (region("header")?.offsetHeight ?? 0) - 24;
  for (const part of root.querySelectorAll<HTMLElement>(".ui-columns")) {
    part.style.columnCount = "";
    part.dataset.columns = "1";
    const size = parseFloat(getComputedStyle(part).fontSize);
    // A list narrower than 15 letters' height is hard to read; more than four columns look like a list of prices.
    const most = Math.min(4, Math.floor((part.clientWidth + 1.5 * size) / (16.5 * size)));
    for (let count = most; count > 1; count--) {
      part.dataset.columns = String(count);
      part.style.columnCount = String(count);
      if (part.offsetHeight <= visible && part.scrollWidth <= part.clientWidth + 1) break;
      part.style.columnCount = "";
      part.dataset.columns = "1";
    }
  }
}

export function startNewspaper({ issue: source }: { issue: string }): void {
  const main = region("main")!;
  const from = new URL(source, location.href);
  from.hash = "";
  const files = new Map<string, Promise<Article>>();
  let issue: Issue;
  const title = document.title;

  const article = (id: string): Promise<Article> => {
    if (!files.has(id)) files.set(id, read<Article>(new URL(`${issue.articles}${id}.json`, from)).then((data) => checked(data, `${id}.json`)));
    return files.get(id)!;
  };
  const place = (id: string): { section: Issue["sections"][number]; page: number } => {
    const section = issue.sections.find(({ pages }) => Object.hasOwn(pages, id));
    if (!section) throw new Error(`the article "${id}" is in no section of the issue`);
    return { section, page: section.pages[id]! };
  };
  const link = (id: string, ...content: (Node | string)[]): HTMLElement => element("a", { href: `#/article/${id}` }, ...content);

  const picture = ({ art, seed, src, ratio = "3/2", alt, caption, width, height }: Picture, lang: string): HTMLElement => element("figure", { class: "ui-news-picture" },
    art ? element("ui-art", { kind: art, seed: seed ?? art, ratio, alt })
      : element("img", { src: new URL(src!, from).href, alt, ...(width && height ? { width: String(width), height: String(height) } : {}) }),
    element("figcaption", { lang }, caption));

  const head = (data: Article, level: "h1" | "h2" | "h3", linked: boolean): HTMLElement[] => [
    element("p", { class: "ui-kicker", lang: data.lang }, data.kicker),
    element(level, { class: "ui-headline", lang: data.lang, ...(level === "h1" ? { tabindex: "-1" } : {}) }, linked ? link(data.id, data.headline) : data.headline),
    ...(data.deck ? [element("p", { class: "ui-deck", lang: data.lang }, data.deck)] : []),
    ...(data.author ? [element("p", { class: "ui-byline" }, `By ${data.author}`)] : []),
  ];

  const block = (data: Article, one: Block): HTMLElement => {
    const { lang } = data;
    if (typeof one === "string") return element("p", { lang }, one);
    if ("quote" in one) return element("aside", { class: "ui-pull-quote", lang, "aria-label": "Quote from the text" }, element("p", {}, one.quote));
    if ("notice" in one) return element("aside", { class: "ui-notice", lang }, element("h2", {}, one.notice.title), element("p", {}, one.notice.text));
    if ("items" in one) return element("div", { class: "ui-items ui-columns", lang }, ...one.items.map((item) => element("article", {},
      ...(item.title ? [element("h2", {}, item.title)] : []), element("p", {}, item.text), ...(item.by ? [element("p", { class: "ui-by" }, `– ${item.by}`)] : []))));
    if ("chart" in one) {
      if (!/^ui-[a-z]+$/.test(one.chart.element)) throw new Error(`"${String(one.chart.element).slice(0, 30)}" is not the name of a chart`);
      const chart = document.createElement(one.chart.element);
      chart.setAttribute("src", new URL(one.chart.src, from).href);
      return chart;
    }
    return element("h2", { lang }, one.heading);
  };

  /** Running text stands in columns; what is larger than a column stands between them. */
  const body = (data: Article, blocks: Block[]): HTMLElement[] => {
    const made: HTMLElement[] = [];
    let run: HTMLElement | undefined;
    for (const one of blocks) {
      const wide = typeof one === "object" && !("quote" in one);
      if (wide) { run = undefined; made.push(block(data, one)); continue; }
      if (!run) made.push(run = element("div", { class: "ui-columns" }));
      run.append(block(data, one));
    }
    return made;
  };
  const paragraphs = (data: Article, count: number): Block[] => data.body.filter((one) => typeof one === "string").slice(0, count);

  /** The beginning of an article, and where it goes on. */
  const teaser = (data: Article, kind: string, level: "h2" | "h3", count: number, fromFront = true): HTMLElement => {
    const { page } = place(data.id);
    const on = (words: string): HTMLElement => element("p", { class: "ui-jump" }, link(data.id, words, element("span", { class: "ui-for-readers", lang: data.lang }, `: ${data.headline}`)));
    const items = data.body.flatMap((one) => typeof one === "object" && "items" in one ? one.items : []);
    if (items.length) { // letters, corrections, notices: the first one, and how many there are
      return element("article", { class: `ui-story ui-story-${kind}` }, ...head(data, level, true),
        element("div", { class: "ui-columns" }, element("p", { lang: data.lang }, items[0]!.text)), on(`All ${items.length} on page ${page}`));
    }
    const words = paragraphs(data, count);
    return element("article", { class: `ui-story ui-story-${kind}` },
      ...(kind === "lead" && data.picture ? [element("div", {}, ...head(data, level, true)), picture(data.picture, data.lang)] : head(data, level, true)),
      ...body(data, words),
      ...(words.length < data.body.length ? [on(fromFront ? `Continued on page ${page}` : "Read the whole article")] : []));
  };

  const folio = (section: string, page: number): HTMLElement => element("p", { class: "ui-folio" }, element("a", { href: "#/" }, issue.name), element("span", {}, section), element("span", {}, `Page ${page}`));
  const colophon = (): HTMLElement => element("aside", { class: "ui-notice ui-colophon" }, element("h2", {}, issue.colophon.title), element("p", {}, issue.colophon.text));
  const contents = (): HTMLElement => element("nav", { class: "ui-teasers", "aria-label": "Sections" }, element("ul", {}, ...issue.sections.map(({ id, title: words, pages }) =>
    element("li", {}, element("a", { href: `#/section/${id}` }, words), ` page ${Math.min(...Object.values(pages))}`))));

  async function front(): Promise<HTMLElement[]> {
    const { lead, side, below, paragraphs: count } = issue.front;
    const [first, beside, under] = await Promise.all([article(lead), Promise.all(side.map(article)), Promise.all(below.map(article))]);
    return [contents(), element("header", { class: "ui-nameplate" }, element("h1", { tabindex: "-1" }, issue.name), element("p", {}, issue.motto)),
      element("p", { class: "ui-folio" }, element("span", {}, issue.edition), element("span", {}, issue.note), element("span", {}, "Page 1")),
      element("div", { class: "ui-front" }, teaser(first!, "lead", "h2", count), element("div", { class: "ui-side" }, ...beside.map((data) => teaser(data, "side", "h3", 2))),
        element("div", { class: "ui-below" }, ...under.map((data) => teaser(data, "below", "h3", 1)))),
      colophon()];
  }

  async function section(id: string): Promise<HTMLElement[]> {
    const found = issue.sections.find((one) => one.id === id);
    if (!found) throw new Error(`there is no section "${id}"`);
    const all = await Promise.all(Object.keys(found.pages).map(article));
    return [folio(found.title, Math.min(...Object.values(found.pages))),
      element("header", { class: "ui-section-banner" }, element("h1", { tabindex: "-1" }, found.title), element("p", {}, found.line)),
      element("div", { class: "ui-front" }, teaser(all[0]!, "lead", "h2", issue.front.paragraphs, false),
        ...(all.length > 1 ? [element("div", { class: "ui-side" }, ...all.slice(1).map((data) => teaser(data, "side", "h3", 2, false)))] : [])), colophon()];
  }

  async function whole(id: string): Promise<HTMLElement[]> {
    const data = await article(id);
    const { section: at, page } = place(id);
    const order = issue.sections.flatMap(({ pages }) => Object.keys(pages));
    const next = order[order.indexOf(id) + 1];
    return [folio(at.title, page), element("article", { class: "ui-story ui-story-whole" }, element("header", {}, ...head(data, "h1", false)),
      ...(data.picture ? [picture(data.picture, data.lang)] : []), ...body(data, data.body)),
      element("p", { class: "ui-news-more" }, element("a", { href: `#/section/${at.id}` }, `Back to ${at.title}`), ...(next ? [element("a", { href: `#/article/${next}` }, "Next article")] : []))];
  }

  let turn = 0;
  async function show(first: boolean): Promise<void> {
    const mine = ++turn;
    main.dataset.state = "loading";
    let parts: HTMLElement[];
    try {
      issue ??= await read<Issue>(from);
      const [, kind, id] = decodeURIComponent(location.hash).split("/");
      parts = await (kind === "article" && id ? whole(id) : kind === "section" && id ? section(id) : front());
    } catch (error) {
      parts = [element("h1", { tabindex: "-1" }, "This page is not there"), element("p", { role: "alert" }, `${(error as Error).message}.`), element("p", {}, element("a", { href: "#/" }, "To the front page"))];
    }
    if (mine !== turn) return; // another page was chosen meanwhile
    main.replaceChildren(element("div", { class: "ui-news" }, ...parts));
    const heading = main.querySelector("h1")!;
    const name = heading.textContent!;
    document.title = issue && name !== issue.name ? `${name} – ${title}` : title;
    fitColumns(main);
    if (!first) { scrollTo(0, 0); heading.focus({ preventScroll: true }); }
    main.dataset.state = "ready";
  }

  addEventListener("hashchange", () => void show(false));
  const again = (): void => fitColumns(main);
  new ResizeObserver(again).observe(main);
  addEventListener("resize", again);
  main.addEventListener("ui-chart", again);
  void document.fonts.ready.then(again);
  void show(true);
}
