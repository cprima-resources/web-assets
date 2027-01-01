type Period = "month" | "year";
export declare class UiPrices extends HTMLElement {
    #private;
    connectedCallback(): void;
    get period(): Period;
    set period(period: Period);
}
export declare class UiCompare extends HTMLElement {
    connectedCallback(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-prices": UiPrices;
        "ui-compare": UiCompare;
    }
}
export {};
