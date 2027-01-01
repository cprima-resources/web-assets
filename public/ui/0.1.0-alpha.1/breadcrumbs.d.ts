export interface Crumb {
    title: string;
    href?: string;
}
export declare class UiBreadcrumbs extends HTMLElement {
    #private;
    get items(): Crumb[];
    set items(items: Crumb[]);
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-breadcrumbs": UiBreadcrumbs;
    }
}
