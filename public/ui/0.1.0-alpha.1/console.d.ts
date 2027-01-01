export type Kind = "output" | "info" | "warning" | "error";
export declare class UiConsole extends HTMLElement {
    #private;
    connectedCallback(): void;
    write(kind: Kind, text: string): void;
    clear(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-console": UiConsole;
    }
}
