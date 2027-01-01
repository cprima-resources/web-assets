/* The header of a website, the same on every page. Load it in <head> without "defer", after theme.js and width.js, so
 * that the header is there when the page is first painted. What stands in it is said once, for all pages:
 *
 *   <script>
 *     window.site = {
 *       root: new URL(".", document.currentScript.src).href,       // addresses below are seen from here
 *       name: "Name", home: "index.html",                          // and icon: "..." for another icon than that of the brand
 *       links: { Home: "index.html", Articles: "articles.html" },
 *       band: { icon: "flask", text: "Alpha version.", link: "Report something", href: "https://..." },   // may be missing
 *       search: "site.js",                                         // a module that exports "commands"; may be missing
 *     };
 *   </script>
 *   <body> ... <site-header></site-header><noscript><a href="index.html">Name</a></noscript> ...
 *
 * In it, always in the same order: name, links, search, width, theme. shell.js adds the menu button and the search.
 *
 * This file is a classic script: it must not import or export anything.
 */
interface Site {
  root: string;
  name: string;
  icon?: string;
  home: string;
  links: Record<string, string>;
  band?: { icon?: string; text: string; link?: string; href?: string };
  search?: string;
  /** What the footer changes; footer.ts reads it. */
  footer?: string;
}
interface Window { site?: Site }

(() => {
  if (customElements.get("site-header")) return;
  const make = (tag: string, attributes: Record<string, string> = {}, ...content: (Node | string)[]): HTMLElement => {
    const made = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value);
    made.append(...content);
    return made;
  };
  const sign = (name: string): HTMLElement => make("i", { class: `fa-solid fa-${name}`, "aria-hidden": "true" });
  const file = (address: URL | Location): string => address.origin + address.pathname.replace(/index\.html$/, "");

  // The icon of the brand stands in brand.json only; tools/build.mjs writes it here.
  const BRAND: { name: string; fallback: string } = JSON.parse('%BRAND_ICON%');

  /** The icon of the brand, when the icons of this page have it; until then, and otherwise, the free one. */
  const brandSign = (): HTMLElement => {
    const place = make("span", { class: "ui-logo" }, sign(BRAND.fallback));
    const root = document.documentElement;
    const look = (): void => {
      if (!/icons:(own|kit)/.test(root.dataset.uiSources ?? "")) return;
      watch.disconnect();
      const real = sign(BRAND.name);
      real.hidden = true;
      place.append(real);
      let tries = 0;
      const wait = (): void => {
        // A kit replaces the element by a drawing, or brings a stylesheet that gives it a sign.
        const drawn = place.querySelector(`svg[data-icon="${BRAND.name}"]`) ?? (getComputedStyle(real).getPropertyValue("--fa").trim() ? real : null);
        if (drawn) {
          drawn.removeAttribute("hidden");
          place.replaceChildren(drawn);
          root.dataset.uiBrandIcon = BRAND.name;
        } else if (++tries < 40) setTimeout(wait, 50);
        else place.replaceChildren(sign(BRAND.fallback));
      };
      wait();
    };
    const watch = new MutationObserver(look);
    watch.observe(root, { attributeFilter: ["data-ui-sources"] });
    look();
    return place;
  };

  customElements.define("site-header", class extends HTMLElement {
    #links: HTMLAnchorElement[] = [];

    /** An exact address wins. Otherwise a link to the same file is meant, except home, which is one page of many. */
    #mark = (): void => {
      const site = window.site!;
      const exact = (link: HTMLAnchorElement): boolean => file(new URL(link.href)) === file(location) && new URL(link.href).hash === location.hash;
      const home = file(new URL(site.home, site.root));
      const current = this.#links.find(exact)
        ?? this.#links.find((link) => file(new URL(link.href)) === file(location) && !new URL(link.href).hash && file(location) !== home);
      for (const link of this.#links) {
        if (link === current) link.setAttribute("aria-current", exact(link) ? "page" : "true");
        else link.removeAttribute("aria-current");
      }
    };

    connectedCallback(): void {
      const site = window.site;
      if (!site) throw new Error("<site-header> needs window.site");
      addEventListener("hashchange", this.#mark);
      if (this.#links.length) return;
      const at = (address: string): string => new URL(address, site.root).href;
      this.#links = Object.entries(site.links).map(([words, address]) => make("a", { href: at(address), "data-words": words }, words) as HTMLAnchorElement);
      if (site.band) {
        const { icon, text, link, href } = site.band;
        this.append(make("p", { class: "ui-stage" }, ...(icon ? [sign(icon)] : []), `${text} `, ...(link && href ? [make("a", { href: at(href) }, link)] : [])));
      }
      const actions = make("div", { class: "ui-actions" });
      if (site.search) {
        actions.append(make("button", { type: "button", "data-ui-palette": "", "aria-label": "Search everything" },
          sign("magnifying-glass"), make("span", {}, "Search Ctrl K")));
      }
      actions.append(make("width-switcher"), make("theme-switcher"));
      this.append(make("header", { "data-region": "header" },
        make("a", { class: "ui-brand", href: at(site.home) }, site.icon ? make("span", { class: "ui-logo" }, sign(site.icon)) : brandSign(), site.name),
        make("nav", { "data-region": "nav", "aria-label": "Main" }, make("ul", {}, ...this.#links.map((link) => make("li", {}, link)))),
        actions));
      this.#mark();
    }

    disconnectedCallback(): void { removeEventListener("hashchange", this.#mark); }
  });
})();
