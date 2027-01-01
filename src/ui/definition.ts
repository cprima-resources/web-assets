// A term and its definition with the source, for a slide or a page. What is quoted looks different from what is our own.
//   <ui-definition src="terms.json" term="continuous-integration"></ui-definition>
//   <ui-definition src="terms.json" comparison="delivery-deployment"></ui-definition>   two or three sentences side by side
//   <ui-definition src="terms.json" sources></ui-definition>                            all sources, with their addresses
//   plain         leaves the picture out; "?pictures=none" in the address does it for the whole page, for printing
//   data-steps    on slides: first the term, then the definition, then what it is not
// The data keeps the contract definitions/1. It refuses a quotation without its source, its address and the day it was read.
import { type Definition, type Definitions, type Dictionary, type Quoted, type ComparedSide } from "./contracts.js";
import { define, element } from "./util.js";
import { View } from "./view.js";

/** 2024-01-18 is 18 January 2024, 2022-03 is March 2022. */
export function dayInWords(day: string): string {
  const [year, month, date] = day.slice(0, 10).split("-").map(Number);
  const name = month ? new Date(Date.UTC(2000, month - 1, 1)).toLocaleString("en", { month: "long", timeZone: "UTC" }) : "";
  return [date, name, year].filter(Boolean).join(" ");
}

const when = ({ published, updated }: Quoted): string => published ? `${dayInWords(published)}${updated ? `, updated ${dayInWords(updated)}` : ""}` : "without a date";
const where = ({ section, page }: Quoted): string => [section && `section ${section}`, page && `page ${page}`].filter(Boolean).map((part) => `, ${part}`).join("");

/** Who said it, where, and when. */
export const sourceInWords = (source: Quoted): string => `${source.author}, “${source.title}”${where(source)}, ${when(source)}`;

const sourceLine = (source: Quoted): (Node | string)[] =>
  [`${source.author}, `, element("a", { href: source.href }, `“${source.title}”`), `${where(source)}, ${when(source)}. Read on ${dayInWords(source.looked)}.`];

function said(one: { kind: string; text: string; source?: Quoted }, kind = "ui-said"): HTMLElement {
  if (one.source) return element("figure", { class: kind, "data-kind": "quotation" }, element("blockquote", { cite: one.source.href }, `“${one.text}”`), element("figcaption", {}, ...sourceLine(one.source)));
  return element("figure", { class: kind, "data-kind": "own" }, element("p", {}, one.text), element("figcaption", {}, "Own wording, not a quotation."));
}

/** The same terms for <ui-dictionary>. */
export const dictionaryOf = ({ title, terms }: Definitions): Dictionary => ({
  contract: "dictionary/1", title,
  terms: terms.map((one) => ({
    id: one.id, term: one.term, definition: one.kind === "quotation" ? `“${one.text}”` : one.text, source: one.kind === "quotation" ? sourceInWords(one.source) : "own wording",
    ...(one.long ? { also: [one.long] } : {}), ...(one.distinct ? { related: [one.distinct.term] } : {}),
  })),
});

/** Every source once, in the order of its first use. */
export function sourcesOf({ terms, comparisons = [] }: Definitions): Quoted[] {
  const all = [...terms.flatMap((one) => one.kind === "quotation" ? [one.source, ...(one.second ? [one.second.source] : [])] : []), ...comparisons.flatMap(({ sides }) => sides.flatMap((side) => side.kind === "quotation" ? [side.source] : []))];
  return [...new Map(all.map((source) => [source.href, source])).values()];
}

export class UiDefinition extends View<"definitions"> {
  protected readonly contract = "definitions";

  protected draw(data: Definitions): void {
    delete this.dataset.picture;
    if (this.hasAttribute("sources")) return this.#sources(data);
    const comparison = this.getAttribute("comparison");
    if (comparison !== null) {
      const found = data.comparisons?.find(({ id }) => id === comparison);
      if (!found) throw new Error(`there is no comparison "${comparison}"`);
      return this.#comparison(found.title, found.sides, found.text, found.note);
    }
    const term = this.getAttribute("term");
    const found = data.terms.find(({ id }) => id === term);
    if (!found) throw new Error(`there is no term "${term}"`);
    this.#term(found, data);
  }

  /** Says what is wrong instead of making the text smaller or cutting it off. */
  refuse(): void {
    const length = this.querySelector(".ui-definition-words")?.textContent?.length ?? 0;
    const name = this.querySelector("h2")?.textContent ?? "";
    this.dataset.state = "wrong";
    delete this.dataset.picture;
    this.replaceChildren(element("p", { class: "ui-chart-wrong", role: "alert" }, element("strong", {}, "This cannot be shown. "), `“${name}” does not fit on one slide: its texts have ${length} characters. Shorten it, and mark a cut in a quotation with [...].`));
  }

  #notes(note?: string): HTMLElement[] { return note ? [element("aside", { class: "notes" }, note)] : []; }

  #term(one: Definition, { terms }: Definitions): void {
    const words = element("div", { class: "ui-definition-words" }, element("h2", {}, one.term), ...(one.long ? [element("p", { class: "ui-long" }, one.long)] : []), said(one));
    if (one.kind === "quotation" && one.second) words.append(said({ kind: "quotation", ...one.second }, "ui-said ui-second"));
    if (one.distinct) {
      const { term, text } = one.distinct;
      words.append(element("p", { class: "ui-apart" }, "Not to be confused with ", element("a", { href: `#${term}` }, terms.find(({ id }) => id === term)!.term), `: ${text}`));
    }
    if (one.example) words.append(element("p", { class: "ui-apart" }, element("strong", {}, "Example: "), one.example));
    this.replaceChildren(words, ...this.#notes(one.note));
    const { image } = one;
    if (!image || this.hasAttribute("plain") || new URL(location.href).searchParams.get("pictures") === "none") return;
    // The way to the picture is meant from the data file, which several pages use.
    const picture = element("img", { src: new URL(image.src, new URL(this.getAttribute("src") ?? "", document.baseURI)).href, alt: image.alt, style: `object-position: ${image.focus?.x ?? 50}% ${image.focus?.y ?? 50}%` });
    const credit = element("p", { class: "ui-credit" }, `Picture: ${image.credit}, ${image.license}`);
    picture.addEventListener("error", () => { picture.remove(); credit.remove(); delete this.dataset.picture; });
    this.dataset.picture = image.place;
    this.prepend(picture);
    this.append(credit);
  }

  #comparison(title: string, sides: ComparedSide[], text?: string, note?: string): void {
    this.replaceChildren(element("div", { class: "ui-definition-words" }, element("h2", {}, title),
      element("div", { class: "ui-sides" }, ...sides.map((side) => element("div", {}, element("h3", {}, side.label), said(side)))),
      ...(text ? [element("p", { class: "ui-apart" }, element("strong", {}, "In our own words: "), text)] : [])), ...this.#notes(note));
  }

  #sources(data: Definitions): void {
    this.replaceChildren(element("div", { class: "ui-definition-words" }, element("h2", {}, "Sources"), element("ol", { class: "ui-sources" }, ...sourcesOf(data).map((source) =>
      element("li", {}, `${sourceInWords(source)}. ${source.license}. `, element("a", { href: source.href }, source.href))))));
  }
}

define("ui-definition", UiDefinition);
declare global { interface HTMLElementTagNameMap { "ui-definition": UiDefinition } }
