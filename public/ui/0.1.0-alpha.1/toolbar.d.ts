export declare class UiToolbar extends HTMLElement {
    #private;
    connectedCallback(): void;
    disconnectedCallback(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-toolbar": UiToolbar;
    }
    interface HTMLElement {
        onfocusin: ((event: FocusEvent) => void) | null;
    }
}
