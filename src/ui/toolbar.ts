// <ui-toolbar label="..."> joins buttons and links: one stop for the Tab key, and the arrow keys move inside.
// Fields in it, such as a <select>, keep a stop of their own, because they need the arrow keys themselves.
import { define } from "./util.js";

const KEYS: Record<string, (at: number, last: number) => number> = {
  ArrowRight: (at, last) => (at === last ? 0 : at + 1),
  ArrowLeft: (at, last) => (at === 0 ? last : at - 1),
  Home: () => 0,
  End: (_, last) => last,
};

export class UiToolbar extends HTMLElement {
  #watcher = new MutationObserver(() => this.#stops());

  connectedCallback(): void {
    this.setAttribute("role", "toolbar");
    if (this.hasAttribute("label")) this.setAttribute("aria-label", this.getAttribute("label")!);
    this.#stops();
    this.#watcher.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "hidden"] });
    this.onkeydown = (event) => {
      const items = this.#items();
      const at = items.indexOf(event.target as HTMLElement);
      const next = KEYS[event.key];
      if (at < 0 || !next || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      items[next(at, items.length - 1)]!.focus();
    };
    this.onfocusin = (event) => { if (this.#items().includes(event.target as HTMLElement)) this.#stops(event.target as HTMLElement); };
  }
  disconnectedCallback(): void { this.#watcher.disconnect(); }

  #items(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")].filter((item) => !item.closest("[hidden]"));
  }

  #stops(stop?: HTMLElement): void {
    const items = this.#items();
    const one = stop ?? items.find((item) => item.tabIndex === 0) ?? items[0];
    for (const item of items) item.tabIndex = item === one ? 0 : -1;
  }
}

define("ui-toolbar", UiToolbar);
declare global {
  interface HTMLElementTagNameMap { "ui-toolbar": UiToolbar }
  interface HTMLElement { onfocusin: ((event: FocusEvent) => void) | null }
}
