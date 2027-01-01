// The footer of a website says where it comes from, whose it is, which version this is, and whom to ask.
//
//   <footer data-region="footer"><site-footer></site-footer></footer>
//
// An empty element shows the default footer of site/footer.json. A website changes it with a small file of its own, named in
// the site object of its header (footer: "footer.json") or in the attribute "site"; a single page changes it again with
//
//   <site-footer><script type="application/json">{ "schemaVersion": 1, "note": "..." }</script></site-footer>
//
// How changes work stands in footer-data.js. When a website is published, a tool writes the finished footer into the page, so
// that it is there without JavaScript. The element then reads the files again; when one of them cannot be read, or is not
// valid, the written footer stays, and one line is written to the console.
//
// variant      technical, extended, minimal or attribution; the same as "variant" in the change of the page
// level        level of the headings, 2 when it is missing
// src, site, build    other addresses of the default file, the file of the website and build.json
import { footerGaps, footerHtml, mergeFooter, readFooter, variantOf } from "./footer-data.js";
import { define, element } from "./util.js";
const DEFAULT = new URL("../../site/footer.json", import.meta.url).href;
const OWN_VERSION = /\/ui\/([^/]+)\//.exec(import.meta.url)?.[1] ?? "";
const MOST_BYTES = 32_768;
const MOST_TIME = 4_000;
/** Reads a small JSON file: one request, no cookies, limited in time and size. */
async function read(address) {
    const answer = await fetch(address, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(MOST_TIME) });
    if (!answer.ok || !answer.body)
        throw new Error(`answer ${answer.status}`);
    const reader = answer.body.getReader();
    const decoder = new TextDecoder();
    let [size, text] = [0, ""];
    for (;;) {
        const { done, value } = await reader.read();
        if (done)
            return JSON.parse(text + decoder.decode());
        size += value.length;
        if (size > MOST_BYTES) {
            void reader.cancel();
            throw new Error(`larger than ${MOST_BYTES} bytes`);
        }
        text += decoder.decode(value, { stream: true });
    }
}
const reads = new Map();
const once = (address) => {
    if (!reads.has(address))
        reads.set(address, read(address));
    return reads.get(address);
};
const told = new Set();
const tell = (line) => {
    if (!told.has(line))
        console.warn(`site-footer: ${line}`);
    told.add(line);
};
const reason = (error) => error instanceof Error ? error.message : String(error);
const isLocal = () => ["localhost", "127.0.0.1", "[::1]", ""].includes(location.hostname);
export class SiteFooter extends HTMLElement {
    /** Resolves when everything that can be read has been read. */
    ready = Promise.resolve();
    #done = false;
    #found = [];
    #footer;
    /** The merged footer; nothing while it is not read. */
    get footer() { return this.#footer; }
    get variant() { return this.dataset.variant ?? this.getAttribute("variant") ?? ""; }
    /** What is declared wrongly or not at all; a check of the website reports it. Visitors see nothing of it. */
    get problems() {
        return [...this.#found, ...(this.#footer ? footerGaps(this.#footer).declare : []), ...(this.querySelector(".ui-footer-line") ? [] : ["the line with owner and licence is missing"])];
    }
    connectedCallback() {
        if (this.#done)
            return;
        this.#done = true;
        this.ready = this.#fill();
    }
    /** What the page itself changes: the attribute, and the JSON inside the element. */
    #page() {
        const script = this.querySelector(':scope > script[type="application/json"]');
        const variant = this.getAttribute("variant");
        let change = variant ? { schemaVersion: 1, variant } : undefined;
        if (script) {
            try {
                change = { ...JSON.parse(script.textContent ?? ""), ...(variant ? { variant } : {}) };
            }
            catch (error) {
                this.#wrong(`page: ${reason(error)}`);
            }
        }
        return { change, script };
    }
    #wrong(problem) { this.#found.push(problem); tell(problem); }
    async #fill() {
        const written = this.querySelector(".ui-footer-line") !== null;
        const { site } = window;
        const own = this.getAttribute("site") ?? (site?.footer ? new URL(site.footer, site.root ?? document.baseURI).href : undefined);
        const { change, script } = this.#page();
        const [first, second] = await Promise.all([once(this.getAttribute("src") ?? DEFAULT), own ? once(own) : undefined].map(async (one) => {
            try {
                return { data: await one };
            }
            catch (error) {
                return { error: reason(error) };
            }
        }));
        let merged;
        try {
            if (first.error)
                throw new Error(first.error);
            merged = readFooter(first.data);
            merged.problems.forEach((problem) => tell(problem));
            if (second.error)
                this.#wrong(`website: ${second.error}`);
            const changes = [...(own && !second.error ? [{ from: "website", data: second.data }] : []), ...(change === undefined ? [] : [{ from: "page", data: change }])];
            merged = mergeFooter(merged.footer, ...changes);
            merged.problems.forEach((problem) => this.#wrong(problem));
        }
        catch (error) {
            merged = undefined;
            tell(`default: ${reason(error)}`);
        }
        if (merged) {
            this.#footer = merged.footer;
            // A file with faults never replaces a footer that was checked when the page was published.
            if (!this.#found.length || !written) {
                const variant = variantOf(merged.footer, document.documentElement.dataset.layout, change);
                this.dataset.variant = variant;
                const made = document.createElement("template");
                made.innerHTML = footerHtml(merged.footer, variant, { version: OWN_VERSION, level: Number(this.getAttribute("level") ?? 2) });
                script?.remove();
                // The same again is not written again: a reader may just have chosen a link in it.
                if (this.innerHTML !== made.innerHTML)
                    this.replaceChildren(made.content);
                if (script)
                    this.prepend(script);
            }
        }
        await this.#addBuild(merged && merged.footer.repository?.visibility === "public" ? merged.footer.repository.url?.replace(/\/$/, "") : undefined);
    }
    async #addBuild(repository) {
        const line = this.querySelector(".ui-footer-line");
        if (!line)
            return;
        const given = this.getAttribute("build");
        const root = window.site?.root;
        if (!given && isLocal())
            return void line.append(" ", element("span", { class: "ui-build" }, "local preview"));
        const address = given ?? (root ? new URL("build.json", root).href : undefined);
        if (!address)
            return;
        try {
            const build = await once(address);
            if (typeof build?.version !== "string" || !build.version || build.version.length > 60 || typeof build.commit !== "string" || !/^[0-9a-f]{7,64}$/.test(build.commit))
                throw new Error("version or commit is missing");
            const commit = build.commit.slice(0, 7);
            const made = element("span", { class: "ui-build" }, `Version ${build.version}, `, repository ? element("a", { href: `${repository}/commit/${build.commit}` }, `commit ${commit}`) : `commit ${commit}`);
            if (typeof build.buildTime === "string" && !Number.isNaN(Date.parse(build.buildTime)))
                made.title = `Built ${build.buildTime}`;
            line.append(" ", made);
        }
        catch (error) {
            tell(`${address}: ${reason(error)}`);
        }
    }
}
define("site-footer", SiteFooter);
