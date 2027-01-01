// Adapters: each takes the answer of one kind of source, and gives data that keeps a contract of contracts.js.
// They fetch nothing. Whoever publishes a website fetches the answers, runs an adapter, and stores the result; a visitor's browser asks nobody.
// The names of the sources only say where data comes from.
import { checked } from "./contracts.js";
/** An answer that is not what the source is known to send. */
export class AdapterError extends Error {
    constructor(source, what) { super(`The answer of ${source} cannot be used: ${what}`); }
}
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
/** Reads the parts of an answer, and says which part is wrong. */
function reader(source) {
    const fail = (what) => { throw new AdapterError(source, what); };
    const object = (value, at) => isObject(value) ? value : fail(`${at} is not an object`);
    const array = (value, at) => Array.isArray(value) ? value : fail(`${at} is not a list`);
    const text = (value, at) => typeof value === "string" && value.trim() ? value : fail(`${at} is no text`);
    const maybe = (value) => typeof value === "string" ? value.trim() : "";
    const day = (value) => { const found = /^\d{4}-\d{2}-\d{2}/.exec(maybe(value))?.[0]; return found && !found.startsWith("1900") ? found : null; };
    return { fail, object, array, text, maybe, day };
}
const split = (version) => {
    const [, main = "", preview = ""] = /^v?([\d.]+)[-.]?([^+]*)/.exec(version) ?? [];
    return [main.split(".").filter(Boolean).map(Number), preview ? preview.split(/[.-]/) : []];
};
/** Whether a version is a preview: 2.0.0-beta.1, 2.0.0rc1, 2.0.0.dev3. */
export const isPreview = (version) => split(version)[1].length > 0;
/** Compares two versions: negative when the first is older. A preview comes before its release. */
export function compareVersions(a, b) {
    const [[mainA, previewA], [mainB, previewB]] = [split(a), split(b)];
    for (let at = 0; at < Math.max(mainA.length, mainB.length); at++) {
        const step = (mainA[at] ?? 0) - (mainB[at] ?? 0);
        if (step)
            return step;
    }
    if (!previewA.length || !previewB.length)
        return previewB.length - previewA.length;
    for (let at = 0; at < Math.max(previewA.length, previewB.length); at++) {
        const [x, y] = [previewA[at], previewB[at]];
        if (x === undefined || y === undefined)
            return x === undefined ? -1 : 1;
        if (x === y)
            continue;
        const numbers = /^\d+$/.test(x) && /^\d+$/.test(y);
        return numbers ? Number(x) - Number(y) : x < y ? -1 : 1;
    }
    return 0;
}
/** The newest first; the newest one that is neither a preview nor withdrawn is the current one. */
function ordered(releases) {
    const sorted = releases.toSorted((a, b) => compareVersions(b.version, a.version));
    const current = sorted.find((one) => !one.state && !isPreview(one.version));
    return sorted.map((one) => one.state ? one : { ...one, ...(one === current ? { state: "current" } : isPreview(one.version) ? { state: "preview" } : {}) });
}
const catalog = (title, source, packages) => checked("catalog", { contract: "catalog/1", title, source, packages });
const home = (address) => /^https:\/\/\S+$/.test(address) ? { home: address } : {};
const list = (value) => (Array.isArray(value) ? value : typeof value === "string" ? value.split(/[,;]/) : []).filter((one) => typeof one === "string").map((one) => one.trim()).filter(Boolean);
/** NuGet: registration pages, one per package, each with items of catalogEntry; downloads are not part of them. */
export function fromNuGet(answers, title = "Packages", downloads = {}) {
    const { object, array, text, maybe, day } = reader("NuGet");
    return catalog(title, "NuGet", array(answers, "the answer").map((answer, which) => {
        const pages = array(object(answer, `answer ${which + 1}`).items, `items of answer ${which + 1}`);
        const entries = pages.flatMap((page) => array(object(page, "a page").items, "items of a page")).map((item) => object(object(item, "an item").catalogEntry, "catalogEntry"));
        const releases = entries.map((entry) => {
            const deprecated = isObject(entry.deprecation) ? maybe(entry.deprecation.message) || "deprecated" : "";
            const dependencies = (Array.isArray(entry.dependencyGroups) ? entry.dependencyGroups : []).filter(isObject).flatMap((group) => (Array.isArray(group.dependencies) ? group.dependencies : []).filter(isObject).map((one) => ({ name: text(one.id, "the id of a dependency"), range: maybe(one.range), ...(maybe(group.targetFramework) ? { group: maybe(group.targetFramework) } : {}) })));
            return { version: text(entry.version, "version"), date: day(entry.published), ...(entry.listed === false ? { state: "withdrawn" } : deprecated ? { state: "deprecated", note: deprecated } : {}), dependencies };
        });
        const newest = entries.toSorted((a, b) => compareVersions(String(b.version), String(a.version)))[0] ?? reader("NuGet").fail(`answer ${which + 1} has no versions`);
        const id = text(newest.id, "id");
        return { id: id.toLowerCase(), name: id, summary: maybe(newest.description), license: maybe(newest.licenseExpression) || null, authors: list(newest.authors), tags: list(newest.tags), downloads: downloads[id.toLowerCase()] ?? null, ...home(maybe(newest.projectUrl)), releases: ordered(releases) };
    }));
}
/** npm: the document of a package, with "versions", "time" and "dist-tags". */
export function fromNpm(answers, title = "Packages", downloads = {}) {
    const { object, array, text, maybe, day, fail } = reader("npm");
    return catalog(title, "npm", array(answers, "the answer").map((answer, which) => {
        const whole = object(answer, `answer ${which + 1}`);
        const name = text(whole.name, "name");
        const time = isObject(whole.time) ? whole.time : {};
        const versions = Object.entries(object(whole.versions, `versions of ${name}`));
        if (!versions.length)
            fail(`${name} has no versions`);
        const releases = versions.map(([version, raw]) => {
            const one = object(raw, `${name} ${version}`);
            const needs = (field, group) => Object.entries(isObject(one[field]) ? one[field] : {}).map(([other, range]) => ({ name: other, range: maybe(range), ...(group ? { group } : {}) }));
            return { version, date: day(time[version]), ...(maybe(one.deprecated) ? { state: "deprecated", note: maybe(one.deprecated) } : {}), dependencies: [...needs("dependencies"), ...needs("peerDependencies", "peer"), ...needs("optionalDependencies", "optional")] };
        });
        const person = (one) => isObject(one) ? maybe(one.name) : maybe(one).replace(/\s*[<(].*$/, "");
        return { id: name, name, summary: maybe(whole.description), license: maybe(whole.license) || null, authors: [whole.author, ...(Array.isArray(whole.maintainers) ? whole.maintainers : [])].map(person).filter((one, at, all) => one && all.indexOf(one) === at), tags: list(whole.keywords), downloads: downloads[name] ?? null, ...home(maybe(whole.homepage)), releases: ordered(releases) };
    }));
}
/** PyPI: the JSON of a project, with "info" and "releases". Only the newest release says what it needs. */
export function fromPyPI(answers, title = "Packages", downloads = {}) {
    const { object, array, text, maybe, day, fail } = reader("PyPI");
    return catalog(title, "PyPI", array(answers, "the answer").map((answer, which) => {
        const whole = object(answer, `answer ${which + 1}`);
        const info = object(whole.info, "info");
        const name = text(info.name, "info.name");
        const needs = list(info.requires_dist).map((line) => {
            const [, other = "", extras = "", range = "", marker = ""] = /^([\w.-]+)\s*(\[[^\]]*\])?\s*\(?([^;)]*)\)?\s*(?:;\s*(.*))?$/.exec(line) ?? fail(`"${line.slice(0, 40)}" is no requirement`);
            return { name: other + extras, range: range.trim(), ...(marker ? { group: /extra\s*==\s*['"]([^'"]+)/.exec(marker)?.[1] ?? marker } : {}) };
        });
        const releases = Object.entries(object(whole.releases, `releases of ${name}`)).map(([version, files]) => {
            const all = (Array.isArray(files) ? files : []).filter(isObject);
            const withdrawn = all.length > 0 && all.every((file) => file.yanked === true);
            const reason = all.map((file) => maybe(file.yanked_reason)).find(Boolean);
            return { version, date: day(all[0]?.upload_time_iso_8601), ...(withdrawn ? { state: "withdrawn", ...(reason ? { note: reason } : {}) } : {}), dependencies: version === info.version ? needs : [] };
        });
        if (!releases.length)
            fail(`${name} has no releases`);
        return { id: name.toLowerCase().replace(/[-_.]+/g, "-"), name, summary: maybe(info.summary), license: maybe(info.license_expression) || maybe(info.license).split("\n")[0].slice(0, 80) || null, authors: list(maybe(info.author)), tags: list(info.keywords), downloads: downloads[name.toLowerCase()] ?? null, ...home(maybe(info.home_page)), releases: ordered(releases) };
    }));
}
/** GitHub issues, or pull requests, as a timeline with the newest first. */
export function fromIssues(answer, title = "Issues") {
    const { object, array, text, maybe, fail } = reader("GitHub");
    const events = array(answer, "the answer").map((raw) => {
        const one = object(raw, "an issue");
        const number = Number.isInteger(one.number) ? String(one.number) : fail("an issue has no number");
        const state = isObject(one.pull_request) && maybe(one.pull_request.merged_at) ? "merged" : text(one.state, `state of ${number}`);
        const who = isObject(one.user) ? maybe(one.user.login) : "";
        const labels = (Array.isArray(one.labels) ? one.labels : []).map((label) => isObject(label) ? maybe(label.name) : maybe(label)).filter(Boolean);
        return { id: number, date: text(one.created_at, `created_at of ${number}`).replace(/\.\d+Z$/, "Z"), title: text(one.title, `title of ${number}`), kind: one.pull_request ? "pull request" : "issue", state, ...(who ? { who } : {}), ...(labels.length ? { labels } : {}), ...(maybe(one.body) ? { text: maybe(one.body).slice(0, 4000) } : {}) };
    }).sort((a, b) => b.date.localeCompare(a.date));
    return checked("timeline", { contract: "timeline/1", title, summary: `${events.length} entries, the newest first.`, events });
}
/** The text of "git diff" as a comparison. Files that are not text have no lines. */
export function fromDiff(diff, title = "Changes", before = "before", after = "after") {
    const { fail } = reader("git");
    if (typeof diff !== "string")
        fail("it is not a text");
    const files = [];
    let hunk;
    let [old, now] = [0, 0];
    const done = () => { if (old > 0 || now > 0)
        fail(`${files.at(-1)?.path}: lines are missing at the end of a part`); };
    for (const line of diff.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n")) {
        if (hunk && (old > 0 || now > 0)) {
            const sign = line[0] ?? " ";
            if (!" +-\\".includes(sign))
                fail(`${files.at(-1).path}: a line begins with "${sign}"`);
            if (sign === "\\")
                continue; // "No newline at end of file" is no line
            if (sign !== "+")
                old--;
            if (sign !== "-")
                now--;
            hunk.lines.push(line || " ");
            continue;
        }
        const start = /^diff --git a\/(.*) b\/(.*)$/.exec(line);
        if (start) {
            done();
            files.push({ path: start[2], state: "changed", hunks: [] });
            hunk = undefined;
            continue;
        }
        const file = files.at(-1);
        if (!file) {
            if (line.trim())
                fail("it does not begin with a file");
            continue;
        }
        if (line.startsWith("new file"))
            file.state = "added";
        else if (line.startsWith("deleted file"))
            file.state = "removed";
        else if (line.startsWith("rename from "))
            [file.state, file.before] = ["renamed", line.slice(12)];
        const head = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/.exec(line);
        if (head) {
            [old, now] = [Number(head[2] ?? 1), Number(head[4] ?? 1)];
            hunk = { oldStart: Number(head[1]), newStart: Number(head[3]), ...(head[5] ? { heading: head[5] } : {}), lines: [] };
            file.hunks.push(hunk);
        }
    }
    done();
    return checked("comparison", { contract: "comparison/1", title, before, after, files });
}
