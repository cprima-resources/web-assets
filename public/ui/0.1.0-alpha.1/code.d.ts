/** Removes empty lines around the code, and the indentation all lines have in common. */
export declare function unindent(code: string): string;
export declare const colour: (code: string) => string;
export declare class UiCode extends HTMLElement {
    #private;
    connectedCallback(): void;
    get code(): string;
    /** Kept as it is given, so that a copy of a file is the file; only the text between the tags loses its indentation. */
    set code(code: string);
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-code": UiCode;
    }
}
