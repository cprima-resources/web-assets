// <ui-palette> finds a command or a page by typing. Ctrl+K (Cmd+K) opens it, and every button with data-ui-palette.
//   palette.commands = [{ title: "Card", group: "Layout", href: "#/card" }, { title: "Print", run: () => print() }];
import { define, element, fits } from "./util.js";
const MOST = 50;
let number = 0;
export class UiPalette extends HTMLElement {
    commands = [];
    /** The pages of the whole website; an address that is in "commands" too is shown once. */
    site = [];
    #dialog;
    #field;
    #list;
    #shown = [];
    #at = 0;
    #id = `ui-palette-${++number}`;
    #leaving = new AbortController();
    connectedCallback() {
        if (!this.#dialog)
            this.#build();
        this.#leaving = new AbortController();
        const { signal } = this.#leaving;
        document.addEventListener("keydown", (event) => {
            if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey)
                return;
            event.preventDefault();
            this.open();
        }, { signal });
        document.addEventListener("click", (event) => {
            if (event.target.closest?.("[data-ui-palette]"))
                this.open();
        }, { signal });
    }
    disconnectedCallback() { this.#leaving.abort(); }
    open() {
        if (this.#dialog.open)
            return;
        this.#field.value = "";
        this.#search();
        this.#dialog.showModal();
        this.#field.focus();
    }
    #build() {
        const label = this.getAttribute("label") ?? "Find a page or a command";
        this.#field = element("input", {
            type: "text", role: "combobox", "aria-label": label, placeholder: label, autocomplete: "off",
            "aria-expanded": "true", "aria-controls": this.#id, "aria-autocomplete": "list",
        });
        this.#list = element("ul", { id: this.#id, role: "listbox", "aria-label": "Results" });
        this.#dialog = element("dialog", { "aria-label": label }, this.#field, this.#list);
        this.append(this.#dialog);
        this.#field.addEventListener("input", () => this.#search());
        this.#field.addEventListener("keydown", (event) => {
            const last = this.#shown.length - 1;
            if (event.key === "ArrowDown")
                this.#mark(this.#at >= last ? 0 : this.#at + 1);
            else if (event.key === "ArrowUp")
                this.#mark(this.#at <= 0 ? last : this.#at - 1);
            else if (event.key === "Enter")
                this.#run(this.#at);
            else
                return;
            event.preventDefault();
        });
        this.#list.addEventListener("click", (event) => {
            const line = event.target.closest('[role="option"]');
            if (line)
                this.#run([...this.#list.children].indexOf(line));
        });
        this.#dialog.addEventListener("click", (event) => { if (event.target === this.#dialog)
            this.#dialog.close(); });
    }
    #search() {
        const query = this.#field.value;
        const start = query.trim().toLowerCase();
        const seen = new Set();
        this.#shown = [...this.commands, ...this.site]
            .filter(({ href }) => {
            if (!href)
                return true;
            const whole = new URL(href, document.baseURI).href.replace(/index\.html(?=#|$)/, "");
            return !seen.has(whole) && Boolean(seen.add(whole));
        })
            .filter((command) => fits(`${command.title} ${command.group ?? ""} ${command.words ?? ""}`, query))
            .sort((a, b) => Number(b.title.toLowerCase().startsWith(start)) - Number(a.title.toLowerCase().startsWith(start)))
            .slice(0, MOST);
        this.#list.replaceChildren(...this.#shown.map((command, at) => element("li", { role: "option", id: `${this.#id}-${at}` }, command.title, element("small", {}, command.group ?? ""))));
        if (!this.#shown.length)
            this.#list.append(element("li", { role: "presentation" }, "Nothing fits."));
        this.#mark(0);
    }
    #mark(at) {
        this.#at = at;
        [...this.#list.children].forEach((line, index) => {
            if (this.#shown.length)
                line.setAttribute("aria-selected", String(index === at));
            if (index === at)
                line.scrollIntoView({ block: "nearest" });
        });
        this.#field.setAttribute("aria-activedescendant", this.#shown.length ? `${this.#id}-${at}` : "");
    }
    #run(at) {
        const command = this.#shown[at];
        if (!command)
            return;
        this.#dialog.close();
        if (command.href)
            location.href = command.href;
        command.run?.();
    }
}
define("ui-palette", UiPalette);
