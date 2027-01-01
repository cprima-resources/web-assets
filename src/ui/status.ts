// <ui-status> is a line of short facts, each with a name:
//   status.set("records", "12 of 40 records");   status.set("records", "") removes it.
// With <ui-status live> screen readers read out the changes.
import { define, element } from "./util.js";

export class UiStatus extends HTMLElement {
  connectedCallback(): void { if (this.hasAttribute("live")) this.setAttribute("role", "status"); }

  set(name: string, text: string): void {
    let fact = [...this.children].find((part) => (part as HTMLElement).dataset.name === name);
    if (!text) { fact?.remove(); return; }
    if (!fact) this.append(fact = element("span", { "data-name": name }));
    fact.textContent = text;
  }
}

define("ui-status", UiStatus);
declare global { interface HTMLElementTagNameMap { "ui-status": UiStatus } }
