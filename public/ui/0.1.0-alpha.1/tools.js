// The layouts for tools that show data: "api-reference", "package-registry", "repository" and "learning".
// Each start function joins the regions of its layout with the renderers. The data comes in by contract, from any source, and
// every thing that is shown has an address of its own, "#/<name>", that can be sent to somebody.
import { checked } from "./contracts.js";
import { counted } from "./views.js";
import "./games.js";
import "./commits.js";
import "./symbols.js";
import { element, region } from "./util.js";
/** Loads a file and measures it by its contract. */
export async function load(name, src) {
    const answer = await fetch(src);
    if (!answer.ok)
        throw new Error(`${src} was not found (${answer.status})`);
    let data;
    try {
        data = await answer.json();
    }
    catch {
        throw new Error(`${src} is not JSON`);
    }
    return checked(name, data);
}
const part = (name) => region(name) ?? (() => { throw new Error(`the region "${name}" is missing`); })();
const plural = (count, one) => `${count.toLocaleString("en")} ${one}${count === 1 ? "" : "s"}`;
const ready = (what) => { document.documentElement.dataset.ready = what; };
const address = (...names) => `#/${names.map(encodeURIComponent).join("/")}`;
/** A name inside an address; an address that is written wrongly is taken as it stands. */
const readable = (name) => { try {
    return decodeURIComponent(name);
}
catch {
    return name;
} };
const site = document.title.split(" – ").at(-1);
/** Calls "show" with the parts of the address, now and whenever it changes. Other jumps, such as the skip link, are left alone. */
function follow(show) {
    let first = true;
    const go = () => {
        if (location.hash && !location.hash.startsWith("#/") && !first)
            return;
        show(location.hash.startsWith("#/") ? location.hash.slice(2).split("/").map(readable).filter(Boolean) : []);
        if (!first) {
            part("main").querySelector("h1")?.focus({ preventScroll: true });
            scrollTo({ top: 0, behavior: "instant" });
        }
        first = false;
    };
    addEventListener("hashchange", go);
    go();
}
/** Says in the page what went wrong, instead of leaving it empty. */
function failed(error) {
    part("main").replaceChildren(element("h1", {}, "This cannot be shown"), element("p", { class: "ui-chart-wrong", role: "alert" }, `${error instanceof Error ? error.message : String(error)}.`));
    ready("wrong");
}
// ------------------------------------------------ api-reference
/** The tree of a whole API. Only the top is open: there are hundreds of entries. */
function symbolTree(data) {
    const inside = new Map();
    for (const one of data.symbols)
        inside.set(one.parent, [...(inside.get(one.parent) ?? []), one]);
    const branch = (parent, depth) => (inside.get(parent) ?? []).map((one) => {
        const own = { title: one.name, href: address(one.id), words: `${one.kind} ${one.id}` };
        return inside.has(one.id) ? { title: one.name, closed: depth > 0, items: [{ ...own, title: `About ${one.name}` }, ...branch(one.id, depth + 1)] } : own;
    });
    return [{ title: "Overview", href: "#/" }, ...branch(undefined, 0)];
}
export async function startApiReference({ src }) {
    try {
        const data = await load("symbols", src);
        const view = part("main").querySelector("ui-symbols") ?? part("main").appendChild(document.createElement("ui-symbols"));
        const tree = part("sidebar").querySelector("ui-tree");
        const crumbs = part("main").querySelector("ui-breadcrumbs");
        const outline = part("aside").querySelector("ui-toc");
        const all = new Map(data.symbols.map((one) => [one.id, one]));
        tree.items = symbolTree(data);
        view.data = data;
        follow(([id = "", section]) => {
            view.show(id);
            tree.current = id ? address(id) : "#/";
            const way = [];
            for (let at = all.get(id); at; at = all.get(at.parent ?? ""))
                way.unshift({ title: at.name, href: address(at.id) });
            if (crumbs)
                crumbs.items = [{ title: data.title, href: "#/" }, ...way];
            if (outline) {
                outline.link = (name) => address(...(id ? [id] : []), name);
                outline.refresh();
            }
            document.title = `${all.get(id)?.name ?? data.title} – ${site}`;
            if (section)
                requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView());
            ready(id || "overview");
        });
    }
    catch (error) {
        failed(error);
    }
}
/** The same page for every registry: the choice in the toolbar changes the data and nothing else. */
export async function startRegistry({ sources }) {
    const [main, aside] = [part("main"), part("aside")];
    const choice = part("toolbar").querySelector("select");
    const loaded = new Map();
    const crumbs = main.querySelector("ui-breadcrumbs");
    let [shown, view] = ["", document.createElement("ui-catalog")];
    let turn = 0;
    choice.replaceChildren(...sources.map(({ title }, at) => new Option(title, String(at))));
    choice.addEventListener("change", () => { location.hash = address(choice.value); });
    function facts(data, id) {
        const one = data.packages.find((other) => other.id === id);
        const list = (entries) => element("dl", { class: "ui-side-facts" }, ...entries.map(([name, value]) => element("div", {}, element("dt", {}, name), element("dd", {}, value))));
        if (one) {
            aside.replaceChildren(element("h2", {}, "This package"), list([["Versions", String(one.releases.length)], ["First version", one.releases.at(-1).date ?? "not known"], ["Newest version", one.releases[0].date ?? "not known"], ["Licence", one.license ?? "not stated"]]), ...(one.home ? [element("p", {}, element("a", { href: one.home }, `Website of ${one.name}`))] : []));
            return;
        }
        const tags = counted(data.packages.flatMap(({ tags: words }) => words)).sort(([, a], [, b]) => b - a).slice(0, 10);
        const buttons = tags.map(([tag, count]) => {
            const button = element("button", { type: "button", class: "ui-button" }, `${tag} (${count})`);
            button.addEventListener("click", () => { const box = view.querySelector("ui-filter-box"); if (box) {
                box.value = `tag == ${JSON.stringify(tag)}`;
                box.scrollIntoView({ block: "nearest" });
            } });
            return button;
        });
        aside.replaceChildren(element("h2", {}, "This registry"), list([["Packages", data.packages.length.toLocaleString("en")], ["Versions", data.packages.reduce((sum, { releases }) => sum + releases.length, 0).toLocaleString("en")], ["Without a licence", String(data.packages.filter(({ license }) => !license).length)]]), ...(buttons.length ? [element("h2", {}, "Most used tags"), element("div", { class: "ui-tags" }, ...buttons)] : []));
    }
    follow(async ([which = "0", id]) => {
        const mine = ++turn;
        try {
            const source = sources[Number(which)];
            if (!source)
                throw new Error(`There is no registry "${which}"`);
            if (!loaded.has(which))
                loaded.set(which, load("catalog", source.src));
            const data = await loaded.get(which);
            if (mine !== turn)
                return; // another one was chosen meanwhile
            if (shown !== which || !view.isConnected) {
                shown = which;
                view = document.createElement("ui-catalog");
                main.querySelector(":scope > ui-catalog, :scope > [role=alert]")?.remove();
                main.append(view);
                view.data = data;
                view.addEventListener("ui-open", (event) => { const to = event.detail.id; history.pushState(null, "", address(which, ...(to ? [to] : []))); about(data, which, to); });
            }
            choice.value = which;
            const known = data.packages.some((one) => one.id === id);
            view.show(known ? id : "");
            if (id && !known)
                view.prepend(element("p", { class: "ui-warning", role: "alert" }, `There is no package "${id}" in ${source.title}.`));
        }
        catch (error) {
            failed(error);
        }
    });
    function about(data, which, id) {
        const one = data.packages.find((other) => other.id === id);
        facts(data, id);
        if (crumbs)
            crumbs.items = [{ title: sources[Number(which)].title, href: address(which) }, ...(one ? [{ title: one.name }] : [])];
        document.title = `${one?.name ?? "Packages"} – ${site}`;
        ready(id || `registry ${which}`);
    }
}
// ------------------------------------------------ repository
function fileTree(files) {
    const empty = () => ({ folders: new Map(), files: [], count: 0 });
    const top = empty();
    for (const { path } of files) {
        const names = path.split("/");
        let at = top;
        for (const name of names.slice(0, -1)) {
            if (!at.folders.has(name))
                at.folders.set(name, empty());
            at = at.folders.get(name);
            at.count++;
        }
        at.files.push({ name: names.at(-1), path });
    }
    const sorted = (a, b) => a.localeCompare(b, "en");
    const items = ({ folders, files: own }) => [
        ...[...folders].sort(([a], [b]) => sorted(a, b)).map(([name, folder]) => ({ title: name, count: folder.count, closed: true, items: items(folder) })),
        ...own.sort((a, b) => sorted(a.name, b.name)).map(({ name, path }) => ({ title: name, href: address("files", path), words: path }))
    ];
    return items(top);
}
const size = (bytes) => bytes < 1024 ? plural(bytes, "byte") : `${(bytes / 1024).toLocaleString("en", { maximumFractionDigits: 1 })} KB`;
export async function startRepository({ files, code, changes, history, entries }) {
    try {
        const list = await load("files", files);
        const main = part("main");
        const place = main.querySelector("[data-ui=place]");
        const tree = part("sidebar").querySelector("ui-tree");
        const all = new Map(list.files.map((one) => [one.path, one]));
        const open = {};
        const once = (name, src) => (open[src] ??= load(name, src));
        const title = (words) => element("h1", { tabindex: "-1" }, words);
        tree.items = fileTree(list.files);
        let turn = 0;
        const views = {
            files: async (rest) => {
                const path = rest.join("/");
                const one = all.get(path);
                if (path && !one)
                    return [title("Not found"), element("p", {}, "There is no file ", element("code", {}, path), ".")];
                if (!one) {
                    const newest = [...list.files].sort((a, b) => b.changed.localeCompare(a.changed)).slice(0, 12);
                    return [title(list.title), element("p", { class: "ui-lead" }, list.summary), element("h2", {}, "Changed last"), element("ul", { class: "ui-files" }, ...newest.map((file) => element("li", {}, element("a", { href: address("files", file.path) }, file.path), element("span", {}, file.note ?? "no message"), element("time", { datetime: file.changed }, file.changed))))];
                }
                const head = [title(one.path.split("/").at(-1)), element("dl", { class: "ui-facts-line" }, ...[["Path", one.path], ["Size", size(one.size)], ["Changed", one.changed], ["By", one.by ?? "not known"]].map(([name, value]) => element("div", {}, element("dt", {}, name), element("dd", {}, value)))), ...(one.note ? [element("p", {}, `Last change: ${one.note}`)] : [])];
                const studied = (await once("code", code)).files.find((file) => file.path === path);
                const view = document.createElement("ui-code-explorer");
                if (!studied && one.text === undefined)
                    return [...head, element("p", { class: "ui-nothing" }, "This file has no text to show.")];
                view.data = { contract: "code/1", title: one.path, files: [studied ?? { path, language: one.language ?? "text", text: one.text, tree: [], findings: [] }] };
                view.classList.toggle("ui-only-text", !studied);
                return [...head, view];
            },
            changes: async () => { const view = document.createElement("ui-comparison"); view.data = await once("comparison", changes); return [title("Changes"), view]; },
            history: async () => { const view = document.createElement("ui-commits"); view.data = await once("commits", history); return [title("History"), view]; },
            entries: async () => { const view = document.createElement("ui-tracker"); view.setAttribute("form", "board"); view.data = await once("timeline", entries); return [title("Issues and pull requests"), view]; },
        };
        follow(async ([name = "files", ...rest]) => {
            const mine = ++turn;
            const view = Object.hasOwn(views, name) ? views[name] : undefined;
            let content;
            try {
                content = view ? await view(rest) : [title("Not found"), element("p", {}, "There is no such view.")];
            }
            catch (error) {
                failed(error);
                return;
            }
            if (mine !== turn)
                return;
            const sent = !!place.childElementCount;
            place.replaceChildren(...content);
            if (sent)
                place.querySelector("h1").focus({ preventScroll: true });
            for (const link of part("toolbar").querySelectorAll("a"))
                if (link.hash === address(name))
                    link.setAttribute("aria-current", "page");
                else
                    link.removeAttribute("aria-current");
            tree.current = rest.length ? address("files", rest.join("/")) : "";
            document.title = `${place.querySelector("h1").textContent} – ${site}`;
            ready([name, ...rest].join("/"));
        });
    }
    catch (error) {
        failed(error);
    }
}
// ------------------------------------------------ learning
export const lessonsOf = (units, way = []) => units.flatMap((unit) => [...(unit.lessons ?? []).map((lesson) => ({ lesson, way: [...way, unit] })), ...lessonsOf(unit.units ?? [], [...way, unit])]);
/** What is finished is kept in this browser only. */
export async function startLearning({ src, keep }) {
    try {
        const course = await load("course", src);
        const [main, aside] = [part("main"), part("aside")];
        const place = main.querySelector("[data-ui=place]");
        const tree = part("sidebar").querySelector("ui-tree");
        const crumbs = main.querySelector("ui-breadcrumbs");
        const all = lessonsOf(course.units);
        const done = new Set();
        try {
            for (const id of JSON.parse(localStorage.getItem(keep) ?? "[]"))
                if (all.some(({ lesson }) => lesson.id === id))
                    done.add(id);
        }
        catch { /* the browser forbids it, or something else stands there */ }
        const branch = (units, way) => units.map((unit) => ({
            title: unit.title, closed: way.length > 0, items: [...(unit.lessons ?? []).map((lesson) => ({ title: `${lesson.title}${done.has(lesson.id) ? " (done)" : ""}`, href: address(lesson.id) })), ...branch(unit.units ?? [], [...way, unit.id])],
        }));
        const progress = () => {
            const open = new Set([...tree.querySelectorAll("details")].map((fold, at) => fold.open ? at : -1));
            tree.items = [{ title: "Overview", href: "#/" }, ...branch(course.units, [])];
            if (open.size)
                tree.querySelectorAll("details").forEach((fold, at) => { fold.open = open.has(at); });
            const minutes = all.reduce((sum, { lesson }) => sum + (done.has(lesson.id) ? 0 : lesson.minutes), 0);
            aside.replaceChildren(element("h2", {}, "How far you are"), element("progress", { max: String(all.length), value: String(done.size), "aria-label": "Finished lessons" }), element("p", {}, `${done.size} of ${plural(all.length, "lesson")} done, ${plural(minutes, "minute")} left.`), element("p", { class: "ui-quiet" }, "Kept in this browser only."));
        };
        progress();
        follow(([id]) => {
            const at = all.findIndex(({ lesson }) => lesson.id === id);
            const found = all[at];
            crumbs.items = [{ title: course.title, href: "#/" }, ...(found ? [...found.way.map(({ title }) => ({ title })), { title: found.lesson.title }] : [])];
            tree.current = found ? address(found.lesson.id) : "#/";
            ready(found?.lesson.id ?? "overview");
            document.title = `${found?.lesson.title ?? course.title} – ${site}`;
            if (!found) {
                const next = all.find(({ lesson }) => !done.has(lesson.id));
                place.replaceChildren(element("h1", { tabindex: "-1" }, id ? "Not found" : course.title), element("p", { class: "ui-lead" }, id ? `There is no lesson "${id}".` : course.summary), ...(next ? [element("p", {}, element("a", { class: "ui-button", href: address(next.lesson.id) }, `${done.size ? "Go on with" : "Begin with"}: ${next.lesson.title}`))] : [element("p", {}, "Every lesson is done.")]), element("ol", { class: "ui-units" }, ...course.units.map((unit) => { const own = lessonsOf([unit]); return element("li", {}, element("h2", {}, unit.title), element("p", {}, unit.summary ?? ""), element("p", { class: "ui-quiet" }, `${plural(own.length, "lesson")}, ${plural(own.reduce((sum, { lesson }) => sum + lesson.minutes, 0), "minute")}`)); })));
                return;
            }
            const { lesson } = found;
            const code = element("ui-code", { label: `Example for ${lesson.title}` });
            if (lesson.code)
                code.code = lesson.code;
            const quiz = document.createElement("ui-quiz");
            if (lesson.questions)
                quiz.data = { contract: "assessment/1", title: `Questions: ${lesson.title}`, summary: "Nothing is sent.", pass: lesson.questions.reduce((sum, { points, kind }) => sum + (kind === "text" ? 0 : points), 0), questions: lesson.questions };
            const button = element("button", { type: "button", class: "ui-button", "aria-pressed": String(done.has(lesson.id)) }, done.has(lesson.id) ? "Done; mark as open" : "Mark as done");
            button.addEventListener("click", () => {
                if (!done.delete(lesson.id))
                    done.add(lesson.id);
                try {
                    localStorage.setItem(keep, JSON.stringify([...done]));
                }
                catch { /* it then holds until the page is closed */ }
                button.setAttribute("aria-pressed", String(done.has(lesson.id)));
                button.textContent = done.has(lesson.id) ? "Done; mark as open" : "Mark as done";
                progress();
                tree.current = address(lesson.id);
            });
            const [before, after] = [all[at - 1]?.lesson, all[at + 1]?.lesson];
            place.replaceChildren(element("h1", { tabindex: "-1" }, lesson.title), element("p", { class: "ui-quiet" }, `Lesson ${at + 1} of ${all.length}, ${plural(lesson.minutes, "minute")}`), ...lesson.text.map((words) => element("p", {}, words)), ...(lesson.code ? [code] : []), ...(lesson.questions ? [element("section", { id: "questions" }, element("h2", {}, "Try it"), quiz)] : []), element("p", {}, button), element("nav", { class: "ui-neighbours", "aria-label": "Previous and next lesson" }, ...(before ? [element("a", { href: address(before.id), rel: "prev" }, element("small", {}, "Previous"), before.title)] : []), ...(after ? [element("a", { href: address(after.id), rel: "next" }, element("small", {}, "Next"), after.title)] : [])));
        });
    }
    catch (error) {
        failed(error);
    }
}
