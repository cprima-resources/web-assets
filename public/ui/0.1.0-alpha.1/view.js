// What all elements share that draw data of a contract: loading it, checking it, and saying what is wrong with it.
import { checked } from "./contracts.js";
import { element } from "./util.js";
export class View extends HTMLElement {
    #data;
    /** Another contract can be accepted here, if it says the same. */
    accept(data) { return checked(this.contract, data); }
    get data() { return this.#data; }
    set data(data) { this.#show(data); }
    connectedCallback() {
        const src = this.getAttribute("src");
        if (src && !this.#data)
            void this.#load(src);
    }
    async #load(src) {
        this.setAttribute("aria-busy", "true");
        this.replaceChildren(element("p", { role: "status" }, "Loading …"));
        try {
            const answer = await fetch(src);
            if (!answer.ok)
                throw new Error(`${src} was not found (${answer.status})`);
            const text = await answer.text();
            let data;
            try {
                data = JSON.parse(text);
            }
            catch {
                throw new Error(`${src} is not JSON`);
            }
            this.#show(data);
        }
        catch (error) {
            this.#fail(error);
        }
        finally {
            this.removeAttribute("aria-busy");
        }
    }
    #fail(error) {
        this.#data = undefined;
        this.dataset.state = "wrong";
        this.replaceChildren(element("p", { class: "ui-chart-wrong", role: "alert" }, element("strong", {}, "This cannot be shown. "), `${error instanceof Error ? error.message : String(error)}.`));
        this.#settled();
    }
    #show(data) {
        try {
            this.#data = this.accept(data);
            this.draw(this.#data);
        }
        catch (error) {
            this.#fail(error);
            return;
        }
        this.dataset.state = "drawn";
        this.#settled();
    }
    #settled() { this.dispatchEvent(new CustomEvent("ui-view", { bubbles: true, detail: { state: this.dataset.state } })); }
}
