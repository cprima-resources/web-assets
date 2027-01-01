/**
 * A display-filter style language, generic over what it filters.
 *
 *     kind == Click              name ~ transaction
 *     line > 100 and name ~ init not kind == LogMessage
 *     state == unknown or version ~ 22.4
 *
 * The split that makes sharing possible: **the parser is generic and the
 * vocabulary is domain-specific**. A caller supplies a `FieldSpec` mapping field
 * names to values; everything else — tokenising, precedence, negation, numeric
 * comparison — lives here and is tested once.
 *
 * ── COLLECTION SEMANTICS ─────────────────────────────────────────────────────
 *
 * A field yields a LIST of values (a node has many properties, a page many
 * links). Positive and negative operators must quantify over that list
 * differently. Using `some` for both would be wrong:
 *
 *     vals.some(v => op === '==' ? v === x : v !== x)
 *
 * On a node with two expressions, `expr == "a"` and `expr != "a"` would then BOTH
 * be true — "some value equals a" and "some value differs from a" are not
 * opposites. And `note != "TODO"` would be FALSE for a node with no note,
 * because `[].some(...)` is false, so absent fields could never satisfy a
 * negative test.
 *
 * The rule here:
 *
 *     positive ops (== ~ > < >= <=)   EXISTENTIAL — at least one value matches
 *     negative ops (!= !~)            UNIVERSAL   — NO value matches
 *
 * so `!=` is the exact negation of `==`, and an empty list satisfies every
 * negative test vacuously, which is what "this node has no note equal to TODO"
 * should mean.
 */
/** Thrown for a filter that cannot be parsed. Message is shown to the user. */
export declare class FilterError extends Error {
}
export interface FieldSpec<T, C = undefined> {
    /**
     * Field name -> the values it yields for one item. Returning `[]` means the
     * item has no such field, which satisfies negative tests and fails positive
     * ones. Names may be written in any case; a filter finds them in any case,
     * so two names may not differ in case only.
     */
    readonly fields: Readonly<Record<string, (item: T, ctx: C) => string[]>>;
    /**
     * Array-of-object fields, addressable only through the bracket form
     * `name[sub op val && ...]`. Deliberately a separate namespace from
     * `fields`: flattening an object array into `fields`' `string[]` contract
     * would let unrelated properties of DIFFERENT array elements each satisfy
     * one half of a conjunction — the same defect the collection semantics
     * above exist to prevent, one level down. A bracket predicate correlates
     * every conjunct against the SAME element instead. See `compile`.
     */
    readonly predicateFields?: Readonly<Record<string, PredicateFieldSpec<T, C>>>;
    /** Fields compared numerically rather than as text. */
    readonly numeric?: ReadonlySet<string>;
    /** Haystack for a bare word with no field, e.g. `SAP`. */
    readonly anyText: (item: T, ctx: C) => string;
}
export interface PredicateFieldSpec<T, C = undefined> {
    /** Item -> one record per correlated object (e.g. one per annotation). */
    readonly get: (item: T, ctx: C) => ReadonlyArray<Readonly<Record<string, string>>>;
    /** Subfield names valid inside `[...]` for this field. */
    readonly subfields: ReadonlySet<string>;
    /** Subfields compared numerically rather than as text. */
    readonly numeric?: ReadonlySet<string>;
}
export type Predicate<T, C = undefined> = (item: T, ctx: C) => boolean;
interface Token {
    v: string;
    quoted?: boolean;
}
/**
 * Quoted strings stay intact; operators split even when unspaced.
 *
 * The bare-word class excludes operator characters, so `line>=100` tokenizes as
 * three tokens rather than one. Without that exclusion the greedy `[^\s()]+`
 * alternative swallows the operator and the whole expression becomes a single
 * bare word — a silent full-text search instead of the comparison the user
 * asked for.
 *
 * The cost is that an UNQUOTED value cannot contain `< > = ! ~`. Quote such
 * values; note there is no escape sequence, so a value containing double quotes
 * must be written in single quotes and vice versa.
 */
export declare function tokenize(text: string): Token[];
/**
 * Compile filter text into a predicate. Throws `FilterError` on bad input.
 *
 * Returns a closure rather than a syntax tree so it can be applied per item with
 * no re-interpretation, which is what makes filtering on every keystroke cheap.
 */
export declare function compile<T, C = undefined>(text: string, spec: FieldSpec<T, C>): Predicate<T, C>;
/**
 * Compile, or return null with the error message.
 *
 * A filter box is typed into character by character, so most intermediate states
 * are invalid; throwing on each keystroke would be noise. Callers show `error`
 * and keep the previous results.
 */
export declare function tryCompile<T, C = undefined>(text: string, spec: FieldSpec<T, C>): {
    pred: Predicate<T, C> | null;
    error: string;
};
export {};
