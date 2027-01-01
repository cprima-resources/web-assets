import "./shell.js";
import "./state.js";
import "./tree.js";
import "./search.js";
import "./toc.js";
import "./breadcrumbs.js";
import "./palette.js";
export interface Group {
    title: string;
    /** The file with the content of its pages. */
    file?: string;
    /** The titles of its pages. The address follows from the title: "Price tiers" stands at "#/price-tiers". */
    pages?: string[];
    /** Title: address, for pages outside this frame. */
    links?: Record<string, string>;
    /** Pages about the website itself: without "previous" and "next". */
    plain?: boolean;
    closed?: boolean;
    /** Groups with the same words here stand together under them, folded at the start. */
    under?: string;
}
/** "moved" leads from names that pages had before to their present ones. */
export interface Documentation {
    site: string;
    groups: Group[];
    attributes?: string;
    start?: string;
    moved?: Record<string, string>;
}
export declare function startDocumentation({ site, groups, attributes, start, moved }: Documentation): void;
declare global {
    interface Window {
        themes: {
            list: {
                id: string;
                label: string;
                scheme?: string;
            }[];
            choose(id: string): void;
            readonly shown: string;
        };
    }
}
