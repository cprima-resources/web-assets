// One content in two forms: frames below each other as a page, or the same frames as slides.
//   <ui-frames><section class="ui-frame" id="start">...</section><section class="ui-frame" id="what">...</section></ui-frames>
// The address says which form it is: "?form=slides". So the back button, a reload and a link to one slide work by themselves.
// The attribute "embedded" shows the slides inside the page, for a page that has other things as well.
// Nothing is copied for the slides; only what goes on on another slide repeats its heading: a comparison after eight rows,
// prices after four tiers. What is repeated has the attribute data-again.
// These have to be known before the slides begin.
import "./definition.js";
import "./slide-pictures.js";
import { startSlides } from "./slides.js";
import { define, element } from "./util.js";
const ROWS = 8;
const TIERS = 4;
/** A phone held upright gets the page: a wide slide would be a tiny picture there. */
const room = matchMedia("(min-width: 600px), (orientation: landscape)");
/** As many equal parts as needed, so that no part has one thing alone. */
function parts(all, most) {
    const size = Math.ceil(all.length / Math.ceil(all.length / most));
    return Array.from({ length: Math.ceil(all.length / size) }, (_, at) => all.slice(at * size, (at + 1) * size));
}
/** Puts what does not fit on one slide on further ones. "shell" makes the empty holder for the next part. */
function goOn(frame, things, most, shell) {
    if (things.length <= most)
        return;
    const heading = frame.querySelector("h1, h2, h3");
    const all = parts(things, most);
    const count = (at) => element("span", { class: "ui-frame-part", "data-again": "" }, ` ${at + 1} of ${all.length}`);
    let last = frame;
    for (const [at, some] of all.entries()) {
        if (!at)
            continue;
        const next = element("section", { class: frame.className, id: `${frame.id}-${at + 1}` });
        if (heading) {
            const again = element(heading.localName, { "data-again": "" }, ...[...heading.childNodes].map((node) => node.cloneNode(true)));
            again.append(count(at));
            next.append(again);
        }
        next.append(shell(some));
        last.after(next);
        last = next;
    }
    heading?.append(count(0));
}
function divide(frame) {
    for (const table of frame.querySelectorAll("ui-compare table")) {
        goOn(frame, [...table.tBodies[0].rows], ROWS, (rows) => {
            const head = table.tHead.cloneNode(true);
            head.dataset.again = "";
            return element("ui-compare", {}, element("table", {}, head, element("tbody", {}, ...rows)));
        });
    }
    for (const prices of frame.querySelectorAll("ui-prices")) {
        const list = prices.querySelector(".ui-tiers");
        if (!list)
            continue;
        goOn(frame, [...list.children], TIERS, (tiers) => {
            const given = Object.fromEntries([...prices.attributes].filter(({ name }) => name !== "id").map(({ name, value }) => [name, value]));
            const next = element("ui-prices", { ...given, "data-again": "" }, element("ul", { class: list.className }, ...tiers));
            // Two slides with prices never show two different periods.
            const same = (from, to) => from.addEventListener("ui-period", () => { if (to.period !== from.period)
                to.period = from.period; });
            same(prices, next);
            same(next, prices);
            return next;
        });
    }
}
export class UiFrames extends HTMLElement {
    #made = false;
    /** The running slides; not there while it is a page. */
    deck;
    connectedCallback() {
        if (this.#made)
            return;
        this.#made = true;
        const wanted = new URL(location.href).searchParams.get("form") === "slides";
        if (wanted)
            room.addEventListener("change", () => location.reload());
        if (wanted && room.matches)
            void this.#slides();
        else
            this.prepend(this.#choice(false, wanted ? "Slides need a wider screen, or a phone held sideways." : ""));
    }
    get #embedded() { return this.hasAttribute("embedded"); }
    /** The frame that is seen now, so that the other form begins with the same one. */
    #here() {
        const frames = [...this.querySelectorAll(".ui-frame")];
        const shown = frames.find((frame) => frame.classList.contains("present")) ?? frames.findLast((frame) => frame.getBoundingClientRect().top < innerHeight / 2);
        return (shown ?? frames[0])?.id.replace(/-\d+$/, "") ?? "";
    }
    #address(slides, print = false) {
        const address = new URL(location.href);
        for (const name of ["form", "print-pdf"])
            address.searchParams.delete(name);
        if (slides)
            address.searchParams.set("form", "slides");
        if (print)
            address.searchParams.set("print-pdf", "");
        if (!this.#embedded)
            address.hash = slides ? `/${this.#here()}` : this.#here();
        return address.href;
    }
    #choice(slides, note = "") {
        const link = (title, form, says) => {
            const made = element("a", { href: this.#address(form), "aria-label": says, ...(form === slides ? { "aria-current": "true" } : {}) }, title);
            // The address is made when it is used, because by then another frame may be seen.
            for (const event of ["pointerenter", "focus", "click"])
                made.addEventListener(event, () => { made.href = this.#address(form); });
            return made;
        };
        return element("nav", { class: "ui-forms", "aria-label": "Show as" }, link("Page", false, "Page with everything below each other"), link("Slides", true, "Slides of the same content"), ...(note ? [element("span", { role: "status" }, note)] : []));
    }
    async #slides() {
        const print = new URL(location.href).searchParams.has("print-pdf");
        const definitions = [...this.querySelectorAll("ui-definition")];
        await Promise.all([...definitions, ...this.querySelectorAll("ui-marked-picture, ui-process-diagram, ui-decision")].map((one) => one.dataset.state || new Promise((done) => one.addEventListener("ui-view", done, { once: true }))));
        if (!print && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
            for (const part of this.querySelectorAll("ui-definition[data-steps] :is(.ui-said:not(.ui-second), .ui-apart)"))
                part.classList.add("fragment");
        }
        const frames = [...this.querySelectorAll(":scope > .ui-frame")];
        for (const frame of frames) {
            divide(frame);
            for (const question of frame.querySelectorAll("details"))
                question.open = true;
        }
        this.classList.add("reveal");
        this.append(element("div", { class: "slides" }, ...this.querySelectorAll(":scope > .ui-frame")));
        // Slides inside a page are printed with the page; only a deck of its own has sheets of its own.
        const printing = this.#embedded ? [] : [element("a", { href: this.#address(true, true) }, "For printing")];
        if (!this.#embedded && this.querySelector("ui-definition[data-picture]"))
            printing.push(element("a", { href: `${this.#address(true, true).replace("?", "?pictures=none&")}` }, "Without pictures"));
        const bar = element("div", { class: "ui-slide-bar ui-forms-bar" }, this.#choice(true), ...printing);
        if (this.#embedded)
            this.before(bar);
        else {
            document.documentElement.dataset.form = "slides";
            bar.prepend(element("strong", {}, document.title.split(" – ")[0]));
            bar.append(document.createElement("theme-switcher"));
            document.body.append(bar);
        }
        this.deck = await startSlides(this.#embedded ? { embedded: true, hash: false, keyboardCondition: "focused" } : {}, this);
        // What does not fit is refused. Only a slide that is shown can be measured.
        const fit = () => {
            for (const one of definitions) {
                const slide = one.closest("section");
                if ((print || slide.classList.contains("present")) && one.dataset.state === "drawn" && slide.scrollHeight > slide.clientHeight + 1)
                    one.refuse();
            }
        };
        await document.fonts.ready;
        fit();
        this.deck.on("slidechanged", fit);
        this.dataset.ready = "slides";
    }
}
define("ui-frames", UiFrames);
