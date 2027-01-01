// <ui-parts label="What is inside"><section><h3>One</h3>...</section><section><h3>Two</h3>...</section></ui-parts>
// shows one section at a time, with a tab for each. Without this script all sections stand below each other, with their headings,
// so nothing is lost. Left and right, Home and End move between the tabs. Printed, all sections are there again.
import { define, element } from "./util.js";
let groups = 0;
export class UiParts extends HTMLElement {
    #tabs = [];
    #sections = [];
    connectedCallback() {
        if (this.#tabs.length)
            return;
        this.#sections = [...this.querySelectorAll(":scope > section")];
        if (this.#sections.length < 2)
            return; // one tab alone is no choice
        const group = `ui-parts-${++groups}`;
        this.#tabs = this.#sections.map((section, at) => {
            const heading = section.querySelector("h2, h3, h4, h5, h6");
            section.id ||= `${group}-${at}`;
            const tab = element("button", { type: "button", role: "tab", id: `${section.id}-tab`, "aria-controls": section.id }, heading?.textContent ?? String(at + 1));
            heading?.classList.add("ui-parts-heading");
            for (const [name, value] of Object.entries({ role: "tabpanel", tabindex: "0", "aria-labelledby": tab.id }))
                section.setAttribute(name, value);
            tab.addEventListener("click", () => this.choose(at));
            return tab;
        });
        const list = element("div", { role: "tablist", "aria-label": this.getAttribute("label") ?? "Parts" }, ...this.#tabs);
        list.addEventListener("keydown", (event) => {
            const at = this.#tabs.indexOf(document.activeElement);
            const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: this.#tabs.length - 1 }[event.key];
            if (at < 0 || to === undefined)
                return;
            event.preventDefault();
            const next = (to + this.#tabs.length) % this.#tabs.length;
            this.choose(next);
            this.#tabs[next].focus();
        });
        this.prepend(list);
        this.choose(0);
    }
    choose(which) {
        this.#tabs.forEach((tab, at) => {
            tab.setAttribute("aria-selected", String(at === which));
            tab.tabIndex = at === which ? 0 : -1;
            this.#sections[at].toggleAttribute("data-away", at !== which);
        });
    }
}
define("ui-parts", UiParts);
