const LEAST = "20"; // pixels of the slide; smaller letters cannot be read from the last row
/** The elements that are connected. */
export const PARTS = "ui-word-cloud, ui-two-pictures, ui-marked-picture, ui-process-diagram";
export const slideParts = (names = PARTS) => ({
    id: "slide-parts",
    init(deck) {
        const parts = [...deck.getRevealElement().querySelectorAll(names)];
        const marks = new Map();
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || deck.isPrintView();
        /** As many steps can be seen as marks of this part are visible; so going back is right by itself. */
        const show = (part) => {
            const own = [...marks].filter(([, one]) => one === part);
            if (own.length)
                part.shown = own.filter(([mark]) => mark.classList.contains("visible")).length;
        };
        const prepare = (part) => {
            part.ready();
            const way = part.dataset.steps;
            const slide = part.closest("section");
            if (way === undefined || calm || !slide)
                return;
            const count = part.steps(way);
            const own = [...marks].filter(([, one]) => one === part).map(([mark]) => mark);
            if (own.length !== count) {
                // Empty marks carry the steps, because the words themselves are made anew whenever the size changes.
                const seen = own.filter((mark) => mark.classList.contains("visible")).length;
                for (const mark of own) {
                    mark.remove();
                    marks.delete(mark);
                }
                let last = part;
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
        const here = () => { for (const part of parts)
            if (deck.getCurrentSlide()?.contains(part))
                prepare(part); };
        for (const part of parts) {
            if (part.localName === "ui-word-cloud" && !part.hasAttribute("least"))
                part.setAttribute("least", LEAST);
            part.addEventListener("ui-chart", () => { if (deck.getCurrentSlide()?.contains(part))
                prepare(part); }); // its data has come
        }
        for (const event of ["ready", "slidechanged", "resize"])
            deck.on(event, here);
        for (const event of ["fragmentshown", "fragmenthidden"])
            deck.on(event, () => { for (const part of parts)
                show(part); });
    },
});
