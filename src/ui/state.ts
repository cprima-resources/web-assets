// <ui-state kind="empty" heading="No order fits">Further words, and buttons.</ui-state>
// stands where content is loading, missing or failed. Kinds: loading, empty, error.
import { define, element, icon } from "./util.js";

const ICONS: Record<string, string> = { loading: "spinner fa-spin", empty: "inbox", error: "triangle-exclamation" };

export class UiState extends HTMLElement {
  static readonly observedAttributes = ["kind", "heading"];
  #head?: HTMLElement;

  connectedCallback(): void { this.#show(); }
  attributeChangedCallback(): void { if (this.#head) this.#show(); }

  #show(): void {
    const kind = this.getAttribute("kind") ?? "empty";
    this.setAttribute("role", kind === "error" ? "alert" : "status");
    this.toggleAttribute("aria-busy", false);
    if (kind === "loading") this.setAttribute("aria-busy", "true");
    const head = element("div", { class: "ui-state-head" }, icon(ICONS[kind] ?? ICONS.empty!), element("strong", {}, this.getAttribute("heading") ?? ""));
    if (this.#head) this.#head.replaceWith(head); else this.prepend(head);
    this.#head = head;
  }
}

define("ui-state", UiState);
declare global { interface HTMLElementTagNameMap { "ui-state": UiState } }
