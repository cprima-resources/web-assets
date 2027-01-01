export declare const escape: (text: string) => string;
export declare const slug: (text: string) => string;
export declare const words: (query: string) => string[];
/** True when every word of the query occurs in the text. */
export declare const fits: (text: string, query: string) => boolean;
export declare function element<K extends keyof HTMLElementTagNameMap>(name: K, attributes?: Record<string, string>, ...content: (Node | string)[]): HTMLElementTagNameMap[K];
/** An icon of the icon font; it has no meaning of its own for screen readers. */
export declare const icon: (name: string) => HTMLElement;
export declare function define(name: string, type: CustomElementConstructor): void;
export declare const region: (name: string, root?: ParentNode) => HTMLElement | null;
