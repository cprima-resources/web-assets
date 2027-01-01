export interface Deck {
    initialize(): Promise<void>;
    configure(options: object): void;
    layout(): void;
    next(): void;
    isReady(): boolean;
    on(event: string, call: () => void): void;
    getTotalSlides(): number;
    getIndices(): {
        h: number;
        v: number;
    };
}
/** "root" is the element with the class "reveal". With the option "embedded" the deck is one part of a page. */
export declare function startSlides(options?: {
    embedded?: boolean;
    [name: string]: unknown;
}, root?: Element): Promise<Deck>;
