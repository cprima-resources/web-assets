// <ui-toc for="main" label="On this page"> lists the sections (section[id] with a heading) and marks the one being read.
// Call refresh() after the content has changed.
import { define, element } from "./util.js";

export class UiToc extends HTMLElement {
  /** How the address of a section is written; a page with addresses of its own sets this. */
  link: (id: string) => string = (id) => `#${id}`;
  #watcher?: IntersectionObserver;

  connectedCallback(): void { if (!this.childElementCount) this.refresh(); }
  disconnectedCallback(): void { this.#watcher?.disconnect(); }

  refresh(): void {
    this.#watcher?.disconnect();
    const label = this.getAttribute("label") ?? "On this page";
    const content = document.getElementById(this.getAttribute("for") ?? "main");
    const sections = [...content?.querySelectorAll<HTMLElement>("section[id]") ?? []].filter((section) => section.querySelector("h2, h3"));
    this.hidden = sections.length < 2;
    const links = new Map(sections.map((section) => {
      const link = element("a", { href: this.link(section.id) }, section.querySelector("h2, h3")!.textContent!);
      return [section as Element, link];
    }));
    this.replaceChildren(element("h2", {}, label),
      element("nav", { "aria-label": label }, element("ul", {}, ...[...links.values()].map((link) => element("li", {}, link)))));
    this.#watcher = new IntersectionObserver((entries) => {
      const seen = entries.filter((entry) => entry.isIntersecting).at(-1);
      if (!seen) return;
      for (const link of links.values()) link.removeAttribute("aria-current");
      links.get(seen.target)?.setAttribute("aria-current", "location");
    }, { rootMargin: "-15% 0px -70% 0px" });
    for (const section of sections) this.#watcher.observe(section);
  }
}

define("ui-toc", UiToc);
declare global { interface HTMLElementTagNameMap { "ui-toc": UiToc } }
