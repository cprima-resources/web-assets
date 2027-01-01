// <ui-tree label="..."> shows links in groups that fold, over any number of levels.
//   tree.items = [{ title: "Forms", items: [{ title: "Input", href: "#/input", words: "text field" }] }];
//   tree.current = "#/input";
//   tree.filter("inp") → { found: 1, total: 1 }
import { define, element, fits } from "./util.js";
export class UiTree extends HTMLElement {
    #items = [];
    #current = "";
    get items() { return this.#items; }
    set items(items) {
        this.#items = items;
        this.replaceChildren(this.#list(items));
        this.current = this.#current;
    }
    get current() { return this.#current; }
    set current(href) {
        this.#current = href;
        for (const link of this.querySelectorAll("a")) {
            if (link.getAttribute("href") !== href) {
                link.removeAttribute("aria-current");
                continue;
            }
            link.setAttribute("aria-current", "page");
            for (let at = link.closest("details"); at; at = at.parentElement.closest("details"))
                at.open = true;
            if (link.checkVisibility())
                link.scrollIntoView({ block: "nearest", behavior: "instant" });
        }
    }
    /** Shows only the entries that fit. An entry also fits by the title of its group. */
    filter(query) {
        let found = 0;
        let total = 0;
        const walk = (list, above) => {
            let any = false;
            for (const item of list.children) {
                const fold = item.querySelector(":scope > details");
                let shown;
                if (fold) {
                    shown = walk(fold.querySelector("ul"), `${above} ${fold.firstElementChild.textContent}`);
                    if (query && shown)
                        fold.open = true;
                }
                else {
                    total++;
                    shown = fits(`${above} ${item.textContent} ${item.dataset.words ?? ""}`, query);
                    if (shown)
                        found++;
                }
                item.hidden = !shown;
                any ||= shown;
            }
            return any;
        };
        if (this.firstElementChild)
            walk(this.firstElementChild, "");
        return { found, total };
    }
    /** The first entry on screen; the search opens it on Enter. */
    first() {
        return [...this.querySelectorAll("a")].find((link) => !link.closest("[hidden]"));
    }
    #list(items) {
        return element("ul", {}, ...items.map((item) => {
            const title = [item.title];
            if (item.count !== undefined)
                title.push(element("small", {}, String(item.count)));
            const line = element("li", item.words ? { "data-words": item.words } : {});
            if (item.items) {
                const fold = element("details", {}, element("summary", {}, ...title), this.#list(item.items));
                fold.open = !item.closed;
                line.append(fold);
            }
            else if (item.soon) {
                line.append(element("span", { "data-soon": "" }, item.title, element("small", {}, "coming soon")));
            }
            else {
                line.append(element("a", { href: item.href ?? "#" }, ...title));
            }
            return line;
        }));
    }
}
define("ui-tree", UiTree);
