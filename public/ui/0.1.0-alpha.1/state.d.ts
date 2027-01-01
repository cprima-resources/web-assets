export declare class UiState extends HTMLElement {
    #private;
    static readonly observedAttributes: string[];
    connectedCallback(): void;
    attributeChangedCallback(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-state": UiState;
    }
}
