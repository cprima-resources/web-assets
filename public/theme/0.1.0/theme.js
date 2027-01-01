/* Theme switcher. Load it in <head> without "defer", before the stylesheets, so the page never flashes in the wrong
 * theme. It offers: automatic (follows the device), Solarized light, Solarized dark, and what the website adds:
 *
 *   themes.add({ id: "mine", label: "My theme", scheme: "light" });      // values: [data-theme="mine"] in its CSS
 *   themes.automatic({ light: "mine", dark: "solarized-dark" });         // what "automatic" chooses from
 *
 * <theme-switcher></theme-switcher> shows the list. The choice is kept per website, in the visitor's browser.
 */
(() => {
  "use strict";
  if (window.themes) return;

  const KEY = "theme";
  const AUTOMATIC = "automatic";
  const root = document.documentElement;
  const darkDevice = matchMedia("(prefers-color-scheme: dark)");
  const list = new Map([
    ["solarized-light", { label: "Solarized light", scheme: "light" }],
    ["solarized-dark", { label: "Solarized dark", scheme: "dark" }],
  ]);
  const pair = { light: "solarized-light", dark: "solarized-dark" };
  let labelOfAutomatic = "Automatic";

  // The browser may forbid storage; the switcher then works for the open page only.
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const write = (id) => { try { localStorage.setItem(KEY, id); } catch { /* see above */ } };

  let choice = read() || AUTOMATIC;

  // A stored theme the website has not added (yet) counts as automatic until it is there.
  const chosen = () => (list.has(choice) ? choice : AUTOMATIC);
  const shown = () => (chosen() === AUTOMATIC ? pair[darkDevice.matches ? "dark" : "light"] : choice);

  function apply() {
    const id = shown();
    const dark = list.get(id).scheme === "dark";
    root.dataset.theme = id;
    root.classList.toggle("wa-dark", dark);
    root.classList.toggle("wa-light", !dark);
    document.dispatchEvent(new CustomEvent("theme-change", { detail: { choice: chosen(), theme: id } }));
  }

  function known(id) {
    if (!list.has(id)) throw new Error(`theme "${id}" was not added`);
    return id;
  }

  window.themes = Object.freeze({
    add({ id, label, scheme }) {
      if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || id === AUTOMATIC) throw new Error(`"${id}" cannot be the name of a theme`);
      if (!label || !["light", "dark"].includes(scheme)) throw new Error(`theme "${id}" needs a label, and the scheme light or dark`);
      list.set(id, { label, scheme });
      apply();
    },
    automatic({ light = pair.light, dark = pair.dark, label = labelOfAutomatic }) {
      Object.assign(pair, { light: known(light), dark: known(dark) });
      labelOfAutomatic = label;
      apply();
    },
    choose(id) {
      choice = id === AUTOMATIC ? id : known(id);
      write(choice);
      apply();
    },
    get choice() { return chosen(); },
    get shown() { return shown(); },
    get list() {
      return [{ id: AUTOMATIC, label: labelOfAutomatic }, ...[...list].map(([id, theme]) => ({ id, ...theme }))];
    },
  });

  darkDevice.addEventListener("change", apply);
  // Another tab of the same website changed it.
  addEventListener("storage", (event) => {
    if (event.key === KEY || event.key === null) { choice = read() || AUTOMATIC; apply(); }
  });
  apply();

  customElements.define("theme-switcher", class extends HTMLElement {
    #select;
    #fill = () => {
      this.#select.replaceChildren(...window.themes.list.map(({ id, label }) => new Option(label, id)));
      this.#select.value = window.themes.choice;
    };

    connectedCallback() {
      if (!this.#select) {
        const label = document.createElement("label");
        this.#select = document.createElement("select");
        this.#select.addEventListener("change", () => window.themes.choose(this.#select.value));
        label.append(`${this.getAttribute("label") || "Theme"} `, this.#select);
        this.append(label);
      }
      document.addEventListener("theme-change", this.#fill);
      this.#fill();
    }

    disconnectedCallback() {
      document.removeEventListener("theme-change", this.#fill);
    }
  });
})();
