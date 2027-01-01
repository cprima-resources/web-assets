// <ui-word-cloud src="words.json"></ui-word-cloud>  or  element.data = { title, summary, words: [{ text, weight, group, link }] }
// Draws what cloud.js calculates. The attributes, all of them optional:
//   power="0.7"       how the size follows from the weight: 1 in proportion, 0.5 the square root, 0 all words equal
//   vertical="0.35"   the share of words that are written upwards; 0 switches them off
//   seed="1"          another number gives another arrangement of the same words
//   words="120"       so many at most, the heaviest
//   least="12" most   the smallest and the largest size of a letter in pixels
//   spacing="2"       pixels between two words
//   shape="rectangle" or "ellipse"
//   font-weight="700"
//   colour-by="word"  neighbours differ, and the colour means nothing; "group"; "weight", heavy to light
//   colours="#268bd2 #d33682"   your own; without it the colours that the theme has for text
//   height            pixels; otherwise, and on a phone, it follows from the width
// "shown" says how many steps can be seen, for something that shows the words one after the other.
import { type ChartData, UiChart, isText, list, must, number } from "./charts.js";
import { CELL, type Cloud, type CloudOptions, type CloudWord, type Ink, type PlacedWord, chance, cloudOf, ranked } from "./cloud.js";
import { type Schema } from "./contracts.js";
import { define, element } from "./util.js";

export interface CloudData extends ChartData { words: CloudWord[]; /** What the weights count, such as "times in the text". */ unit?: string }
const GROUPS = 4;
const COLOURS = 6;
const SAFE = /^(https?:\/\/|(?![a-zA-Z][a-zA-Z0-9+.-]*:))[^\s]+$/;
const full: Schema = { type: "string", pattern: "\\S", description: "not empty" };
/** The data of a word cloud, for programs that write it. That no word is there twice, and the number of groups, only the element checks. */
export const wordCloudSchema: Schema = {
  $schema: "https://json-schema.org/draft/2020-12/schema", title: "word-cloud", description: "Words and how much each one weighs; at most four groups.",
  type: "object", required: ["title", "summary", "words"],
  properties: {
    title: full, summary: full, source: full, unit: { ...full, description: "what the weights count, such as: times in the text" },
    words: { type: "array", minItems: 1, maxItems: 1000, items: { type: "object", required: ["text", "weight"], properties: { text: full, weight: { type: "number" }, group: full, link: { type: "string", pattern: SAFE.source, description: "https://..., or a way inside the website" } } } },
  },
};
const SVG = "http://www.w3.org/2000/svg";
const drawn = <Name extends keyof SVGElementTagNameMap>(name: Name, given: Record<string, string>, ...inside: (Node | string)[]): SVGElementTagNameMap[Name] => {
  const made = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(given)) made.setAttribute(key, value);
  made.append(...inside);
  return made;
};

/** The dots a word covers, read from a canvas that nobody sees. */
function inker(family: string, weight: string): (text: string, size: number) => Ink {
  const canvas = new OffscreenCanvas(1, 1);
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  return (text, size) => {
    const font = `${weight} ${size}px ${family}`;
    pen.font = font;
    const seen = pen.measureText(text);
    // One pixel more on each side, because the edge of a letter is soft.
    const [left, above] = [Math.ceil(seen.actualBoundingBoxLeft) + 1, Math.ceil(seen.actualBoundingBoxAscent) + 1];
    const columns = Math.max(1, Math.ceil((left + seen.actualBoundingBoxRight + 1) / CELL));
    const rows = Math.max(1, Math.ceil((above + seen.actualBoundingBoxDescent + 1) / CELL));
    const [width, height] = [columns * CELL, rows * CELL];
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width);
      canvas.height = Math.max(canvas.height, height);
    } else pen.clearRect(0, 0, width, height);
    pen.font = font;
    pen.fillText(text, left, above);
    const dots = pen.getImageData(0, 0, width, height).data;
    const stride = columns + 31 >> 5;
    const bits = new Uint32Array(stride * rows);
    for (let y = 0, at = 3; y < height; y++) for (let x = 0; x < width; x++, at += 4) {
      if (dots[at]! > 60) { const column = x >> 1; bits[(y >> 1) * stride + (column >> 5)]! |= 1 << (column & 31); }
    }
    return { columns, rows, stride, bits, x: left, y: above };
  };
}

/** Light of a colour, as the rule for contrast counts it; nothing when it is no colour. */
function light(colour: string): number | undefined {
  if (!CSS.supports("color", colour)) return undefined;
  const pen = new OffscreenCanvas(1, 1).getContext("2d")!;
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 1, 1);
  const [red, green, blue] = [...pen.getImageData(0, 0, 1, 1).data].map((value) => { const part = value / 255; return part <= .04045 ? part / 12.92 : ((part + .055) / 1.055) ** 2.4; });
  return .2126 * red! + .7152 * green! + .0722 * blue!;
}

export class UiWordCloud extends UiChart<CloudData> {
  static readonly observedAttributes = ["height", "least", "most", "power", "vertical", "seed", "words", "spacing", "shape", "font-weight", "colour-by", "colours"];
  #cloud?: Cloud;
  #way: "word" | "group" = "word";
  #shown = Infinity;
  #waiting = false;

  constructor() {
    super();
    // Letters have another shape when their typeface arrives.
    void document.fonts.ready.then(() => document.fonts.addEventListener("loadingdone", () => this.again()));
  }
  /** Several attributes changed together are one change. */
  attributeChangedCallback(): void {
    if (this.#waiting) return;
    this.#waiting = true;
    queueMicrotask(() => { this.#waiting = false; this.again(); });
  }

  /** What was calculated last: places, sizes, and the words without room. */
  get cloud(): Cloud | undefined { return this.#cloud; }

  protected check({ words, unit }: CloudData): void {
    for (const [at, word] of list(words, "words", 1000).entries()) {
      must(isText(word.text), `word ${at + 1} has no text`);
      must(number(word.weight, `word ${at + 1}, "${String(word.text)}"`) !== null, `word ${at + 1}, "${String(word.text)}", has no weight`);
      must(word.group === undefined || isText(word.group), `the group of "${String(word.text)}" is empty`);
      must(word.link === undefined || (isText(word.link) && SAFE.test(word.link)), `the link of "${String(word.text)}" is no address`);
    }
    must(unit === undefined || isText(unit), 'the "unit" is empty');
    must(new Set(words.map(({ text }) => text)).size === words.length, "a word is there twice");
    must(this.#groups(words).length <= GROUPS, `there are more than ${GROUPS} groups; more colours cannot be told apart`);
  }

  #groups(words: CloudWord[]): string[] { return [...new Set(ranked(words).flatMap(({ group }) => group ?? []))]; }

  /** A number from an attribute, held between two others. */
  #given(name: string, otherwise: number, from: number, to: number): number {
    const text = this.getAttribute(name);
    const value = text === null || !text.trim() ? NaN : Number(text);
    return Number.isNaN(value) ? otherwise : Math.min(to, Math.max(from, value));
  }

  protected draw({ title, words }: CloudData, width: number): Node {
    const height = Math.round(width < 560 ? Math.min(this.#given("height", Infinity, 80, 4000), width * (this.hasAttribute("height") ? .72 : 1.1)) : this.#given("height", width * .475, 80, 4000));
    const style = getComputedStyle(this);
    const family = style.getPropertyValue("--ui-font-heading") || style.fontFamily;
    const weight = String(this.#given("font-weight", 700, 100, 900));
    const options: CloudOptions = {
      power: this.#given("power", .7, 0, 2), vertical: this.#given("vertical", .35, 0, 1), seed: this.#given("seed", 1, 0, 2 ** 31), words: this.#given("words", 120, 1, 1000),
      least: this.#given("least", 12, 6, 200), most: this.#given("most", Infinity, 6, 2000), spacing: this.#given("spacing", 2, 0, 40), shape: this.getAttribute("shape") === "ellipse" ? "ellipse" : "rectangle",
    };
    const cloud = this.#cloud = cloudOf(words, { width, height }, inker(family, weight), options);
    const groups = this.#groups(words);
    const own = (this.getAttribute("colours") ?? "").split(/[\s,]+(?![^(]*\))/).filter((colour) => colour && CSS.supports("color", colour));
    const way = this.getAttribute("colour-by") ?? "word";
    const colour = this.#colours(cloud.placed, way, groups, own.length, options.seed!);
    const paint = (at: number): Record<string, string> => (own.length ? { style: `fill: ${own[at % own.length]!}; color: ${own[at % own.length]!}` } : { "data-colour": String(at) });

    const made = new DocumentFragment();
    if (way === "group" && groups.length) made.append(element("ul", { class: "ui-chart-key ui-cloud-key", "data-by": way }, ...groups.map((group, at) => element("li", paint(at), group))));
    // A list for those who hear it, in the order of the weight.
    made.append(drawn("svg", { class: "ui-cloud", "data-by": way, role: "list", "aria-label": `${title}, ${cloud.placed.length} words, the heaviest first`, width: String(width), height: String(height), viewBox: `0 0 ${width} ${height}`, style: `font-family: ${family}; font-weight: ${weight}` },
      ...cloud.placed.map(({ text, link, x, y, size, rank, upright }, at) => {
        const look = paint(colour[at]!);
        const word = drawn("text", { ...look, transform: `translate(${x} ${y})${upright ? " rotate(-90)" : ""}`, style: `font-size: ${size}px; ${look.style ?? ""}` }, text);
        return drawn("g", { role: "listitem", "data-rank": String(rank), ...(upright ? { "data-upright": "" } : {}) }, link ? drawn("a", { href: link }, word) : word);
      })));
    const { left, raised, rest } = cloud;
    const note = (words: string, more = "", table = ""): void => { made.append(element("p", { class: `ui-chart-unit${more}` }, words, ...(table ? [element("span", { class: "ui-cloud-table" }, table)] : []), ".")); };
    if (left.length) note(`No room for ${left.length} of ${words.length}: ${left.slice(0, 12).map(({ text }) => text).join(", ")}${left.length > 12 ? `, and ${left.length - 12} more` : ""}`, " ui-cloud-left", "; all of them are in the table");
    if (rest) note(`The ${words.length - rest} heaviest of ${words.length} words`, " ui-cloud-rest", "; all of them are in the table");
    if (raised) note(`${raised} light ${raised === 1 ? "word stands" : "words stand"} larger than the weight says, so that ${raised === 1 ? "it" : "they"} can be read`);
    // A line below a word would run through its neighbours, so the links are named here as well.
    const links = cloud.placed.filter(({ link }) => link);
    if (links.length) made.append(element("p", { class: "ui-chart-unit ui-cloud-links" }, "With a link: ", ...links.flatMap(({ text, link }, at) => [at ? ", " : "", element("a", { href: link! }, text)]), "."));
    const ground = light(style.getPropertyValue("--theme-ground").trim() || "white") ?? 1;
    const weak = own.filter((one) => { const value = light(one)!; return (Math.max(value, ground) + .05) / (Math.min(value, ground) + .05) < 3; });
    if (weak.length) note(`Hard to read on this background: ${weak.join(", ")}. The contrast is below 3 to 1`, " ui-cloud-weak");
    this.#appear(made);
    return made;
  }

  /** The number of the colour of each word. By "word", each takes the one that is least seen around it. */
  #colours(placed: PlacedWord[], way: string, groups: string[], own: number, seed: number): number[] {
    if (way === "group") return placed.map(({ group }) => (group ? groups.indexOf(group) : GROUPS));
    const count = own || (way === "weight" ? 3 : COLOURS);
    if (way === "weight") {
      const [heavy, lightest] = [Math.sqrt(placed[0]?.weight ?? 1), Math.sqrt(placed.at(-1)?.weight ?? 0)];
      return placed.map(({ weight }) => Math.min(count - 1, Math.floor((heavy - Math.sqrt(weight)) / (heavy - lightest || 1) * count)));
    }
    const dice = chance(seed + 1);
    const used = new Array<number>(count).fill(0);
    const chosen: number[] = [];
    placed.forEach((word, at) => {
      if (!at) { chosen.push(0); used[0]!++; return; } // the heaviest word in the colour of the text
      const near = new Array<number>(count).fill(0);
      for (let other = 0; other < at; other++) {
        const one = placed[other]!;
        const [x, y] = [Math.max(one.left - word.left - word.width, word.left - one.left - one.width, 0), Math.max(one.top - word.top - word.height, word.top - one.top - one.height, 0)];
        const far = Math.hypot(x, y);
        if (far < 60) near[chosen[other]!]! += 1 / (4 + far);
      }
      let best = 0;
      let least = Infinity;
      for (let colour = 0; colour < count; colour++) {
        const cost = near[colour]! + used[colour]! / (at + 1) * .1 + dice() * .01;
        if (cost < least) [best, least] = [colour, cost];
      }
      used[best]!++;
      chosen.push(best);
    });
    return chosen;
  }

  protected rows({ words, unit }: CloudData): { head: string[]; rows: string[][]; right: boolean[] } {
    const grouped = words.some(({ group }) => group);
    return { head: ["Word", unit ?? "Weight", ...(grouped ? ["Group"] : [])], rows: ranked(words).map(({ text, weight, group }) => [text, weight.toLocaleString("en"), ...(grouped ? [group ?? "none"] : [])]), right: [false, true, false] };
  }

  #step({ rank, group }: Pick<PlacedWord, "rank" | "group">): number {
    if (this.#way === "word") return this.#cloud!.placed.findIndex((word) => word.rank === rank);
    const groups = this.#groups(this.data!.words);
    return group ? groups.indexOf(group) : groups.length;
  }
  #appear(place: ParentNode): void {
    place.querySelectorAll<SVGElement>(".ui-cloud [role=listitem]").forEach((one, at) => one.toggleAttribute("data-away", this.#step(this.#cloud!.placed[at]!) >= this.#shown));
  }

  /** How many steps there are when the words appear one by one, or one group after the other. */
  steps(way: "word" | "group"): number {
    this.#way = way;
    return this.#cloud?.placed.length ? Math.max(...this.#cloud.placed.map((word) => this.#step(word))) + 1 : 0;
  }
  /** So many steps can be seen; all of them, if nothing is said. */
  get shown(): number { return this.#shown; }
  set shown(count: number) { this.#shown = count; this.#appear(this); }
  /** Draws now if it was not drawn yet, for example because the place was hidden. */
  ready(): void { if (this.data && !this.#cloud) this.again(); }
}

define("ui-word-cloud", UiWordCloud);
declare global { interface HTMLElementTagNameMap { "ui-word-cloud": UiWordCloud } }
