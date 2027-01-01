import { type Footer } from "./footer-data.js";
export interface Build {
    version: string;
    commit: string;
    buildTime: string;
}
export declare class SiteFooter extends HTMLElement {
    #private;
    /** Resolves when everything that can be read has been read. */
    ready: Promise<void>;
    /** The merged footer; nothing while it is not read. */
    get footer(): Footer | undefined;
    get variant(): string;
    /** What is declared wrongly or not at all; a check of the website reports it. Visitors see nothing of it. */
    get problems(): string[];
    connectedCallback(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "site-footer": SiteFooter;
    }
}
