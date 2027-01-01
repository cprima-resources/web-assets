// <ui-console label="Messages"> collects messages with time and kind. It can be filtered and emptied.
//   console.write("error", "The file was not found");   kinds: output, info, warning, error
import { define, element } from "./util.js";

export type Kind = "output" | "info" | "warning" | "error";
const MOST = 500;

export class UiConsole extends HTMLElement {
  #log!: HTMLOListElement;
  #count!: HTMLElement;

  connectedCallback(): void {
    if (this.#log) return;
    const label = this.getAttribute("label") ?? "Messages";
    this.#count = element("span");
    const show = element("select", { "aria-label": "Show" }, ...[["", "All"], ["output", "Output"], ["info", "Notes"], ["warning", "Warnings"], ["error", "Errors"]]
      .map(([value, title]) => new Option(title, value)));
    show.addEventListener("change", () => { this.#log.dataset.show = show.value; });
    const clear = element("button", { type: "button", class: "ui-button" }, "Empty");
    clear.addEventListener("click", () => this.clear());
    this.#log = element("ol", { role: "log", "aria-label": label, tabindex: "0" });
    this.append(element("div", { class: "ui-console-bar" }, element("strong", {}, label), this.#count, show, clear), this.#log);
    this.#counted();
  }

  write(kind: Kind, text: string): void {
    const now = new Date();
    const names = { output: "", info: "Note: ", warning: "Warning: ", error: "Error: " };
    this.#log.append(element("li", { "data-kind": kind },
      element("time", { datetime: now.toISOString() }, now.toTimeString().slice(0, 8)), element("span", {}, `${names[kind]}${text}`)));
    while (this.#log.childElementCount > MOST) this.#log.firstElementChild!.remove();
    this.#log.scrollTop = this.#log.scrollHeight;
    this.#counted();
  }

  clear(): void {
    this.#log.replaceChildren();
    this.#counted();
  }

  #counted(): void {
    const count = this.#log.childElementCount;
    this.#count.textContent = count === 1 ? "1 entry" : `${count} entries`;
  }
}

define("ui-console", UiConsole);
declare global { interface HTMLElementTagNameMap { "ui-console": UiConsole } }
