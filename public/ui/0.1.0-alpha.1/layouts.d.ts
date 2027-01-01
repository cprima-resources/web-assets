export interface Layout {
    id: string;
    title: string;
    purpose: string;
    kind: string;
    regions: string[];
    /** How the page ends: with one of the footers, a status bar, or nothing. */
    end: "footer-technical" | "footer-extended" | "footer-minimal" | "footer-attribution" | "status-bar" | "none";
    /** Widths the visitor can choose. One alone means that the layout has a width of its own. */
    widths: string[];
    status: "implemented" | "planned";
}
export declare const layouts: Promise<{
    regions: string[];
    layouts: Layout[];
}>;
/** What is wrong with the layout of this page; an empty list when nothing is. */
export declare function checkLayout(page?: Document): Promise<string[]>;
