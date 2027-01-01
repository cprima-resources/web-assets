// Two elements with pictures, for a page and for a slide. On a slide, data-steps shows them step by step (slide-parts.js).
//   <ui-two-pictures before="Before" after="After"><img ...><img ...></ui-two-pictures>
//      two pictures in the same place with a border to move; steps: the first picture, the border in the middle, the second
//   <ui-marked-picture src="picture.png" schema="schema.json"></ui-marked-picture>
//      a picture with the marks that it carries in itself; steps: the picture alone, then one mark after the other
// Neither stretches or cuts a picture. On paper the two pictures stand side by side, and all marks are there with their numbers.
import { type Annotation } from "./annotated.js";
import "./annotated.js";
import { ArtifactError, readArtifact } from "./artifact.js";
import { type SlidePart } from "./slide-parts.js";
import { define, element } from "./util.js";

const SVG = "http://www.w3.org/2000/svg";
/** The keys that move the border; while it has the focus they must not turn the slide as well. */
const KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);

export class UiTwoPictures extends HTMLElement implements SlidePart {
  #border?: HTMLElement & { position: number };
  #shown = 1;

  connectedCallback(): void {
    if (this.#border) return;
    const [first, second] = this.querySelectorAll<HTMLImageElement>(":scope > img");
    if (!first || !second) return;
    const names = [this.getAttribute("before") ?? "Before", this.getAttribute("after") ?? "After"];
    const shape = (picture: HTMLImageElement): number => Number(picture.getAttribute("width")) / Number(picture.getAttribute("height"));
    this.style.setProperty("--ratio", String(shape(first) || 16 / 9));
    const paper = element("div", { class: "ui-side-by-side" }, ...[first, second].map((picture, at) => element("figure", {}, picture.cloneNode(true), element("figcaption", {}, names[at]!))));
    // The component shows what it calls "after" on the left. Here the first picture stands on the left, as it is read.
    first.slot = "after";
    second.slot = "before";
    this.#border = element("wa-comparison" as "div", {}, first, second) as unknown as HTMLElement & { position: number };
    this.#border.addEventListener("keydown", (event) => { if (KEYS.has((event as KeyboardEvent).key)) event.stopPropagation(); });
    const stage = element("div", { class: "ui-two-stage" }, this.#border, ...names.map((name, at) => element("span", { class: "ui-two-name", "data-side": at ? "after" : "before" }, name)));
    this.replaceChildren(stage, paper);
    if (Math.abs(shape(first) - shape(second)) > .01) this.append(element("p", { class: "ui-two-note" }, "The two pictures have different shapes; each one is shown whole."));
  }

  ready(): void { /* the pictures load by themselves */ }
  steps(): number { return 2; }
  get shown(): number { return this.#shown; }
  set shown(shown: number) {
    this.#shown = shown;
    if (this.#border) this.#border.position = [100, 50, 0][shown]!;
    for (const name of this.querySelectorAll<HTMLElement>(".ui-two-name")) name.hidden = (shown === 0 && name.dataset.side === "after") || (shown === 2 && name.dataset.side === "before");
  }
}

export class UiMarkedPicture extends HTMLElement implements SlidePart {
  /** For each mark what belongs to it: the mark, its number, its words. */
  #marks: Element[][] = [];
  #shown = 0;

  connectedCallback(): void { if (!this.dataset.state && !this.childElementCount) void this.#load(); }

  async #load(): Promise<void> {
    const src = this.getAttribute("src") ?? "";
    const plain = element("img", { src, alt: this.getAttribute("alt") ?? "" });
    this.replaceChildren(plain);
    try {
      const at = this.getAttribute("schema");
      const [answer, schema] = await Promise.all([fetch(src), at ? fetch(at).then((one) => one.json() as Promise<{ properties?: { schemaVersion?: { const?: string } } }>) : undefined]);
      if (!answer.ok) throw new Error(`The picture could not be loaded (${answer.status})`);
      const version = schema?.properties?.schemaVersion?.const;
      const { metadata, pixels } = await readArtifact(await answer.blob(), { schemas: version ? { [version]: schema! } : {} });
      const annotations = (metadata.details.annotations ?? []) as Annotation[];
      if (!annotations.length) throw new Error("The picture carries no marks");
      this.#draw(annotations, metadata.title, pixels.width, pixels.height, src);
      this.dataset.state = "drawn";
    } catch (error) {
      this.#marks = [];
      this.replaceChildren(plain, element("p", { class: "ui-marked-note" }, `${error instanceof ArtifactError || error instanceof Error ? error.message : String(error)}. It is shown as it is, without marks.`));
      this.dataset.state = "plain";
    }
    for (const name of ["ui-view", "ui-chart"]) this.dispatchEvent(new CustomEvent(name, { bubbles: true }));
  }

  #draw(annotations: Annotation[], title: string, width: number, height: number, src: string): void {
    const picture = document.createElement("ui-annotated");
    picture.show({
      src, alt: this.getAttribute("alt") ?? title, width, height,
      // The words stand beside the picture, where they cover nothing.
      annotations: annotations.map((mark) => { if (mark.kind === "dim") return mark; const { label: _, labelAt: __, ...rest } = mark; return rest; }),
    });
    picture.querySelector("fieldset")?.remove();
    const layer = picture.querySelector('[data-layer="drawing"]')!;
    const dims = [...picture.querySelectorAll('[data-layer="mask"] [data-kind]')];
    const drawn = [...layer.querySelectorAll(":scope > [data-kind]")];
    const radius = height / 24;
    const list = element("ol", { class: "ui-marked-words" });
    this.#marks = annotations.map((mark, at) => {
      const words = element("li", {}, mark.kind === "dim" ? "What does not matter here is dimmed" : mark.label ?? { rectangle: "Framed", highlight: "Highlighted" }[mark.kind]);
      list.append(words);
      if (mark.kind === "dim") return [dims.shift()!, words];
      const inside = (place: number, most: number): number => Math.max(radius, Math.min(place, most - radius));
      const badge = document.createElementNS(SVG, "g");
      badge.setAttribute("class", "ui-mark-number");
      // At the right upper corner: words begin on the left.
      const [x, y] = [inside(mark.box.x + mark.box.width, width), inside(mark.box.y, height)];
      const circle = document.createElementNS(SVG, "circle");
      for (const [name, value] of Object.entries({ cx: x, cy: y, r: radius })) circle.setAttribute(name, String(value));
      const number = document.createElementNS(SVG, "text");
      for (const [name, value] of Object.entries({ x, y: y + radius * .42, "font-size": radius * 1.2, "text-anchor": "middle" })) number.setAttribute(name, String(value));
      number.textContent = String(at + 1);
      badge.append(circle, number);
      const own = drawn.shift()!;
      own.append(badge);
      return [own, words];
    });
    this.replaceChildren(picture, list);
    this.#shown = annotations.length;
  }

  ready(): void { /* the data comes by itself, and "ui-chart" says so */ }
  steps(): number { return this.#marks.length; }
  get shown(): number { return this.#shown; }
  set shown(shown: number) {
    this.#shown = shown;
    this.#marks.forEach((parts, at) => { for (const part of parts) part.toggleAttribute("data-away", at >= shown); });
    this.querySelectorAll(".ui-marked-words li").forEach((words, at) => words.toggleAttribute("data-now", at === shown - 1));
  }
}

define("ui-two-pictures", UiTwoPictures);
define("ui-marked-picture", UiMarkedPicture);
declare global { interface HTMLElementTagNameMap { "ui-two-pictures": UiTwoPictures; "ui-marked-picture": UiMarkedPicture } }
