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

export type Variant = "technical" | "extended" | "minimal" | "attribution";
/** A link without an address is "not set yet". "repositoryPath" makes the address from the one of the public repository. */
export interface FooterLink { label: string; href?: string; repositoryPath?: string }
export interface FooterGroup { label: string; links: Record<string, FooterLink>; order?: string[] }
export interface Footer {
  schemaVersion: 1;
  variant: Variant;
  /** Layouts that end in another way than "variant" says. */
  variants: Record<string, Variant>;
  identity: { name: string; url: string; years: string };
  repository?: { visibility: "public" | "private"; url?: string };
  license?: { name: string; href: string };
  note?: string;
  groups: Record<string, FooterGroup>;
  order?: string[];
  /** Links that must not disappear without a reason, as "group.link". Only the default file can say so. */
  required: string[];
  /** Why a required link was removed. */
  reasons: Record<string, string>;
}
type Change<Value> = Value extends string | number ? Value : Value extends unknown[] ? Value : { [Key in keyof Value]?: Change<Value[Key]> | null };
export type FooterChange = Change<Omit<Footer, "required">>;
export interface Merged { footer: Footer; problems: string[] }

/** An address that may be linked: complete, https, without a user name. Otherwise undefined. */
export function safeAddress(value: unknown): string | undefined {
  if (typeof value !== "string" || !URL.canParse(value)) return undefined;
  const { protocol, username, password, href } = new URL(value);
  return protocol === "https:" && !username && !password ? href : undefined;
}

// ------------------------------------------------ the shape of the data
type Shape =
  | { is: "value"; wanted: string; read(value: unknown): unknown; keep?: boolean }
  | { is: "fields"; fields: Record<string, Shape>; keep?: boolean }
  | { is: "ids"; each: Shape; keep?: boolean };
const text = (most: number): Shape => ({ is: "value", wanted: `text with 1 to ${most} characters`, read: (value) => typeof value === "string" && value.trim() && value.length <= most ? value : undefined });
const label = text(60);
const address: Shape = { is: "value", wanted: "a complete https address", read: safeAddress };
const oneOf = (...words: string[]): Shape => ({ is: "value", wanted: words.join(", "), read: (value) => words.includes(value as string) ? value : undefined });
const isId = (value: unknown): value is string => typeof value === "string" && /^[a-z][a-z0-9-]{0,39}$/.test(value);
const ids: Shape = { is: "value", wanted: "a list of different ids", read: (value) => Array.isArray(value) && value.every(isId) && new Set(value).size === value.length ? value : undefined };
const keep = <Kind extends Shape>(shape: Kind): Kind => ({ ...shape, keep: true });
const fields = (all: Record<string, Shape>): Shape => ({ is: "fields", fields: all });
const named = (each: Shape): Shape => ({ is: "ids", each });
const VARIANTS = oneOf("technical", "extended", "minimal", "attribution");
const path: Shape = { is: "value", wanted: 'a path such as "/issues", or "/"', read: (value) => typeof value === "string" && /^\/[\w./-]*$/.test(value) ? value : undefined };
const FOOTER: Record<string, Shape> = {
  $schema: text(200), schemaVersion: keep(oneOf()), variant: keep(VARIANTS), variants: keep(named(VARIANTS)),
  identity: keep(fields({ name: keep(label), url: keep(address), years: keep({ is: "value", wanted: "a year, or years such as 2025-2027", read: (value) => typeof value === "string" && /^\d{4}([-–]\d{4})?$/.test(value) ? value : undefined }) })),
  repository: fields({ visibility: keep(oneOf("public", "private")), url: address }),
  license: fields({ name: keep(label), href: keep(address) }),
  note: text(300),
  groups: keep(named(fields({ label: keep(label), order: ids, links: keep(named(fields({ label: keep(label), href: address, repositoryPath: path }))) }))),
  order: ids,
  reasons: keep({ is: "ids", each: text(300) }),
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const shown = (value: unknown): string => { const words = JSON.stringify(value) ?? "nothing"; return words.length > 40 ? `${words.slice(0, 40)}…` : words; };

/** One step down the tree. Gives back what is valid afterwards; "undefined" when nothing is left. */
function change(before: unknown, by: unknown, shape: Shape, at: string, report: (problem: string) => void): unknown {
  if (by === undefined) return before;
  if (by === null) {
    if (shape.keep) { report(`${at} cannot be removed`); return before; }
    if (before === undefined) report(`${at} cannot be removed, because it is not there`);
    return undefined;
  }
  if (shape.is === "value") {
    const read = shape.read(by);
    if (read === undefined) report(`${at} is ${shown(by)}, and has to be ${shape.wanted}`);
    return read ?? before;
  }
  if (!isRecord(by)) { report(`${at} is ${shown(by)}, and has to be an object`); return before; }
  const made: Record<string, unknown> = { ...(before as Record<string, unknown> | undefined) };
  for (const [name, one] of Object.entries(by)) {
    const inside = `${at}.${name}`;
    const kind = shape.is === "ids" ? shape.each : Object.hasOwn(shape.fields, name) ? shape.fields[name] : undefined;
    if (!kind) { report(`${inside} is not known`); continue; }
    if (shape.is === "ids" && !name.split(".").every(isId)) { report(`${inside}: "${name}" is not an id of small letters, digits and hyphens`); continue; }
    const after = change(Object.hasOwn(made, name) ? made[name] : undefined, one, kind, inside, report);
    if (after === undefined) delete made[name];
    else made[name] = after;
  }
  // Something new has to be complete.
  if (shape.is === "fields") {
    for (const [name, kind] of Object.entries(shape.fields)) {
      if (!kind.keep || Object.hasOwn(made, name)) continue;
      if (name === "links") { made.links = {}; continue; }
      report(`${at} needs "${name}"`);
      return before;
    }
  }
  return made;
}

const EMPTY = { schemaVersion: 1, variants: {}, groups: {}, required: [], reasons: {} };

/** Puts changes onto a footer, one after the other. Changes nothing that it was given. */
export function mergeFooter(before: Footer, ...changes: { from: string; data: unknown }[]): Merged {
  const problems: string[] = [];
  let footer = structuredClone(before) as unknown as Record<string, unknown>;
  for (const { from, data } of changes) {
    const report = (problem: string): void => { problems.push(`${from}: ${problem}`); };
    if (!isRecord(data)) { report("it is not an object"); continue; }
    if (data.schemaVersion !== 1) { report(`its schemaVersion is ${shown(data.schemaVersion)}, and only 1 is known`); continue; }
    for (const [name, by] of Object.entries(data)) {
      if (name === "$schema" || name === "schemaVersion") continue;
      const shape = Object.hasOwn(FOOTER, name) ? FOOTER[name] : undefined;
      if (!shape) { report(name === "required" ? "only the default file can say what is required" : `${name} is not known`); continue; }
      const after = change(footer[name], by, shape, name, report);
      if (after === undefined) delete footer[name];
      else footer = { ...footer, [name]: after };
    }
    // Only an order that this change gives: an inherited one may name what has just been removed.
    const { groups, order } = footer as unknown as Footer;
    if (data.order) for (const id of order ?? []) if (!Object.hasOwn(groups, id)) report(`order names "${id}", and there is no such group`);
    const given = isRecord(data.groups) ? data.groups : {};
    for (const [name, group] of Object.entries(groups)) if (isRecord(given[name]) && given[name].order) for (const id of group.order ?? []) if (!Object.hasOwn(group.links, id)) report(`groups.${name}.order names "${id}", and there is no such link`);
  }
  return { footer: footer as unknown as Footer, problems };
}

/** Reads the default file. Throws when it is not a complete footer; a part that cannot be used is left out and reported. */
export function readFooter(data: unknown): Merged {
  if (!isRecord(data)) throw new Error("it is not an object");
  if (data.schemaVersion !== 1) throw new Error(`its schemaVersion is ${shown(data.schemaVersion)}, and only 1 is known`);
  const { required = [], ...rest } = data;
  const merged = mergeFooter(EMPTY as unknown as Footer, { from: "default", data: rest });
  if (!merged.footer.identity || !merged.footer.variant) throw new Error("it is not a complete footer: identity or variant is missing");
  merged.footer.required = Array.isArray(required) ? required.filter((one): one is string => typeof one === "string") : [];
  return merged;
}

const inOrder = <Value>(all: Record<string, Value>, order: string[] = []): [string, Value][] =>
  [...order.filter((id) => Object.hasOwn(all, id)), ...Object.keys(all).filter((id) => !order.includes(id))].map((id) => [id, all[id]!]);
const repositoryOf = ({ repository }: Footer): string | undefined => repository?.visibility === "public" ? repository.url?.replace(/\/$/, "") : undefined;

/** What a website has still to declare, and what has to be set before it is published. */
export function footerGaps(footer: Footer): { declare: string[]; open: string[] } {
  const { repository, license, groups, required, reasons } = footer;
  const declare: string[] = [];
  if (!repository) declare.push("the repository is not declared; say public or private in the file of the website");
  else if (repository.visibility === "public" && !repository.url) declare.push("a public repository needs its address");
  else if (repository.visibility === "private" && repository.url) declare.push("the address of a private repository is given; remove it");
  if (!license) declare.push("the licence is not declared in the file of the website");
  const open = Object.values(groups).flatMap(({ links }) => Object.values(links).filter(({ href, repositoryPath }) => !href && !repositoryPath).map((one) => `${one.label}: not set yet`));
  for (const path of required) {
    const [group = "", link = ""] = path.split(".");
    if (!(Object.hasOwn(groups, group) && Object.hasOwn(groups[group]!.links, link)) && !reasons[path]) open.push(`${path} was removed without a reason`);
  }
  return { declare, open };
}

/** The variant of a page: what the page says, else what its layout says, else the usual one. */
export const variantOf = (footer: Footer, layout: string | undefined, page?: unknown): Variant =>
  isRecord(page) && VARIANTS.is === "value" && VARIANTS.read(page.variant) ? page.variant as Variant : (layout && Object.hasOwn(footer.variants, layout) ? footer.variants[layout]! : footer.variant);

/** The footer as HTML. A minimal one has no groups but "information", an attribution has none. */
export function footerHtml(footer: Footer, variant: Variant, { version = "", level = 2 }: { version?: string; level?: number } = {}): string {
  const repository = repositoryOf(footer);
  const link = (href: string, words: string): string => `<a href="${escape(href)}">${escape(words)}</a>`;
  const groups = inOrder(footer.groups, footer.order).filter(([id]) => variant === "minimal" ? id === "information" : variant !== "attribution").map(([id, group]) => {
    const links = inOrder(group.links, group.order).flatMap(([, { label: words, href, repositoryPath }]) => {
      if (href) return [link(href, words)];
      if (repositoryPath) return repository ? [link(repository + repositoryPath.replace(/\/$/, ""), words)] : [];
      return [`<span data-not-set>${escape(words)}: not set yet</span>`];
    });
    return links.length ? `<section data-group="${escape(id)}"><h${level}>${escape(group.label)}</h${level}><ul>${links.map((one) => `<li>${one}</li>`).join("")}</ul></section>\n` : "";
  }).join("");
  const { identity, license, note } = footer;
  const line = [`<span>© ${escape(identity.years)} ${link(identity.url, identity.name)}</span>`, ...(license ? [link(license.href, license.name)] : []),
    ...(repository && (variant === "minimal" || variant === "attribution") ? [link(repository, "Source repository")] : []), ...(version ? [`<span>web-assets ${escape(version)}</span>`] : [])];
  return `\n${note ? `<p class="ui-footer-note">${escape(note)}</p>\n` : ""}${groups}<p class="ui-footer-line">${line.join(" ")}</p>\n`;
}
