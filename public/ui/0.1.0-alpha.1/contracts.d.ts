export interface Term {
    id: string;
    term: string;
    definition: string;
    category?: string;
    also?: string[];
    related?: string[];
    source?: string;
}
export interface Dictionary {
    contract: "dictionary/1";
    title: string;
    terms: Term[];
}
/** Where a quotation stands: who, what, when, and the day it was read there. "published" is null when the source has no date. */
export interface Quoted {
    author: string;
    title: string;
    section?: string;
    page?: string;
    published: string | null;
    updated?: string;
    href: string;
    looked: string;
    license: string;
}
type Said = {
    kind: "quotation";
    text: string;
    source: Quoted;
} | {
    kind: "own wording";
    text: string;
};
export type ComparedSide = Said & {
    label: string;
};
/** "distinct" names what the term is often confused with. "focus" is the place of the picture that stays visible, in percent. */
export type Definition = ((Said & {
    kind: "quotation";
    second?: {
        text: string;
        source: Quoted;
    };
}) | (Said & {
    kind: "own wording";
})) & {
    id: string;
    term: string;
    long?: string;
    distinct?: {
        term: string;
        text: string;
    };
    example?: string;
    note?: string;
    image?: {
        src: string;
        alt: string;
        credit: string;
        license: string;
        place: "half" | "background";
        focus?: {
            x: number;
            y: number;
        };
    };
};
export interface Definitions {
    contract: "definitions/1";
    title: string;
    terms: Definition[];
    comparisons?: {
        id: string;
        title: string;
        sides: ComparedSide[];
        text?: string;
        note?: string;
    }[];
}
export interface Dependency {
    name: string;
    range: string;
    group?: string;
}
export interface Release {
    version: string;
    date: string | null;
    state?: "current" | "preview" | "deprecated" | "withdrawn";
    note?: string;
    dependencies: Dependency[];
}
export interface Package {
    id: string;
    name: string;
    summary: string;
    license: string | null;
    authors: string[];
    tags: string[];
    downloads: number | null;
    home?: string;
    releases: Release[];
}
export interface Catalog {
    contract: "catalog/1";
    title: string;
    source: string;
    packages: Package[];
}
export interface GraphNode {
    id: string;
    label: string;
    kind?: string;
    note?: string;
}
export interface GraphEdge {
    from: string;
    to: string;
    label?: string;
}
export interface Graph {
    contract: "graph/1";
    title: string;
    nodes: GraphNode[];
    edges: GraphEdge[];
}
export interface Happening {
    id: string;
    date: string;
    title: string;
    kind?: string;
    state?: string;
    who?: string;
    text?: string;
    labels?: string[];
}
export interface History {
    contract: "timeline/1";
    title: string;
    summary: string;
    source?: string;
    events: Happening[];
}
export interface Question {
    id: string;
    kind: "choice" | "several" | "text";
    question: string;
    answers?: string[];
    right?: number[];
    why?: string;
    points: number;
}
export interface Assessment {
    contract: "assessment/1";
    title: string;
    summary: string;
    source?: string;
    pass: number;
    questions: Question[];
}
export interface CodeNode {
    id: string;
    label: string;
    kind: string;
    from: number;
    to: number;
    children?: CodeNode[];
}
export interface Finding {
    line: number;
    severity: "error" | "warning" | "note";
    code: string;
    message: string;
}
export interface CodeFile {
    path: string;
    language: string;
    text: string;
    tree: CodeNode[];
    findings: Finding[];
}
export interface Code {
    contract: "code/1";
    title: string;
    files: CodeFile[];
}
export interface Hunk {
    oldStart: number;
    newStart: number;
    heading?: string;
    lines: string[];
}
export interface ChangedFile {
    path: string;
    before?: string;
    state: "added" | "changed" | "removed" | "renamed";
    hunks: Hunk[];
}
export interface Comparison {
    contract: "comparison/1";
    title: string;
    before: string;
    after: string;
    files: ChangedFile[];
}
export interface TraceStep {
    line: number;
    text: string;
    values: Record<string, string | number | null>;
}
export interface Trace {
    contract: "trace/1";
    title: string;
    summary: string;
    lines: string[];
    steps: TraceStep[];
}
/** "head" is the commit that is checked out. Without "files" it is not known what was changed; null says that a file is no text. */
export interface Commit {
    id: string;
    parents: string[];
    message: string;
    author: string;
    date: string;
    refs?: {
        name: string;
        kind: "branch" | "tag" | "head";
    }[];
    files?: {
        path: string;
        added: number | null;
        removed: number | null;
    }[];
}
export interface Commits {
    contract: "commits/1";
    title: string;
    commits: Commit[];
}
export interface SolutionPicture {
    src: string;
    alt: string;
    width: number;
    height: number;
}
export interface SolutionValue {
    name: string;
    type: string;
    text: string;
    standard?: string;
}
/** An example that can be downloaded: its files, what is inside, and where it was tried. */
export interface Solution {
    contract: "solution/1";
    title: string;
    summary: string;
    day: string;
    license: string;
    tools: {
        name: string;
        versions: string[];
    }[];
    included: {
        name: string;
        count: number;
    }[];
    pictures: SolutionPicture[];
    deliverables: {
        version: string;
        day: string;
        note: string;
        newest: boolean;
        files: {
            name: string;
            href: string;
            size: number;
            sha256: string;
        }[];
    }[];
    parts: {
        id: string;
        title: string;
        text: string;
        pictures: SolutionPicture[];
        inputs: SolutionValue[];
        outputs: SolutionValue[];
    }[];
    reading: {
        title: string;
        href: string;
        text: string;
    }[];
    observations: {
        id: string;
        day: string;
        environment: string;
        result: "passed" | "failed" | "error";
        context: string;
        findings: {
            severity: "low" | "medium" | "high";
            message: string;
        }[];
    }[];
    use: string[];
}
/** One step of a program. "parts" are what belongs to it, in order; a part without a name needs none. "file" is another file that the step opens. */
export interface Step {
    id: string;
    name: string;
    kind: string;
    from: number;
    to: number;
    note?: string;
    file?: string;
    state?: "missing" | "circle" | "unknown" | "limit";
    values?: {
        name: string;
        value: string;
        direction?: "in" | "out" | "both";
    }[];
    parts?: {
        name?: string;
        steps: Step[];
    }[];
}
export interface Program {
    contract: "program/1";
    title: string;
    path: string;
    language: string;
    text: string;
    steps: Step[];
}
export interface Call {
    path: string;
    state?: "missing" | "circle" | "unknown" | "limit";
    calls?: Call[];
}
export interface Project {
    contract: "project/1";
    title: string;
    version: string;
    summary: string;
    facts: {
        name: string;
        value: string;
    }[];
    dependencies: Dependency[];
    tests?: string[];
    calls: Call[];
    findings?: (Finding & {
        path: string;
    })[];
}
/** Records of any kind with the description of their fields; "objects" is a list of entries that have fields themselves. */
export interface RecordField {
    name: string;
    label: string;
    type: "text" | "number" | "list" | "objects";
    fields?: {
        name: string;
        label: string;
        type: "text" | "number";
    }[];
}
export type DataRecord = Record<string, string | number | null | string[] | Record<string, string | number | null>[]>;
export interface Records {
    contract: "records/1";
    title: string;
    fields: RecordField[];
    examples?: {
        filter: string;
        text: string;
    }[];
    records: DataRecord[];
}
/** One entry of an API. "parent" is the id of the entry it belongs to; a type may be the id of another entry. */
export interface ApiSymbol {
    id: string;
    name: string;
    kind: string;
    parent?: string;
    signature?: string;
    summary: string;
    text?: string[];
    deprecated?: string;
    since?: string;
    source?: string;
    example?: string;
    parameters?: {
        name: string;
        type: string;
        text: string;
        standard?: string;
    }[];
    returns?: {
        type: string;
        text: string;
    };
    throws?: {
        type: string;
        text: string;
    }[];
    related?: string[];
}
export interface Symbols {
    contract: "symbols/1";
    title: string;
    version: string;
    summary: string;
    symbols: ApiSymbol[];
}
/** The files of a project in one state, each with its last change; the folders follow from the paths. */
export interface FileEntry {
    path: string;
    size: number;
    changed: string;
    by?: string;
    note?: string;
    language?: string;
    text?: string;
}
export interface Files {
    contract: "files/1";
    title: string;
    summary: string;
    files: FileEntry[];
}
/** A course: units in any depth, and the lessons in them. */
export interface Lesson {
    id: string;
    title: string;
    minutes: number;
    text: string[];
    code?: string;
    questions?: Question[];
}
export interface Unit {
    id: string;
    title: string;
    summary?: string;
    units?: Unit[];
    lessons?: Lesson[];
}
export interface Course {
    contract: "course/1";
    title: string;
    summary: string;
    units: Unit[];
}
export interface Contracts {
    dictionary: Dictionary;
    definitions: Definitions;
    catalog: Catalog;
    graph: Graph;
    timeline: History;
    assessment: Assessment;
    code: Code;
    comparison: Comparison;
    trace: Trace;
    program: Program;
    project: Project;
    records: Records;
    symbols: Symbols;
    files: Files;
    course: Course;
    commits: Commits;
    solution: Solution;
}
export type ContractName = keyof Contracts;
export interface Schema {
    $schema?: string;
    $id?: string;
    title?: string;
    description?: string;
    $defs?: Record<string, Schema>;
    $ref?: string;
    type?: string | string[];
    const?: unknown;
    enum?: unknown[];
    pattern?: string;
    minLength?: number;
    maxLength?: number;
    minimum?: number;
    maximum?: number;
    minItems?: number;
    maxItems?: number;
    items?: Schema;
    properties?: Record<string, Schema>;
    required?: string[];
    additionalProperties?: boolean | Schema;
    oneOf?: Schema[];
}
export declare const schemas: Record<ContractName, Schema>;
/** Data that breaks its contract. The message names the place: packages[3].releases[0].version. */
export declare class ContractError extends Error {
    readonly contract: string;
    readonly problems: string[];
    constructor(contract: string, problems: string[]);
}
/** The problems of a value, measured by the part of JSON Schema that the contracts use. */
export declare function problemsOf(value: unknown, schema: Schema, root?: Schema, at?: string): string[];
/** Gives the data back when it keeps the contract, and throws a ContractError otherwise. */
export declare function checked<Name extends ContractName>(name: Name, data: unknown): Contracts[Name];
export {};
