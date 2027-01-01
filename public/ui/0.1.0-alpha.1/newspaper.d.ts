import "./art.js";
import "./charts.js";
import "./records.js";
import "./artifacts.js";
import "./state.js";
export interface Picture {
    art?: string;
    seed?: string;
    src?: string;
    width?: number;
    height?: number;
    ratio?: string;
    alt: string;
    caption: string;
}
export type Block = string | {
    heading: string;
} | {
    quote: string;
} | {
    notice: {
        title: string;
        text: string;
    };
} | {
    items: {
        title?: string;
        text: string;
        by?: string;
    }[];
} | {
    chart: {
        element: string;
        src: string;
    };
};
export interface Article {
    id: string;
    /** The language of the text, such as "la" for filler. */
    lang: string;
    kicker: string;
    headline: string;
    deck?: string;
    author?: string;
    picture?: Picture;
    body: Block[];
}
export interface Issue {
    name: string;
    motto: string;
    edition: string;
    note: string;
    /** Where the article files are, seen from this file. */
    articles: string;
    front: {
        lead: string;
        side: string[];
        below: string[];
        paragraphs: number;
    };
    sections: {
        id: string;
        title: string;
        line: string;
        pages: Record<string, number>;
    }[];
    colophon: {
        title: string;
        text: string;
    };
}
export declare function startNewspaper({ issue: source }: {
    issue: string;
}): void;
