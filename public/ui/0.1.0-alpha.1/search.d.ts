export declare class UiSearch extends HTMLElement {
    #private;
    connectedCallback(): void;
    get query(): string;
    set query(text: string);
    /** The line below the field, for a page that searches by itself. */
    say(text: string): void;
    focus(): void;
}
export interface Facet {
    key: string;
    title: string;
    values: {
        value: string;
        title: string;
        count: number;
    }[];
}
export type Chosen = Record<string, string[]>;
export declare class UiFilters extends HTMLElement {
    #private;
    get facets(): Facet[];
    set facets(facets: Facet[]);
    get chosen(): Chosen;
    clear(): void;
}
/** Every word must occur, and of every group with ticks one of the ticked values must be there. */
export declare function matches(text: string, values: Record<string, string | string[]>, query: string, chosen: Chosen): boolean;
declare global {
    interface HTMLElementTagNameMap {
        "ui-search": UiSearch;
        "ui-filters": UiFilters;
    }
}
