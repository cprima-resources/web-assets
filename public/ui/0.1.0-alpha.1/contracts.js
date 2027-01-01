// The data contracts: what data has to look like before anything is drawn from it.
//   source (a website, a file) -> adapter (adapters.js) -> contract (this file) -> renderer (views.js) -> page, slide, document
// Each contract is a JSON Schema. The build writes them as files to contracts/, so that other programs can use them, too.
// This file knows no page and no website; it runs in a browser as well as in Node.
const words = { type: "string", minLength: 1, maxLength: 4000 };
const some = { type: "string", maxLength: 4000 };
const count = { type: "integer", minimum: 0 };
const day = { type: "string", pattern: "^\\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\\d|3[01])(T\\d{2}:\\d{2}(:\\d{2})?Z)?)?)?$", description: "2027, 2027-01, 2027-01-31 or 2027-01-31T10:00Z" };
const list = (items, minItems = 0, maxItems = 5000) => ({ type: "array", items, minItems, maxItems });
/** An object; a question mark after a name says that it may be missing. Nothing else may be in it. */
const object = (fields) => ({
    type: "object", additionalProperties: false, required: Object.keys(fields).filter((name) => !name.endsWith("?")),
    properties: Object.fromEntries(Object.entries(fields).map(([name, schema]) => [name.replace("?", ""), schema])),
});
const contract = (name, description, fields, $defs) => ({
    $schema: "https://json-schema.org/draft/2020-12/schema", title: name, description, ...object({ contract: { const: `${name}/1` }, title: words, ...fields }), ...($defs ? { $defs } : {}),
});
/** An address on the web, or a way inside the website; never a script. */
const way = { type: "string", pattern: "^(https?://|(?![a-zA-Z][a-zA-Z0-9+.-]*:))[^\\s]+$", description: "https://..., or a way inside the website" };
const shownPicture = object({ src: way, alt: words, width: { type: "integer", minimum: 1 }, height: { type: "integer", minimum: 1 } });
const shownValue = object({ name: words, type: words, text: some, "standard?": some });
const fieldName = { type: "string", pattern: "^(?!(and|or|not)$)[A-Za-z][\\w.-]*$", description: "a letter, then letters, digits, _ . or -" };
const unfinished = { enum: ["missing", "circle", "unknown", "limit"] };
const dependency = object({ name: words, range: some, "group?": words });
const quoted = object({
    author: words, title: words, "section?": words, "page?": words, published: { type: ["string", "null"], pattern: day.pattern }, "updated?": day,
    href: { type: "string", pattern: "^https://[^\\s]+$", description: "https://..." }, looked: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "the day it was read, 2027-01-31" }, license: words,
});
const percent = { type: "number", minimum: 0, maximum: 100 };
/** A quotation needs its source; own words have none, and say so. */
const saidWith = (fields, quotedOnly = {}) => ({ oneOf: [
        object({ kind: { const: "quotation" }, text: words, source: quoted, ...fields, ...quotedOnly }), object({ kind: { const: "own wording" }, text: words, ...fields }),
    ] });
const questions = list(object({ id: words, kind: { enum: ["choice", "several", "text"] }, question: words, "answers?": list(words, 2, 10), "right?": list(count, 1, 10), "why?": words, points: { type: "integer", minimum: 1 } }), 1);
export const schemas = {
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
            releases: list(object({ version: words, date: { type: ["string", "null"], pattern: day.pattern }, "state?": { enum: ["current", "preview", "deprecated", "withdrawn"] }, "note?": words, dependencies: list(dependency) }), 1),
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
    contract;
    problems;
    constructor(contract, problems) {
        super(`The data does not keep the contract "${contract}": ${problems.slice(0, 3).join("; ")}${problems.length > 3 ? `; and ${problems.length - 3} more` : ""}`);
        this.contract = contract;
        this.problems = problems;
    }
}
const kind = (value) => value === null ? "null" : Array.isArray(value) ? "array" : Number.isInteger(value) ? "integer" : typeof value;
const named = (value) => { const text = JSON.stringify(value) ?? "nothing"; return text.length > 40 ? `${text.slice(0, 40)}…` : text; };
/** The problems of a value, measured by the part of JSON Schema that the contracts use. */
export function problemsOf(value, schema, root = schema, at = "") {
    const where = at || "the data";
    if (schema.$ref)
        return problemsOf(value, root.$defs[schema.$ref.split("/").at(-1)], root, at);
    if (schema.oneOf) { // told apart by their "kind"
        const wanted = value?.kind;
        const one = schema.oneOf.find(({ properties }) => properties?.kind?.const === wanted);
        return one ? problemsOf(value, one, root, at) : [`${where} has the kind ${named(wanted)}, and not one of ${schema.oneOf.map(({ properties }) => named(properties?.kind?.const)).join(", ")}`];
    }
    if ("const" in schema)
        return value === schema.const ? [] : [`${where} is ${named(value)}, not ${named(schema.const)}`];
    if (schema.enum)
        return schema.enum.includes(value) ? [] : [`${where} is ${named(value)}, and none of ${schema.enum.join(", ")}`];
    const is = kind(value);
    const types = [schema.type ?? []].flat();
    if (types.length && !types.includes(is) && !(is === "integer" && types.includes("number")))
        return [value === undefined ? `${where} is missing` : `${where} is ${is === "null" ? "null" : `${/^[aio]/.test(is) ? "an" : "a"} ${is}`}, not ${types.join(" or ")}`];
    if (typeof value === "string") {
        if (value.length < (schema.minLength ?? 0) || (schema.minLength && !value.trim()))
            return [`${where} is empty`];
        if (value.length > (schema.maxLength ?? Infinity))
            return [`${where} has ${value.length} characters; ${schema.maxLength} are the most`];
        if (schema.pattern && !new RegExp(schema.pattern, "u").test(value))
            return [`${where} is ${named(value)}, which does not have the right form${schema.description ? ` (${schema.description})` : ""}`];
    }
    if (typeof value === "number" && (value < (schema.minimum ?? -Infinity) || value > (schema.maximum ?? Infinity)))
        return [`${where} is ${value}, which is outside the limits`];
    if (Array.isArray(value)) {
        if (value.length < (schema.minItems ?? 0))
            return [`${where} has ${value.length || "no"} entries; at least ${schema.minItems} ${schema.minItems === 1 ? "is" : "are"} needed`];
        if (value.length > (schema.maxItems ?? Infinity))
            return [`${where} has ${value.length} entries; ${schema.maxItems} are the most`];
        return schema.items ? value.flatMap((one, index) => problemsOf(one, schema.items, root, `${at}[${index}]`)) : [];
    }
    if (is !== "object")
        return [];
    const found = [];
    const inside = value;
    const path = (name) => at ? `${at}.${name}` : name;
    for (const name of schema.required ?? [])
        if (!Object.hasOwn(inside, name))
            found.push(`${path(name)} is missing`);
    for (const [name, one] of Object.entries(inside)) {
        const known = schema.properties && Object.hasOwn(schema.properties, name) ? schema.properties[name] : undefined;
        if (known)
            found.push(...problemsOf(one, known, root, path(name)));
        else if (schema.additionalProperties === false)
            found.push(`${path(name)} is not part of the contract`);
        else if (typeof schema.additionalProperties === "object")
            found.push(...problemsOf(one, schema.additionalProperties, root, path(name)));
    }
    return found;
}
const twice = (ids, what) => [...new Set(ids.filter((id, at) => ids.indexOf(id) !== at))].map((id) => `two ${what} are called ${named(id)}`);
const answerable = (questions) => [...twice(questions.map(({ id }) => id), "questions"), ...questions.flatMap(({ id, kind: type, answers, right }) => {
        if (type === "text")
            return answers || right ? [`question ${named(id)} is answered in words and cannot have answers to choose from`] : [];
        if (!answers || !right)
            return [`question ${named(id)} needs answers, and which of them are right`];
        return [...right.filter((at) => at >= answers.length).map((at) => `question ${named(id)}: there is no answer ${at}`), ...(type === "choice" && right.length !== 1 ? [`question ${named(id)} has ${right.length} right answers and not one`] : [])];
    })];
/** What a schema cannot say: references that lead nowhere, ids that stand there twice, lines that do not exist. */
const sense = {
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
            const walk = (nodes) => nodes.flatMap((node) => [node, ...walk(node.children ?? [])]);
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
        const small = (all) => all.map(({ name }) => name.toLowerCase()); // a filter does not tell capital letters apart
        const faults = [...twice(small(fields), "fields"), ...fields.flatMap(({ name, type, fields: inside }) => (type === "objects") === Boolean(inside) ? twice(small(inside ?? []), `fields of ${name}`) : [`the field "${name}" ${inside ? "has fields of its own, and is not of the type objects" : "does not say which fields its entries have"}`])];
        if (faults.length)
            return faults; // without sound fields nothing can be said about the records
        const fitting = (type, value) => value === null || (type === "number" ? typeof value === "number" : typeof value === "string");
        const known = new Map(fields.map((field) => [field.name, field]));
        records.forEach((record, at) => {
            for (const [name, value] of Object.entries(record)) {
                const field = known.get(name);
                const where = `records[${at}].${name}`;
                if (!field)
                    faults.push(`${where} is not among the fields`);
                else if (field.type === "list") {
                    if (!Array.isArray(value) || !value.every((one) => typeof one === "string"))
                        faults.push(`${where} is not a list of texts`);
                }
                else if (field.type !== "objects") {
                    if (!fitting(field.type, value))
                        faults.push(`${where} is ${named(value)}, not a ${field.type}`);
                }
                else if (!Array.isArray(value))
                    faults.push(`${where} is not a list of entries`);
                else
                    value.forEach((entry, which) => {
                        if (kind(entry) !== "object") {
                            faults.push(`${where}[${which}] is not an entry with fields`);
                            return;
                        }
                        for (const [key, one] of Object.entries(entry)) {
                            const inner = field.fields.find((other) => other.name === key);
                            if (!inner)
                                faults.push(`${where}[${which}].${key} is not among the fields`);
                            else if (!fitting(inner.type, one))
                                faults.push(`${where}[${which}].${key} is ${named(one)}, not a ${inner.type}`);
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
        const inCircle = (id) => { const seen = new Set(); for (let at = id; at !== undefined; at = parents.get(at)) {
            if (seen.has(at))
                return true;
            seen.add(at);
        } return false; };
        return [...(parents.size < symbols.length ? twice(symbols.map(({ id }) => id), "entries") : []), ...symbols.flatMap(({ id, parent, related = [] }) => [...[...(parent === undefined ? [] : [parent]), ...related].filter((other) => !parents.has(other)).map((other) => `${named(id)} names ${named(other)}, which does not exist`), ...(inCircle(id) ? [`${named(id)} belongs to itself`] : [])])];
    },
    files: ({ files }) => {
        const paths = new Set(files.map(({ path }) => path));
        const folders = new Set(files.flatMap(({ path }) => path.split("/").slice(0, -1).map((_, at, names) => names.slice(0, at + 1).join("/"))));
        return [...(paths.size < files.length ? twice(files.map(({ path }) => path), "files") : []), ...[...paths].filter((path) => folders.has(path)).map((path) => `${named(path)} is a file and a folder`)];
    },
    course: ({ units }) => {
        const walk = (all) => all.flatMap((unit) => [unit, ...walk(unit.units ?? [])]);
        const [every, lessons] = [walk(units), walk(units).flatMap((unit) => unit.lessons ?? [])];
        return [...twice([...every, ...lessons].map(({ id }) => id), "units or lessons"), ...every.filter((unit) => !unit.units?.length && !unit.lessons?.length).map(({ title }) => `the unit "${title}" is empty`), ...lessons.flatMap(({ title, questions: asked }) => answerable(asked ?? []).map((fault) => `"${title}": ${fault}`))];
    },
};
/** Steps as one list; with "here", without those of another file that is shown in place, because their lines are not in this text. */
const allSteps = (steps, here = false) => steps.flatMap((step) => [step, ...(here && step.file ? [] : allSteps((step.parts ?? []).flatMap((part) => part.steps), here))]);
/** Gives the data back when it keeps the contract, and throws a ContractError otherwise. */
export function checked(name, data) {
    let problems = problemsOf(data, schemas[name]);
    if (!problems.length)
        problems = sense[name](data);
    if (problems.length)
        throw new ContractError(name, problems);
    return data;
}
