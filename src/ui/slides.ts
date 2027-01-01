// The layout "presentation": a deck shown with the self-hosted Reveal.js, in the theme of the website.
//   <main data-region="main" class="reveal"><div class="slides"><section id="start">...</section></div></main>
//   startSlides();
// The address names the slide, "#/start". S opens the speaker notes, Esc the overview, "?print-pdf" shows all for printing.
import { PARTS, slideParts } from "./slide-parts.js";

const REVEAL = new URL("../../reveal/6.0.2", import.meta.url).href;

export interface Deck {
  initialize(): Promise<void>; configure(options: object): void; layout(): void; next(): void; isReady(): boolean;
  on(event: string, call: () => void): void; getTotalSlides(): number; getIndices(): { h: number; v: number };
}

/** A phone gets a slide of its own shape, because a wide one would be too small to read there. */
const phone = matchMedia("(max-width: 599px)");
const size = (): object => (phone.matches ? { width: 400, height: 680, margin: 0.02 } : { width: 1280, height: 720, margin: 0.03 });

const sheet = (href: string): Promise<void> => new Promise((done, failed) => {
  const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href });
  link.addEventListener("load", () => done());
  link.addEventListener("error", () => failed(new Error(`${href} could not be loaded`)));
  document.head.append(link);
});

/** "root" is the element with the class "reveal". With the option "embedded" the deck is one part of a page. */
export async function startSlides(options: { embedded?: boolean; [name: string]: unknown } = {}, root: Element = document.querySelector(".reveal")!): Promise<Deck> {
  const [{ default: Reveal }, { default: Notes }, { default: Highlight }] = await Promise.all([
    import(`${REVEAL}/reveal.mjs`), import(`${REVEAL}/plugin/notes.mjs`), import(`${REVEAL}/plugin/highlight.mjs`),
    sheet(`${REVEAL}/reveal.css`).then(() => sheet(new URL("slides.css", import.meta.url).href)),
  ]) as [{ default: new (root: Element, options: object) => Deck }, { default: unknown }, { default: unknown }, void];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const movement = (): object => ({ transition: calm.matches ? "none" : "slide", backgroundTransition: "none", autoAnimate: !calm.matches });
  // <ui-code> has its colours already; a second colouring would show the tags of the first.
  for (const code of root.querySelectorAll("ui-code pre code")) { code.classList.add("nohighlight"); code.setAttribute("data-noescape", ""); }
  const deck = new Reveal(root, {
    ...size(), ...movement(), hash: true, center: false, slideNumber: "c/t", scrollActivationWidth: null, pdfSeparateFragments: false,
    plugins: [Notes, Highlight, ...(root.querySelector(PARTS) ? [slideParts()] : [])], ...options,
  });
  await deck.initialize();
  calm.addEventListener("change", () => deck.configure(movement()));
  phone.addEventListener("change", () => deck.configure(size()));
  if (!options.embedded) document.documentElement.dataset.ready = "slides";
  return deck;
}
