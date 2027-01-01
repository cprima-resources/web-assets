export declare class UiParts extends HTMLElement {
    #private;
    connectedCallback(): void;
    choose(which: number): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-parts": UiParts;
    }
}
