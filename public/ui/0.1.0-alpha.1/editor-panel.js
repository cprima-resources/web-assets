// The layout editor-panel: web views inside VS Code. editor-panel.css says why they look as they do.
//
//   <editor-view>      reads one program in three ways: as rows, as an indented tree, and as its text.
//                      view.data = a program that keeps the contract program/1
//                      Selection, filter and folding belong to the program and not to the view, so they stay when the view changes.
//                      It says "editor-select" with { id, from, to }, and "editor-open" with { path } for another file.
//   <editor-report>    the facts about a whole project, what was found in it, what it needs, and which file calls which.
//                      report.data = a project that keeps the contract project/1. It says "editor-open" with { path, line }.
//                      icon="icon.svg" puts the icon of the extension beside the title: the one place for the brand.
//   <editor-records>   many entries as a tree, a list or a table: editor-records.ts.
//
// Both only read. Questions, lists to choose from, notices and settings belong to the editor itself.
import { checked } from "./contracts.js";
import { define, element, fits } from "./util.js";
export * from "./editor-records.js";
const WAYS = { rows: "Rows", tree: "Tree", source: "Source" };
const STATES = { missing: "file not found", circle: "already open further up", unknown: "only known while it runs", limit: "goes deeper" };
const SIGNS = { in: "→", out: "←", both: "↔" };
const reason = (error) => error instanceof Error ? error.message : String(error);
const fault = (error) => element("p", { class: "editor-fault", role: "alert" }, reason(error));
const state = (name) => element("span", { class: "editor-state", "data-state": name }, STATES[name] ?? name);
export class EditorView extends HTMLElement {
    #data;
    #known = new Map();
    #folded = new Set();
    #way = "rows";
    #selected;
    #query = "";
    #hits = new Set();
    #made = false;
    #modes = element("div", { class: "editor-modes", role: "group", "aria-label": "View" });
    #filter = element("input", { type: "search", class: "editor-filter", placeholder: "Filter steps", "aria-label": "Filter steps", spellcheck: "false", autocomplete: "off" });
    #count = element("span", { class: "editor-count", role: "status" });
    #body = element("main", { class: "editor-body", "data-region": "main" });
    #dialog = element("dialog", { "aria-label": "Jump to a step" });
    connectedCallback() {
        if (this.#made)
            return;
        this.#made = true;
        for (const [way, label] of Object.entries(WAYS)) {
            const button = element("button", { type: "button", "data-way": way }, label);
            button.addEventListener("click", () => { this.way = way; });
            this.#modes.append(button);
        }
        const jump = element("button", { type: "button", "aria-haspopup": "dialog" }, "Jump to…");
        jump.addEventListener("click", () => this.#jump());
        this.#filter.addEventListener("input", () => { this.filter = this.#filter.value; });
        this.replaceChildren(element("div", { class: "editor-bar", role: "toolbar", "aria-label": "Viewer", "data-region": "toolbar" }, this.#modes, this.#filter, this.#count, jump), this.#body, this.#dialog);
        this.#body.addEventListener("click", (event) => this.#click(event));
        this.#body.addEventListener("keydown", (event) => this.#key(event));
        if (!this.#data)
            this.wait(this.getAttribute("waiting") ?? "Reading the file…");
    }
    /** One quiet line instead of content, while the file is being read. */
    wait(text) {
        this.#body.setAttribute("aria-busy", "true");
        this.#body.replaceChildren(element("p", { class: "editor-line", role: "status" }, text));
    }
    /** The file could not be read. The reason stays until there is a program. */
    fail(text) {
        this.#data = undefined;
        this.#body.removeAttribute("aria-busy");
        this.#body.replaceChildren(fault(text));
    }
    get data() { return this.#data; }
    set data(data) {
        try {
            this.#data = checked("program", data);
        }
        catch (error) {
            this.fail(reason(error));
            return;
        }
        // Another program: a selection or a fold of the old one would mean something else here.
        this.#known.clear();
        this.#folded.clear();
        this.#selected = undefined;
        const walk = (steps, above) => {
            for (const step of steps) {
                const values = (step.values ?? []).map(({ name, value }) => `${name} ${value}`);
                this.#known.set(step.id, { step, above, words: [step.name, step.kind, step.note ?? "", step.file ?? "", ...values].join(" ") });
                if (step.file)
                    this.#folded.add(step.id); // another file is opened on demand
                for (const part of step.parts ?? [])
                    walk(part.steps, [...above, step]);
            }
        };
        walk(this.#data.steps, []);
        this.filter = this.#query;
    }
    get way() { return this.#way; }
    set way(way) {
        this.#way = way;
        this.#draw();
        this.#show();
    }
    get selected() { return this.#selected; }
    set selected(id) {
        if (id !== undefined && !this.#known.has(id))
            return;
        this.#selected = id;
        this.#draw();
        this.#show();
    }
    get filter() { return this.#query; }
    set filter(query) {
        this.#query = query;
        if (this.#filter.value !== query)
            this.#filter.value = query;
        this.#filter.toggleAttribute("data-active", query.trim() !== "");
        this.#hits = new Set([...this.#known].filter(([, { words }]) => fits(words, query)).map(([id]) => id));
        // A step that was found must be seen.
        if (query.trim())
            for (const id of this.#hits)
                for (const step of this.#known.get(id).above)
                    this.#folded.delete(step.id);
        const all = this.#known.size;
        this.#count.textContent = query.trim() ? `${this.#hits.size} of ${all} steps (${all ? (100 * this.#hits.size / all).toFixed(1) : 0} %)` : `${all} steps`;
        this.#draw();
    }
    /** Whether a step is there with this filter: found itself, or leading to one that was found. */
    #visible(step) {
        if (this.#hits.has(step.id))
            return "hit";
        return (step.parts ?? []).some(({ steps }) => steps.some((one) => this.#visible(one))) ? "context" : undefined;
    }
    // ------------------------------------------------ drawing
    #draw() {
        for (const button of this.#modes.children)
            button.setAttribute("aria-pressed", String(button.dataset.way === this.#way));
        if (!this.#data)
            return;
        // The path to what is selected is always open.
        if (this.#selected)
            for (const step of this.#known.get(this.#selected).above)
                this.#folded.delete(step.id);
        const { title, path, text, steps } = this.#data;
        const copy = element("button", { type: "button", title: "Copy the whole text" }, "Copy");
        copy.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(text);
                copy.textContent = `Copied ${text.length.toLocaleString("en-US")} characters`;
            }
            catch {
                copy.textContent = "Not allowed here";
            }
        });
        const head = element("div", { class: "editor-document" }, element("strong", {}, title), element("span", { title: path }, path), copy);
        const content = this.#way === "source" ? this.#source(text) : this.#tree(steps);
        const rows = element("div", { class: "editor-rows" }, head, content);
        const [x, y] = [this.#body.scrollLeft, this.#body.scrollTop];
        const held = this.#body.contains(document.activeElement);
        this.#body.removeAttribute("aria-busy");
        this.#body.replaceChildren(rows);
        this.#body.scrollTo(x, y);
        const first = this.#current() ?? this.#items()[0];
        if (first)
            first.tabIndex = 0;
        if (held)
            (this.#way === "source" ? content : first)?.focus({ preventScroll: true });
    }
    #tree(steps) {
        const shown = steps.filter((step) => this.#visible(step));
        if (!shown.length)
            return element("p", { class: "editor-line" }, steps.length ? "No step matches the filter." : "This file has no steps.");
        return element("div", { class: this.#way === "tree" ? "editor-tree" : "editor-canvas", role: "tree", "aria-label": "Steps" }, ...shown.map((step) => this.#step(step, 1)));
    }
    #step(step, level) {
        const context = this.#visible(step) === "context";
        const parts = (step.parts ?? []).map((part) => ({ ...part, steps: part.steps.filter((one) => this.#visible(one)) })).filter((part) => part.steps.length);
        const open = !this.#folded.has(step.id);
        const values = step.values ?? [];
        const inTree = this.#way === "tree";
        const words = inTree && values.length && !context ? ` (${values.map(({ name, direction, value }) => `${name} ${direction === "out" ? "→" : "="} ${value}`).join(", ")})` : "";
        const head = element("div", { class: "editor-head" }, element("span", { class: "editor-fold", "aria-hidden": "true" }, parts.length ? open ? "▾" : "▸" : ""), element("strong", {}, inTree ? `${step.kind} ${step.name}${words}` : step.name), ...(!inTree && step.kind !== step.name ? [element("span", { class: "editor-kind" }, step.kind)] : []), ...(step.file ? [element("span", { class: "editor-kind" }, step.file)] : []), ...(step.state ? [state(step.state)] : []));
        const item = element("div", { role: "treeitem", "data-step": step.id, tabindex: "-1", "aria-level": String(level), "aria-selected": String(step.id === this.#selected), "aria-label": `${step.name}, ${step.kind}${step.state ? `, ${STATES[step.state]}` : ""}` }, head);
        if (step.file)
            item.classList.add("editor-frame");
        if (context)
            item.dataset.context = "";
        if (!inTree && !context) {
            const below = [...(step.note ? [element("div", { class: "editor-note" }, step.note)] : []),
                ...values.map(({ name, direction, value }) => element("div", { class: "editor-value" }, element("i", {}, `${name} ${direction ? SIGNS[direction] : "="} `), value))];
            if (below.length)
                item.append(element("div", { class: "editor-below" }, ...below));
        }
        if (parts.length) {
            item.setAttribute("aria-expanded", String(open));
            if (open) {
                item.append(...parts.flatMap((part) => [...(part.name ? [element("div", { class: "editor-caption editor-below" }, part.name)] : []),
                    element("div", { role: "group" }, ...part.steps.map((one) => this.#step(one, level + 1)))]));
            }
        }
        return item;
    }
    #source(text) {
        const chosen = this.#selected ? this.#known.get(this.#selected).step : undefined;
        const marked = new Set();
        if (this.#query.trim())
            for (const id of this.#hits)
                marked.add(this.#known.get(id).step.from);
        return element("div", { class: "editor-source", tabindex: "0", role: "region", "aria-label": "Text of the file" }, ...text.split("\n").map((line, at) => element("div", {
            "data-line": String(at + 1), ...(chosen && !this.#elsewhere(chosen) && at + 1 >= chosen.from && at + 1 <= chosen.to ? { "data-selected": "" } : {}), ...(marked.has(at + 1) ? { "data-hit": "" } : {})
        }, line)));
    }
    /** Steps of another file that is shown in place have no lines here; the step that opens the file stands for them. */
    #elsewhere(step) { return this.#known.get(step.id).above.some(({ file }) => file); }
    // ------------------------------------------------ choosing
    #items() { return [...this.#body.querySelectorAll('[role="treeitem"]')]; }
    #current() { return this.#items().find(({ dataset }) => dataset.step === this.#selected); }
    /** Scrolls what is selected into view, without moving sideways further than to its beginning. */
    #show() {
        const part = this.#way === "source" ? this.#body.querySelector("[data-selected]") : this.#current()?.querySelector(".editor-head");
        if (!part)
            return;
        const [row, frame] = [part.getBoundingClientRect(), this.#body.getBoundingClientRect()];
        if (row.top < frame.top + 30 || row.bottom > frame.bottom)
            this.#body.scrollTop += row.top - frame.top - frame.height / 3;
    }
    #choose(id, focus = true) {
        this.selected = id;
        if (focus && this.#way !== "source")
            this.#current()?.focus({ preventScroll: true });
        const { from, to } = this.#known.get(id).step;
        this.dispatchEvent(new CustomEvent("editor-select", { bubbles: true, detail: { id, from, to } }));
    }
    #fold(id, fold) {
        if (fold) {
            this.#folded.add(id);
            // What is selected is never hidden: the step that is folded takes the selection.
            if (this.#selected && this.#known.get(this.#selected).above.some((step) => step.id === id))
                this.#selected = id;
        }
        else
            this.#folded.delete(id);
        this.#draw();
        this.#items().find(({ dataset }) => dataset.step === id)?.focus({ preventScroll: true });
    }
    #click({ target }) {
        const part = target;
        const line = part.closest("[data-line]");
        if (line) {
            if (getSelection()?.isCollapsed === false)
                return; // the reader marks text to copy it
            const at = Number(line.dataset.line);
            const inside = [...this.#known.values()].filter(({ step }) => !this.#elsewhere(step) && step.from <= at && step.to >= at).sort((a, b) => b.above.length - a.above.length)[0];
            if (inside)
                this.#choose(inside.step.id);
            return;
        }
        const head = part.closest(".editor-head");
        const item = head?.parentElement;
        if (!item?.dataset.step)
            return;
        if (part.closest(".editor-fold") && item.ariaExpanded)
            this.#fold(item.dataset.step, item.ariaExpanded === "true");
        else
            this.#choose(item.dataset.step);
    }
    #key(event) {
        if (event.altKey || event.ctrlKey || event.metaKey)
            return;
        if (this.#way === "source")
            return; // the text scrolls with the keys, as any text
        const items = this.#items();
        const at = items.indexOf(document.activeElement);
        if (at < 0)
            return;
        const item = items[at];
        const id = item.dataset.step;
        const go = (to) => { if (to)
            this.#choose(to.dataset.step); };
        const actions = {
            ArrowDown: () => go(items[at + 1]), ArrowUp: () => go(items[at - 1]), Home: () => go(items[0]), End: () => go(items.at(-1)),
            ArrowRight: () => item.ariaExpanded === "false" ? this.#fold(id, false) : item.ariaExpanded === "true" ? go(items[at + 1]) : undefined,
            ArrowLeft: () => item.ariaExpanded === "true" ? this.#fold(id, true) : go(item.parentElement?.closest('[role="treeitem"]') ?? undefined),
            Enter: () => {
                const { file, state: known } = this.#known.get(id).step;
                if (file && !known)
                    this.dispatchEvent(new CustomEvent("editor-open", { bubbles: true, detail: { path: file } }));
                else
                    this.#choose(id);
            },
        };
        const action = actions[event.key];
        if (!action)
            return;
        event.preventDefault();
        action();
    }
    #jump() {
        const field = element("input", { type: "text", role: "combobox", "aria-expanded": "true", "aria-controls": "editor-jump-list", "aria-autocomplete": "list", "aria-label": "Name of a step", autocomplete: "off", spellcheck: "false" });
        const list = element("ul", { id: "editor-jump-list", role: "listbox", "aria-label": "Steps" });
        let [found, at] = [[], 0];
        const draw = () => {
            list.replaceChildren(...found.map(({ step, above }, index) => element("li", { role: "option", id: `editor-jump-${index}`, "aria-selected": String(index === at) }, step.name, element("span", {}, [step.kind, ...above.map(({ name }) => name)].join(" in ")))));
            if (!found.length)
                list.append(element("li", { role: "option", "aria-disabled": "true", "aria-selected": "false" }, "No step has this name."));
            field.setAttribute("aria-activedescendant", found.length ? `editor-jump-${at}` : "");
            list.children[at]?.scrollIntoView({ block: "nearest" });
        };
        const search = () => { found = [...this.#known.values()].filter(({ step }) => fits(`${step.name} ${step.kind}`, field.value)).slice(0, 50); at = 0; draw(); };
        const take = (index) => {
            const one = found[index];
            if (!one)
                return;
            this.#dialog.close();
            if (this.#query.trim() && !this.#hits.has(one.step.id))
                this.filter = ""; // otherwise the jump would lead to nothing
            this.#choose(one.step.id);
        };
        field.addEventListener("input", search);
        field.addEventListener("keydown", (event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                at = found.length ? (at + (event.key === "ArrowDown" ? 1 : -1) + found.length) % found.length : 0;
                draw();
            }
            else if (event.key === "Enter") {
                event.preventDefault();
                take(at);
            }
        });
        list.addEventListener("click", ({ target }) => take([...list.children].indexOf(target.closest("li"))));
        this.#dialog.replaceChildren(field, list);
        search();
        this.#dialog.showModal();
        field.focus();
    }
}
export class EditorReport extends HTMLElement {
    #data;
    connectedCallback() { if (!this.#data && !this.childElementCount)
        this.wait(this.getAttribute("waiting") ?? "Reading the project…"); }
    #alone(name, text, asked) {
        this.dataset.state = name;
        const button = element("button", { type: "button", class: "records-main" }, asked?.label ?? "");
        button.addEventListener("click", () => this.dispatchEvent(new CustomEvent("editor-action", { bubbles: true, detail: { action: asked.id } })));
        this.replaceChildren(element("div", { class: `records-alone records-${name}`, role: name === "error" ? "alert" : "status", ...(name === "loading" ? { "aria-busy": "true" } : {}) }, ...(name === "loading" ? [element("div", { class: "records-running", "aria-hidden": "true" })] : []), element("p", {}, text), ...(asked ? [button] : [])));
    }
    wait(text) { this.#alone("loading", text); }
    fail(text) { this.#data = undefined; this.#alone("error", text, { id: "retry", label: "Try again" }); }
    /** There is no project to report about. */
    nothing(text, asked) { this.#data = undefined; this.#alone("empty", text, asked); }
    get data() { return this.#data; }
    set data(data) {
        try {
            this.#data = checked("project", data);
        }
        catch (error) {
            this.fail(reason(error));
            return;
        }
        this.dataset.state = "filled";
        const { title, version, summary, facts, dependencies, tests = [], calls, findings = [] } = this.#data;
        const to = (path, line) => { const button = element("button", { type: "button" }, line ? `${path}:${line}` : path); button.addEventListener("click", () => this.dispatchEvent(new CustomEvent("editor-open", { bubbles: true, detail: { path, ...(line ? { line } : {}) } }))); return button; };
        const all = (list) => list.flatMap((call) => [call, ...all(call.calls ?? [])]);
        const every = all(calls);
        const broken = every.filter((call) => call.state === "missing").length;
        const draw = ({ path, state: known, calls: below = [] }) => {
            const name = known === "missing" || known === "unknown" ? element("span", {}, path) : to(path);
            return element("li", {}, name, ...(known ? [state(known)] : []), ...(below.length ? [element("ul", {}, ...below.map(draw))] : []));
        };
        const table = element("table", {}, element("thead", {}, element("tr", {}, element("th", { scope: "col" }, "Package"), element("th", { scope: "col" }, "Version"))), element("tbody", {}, ...dependencies.map(({ name, range }) => element("tr", {}, element("th", { scope: "row" }, name), element("td", {}, range)))));
        this.replaceChildren(element("h1", {}, ...(this.getAttribute("icon") ? [element("img", { src: this.getAttribute("icon"), alt: "", width: "20", height: "20" }), " "] : []), title, " ", element("span", { class: "editor-version" }, version)), element("p", {}, summary), element("dl", {}, ...facts.flatMap(({ name, value }) => [element("dt", {}, name), element("dd", {}, value)])), ...(findings.length ? [element("h2", {}, `Found: ${findings.length}`), element("ul", { class: "editor-findings" }, ...findings.map(({ path, line, severity, code, message }) => element("li", {}, element("strong", { "data-severity": severity }, severity), " ", message, " ", element("code", {}, code), " ", to(path, line))))] : []), element("h2", {}, "Which file calls which"), element("p", {}, `${new Set(every.map(({ path }) => path)).size} files, ${every.length - calls.length} calls, ${broken ? `${broken} not found` : "all found"}`), element("div", { class: "editor-wide", tabindex: "0", role: "region", "aria-label": "Calls" }, element("ul", { class: "editor-calls" }, ...calls.map(draw))), element("h2", {}, `Needs ${dependencies.length} ${dependencies.length === 1 ? "package" : "packages"}`), dependencies.length ? element("div", { class: "editor-wide", tabindex: "0", role: "region", "aria-label": "Packages" }, table) : element("p", {}, "Nothing."), ...(tests.length ? [element("h2", {}, `Tests, not part of the calls: ${tests.length}`), element("ul", {}, ...tests.map((path) => element("li", {}, path)))] : []));
    }
}
define("editor-view", EditorView);
define("editor-report", EditorReport);
