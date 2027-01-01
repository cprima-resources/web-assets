// <ui-code label="..."> shows code in colours, with a button that copies it.
// The code is its text, or the content of a <script type="text/plain"> inside (then nothing has to be escaped), or set
// by the property "code".
import { define, element, escape, icon } from "./util.js";
/** Removes empty lines around the code, and the indentation all lines have in common. */
export function unindent(code) {
    const lines = code.replace(/^\s*\n|\s+$/g, "").split("\n");
    const indent = Math.min(...lines.filter((line) => line.trim()).map((line) => line.match(/^ */)[0].length));
    return lines.map((line) => line.slice(indent)).join("\n");
}
// Comments, strings and the names of tags. Works on text that is already escaped.
const PARTS = /(&lt;!--[\s\S]*?--&gt;|\/\*[\s\S]*?\*\/|^\s*(?:\/\/|#\s).*$)|(&quot;(?:(?!&quot;).)*&quot;)|(&lt;\/?[a-z][\w-]*|\/?&gt;)/gm;
export const colour = (code) => escape(code).replace(PARTS, (text, comment, string) => `<span class="${comment ? "ui-code-comment" : string ? "ui-code-string" : "ui-code-tag"}">${text}</span>`);
export class UiCode extends HTMLElement {
    #code;
    connectedCallback() {
        if (this.#code === undefined)
            this.code = unindent(this.querySelector("script")?.textContent ?? this.textContent ?? "");
    }
    get code() { return this.#code ?? ""; }
    /** Kept as it is given, so that a copy of a file is the file; only the text between the tags loses its indentation. */
    set code(code) {
        this.#code = code;
        const text = element("code");
        text.innerHTML = colour(code.replace(/\n$/, ""));
        const button = element("button", { type: "button", class: "ui-button", "aria-label": "Copy the code" }, icon("copy"));
        const said = element("span", { role: "status" });
        let timer = 0;
        button.addEventListener("click", async () => {
            let worked = true;
            try {
                await navigator.clipboard.writeText(this.code);
            }
            catch {
                worked = false;
            }
            button.firstElementChild.className = `fa-solid fa-${worked ? "check" : "xmark"}`;
            said.textContent = worked ? "Copied" : "The browser did not allow copying";
            clearTimeout(timer);
            timer = setTimeout(() => { button.firstElementChild.className = "fa-solid fa-copy"; said.textContent = ""; }, 2000);
        });
        this.replaceChildren(element("pre", { tabindex: "0", role: "region", "aria-label": this.getAttribute("label") ?? "Code" }, text), element("div", {}, said, button));
    }
}
define("ui-code", UiCode);
