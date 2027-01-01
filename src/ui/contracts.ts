// The data contracts: what data has to look like before anything is drawn from it.
//   source (a website, a file) -> adapter (adapters.js) -> contract (this file) -> renderer (views.js) -> page, slide, document
// Each contract is a JSON Schema. The build writes them as files to contracts/, so that other programs can use them, too.
// This file knows no page and no website; it runs in a browser as well as in Node.

// ------------------------------------------------ the types
export interface Term { id: string; term: string; definition: string; category?: string; also?: string[]; related?: string[]; source?: string }
export interface Dictionary { contract: "dictionary/1"; title: string; terms: Term[] }

/** Where a quotation stands: who, what, when, and the day it was read there. "published" is null when the source has no date. */
export interface Quoted { author: string; title: string; section?: string; page?: string; published: string | null; updated?: string; href: string; looked: string; license: string }
type Said = { kind: "quotation"; text: string; source: Quoted } | { kind: "own wording"; text: string };
export type ComparedSide = Said & { label: string };
/** "distinct" names what the term is often confused with. "focus" is the place of the picture that stays visible, in percent. */
export type Definition = (Said & { kind: "quotation"; second?: { text: string; source: Quoted } } | Said & { kind: "own wording" }) & {
  id: string; term: string; long?: string; distinct?: { term: string; text: string }; example?: string; note?: string;
  image?: { src: string; alt: string; credit: string; license: string; place: "half" | "background"; focus?: { x: number; y: number } };
};
export interface Definitions { contract: "definitions/1"; title: string; terms: Definition[]; comparisons?: { id: string; title: string; sides: ComparedSide[]; text?: string; note?: string }[] }

export interface Dependency { name: string; range: string; group?: string }
export interface Release { version: string; date: string | null; state?: "current" | "preview" | "deprecated" | "withdrawn"; note?: string; dependencies: Dependency[] }
export interface Package { id: string; name: string; summary: string; license: string | null; authors: string[]; tags: string[]; downloads: number | null; home?: string; releases: Release[] }
export interface Catalog { contract: "catalog/1"; title: string; source: string; packages: Package[] }

export interface GraphNode { id: string; label: string; kind?: string; note?: string }
export interface GraphEdge { from: string; to: string; label?: string }
export interface Graph { contract: "graph/1"; title: string; nodes: GraphNode[]; edges: GraphEdge[] }

export interface Happening { id: string; date: string; title: string; kind?: string; state?: string; who?: string; text?: string; labels?: string[] }
export interface History { contract: "timeline/1"; title: string; summary: string; source?: string; events: Happening[] }

export interface Question { id: string; kind: "choice" | "several" | "text"; question: string; answers?: string[]; right?: number[]; why?: string; points: number }
export interface Assessment { contract: "assessment/1"; title: string; summary: string; source?: string; pass: number; questions: Question[] }

export interface CodeNode { id: string; label: string; kind: string; from: number; to: number; children?: CodeNode[] }
export interface Finding { line: number; severity: "error" | "warning" | "note"; code: string; message: string }
export interface CodeFile { path: string; language: string; text: string; tree: CodeNode[]; findings: Finding[] }
export interface Code { contract: "code/1"; title: string; files: CodeFile[] }

export interface Hunk { oldStart: number; newStart: number; heading?: string; lines: string[] }
export interface ChangedFile { path: string; before?: string; state: "added" | "changed" | "removed" | "renamed"; hunks: Hunk[] }
export interface Comparison { contract: "comparison/1"; title: string; before: string; after: string; files: ChangedFile[] }

export interface TraceStep { line: number; text: string; values: Record<string, string | number | null> }
export interface Trace { contract: "trace/1"; title: string; summary: string; lines: string[]; steps: TraceStep[] }

/** "head" is the commit that is checked out. Without "files" it is not known what was changed; null says that a file is no text. */
export interface Commit { id: string; parents: string[]; message: string; author: string; date: string; refs?: { name: string; kind: "branch" | "tag" | "head" }[]; files?: { path: string; added: number | null; removed: number | null }[] }
export interface Commits { contract: "commits/1"; title: string; commits: Commit[] }

export interface SolutionPicture { src: string; alt: string; width: number; height: number }
export interface SolutionValue { name: string; type: string; text: string; standard?: string }
/** An example that can be downloaded: its files, what is inside, and where it was tried. */
export interface Solution {
  contract: "solution/1"; title: string; summary: string; day: string; license: string; tools: { name: string; versions: string[] }[]; included: { name: string; count: number }[]; pictures: SolutionPicture[];
  deliverables: { version: string; day: string; note: string; newest: boolean; files: { name: string; href: string; size: number; sha256: string }[] }[];
  parts: { id: string; title: string; text: string; pictures: SolutionPicture[]; inputs: SolutionValue[]; outputs: SolutionValue[] }[];
  reading: { title: string; href: string; text: string }[];
  observations: { id: string; day: string; environment: string; result: "passed" | "failed" | "error"; context: string; findings: { severity: "low" | "medium" | "high"; message: string }[] }[]; use: string[];
}

/** One step of a program. "parts" are what belongs to it, in order; a part without a name needs none. "file" is another file that the step opens. */
export interface Step {
  id: string; name: string; kind: string; from: number; to: number; note?: string; file?: string; state?: "missing" | "circle" | "unknown" | "limit";
  values?: { name: string; value: string; direction?: "in" | "out" | "both" }[]; parts?: { name?: string; steps: Step[] }[];
}
export interface Program { contract: "program/1"; title: string; path: string; language: string; text: string; steps: Step[] }

export interface Call { path: string; state?: "missing" | "circle" | "unknown" | "limit"; calls?: Call[] }
export interface Project { contract: "project/1"; title: string; version: string; summary: string; facts: { name: string; value: string }[]; dependencies: Dependency[]; tests?: string[]; calls: Call[]; findings?: (Finding & { path: string })[] }

/** Records of any kind with the description of their fields; "objects" is a list of entries that have fields themselves. */
export interface RecordField { name: string; label: string; type: "text" | "number" | "list" | "objects"; fields?: { name: string; label: string; type: "text" | "number" }[] }
export type DataRecord = Record<string, string | number | null | string[] | Record<string, string | number | null>[]>;
export interface Records { contract: "records/1"; title: string; fields: RecordField[]; examples?: { filter: string; text: string }[]; records: DataRecord[] }

/** One entry of an API. "parent" is the id of the entry it belongs to; a type may be the id of another entry. */
export interface ApiSymbol {
  id: string; name: string; kind: string; parent?: string; signature?: string; summary: string; text?: string[]; deprecated?: string; since?: string; source?: string; example?: string;
  parameters?: { name: string; type: string; text: string; standard?: string }[]; returns?: { type: string; text: string }; throws?: { type: string; text: string }[]; related?: string[];
}
export interface Symbols { contract: "symbols/1"; title: string; version: string; summary: string; symbols: ApiSymbol[] }

/** The files of a project in one state, each with its last change; the folders follow from the paths. */
export interface FileEntry { path: string; size: number; changed: string; by?: string; note?: string; language?: string; text?: string }
export interface Files { contract: "files/1"; title: string; summary: string; files: FileEntry[] }

/** A course: units in any depth, and the lessons in them. */
export interface Lesson { id: string; title: string; minutes: number; text: string[]; code?: string; questions?: Question[] }
export interface Unit { id: string; title: string; summary?: string; units?: Unit[]; lessons?: Lesson[] }
export interface Course { contract: "course/1"; title: string; summary: string; units: Unit[] }

export interface Contracts { dictionary: Dictionary; definitions: Definitions; catalog: Catalog; graph: Graph; timeline: History; assessment: Assessment; code: Code; comparison: Comparison; trace: Trace; program: Program; project: Project; records: Records; symbols: Symbols; files: Files; course: Course; commits: Commits; solution: Solution }
export type ContractName = keyof Contracts;

// ------------------------------------------------ the schemas
export interface Schema {
  $schema?: string; $id?: string; title?: string; description?: string; $defs?: Record<string, Schema>; $ref?: string;
  type?: string | string[]; const?: unknown; enum?: unknown[]; pattern?: string; minLength?: number; maxLength?: number; minimum?: number; maximum?: number;
  minItems?: number; maxItems?: number; items?: Schema; properties?: Record<string, Schema>; required?: string[]; additionalProperties?: boolean | Schema; oneOf?: Schema[];
}
const words: Schema = { type: "string", minLength: 1, maxLength: 4000 };
const some: Schema = { type: "string", maxLength: 4000 };
const count: Schema = { type: "integer", minimum: 0 };
const day: Schema = { type: "string", pattern: "^\\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\\d|3[01])(T\\d{2}:\\d{2}(:\\d{2})?Z)?)?)?$", description: "2027, 2027-01, 2027-01-31 or 2027-01-31T10:00Z" };
const list = (items: Schema, minItems = 0, maxItems = 5000): Schema => ({ type: "array", items, minItems, maxItems });
/** An object; a question mark after a name says that it may be missing. Nothing else may be in it. */
const object = (fields: Record<string, Schema>): Schema => ({
  type: "object", additionalProperties: false, required: Object.keys(fields).filter((name) => !name.endsWith("?")),
  properties: Object.fromEntries(Object.entries(fields).map(([name, schema]) => [name.replace("?", ""), schema])),
});
const contract = (name: ContractName, description: string, fields: Record<string, Schema>, $defs?: Record<string, Schema>): Schema => ({
  $schema: "https://json-schema.org/draft/2020-12/schema", title: name, description, ...object({ contract: { const: `${name}/1` }, title: words, ...fields }), ...($defs ? { $defs } : {}),
});
/** An address on the web, or a way inside the website; never a script. */
const way: Schema = { type: "string", pattern: "^(https?://|(?![a-zA-Z][a-zA-Z0-9+.-]*:))[^\\s]+$", description: "https://..., or a way inside the website" };
const shownPicture = object({ src: way, alt: words, width: { type: "integer", minimum: 1 }, height: { type: "integer", minimum: 1 } });
const shownValue = object({ name: words, type: words, text: some, "standard?": some });
const fieldName: Schema = { type: "string", pattern: "^(?!(and|or|not)$)[A-Za-z][\\w.-]*$", description: "a letter, then letters, digits, _ . or -" };
const unfinished: Schema = { enum: ["missing", "circle", "unknown", "limit"] };
const dependency = object({ name: words, range: some, "group?": words });
const quoted = object({
  author: words, title: words, "section?": words, "page?": words, published: { type: ["string", "null"], pattern: day.pattern! }, "updated?": day,
  href: { type: "string", pattern: "^https://[^\\s]+$", description: "https://..." }, looked: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "the day it was read, 2027-01-31" }, license: words,
});
const percent: Schema = { type: "number", minimum: 0, maximum: 100 };
/** A quotation needs its source; own words have none, and say so. */
const saidWith = (fields: Record<string, Schema>, quotedOnly: Record<string, Schema> = {}): Schema => ({ oneOf: [
  object({ kind: { const: "quotation" }, text: words, source: quoted, ...fields, ...quotedOnly }), object({ kind: { const: "own wording" }, text: words, ...fields }),
] });
const questions = list(object({ id: words, kind: { enum: ["choice", "several", "text"] }, question: words, "answers?": list(words, 2, 10), "right?": list(count, 1, 10), "why?": words, points: { type: "integer", minimum: 1 } }), 1);

export const schemas: Record<ContractName, Schema> = {
  dictionary: contract("dictionary", "Terms and what they mean.", { terms: list(object({ id: words, term: words, definition: words, "category?": words, "also?": list(words), "related?": list(words), "source?": words }), 1) }),
  definitions: contract("definitions", "Terms with a definition that says who wrote it, where and when.", {
    terms: list(saidWith({
      id: words, term: words, "long?": words, "distinct?": object({ term: words, text: words }), "example?": words, "note?": words,
      "image?": object({ src: way, alt: words, credit: words, license: words, place: { enum: ["half", "background"] }, "focus?": object({ x: percent, y: percent }) }),
    }, { "second?": object({ text: words, source: quoted }) }), 1),
    "comparisons?": list(object({ id: words, title: words, sides: list(saidWith({ label: words }), 2, 3), "text?": words, "note?": words })),
  }),
  catalog: contract("catalog", "Packages with their releases and what they need, wherever they come from.", {
    source: words,
    packages: list(object({
      id: words, name: words, summary: some, license: { type: ["string", "null"] }, authors: list(words), tags: list(words), downloads: { type: ["integer", "null"], minimum: 0 }, "home?": { type: "string", pattern: "^https://" },
      releases: list(object({ version: words, date: { type: ["string", "null"], pattern: day.pattern! }, "state?": { enum: ["current", "preview", "deprecated", "withdrawn"] }, "note?": words, dependencies: list(dependency) }), 1),
    })),
  }),
  graph: contract("graph", "Things, and which of them needs which.", { nodes: list(object({ id: words, label: words, "kind?": words, "note?": words }), 1), edges: list(object({ from: words, to: words, "label?": words })) }),
  timeline: contract("timeline", "What happened, the newest first or last.", { summary: words, "source?": words, events: list(object({ id: words, date: day, title: words, "kind?": words, "state?": words, "who?": words, "text?": words, "labels?": list(words) }), 1) }),
  assessment: contract("assessment", "Questions, the right answers, and how many points are enough.", {
    summary: words, "source?": words, pass: count, questions,
  }),
  code: contract("code", "Files of source text, what they consist of, and what was found in them.", {
    files: list(object({
      path: words, language: words, text: { type: "string" }, tree: list({ $ref: "#/$defs/node" }),
      findings: list(object({ line: { type: "integer", minimum: 1 }, severity: { enum: ["error", "warning", "note"] }, code: words, message: words })),
    }), 1),
  }, { node: object({ id: words, label: words, kind: words, from: { type: "integer", minimum: 1 }, to: { type: "integer", minimum: 1 }, "children?": list({ $ref: "#/$defs/node" }) }) }),
  comparison: contract("comparison", "Two states of the same files. A line begins with a space, a plus or a minus.", {
    before: words, after: words,
    files: list(object({ path: words, "before?": words, state: { enum: ["added", "changed", "removed", "renamed"] }, hunks: list(object({ oldStart: count, newStart: count, "heading?": some, lines: list({ type: "string", pattern: "^[ +-]" }, 1, 20000) })) }), 1),
  }),
  trace: contract("trace", "A procedure line by line, and what it does step by step.", {
    summary: words, lines: list({ type: "string" }, 1, 500),
    steps: list(object({ line: { type: "integer", minimum: 1 }, text: words, values: { type: "object", additionalProperties: { type: ["string", "number", "null"] } } }), 1),
  }),
  program: contract("program", "One program as a tree of steps, and its text.", { path: words, language: words, text: { type: "string" }, steps: list({ $ref: "#/$defs/step" }) }, {
    step: object({
      id: words, name: words, kind: words, from: { type: "integer", minimum: 1 }, to: { type: "integer", minimum: 1 }, "note?": words, "file?": words, "state?": unfinished,
      "values?": list(object({ name: words, value: { type: "string", maxLength: 20000 }, "direction?": { enum: ["in", "out", "both"] } })),
      "parts?": list(object({ "name?": words, steps: list({ $ref: "#/$defs/step" }) })),
    }),
  }),
  project: contract("project", "The facts about a project, what it needs, and which file calls which.", {
    version: words, summary: some, facts: list(object({ name: words, value: words })), dependencies: list(dependency), "tests?": list(words), calls: list({ $ref: "#/$defs/call" }),
    "findings?": list(object({ path: words, line: { type: "integer", minimum: 1 }, severity: { enum: ["error", "warning", "note"] }, code: words, message: words })),
  }, { call: object({ path: words, "state?": unfinished, "calls?": list({ $ref: "#/$defs/call" }) }) }),
  commits: contract("commits", "The history of a repository. Every commit stands above its parents; a parent that is not in the file is allowed.", {
    commits: list(object({
      id: { type: "string", pattern: "^[\\w-]{1,64}$", description: "the number of a commit" }, parents: list(words, 0, 100), message: words, author: words, date: day,
      "refs?": list(object({ name: words, kind: { enum: ["branch", "tag", "head"] } })),
      "files?": list(object({ path: words, added: { type: ["integer", "null"], minimum: 0 }, removed: { type: ["integer", "null"], minimum: 0 } })),
    }), 1),
  }),
  solution: contract("solution", "An example that can be downloaded: its files, what is inside, and where it was tried.", {
    summary: words, day, license: words, tools: list(object({ name: words, versions: list(words) })), included: list(object({ name: words, count })), pictures: list(shownPicture),
    deliverables: list(object({ version: words, day, note: some, newest: { type: "boolean" }, files: list(object({ name: words, href: way, size: { type: "integer", minimum: 1 }, sha256: { type: "string", pattern: "^[0-9a-f]{64}$", description: "64 signs, 0 to 9 and a to f" } }), 1) }), 1),
    parts: list(object({ id: words, title: words, text: some, pictures: list(shownPicture), inputs: list(shownValue), outputs: list(shownValue) })),
    reading: list(object({ title: words, href: way, text: some })), use: list(words),
    observations: list(object({ id: words, day, environment: words, result: { enum: ["passed", "failed", "error"] }, context: some, findings: list(object({ severity: { enum: ["low", "medium", "high"] }, message: words })) })),
  }),
  records: contract("records", "Records of any kind, and the fields they have.", {
    fields: list(object({
      name: fieldName, label: words, type: { enum: ["text", "number", "list", "objects"] },
      "fields?": list(object({ name: fieldName, label: words, type: { enum: ["text", "number"] } }), 1, 20),
    }), 1, 40),
    "examples?": list(object({ filter: words, text: words }), 0, 40),
    records: list({ type: "object" }),
  }),
  symbols: contract("symbols", "An API: everything in it that has a name, and what belongs to what.", {
    version: words, summary: words,
    symbols: list(object({
      id: words, name: words, kind: words, "parent?": words, "signature?": words, summary: some, "text?": list(words), "deprecated?": words, "since?": words, "source?": words, "example?": words,
      "parameters?": list(object({ name: words, type: words, text: some, "standard?": some })), "returns?": object({ type: words, text: some }), "throws?": list(object({ type: words, text: words })), "related?": list(words),
    }), 1, 20000),
  }),
  files: contract("files", "The files of a project, and the last change of each.", {
    summary: words, files: list(object({ path: { type: "string", pattern: "^[^/]+(/[^/]+)*$", description: "names with / between them" }, size: count, changed: day, "by?": words, "note?": words, "language?": words, "text?": { type: "string", maxLength: 200000 } }), 1, 20000),
  }),
  course: contract("course", "Units in any depth, and the lessons in them.", { summary: words, units: list({ $ref: "#/$defs/unit" }, 1) }, {
    unit: object({ id: words, title: words, "summary?": words, "units?": list({ $ref: "#/$defs/unit" }), "lessons?": list(object({ id: words, title: words, minutes: { type: "integer", minimum: 1 }, text: list(words, 1), "code?": words, "questions?": questions })) }),
  }),
};

// ------------------------------------------------ the check
/** Data that breaks its contract. The message names the place: packages[3].releases[0].version. */
export class ContractError extends Error {
  constructor(readonly contract: string, readonly problems: string[]) {
    super(`The data does not keep the contract "${contract}": ${problems.slice(0, 3).join("; ")}${problems.length > 3 ? `; and ${problems.length - 3} more` : ""}`);
  }
}
const kind = (value: unknown): string => value === null ? "null" : Array.isArray(value) ? "array" : Number.isInteger(value) ? "integer" : typeof value;
const named = (value: unknown): string => { const text = JSON.stringify(value) ?? "nothing"; return text.length > 40 ? `${text.slice(0, 40)}…` : text; };

/** The problems of a value, measured by the part of JSON Schema that the contracts use. */
export function problemsOf(value: unknown, schema: Schema, root: Schema = schema, at = ""): string[] {
  const where = at || "the data";
  if (schema.$ref) return problemsOf(value, root.$defs![schema.$ref.split("/").at(-1)!]!, root, at);
  if (schema.oneOf) { // told apart by their "kind"
    const wanted = (value as { kind?: unknown } | null)?.kind;
    const one = schema.oneOf.find(({ properties }) => properties?.kind?.const === wanted);
    return one ? problemsOf(value, one, root, at) : [`${where} has the kind ${named(wanted)}, and not one of ${schema.oneOf.map(({ properties }) => named(properties?.kind?.const)).join(", ")}`];
  }
  if ("const" in schema) return value === schema.const ? [] : [`${where} is ${named(value)}, not ${named(schema.const)}`];
  if (schema.enum) return schema.enum.includes(value) ? [] : [`${where} is ${named(value)}, and none of ${schema.enum.join(", ")}`];
  const is = kind(value);
  const types = [schema.type ?? []].flat();
  if (types.length && !types.includes(is) && !(is === "integer" && types.includes("number"))) return [value === undefined ? `${where} is missing` : `${where} is ${is === "null" ? "null" : `${/^[aio]/.test(is) ? "an" : "a"} ${is}`}, not ${types.join(" or ")}`];
  if (typeof value === "string") {
    if (value.length < (schema.minLength ?? 0) || (schema.minLength && !value.trim())) return [`${where} is empty`];
    if (value.length > (schema.maxLength ?? Infinity)) return [`${where} has ${value.length} characters; ${schema.maxLength} are the most`];
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) return [`${where} is ${named(value)}, which does not have the right form${schema.description ? ` (${schema.description})` : ""}`];
  }
  if (typeof value === "number" && (value < (schema.minimum ?? -Infinity) || value > (schema.maximum ?? Infinity))) return [`${where} is ${value}, which is outside the limits`];
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0)) return [`${where} has ${value.length || "no"} entries; at least ${schema.minItems} ${schema.minItems === 1 ? "is" : "are"} needed`];
    if (value.length > (schema.maxItems ?? Infinity)) return [`${where} has ${value.length} entries; ${schema.maxItems} are the most`];
    return schema.items ? value.flatMap((one, index) => problemsOf(one, schema.items!, root, `${at}[${index}]`)) : [];
  }
  if (is !== "object") return [];
  const found: string[] = [];
  const inside = value as Record<string, unknown>;
  const path = (name: string): string => at ? `${at}.${name}` : name;
  for (const name of schema.required ?? []) if (!Object.hasOwn(inside, name)) found.push(`${path(name)} is missing`);
  for (const [name, one] of Object.entries(inside)) {
    const known = schema.properties && Object.hasOwn(schema.properties, name) ? schema.properties[name] : undefined;
    if (known) found.push(...problemsOf(one, known, root, path(name)));
    else if (schema.additionalProperties === false) found.push(`${path(name)} is not part of the contract`);
    else if (typeof schema.additionalProperties === "object") found.push(...problemsOf(one, schema.additionalProperties, root, path(name)));
  }
  return found;
}

const twice = (ids: string[], what: string): string[] => [...new Set(ids.filter((id, at) => ids.indexOf(id) !== at))].map((id) => `two ${what} are called ${named(id)}`);

const answerable = (questions: Question[]): string[] => [...twice(questions.map(({ id }) => id), "questions"), ...questions.flatMap(({ id, kind: type, answers, right }) => {
  if (type === "text") return answers || right ? [`question ${named(id)} is answered in words and cannot have answers to choose from`] : [];
  if (!answers || !right) return [`question ${named(id)} needs answers, and which of them are right`];
  return [...right.filter((at) => at >= answers.length).map((at) => `question ${named(id)}: there is no answer ${at}`), ...(type === "choice" && right.length !== 1 ? [`question ${named(id)} has ${right.length} right answers and not one`] : [])];
})];

/** What a schema cannot say: references that lead nowhere, ids that stand there twice, lines that do not exist. */
const sense: { [Name in ContractName]: (data: Contracts[Name]) => string[] } = {
  dictionary: ({ terms }) => {
    const ids = new Set(terms.map(({ id }) => id));
    return [...twice(terms.map(({ id }) => id), "terms"), ...terms.flatMap(({ term, related = [] }) => related.filter((id) => !ids.has(id)).map((id) => `"${term}" is related to ${named(id)}, which does not exist`))];
  },
  definitions: ({ terms, comparisons = [] }) => {
    const ids = new Set(terms.map(({ id }) => id));
    return [...twice([...terms, ...comparisons].map(({ id }) => id), "entries"), ...terms.flatMap(({ term, distinct }) => distinct && !ids.has(distinct.term) ? [`"${term}" is not to be confused with ${named(distinct.term)}, which does not exist`] : [])];
  },
  catalog: ({ packages }) => [...twice(packages.map(({ id }) => id), "packages"), ...packages.flatMap(({ name, releases }) => twice(releases.map(({ version }) => version), `releases of ${name}`))],
  graph: ({ nodes, edges }) => {
    const ids = new Set(nodes.map(({ id }) => id));
    return [...twice(nodes.map(({ id }) => id), "nodes"), ...edges.flatMap(({ from, to }, at) => [from, to].filter((id) => !ids.has(id)).map((id) => `edges[${at}] names ${named(id)}, which does not exist`))];
  },
  timeline: ({ events }) => twice(events.map(({ id }) => id), "events"),
  assessment: ({ questions, pass }) => {
    const points = questions.reduce((all, one) => all + one.points, 0);
    return [...(pass > points ? [`pass is ${pass}, and all questions together give only ${points} points`] : []), ...answerable(questions)];
  },
  code: ({ files }) => [...twice(files.map(({ path }) => path), "files"), ...files.flatMap(({ path, text, tree, findings }) => {
    const lines = text.split("\n").length;
    const walk = (nodes: CodeNode[]): CodeNode[] => nodes.flatMap((node) => [node, ...walk(node.children ?? [])]);
    return [...twice(walk(tree).map(({ id }) => id), `parts of ${path}`), ...walk(tree).filter(({ from, to }) => from > to || to > lines).map(({ label }) => `${path}: "${label}" lies outside of the ${lines} lines`),
      ...findings.filter(({ line }) => line > lines).map(({ code, line }) => `${path}: ${code} is in line ${line}, and there are ${lines}`)];
  })],
  comparison: ({ files }) => [...twice(files.map(({ path }) => path), "files"), ...files.filter(({ state, before }) => state === "renamed" && !before).map(({ path }) => `${path} was renamed, and its old name is missing`)],
  trace: ({ lines, steps }) => steps.filter(({ line }) => line > lines.length).map(({ line, text }) => `"${text.slice(0, 30)}" is in line ${line}, and there are ${lines.length}`),
  program: ({ text, steps }) => {
    const lines = text.split("\n").length;
    return [...twice(allSteps(steps).map(({ id }) => id), "steps"), ...allSteps(steps, true).filter(({ from, to }) => from > to || to > lines).map(({ name }) => `"${name}" lies outside of the ${lines} lines`)];
  },
  project: ({ dependencies }) => twice(dependencies.map(({ name }) => name), "packages"),
  records: ({ fields, records }) => {
    const small = (all: { name: string }[]): string[] => all.map(({ name }) => name.toLowerCase()); // a filter does not tell capital letters apart
    const faults = [...twice(small(fields), "fields"), ...fields.flatMap(({ name, type, fields: inside }) => (type === "objects") === Boolean(inside) ? twice(small(inside ?? []), `fields of ${name}`) : [`the field "${name}" ${inside ? "has fields of its own, and is not of the type objects" : "does not say which fields its entries have"}`])];
    if (faults.length) return faults; // without sound fields nothing can be said about the records
    const fitting = (type: string, value: unknown): boolean => value === null || (type === "number" ? typeof value === "number" : typeof value === "string");
    const known = new Map(fields.map((field) => [field.name, field]));
    records.forEach((record, at) => {
      for (const [name, value] of Object.entries(record)) {
        const field = known.get(name);
        const where = `records[${at}].${name}`;
        if (!field) faults.push(`${where} is not among the fields`);
        else if (field.type === "list") { if (!Array.isArray(value) || !value.every((one) => typeof one === "string")) faults.push(`${where} is not a list of texts`); }
        else if (field.type !== "objects") { if (!fitting(field.type, value)) faults.push(`${where} is ${named(value)}, not a ${field.type}`); }
        else if (!Array.isArray(value)) faults.push(`${where} is not a list of entries`);
        else value.forEach((entry, which) => {
          if (kind(entry) !== "object") { faults.push(`${where}[${which}] is not an entry with fields`); return; }
          for (const [key, one] of Object.entries(entry)) {
            const inner = field.fields!.find((other) => other.name === key);
            if (!inner) faults.push(`${where}[${which}].${key} is not among the fields`);
            else if (!fitting(inner.type, one)) faults.push(`${where}[${which}].${key} is ${named(one)}, not a ${inner.type}`);
          }
        });
      }
    });
    return faults;
  },
  solution: ({ deliverables, parts }) => {
    const newest = deliverables.filter((one) => one.newest).length;
    return [...twice(deliverables.map(({ version }) => version), "versions"), ...twice(parts.map(({ id }) => id), "parts"), ...(newest === 1 ? [] : [`${newest} versions are called the newest, and not one`])];
  },
  commits: ({ commits }) => {
    const rows = new Map(commits.map(({ id }, row) => [id, row]));
    return [...(rows.size < commits.length ? twice(commits.map(({ id }) => id), "commits") : []), ...commits.flatMap(({ id, parents }, row) => parents.filter((parent) => (rows.get(parent) ?? row + 1) <= row).map((parent) => `the commit ${named(id)} stands below its parent ${named(parent)}`))];
  },
  symbols: ({ symbols }) => {
    const parents = new Map(symbols.map(({ id, parent }) => [id, parent]));
    const inCircle = (id: string): boolean => { const seen = new Set<string>(); for (let at: string | undefined = id; at !== undefined; at = parents.get(at)) { if (seen.has(at)) return true; seen.add(at); } return false; };
    return [...(parents.size < symbols.length ? twice(symbols.map(({ id }) => id), "entries") : []), ...symbols.flatMap(({ id, parent, related = [] }) => [...[...(parent === undefined ? [] : [parent]), ...related].filter((other) => !parents.has(other)).map((other) => `${named(id)} names ${named(other)}, which does not exist`), ...(inCircle(id) ? [`${named(id)} belongs to itself`] : [])])];
  },
  files: ({ files }) => {
    const paths = new Set(files.map(({ path }) => path));
    const folders = new Set(files.flatMap(({ path }) => path.split("/").slice(0, -1).map((_, at, names) => names.slice(0, at + 1).join("/"))));
    return [...(paths.size < files.length ? twice(files.map(({ path }) => path), "files") : []), ...[...paths].filter((path) => folders.has(path)).map((path) => `${named(path)} is a file and a folder`)];
  },
  course: ({ units }) => {
    const walk = (all: Unit[]): Unit[] => all.flatMap((unit) => [unit, ...walk(unit.units ?? [])]);
    const [every, lessons] = [walk(units), walk(units).flatMap((unit) => unit.lessons ?? [])];
    return [...twice([...every, ...lessons].map(({ id }) => id), "units or lessons"), ...every.filter((unit) => !unit.units?.length && !unit.lessons?.length).map(({ title }) => `the unit "${title}" is empty`), ...lessons.flatMap(({ title, questions: asked }) => answerable(asked ?? []).map((fault) => `"${title}": ${fault}`))];
  },
};

/** Steps as one list; with "here", without those of another file that is shown in place, because their lines are not in this text. */
const allSteps = (steps: Step[], here = false): Step[] => steps.flatMap((step) => [step, ...(here && step.file ? [] : allSteps((step.parts ?? []).flatMap((part) => part.steps), here))]);

/** Gives the data back when it keeps the contract, and throws a ContractError otherwise. */
export function checked<Name extends ContractName>(name: Name, data: unknown): Contracts[Name] {
  let problems = problemsOf(data, schemas[name]);
  if (!problems.length) problems = sense[name](data as Contracts[Name]);
  if (problems.length) throw new ContractError(name, problems);
  return data as Contracts[Name];
}
