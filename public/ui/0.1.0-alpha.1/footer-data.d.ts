export type Variant = "technical" | "extended" | "minimal" | "attribution";
/** A link without an address is "not set yet". "repositoryPath" makes the address from the one of the public repository. */
export interface FooterLink {
    label: string;
    href?: string;
    repositoryPath?: string;
}
export interface FooterGroup {
    label: string;
    links: Record<string, FooterLink>;
    order?: string[];
}
export interface Footer {
    schemaVersion: 1;
    variant: Variant;
    /** Layouts that end in another way than "variant" says. */
    variants: Record<string, Variant>;
    identity: {
        name: string;
        url: string;
        years: string;
    };
    repository?: {
        visibility: "public" | "private";
        url?: string;
    };
    license?: {
        name: string;
        href: string;
    };
    note?: string;
    groups: Record<string, FooterGroup>;
    order?: string[];
    /** Links that must not disappear without a reason, as "group.link". Only the default file can say so. */
    required: string[];
    /** Why a required link was removed. */
    reasons: Record<string, string>;
}
type Change<Value> = Value extends string | number ? Value : Value extends unknown[] ? Value : {
    [Key in keyof Value]?: Change<Value[Key]> | null;
};
export type FooterChange = Change<Omit<Footer, "required">>;
export interface Merged {
    footer: Footer;
    problems: string[];
}
/** An address that may be linked: complete, https, without a user name. Otherwise undefined. */
export declare function safeAddress(value: unknown): string | undefined;
/** Puts changes onto a footer, one after the other. Changes nothing that it was given. */
export declare function mergeFooter(before: Footer, ...changes: {
    from: string;
    data: unknown;
}[]): Merged;
/** Reads the default file. Throws when it is not a complete footer; a part that cannot be used is left out and reported. */
export declare function readFooter(data: unknown): Merged;
/** What a website has still to declare, and what has to be set before it is published. */
export declare function footerGaps(footer: Footer): {
    declare: string[];
    open: string[];
};
/** The variant of a page: what the page says, else what its layout says, else the usual one. */
export declare const variantOf: (footer: Footer, layout: string | undefined, page?: unknown) => Variant;
/** The footer as HTML. A minimal one has no groups but "information", an attribution has none. */
export declare function footerHtml(footer: Footer, variant: Variant, { version, level }?: {
    version?: string;
    level?: number;
}): string;
export {};
