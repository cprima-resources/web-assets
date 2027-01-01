export interface TreeItem {
    title: string;
    href?: string;
    /** Further words the filter looks at. */
    words?: string;
    /** Shown behind the title, for instance how many things are inside. */
    count?: number;
    items?: TreeItem[];
    /** Not written yet: shown in the quiet colour, without a link. */
    soon?: boolean;
    /** Folded at the start. */
    closed?: boolean;
}
export declare class UiTree extends HTMLElement {
    #private;
    get items(): TreeItem[];
    set items(items: TreeItem[]);
    get current(): string;
    set current(href: string);
    /** Shows only the entries that fit. An entry also fits by the title of its group. */
    filter(query: string): {
        found: number;
        total: number;
    };
    /** The first entry on screen; the search opens it on Enter. */
    first(): HTMLAnchorElement | undefined;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-tree": UiTree;
    }
}
