// The frame of a page: on a narrow screen the sidebar opens from the menu button. Starts by itself.
import "./palette.js";
import { element, icon, region } from "./util.js";
export const narrow = matchMedia("(max-width: 899px)");
/** Opens or closes the sidebar on a narrow screen. On a wide one it is always there. */
export let openSidebar = () => { };
function start() {
    const sidebar = region("sidebar");
    const header = region("header");
    if (!sidebar || !header)
        return;
    sidebar.id ||= "sidebar";
    const button = element("button", {
        type: "button", class: "ui-menu", "aria-expanded": "false", "aria-controls": sidebar.id, "aria-label": "Menu",
    }, icon("bars"));
    header.prepend(button);
    const backdrop = element("div", { class: "ui-backdrop" });
    document.body.append(backdrop);
    // The links of the header have no room there on a narrow screen; the sidebar shows them too.
    const links = header.querySelector('[data-region="nav"]');
    if (links) {
        const copy = element("nav", { class: "ui-narrow", "aria-label": links.getAttribute("aria-label") ?? "Main" }, ...[...links.childNodes].map((node) => node.cloneNode(true)));
        sidebar.prepend(copy);
    }
    const isOpen = () => document.body.classList.contains("ui-sidebar-open");
    openSidebar = (open) => {
        const covers = open && narrow.matches;
        document.body.classList.toggle("ui-sidebar-open", covers);
        button.setAttribute("aria-expanded", String(covers));
        for (const name of ["toolbar", "main", "panel", "aside", "status", "footer"]) {
            const part = region(name);
            if (part)
                part.inert = covers;
        }
    };
    button.addEventListener("click", () => {
        openSidebar(!isOpen());
        if (isOpen())
            sidebar.querySelector("a[aria-current]")?.scrollIntoView({ block: "nearest" });
    });
    backdrop.addEventListener("click", () => openSidebar(false));
    sidebar.addEventListener("click", (event) => { if (event.target.closest("a"))
        openSidebar(false); });
    narrow.addEventListener("change", () => openSidebar(false));
    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || !isOpen())
            return;
        openSidebar(false);
        button.focus();
    });
}
/** Every website offers the choice of a width, without doing anything for it. Needs width.js in the head. */
function widthSwitcher() {
    const actions = region("header")?.querySelector(".ui-actions");
    if (!actions || actions.querySelector("width-switcher") || !customElements.get("width-switcher"))
        return;
    actions.insertBefore(document.createElement("width-switcher"), actions.querySelector("theme-switcher"));
}
/** A website with a search has it on every page: window.site.search is a module that exports "commands". */
function search() {
    const site = window.site;
    if (!site?.search || !document.querySelector("site-header"))
        return;
    const palette = document.querySelector("ui-palette") ?? document.body.appendChild(element("ui-palette"));
    import(new URL(site.search, site.root).href).then((module) => { palette.site = module.commands; }, (error) => console.error("The search has no pages:", error));
}
function skipLink() {
    const link = document.querySelector("a.ui-skip");
    const main = region("main");
    if (!link || !main)
        return;
    main.tabIndex = -1;
    link.addEventListener("click", (event) => {
        event.preventDefault();
        main.focus();
        main.scrollIntoView();
    });
}
start();
widthSwitcher();
search();
skipLink();
