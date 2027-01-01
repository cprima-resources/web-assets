export declare class UiToc extends HTMLElement {
    #private;
    /** How the address of a section is written; a page with addresses of its own sets this. */
    link: (id: string) => string;
    connectedCallback(): void;
    disconnectedCallback(): void;
    refresh(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-toc": UiToc;
    }
}
