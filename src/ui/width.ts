/* Width switcher. Load it in <head> without "defer", directly after theme.js, so the page never jumps.
 * The visitor chooses how wide the content of every page is: narrow, standard, wide or full. The choice stands in
 * data-width on <html>; the widths are the tokens --ui-width-... ; the layouts use --ui-width.
 *
 *   widths.choose("wide"); widths.reset(); widths.choice          // "width-change" on document: { width }
 *
 * <width-switcher></width-switcher> shows the list. shell.js puts one beside the theme switcher by itself. The choice is
 * kept per website, in the visitor's browser.
 *
 * The workbench always fills the window. The switcher stands there too, in its place, and says so.
 *
 * This file is a classic script: it must not import or export anything.
 */
interface Window {
  widths: { readonly list: { id: string; label: string }[]; readonly choice: string; choose(id: string): void; reset(): void };
}

(() => {
  if (window.widths) return;
  const KEY = "width";
  const STANDARD = "standard";
  const FIXED = ["workbench"];
  const list = [
    { id: "narrow", label: "Narrow" }, { id: STANDARD, label: "Standard" }, { id: "wide", label: "Wide" }, { id: "full", label: "Full width" },
  ];
  const known = (id: string | null): id is string => list.some((entry) => entry.id === id);

  // The browser may forbid storage; the switcher then works for the open page only.
  const read = (): string => {
    try {
      const stored = localStorage.getItem(KEY);
      return known(stored) ? stored : STANDARD;
    } catch { return STANDARD; }
  };
  let choice = read();

  const apply = (): void => {
    document.documentElement.dataset.width = choice;
    document.dispatchEvent(new CustomEvent("width-change", { detail: { width: choice } }));
  };

  window.widths = Object.freeze({
    get list() { return list.map((entry) => ({ ...entry })); },
    get choice() { return choice; },
    choose(id: string) {
      if (!known(id)) throw new Error(`"${id}" is not a width`);
      choice = id;
      try { localStorage.setItem(KEY, id); } catch { /* see above */ }
      apply();
    },
    reset() { window.widths.choose(STANDARD); },
  });

  // Another tab of the same website changed it.
  addEventListener("storage", (event) => {
    if (event.key === KEY || event.key === null) { choice = read(); apply(); }
  });
  apply();

  customElements.define("width-switcher", class extends HTMLElement {
    #select?: HTMLSelectElement;
    #show = (): void => { if (this.#select!.options.length > 1) this.#select!.value = window.widths.choice; };

    connectedCallback(): void {
      if (!this.#select) {
        const label = document.createElement("label");
        this.#select = document.createElement("select");
        if (FIXED.includes(document.documentElement.dataset.layout ?? "")) {
          this.#select.append(new Option("Always full", ""));
          this.#select.title = "This page always fills the window. Your choice holds on the other pages.";
        } else this.#select.append(...window.widths.list.map(({ id, label: words }) => new Option(words, id)));
        this.#select.addEventListener("change", () => { if (this.#select!.value) window.widths.choose(this.#select!.value); });
        label.append(`${this.getAttribute("label") || "Width of the page"} `, this.#select);
        this.append(label);
      }
      document.addEventListener("width-change", this.#show);
      this.#show();
    }

    disconnectedCallback(): void {
      document.removeEventListener("width-change", this.#show);
    }
  });
})();
