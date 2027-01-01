import { type Catalog, type Comparison, type History } from "./contracts.js";
/** An answer that is not what the source is known to send. */
export declare class AdapterError extends Error {
    constructor(source: string, what: string);
}
/** Whether a version is a preview: 2.0.0-beta.1, 2.0.0rc1, 2.0.0.dev3. */
export declare const isPreview: (version: string) => boolean;
/** Compares two versions: negative when the first is older. A preview comes before its release. */
export declare function compareVersions(a: string, b: string): number;
/** NuGet: registration pages, one per package, each with items of catalogEntry; downloads are not part of them. */
export declare function fromNuGet(answers: unknown, title?: string, downloads?: Record<string, number>): Catalog;
/** npm: the document of a package, with "versions", "time" and "dist-tags". */
export declare function fromNpm(answers: unknown, title?: string, downloads?: Record<string, number>): Catalog;
/** PyPI: the JSON of a project, with "info" and "releases". Only the newest release says what it needs. */
export declare function fromPyPI(answers: unknown, title?: string, downloads?: Record<string, number>): Catalog;
/** GitHub issues, or pull requests, as a timeline with the newest first. */
export declare function fromIssues(answer: unknown, title?: string): History;
/** The text of "git diff" as a comparison. Files that are not text have no lines. */
export declare function fromDiff(diff: string, title?: string, before?: string, after?: string): Comparison;
