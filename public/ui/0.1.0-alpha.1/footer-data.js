// What a footer says, and how a website changes it. This file knows no page: the element <site-footer> and the tool that
// publishes a website use the same functions, and so both write the same footer.
//
//   default      site/footer.json on assets.cprima.net, a complete footer
//   website      a small file of the website, only with what is different
//   page         what a single page changes again
//
// Everything has a stable id. In a change: left out = inherited, a value = replaced, null = removed, a new id = added.
// "order" lists ids; what it does not name follows in the order it had. Nothing is swallowed: what cannot be used is reported,
// and the inherited value stays.
import { escape } from "./util.js";
/** An address that may be linked: complete, https, without a user name. Otherwise undefined. */
export function safeAddress(value) {
    if (typeof value !== "string" || !URL.canParse(value))
        return undefined;
    const { protocol, username, password, href } = new URL(value);
    return protocol === "https:" && !username && !password ? href : undefined;
}
const text = (most) => ({ is: "value", wanted: `text with 1 to ${most} characters`, read: (value) => typeof value === "string" && value.trim() && value.length <= most ? value : undefined });
const label = text(60);
const address = { is: "value", wanted: "a complete https address", read: safeAddress };
const oneOf = (...words) => ({ is: "value", wanted: words.join(", "), read: (value) => words.includes(value) ? value : undefined });
const isId = (value) => typeof value === "string" && /^[a-z][a-z0-9-]{0,39}$/.test(value);
const ids = { is: "value", wanted: "a list of different ids", read: (value) => Array.isArray(value) && value.every(isId) && new Set(value).size === value.length ? value : undefined };
const keep = (shape) => ({ ...shape, keep: true });
const fields = (all) => ({ is: "fields", fields: all });
const named = (each) => ({ is: "ids", each });
const VARIANTS = oneOf("technical", "extended", "minimal", "attribution");
const path = { is: "value", wanted: 'a path such as "/issues", or "/"', read: (value) => typeof value === "string" && /^\/[\w./-]*$/.test(value) ? value : undefined };
const FOOTER = {
    $schema: text(200), schemaVersion: keep(oneOf()), variant: keep(VARIANTS), variants: keep(named(VARIANTS)),
    identity: keep(fields({ name: keep(label), url: keep(address), years: keep({ is: "value", wanted: "a year, or years such as 2025-2027", read: (value) => typeof value === "string" && /^\d{4}([-–]\d{4})?$/.test(value) ? value : undefined }) })),
    repository: fields({ visibility: keep(oneOf("public", "private")), url: address }),
    license: fields({ name: keep(label), href: keep(address) }),
    note: text(300),
    groups: keep(named(fields({ label: keep(label), order: ids, links: keep(named(fields({ label: keep(label), href: address, repositoryPath: path }))) }))),
    order: ids,
    reasons: keep({ is: "ids", each: text(300) }),
};
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const shown = (value) => { const words = JSON.stringify(value) ?? "nothing"; return words.length > 40 ? `${words.slice(0, 40)}…` : words; };
/** One step down the tree. Gives back what is valid afterwards; "undefined" when nothing is left. */
function change(before, by, shape, at, report) {
    if (by === undefined)
        return before;
    if (by === null) {
        if (shape.keep) {
            report(`${at} cannot be removed`);
            return before;
        }
        if (before === undefined)
            report(`${at} cannot be removed, because it is not there`);
        return undefined;
    }
    if (shape.is === "value") {
        const read = shape.read(by);
        if (read === undefined)
            report(`${at} is ${shown(by)}, and has to be ${shape.wanted}`);
        return read ?? before;
    }
    if (!isRecord(by)) {
        report(`${at} is ${shown(by)}, and has to be an object`);
        return before;
    }
    const made = { ...before };
    for (const [name, one] of Object.entries(by)) {
        const inside = `${at}.${name}`;
        const kind = shape.is === "ids" ? shape.each : Object.hasOwn(shape.fields, name) ? shape.fields[name] : undefined;
        if (!kind) {
            report(`${inside} is not known`);
            continue;
        }
        if (shape.is === "ids" && !name.split(".").every(isId)) {
            report(`${inside}: "${name}" is not an id of small letters, digits and hyphens`);
            continue;
        }
        const after = change(Object.hasOwn(made, name) ? made[name] : undefined, one, kind, inside, report);
        if (after === undefined)
            delete made[name];
        else
            made[name] = after;
    }
    // Something new has to be complete.
    if (shape.is === "fields") {
        for (const [name, kind] of Object.entries(shape.fields)) {
            if (!kind.keep || Object.hasOwn(made, name))
                continue;
            if (name === "links") {
                made.links = {};
                continue;
            }
            report(`${at} needs "${name}"`);
            return before;
        }
    }
    return made;
}
const EMPTY = { schemaVersion: 1, variants: {}, groups: {}, required: [], reasons: {} };
/** Puts changes onto a footer, one after the other. Changes nothing that it was given. */
export function mergeFooter(before, ...changes) {
    const problems = [];
    let footer = structuredClone(before);
    for (const { from, data } of changes) {
        const report = (problem) => { problems.push(`${from}: ${problem}`); };
        if (!isRecord(data)) {
            report("it is not an object");
            continue;
        }
        if (data.schemaVersion !== 1) {
            report(`its schemaVersion is ${shown(data.schemaVersion)}, and only 1 is known`);
            continue;
        }
        for (const [name, by] of Object.entries(data)) {
            if (name === "$schema" || name === "schemaVersion")
                continue;
            const shape = Object.hasOwn(FOOTER, name) ? FOOTER[name] : undefined;
            if (!shape) {
                report(name === "required" ? "only the default file can say what is required" : `${name} is not known`);
                continue;
            }
            const after = change(footer[name], by, shape, name, report);
            if (after === undefined)
                delete footer[name];
            else
                footer = { ...footer, [name]: after };
        }
        // Only an order that this change gives: an inherited one may name what has just been removed.
        const { groups, order } = footer;
        if (data.order)
            for (const id of order ?? [])
                if (!Object.hasOwn(groups, id))
                    report(`order names "${id}", and there is no such group`);
        const given = isRecord(data.groups) ? data.groups : {};
        for (const [name, group] of Object.entries(groups))
            if (isRecord(given[name]) && given[name].order)
                for (const id of group.order ?? [])
                    if (!Object.hasOwn(group.links, id))
                        report(`groups.${name}.order names "${id}", and there is no such link`);
    }
    return { footer: footer, problems };
}
/** Reads the default file. Throws when it is not a complete footer; a part that cannot be used is left out and reported. */
export function readFooter(data) {
    if (!isRecord(data))
        throw new Error("it is not an object");
    if (data.schemaVersion !== 1)
        throw new Error(`its schemaVersion is ${shown(data.schemaVersion)}, and only 1 is known`);
    const { required = [], ...rest } = data;
    const merged = mergeFooter(EMPTY, { from: "default", data: rest });
    if (!merged.footer.identity || !merged.footer.variant)
        throw new Error("it is not a complete footer: identity or variant is missing");
    merged.footer.required = Array.isArray(required) ? required.filter((one) => typeof one === "string") : [];
    return merged;
}
const inOrder = (all, order = []) => [...order.filter((id) => Object.hasOwn(all, id)), ...Object.keys(all).filter((id) => !order.includes(id))].map((id) => [id, all[id]]);
const repositoryOf = ({ repository }) => repository?.visibility === "public" ? repository.url?.replace(/\/$/, "") : undefined;
/** What a website has still to declare, and what has to be set before it is published. */
export function footerGaps(footer) {
    const { repository, license, groups, required, reasons } = footer;
    const declare = [];
    if (!repository)
        declare.push("the repository is not declared; say public or private in the file of the website");
    else if (repository.visibility === "public" && !repository.url)
        declare.push("a public repository needs its address");
    else if (repository.visibility === "private" && repository.url)
        declare.push("the address of a private repository is given; remove it");
    if (!license)
        declare.push("the licence is not declared in the file of the website");
    const open = Object.values(groups).flatMap(({ links }) => Object.values(links).filter(({ href, repositoryPath }) => !href && !repositoryPath).map((one) => `${one.label}: not set yet`));
    for (const path of required) {
        const [group = "", link = ""] = path.split(".");
        if (!(Object.hasOwn(groups, group) && Object.hasOwn(groups[group].links, link)) && !reasons[path])
            open.push(`${path} was removed without a reason`);
    }
    return { declare, open };
}
/** The variant of a page: what the page says, else what its layout says, else the usual one. */
export const variantOf = (footer, layout, page) => isRecord(page) && VARIANTS.is === "value" && VARIANTS.read(page.variant) ? page.variant : (layout && Object.hasOwn(footer.variants, layout) ? footer.variants[layout] : footer.variant);
/** The footer as HTML. A minimal one has no groups but "information", an attribution has none. */
export function footerHtml(footer, variant, { version = "", level = 2 } = {}) {
    const repository = repositoryOf(footer);
    const link = (href, words) => `<a href="${escape(href)}">${escape(words)}</a>`;
    const groups = inOrder(footer.groups, footer.order).filter(([id]) => variant === "minimal" ? id === "information" : variant !== "attribution").map(([id, group]) => {
        const links = inOrder(group.links, group.order).flatMap(([, { label: words, href, repositoryPath }]) => {
            if (href)
                return [link(href, words)];
            if (repositoryPath)
                return repository ? [link(repository + repositoryPath.replace(/\/$/, ""), words)] : [];
            return [`<span data-not-set>${escape(words)}: not set yet</span>`];
        });
        return links.length ? `<section data-group="${escape(id)}"><h${level}>${escape(group.label)}</h${level}><ul>${links.map((one) => `<li>${one}</li>`).join("")}</ul></section>\n` : "";
    }).join("");
    const { identity, license, note } = footer;
    const line = [`<span>© ${escape(identity.years)} ${link(identity.url, identity.name)}</span>`, ...(license ? [link(license.href, license.name)] : []),
        ...(repository && (variant === "minimal" || variant === "attribution") ? [link(repository, "Source repository")] : []), ...(version ? [`<span>web-assets ${escape(version)}</span>`] : [])];
    return `\n${note ? `<p class="ui-footer-note">${escape(note)}</p>\n` : ""}${groups}<p class="ui-footer-line">${line.join(" ")}</p>\n`;
}
