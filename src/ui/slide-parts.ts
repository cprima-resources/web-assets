// A plugin for Reveal.js 6 that connects elements of this collection to slides. It only connects: what is drawn, and how, is the
// matter of the element. <ui-word-cloud>, <ui-two-pictures>, <ui-marked-picture> and <ui-process-diagram> are connected; whatever has the three members of SlidePart can be added.
//   <ui-word-cloud src="words.json" data-steps="word"></ui-word-cloud>   the words appear one by one; "group": group by group
// Without data-steps everything is there at once, and so it is in the view for printing and with reduced motion.
export interface SlidePart extends HTMLElement {
  /** Draws if that has not happened yet. */
  ready(): void;
  steps(way: string): number;
  shown: number;
}
interface SlideDeck {
  on(event: string, call: (event: { fragments?: HTMLElement[]; fragment?: HTMLElement }) => void): void;
  isPrintView(): boolean; getCurrentSlide(): HTMLElement | undefined; getRevealElement(): HTMLElement; syncFragments(slide: HTMLElement): unknown; getIndices(): { h: number; v: number; f?: number };
}

const LEAST = "20"; // pixels of the slide; smaller letters cannot be read from the last row

/** The elements that are connected. */
export const PARTS = "ui-word-cloud, ui-two-pictures, ui-marked-picture, ui-process-diagram";

export const slideParts = (names = PARTS) => ({
  id: "slide-parts",
  init(deck: SlideDeck): void {
    const parts = [...deck.getRevealElement().querySelectorAll<SlidePart>(names)];
    const marks = new Map<HTMLElement, SlidePart>();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || deck.isPrintView();

    /** As many steps can be seen as marks of this part are visible; so going back is right by itself. */
    const show = (part: SlidePart): void => {
      const own = [...marks].filter(([, one]) => one === part);
      if (own.length) part.shown = own.filter(([mark]) => mark.classList.contains("visible")).length;
    };
    const prepare = (part: SlidePart): void => {
      part.ready();
      const way = part.dataset.steps;
      const slide = part.closest<HTMLElement>("section");
      if (way === undefined || calm || !slide) return;
      const count = part.steps(way);
      const own = [...marks].filter(([, one]) => one === part).map(([mark]) => mark);
      if (own.length !== count) {
        // Empty marks carry the steps, because the words themselves are made anew whenever the size changes.
        const seen = own.filter((mark) => mark.classList.contains("visible")).length;
        for (const mark of own) { mark.remove(); marks.delete(mark); }
        let last: HTMLElement = part;
        for (let at = 0; at < count; at++) {
          const mark = document.createElement("span");
          mark.className = `fragment${at < seen ? " visible" : ""}`;
          mark.hidden = true;
          last.after(mark);
          last = mark;
          marks.set(mark, part);
        }
        deck.syncFragments(slide);
      }
      show(part);
    };
    const here = (): void => { for (const part of parts) if (deck.getCurrentSlide()?.contains(part)) prepare(part); };

    for (const part of parts) {
      if (part.localName === "ui-word-cloud" && !part.hasAttribute("least")) part.setAttribute("least", LEAST);
      part.addEventListener("ui-chart", () => { if (deck.getCurrentSlide()?.contains(part)) prepare(part); }); // its data has come
    }
    for (const event of ["ready", "slidechanged", "resize"]) deck.on(event, here);
    for (const event of ["fragmentshown", "fragmenthidden"]) deck.on(event, () => { for (const part of parts) show(part); });
  },
});
