import "./tree.js";
import "./toc.js";
import "./breadcrumbs.js";
import "./status.js";
import "./console.js";
import "./state.js";
import "./code.js";
export interface ExplorerRecord {
    id: string;
    title: string;
    summary: string;
    category: string;
    /** Shown in the inspector, and used by the filters. */
    properties: Record<string, string | string[]>;
    sections: {
        title: string;
        text: string;
        code?: string;
    }[];
}
export interface Explorer {
    /** One and many of them, for instance ["rule", "rules"]. */
    noun: [string, string];
    records: () => Promise<ExplorerRecord[]>;
    /** The properties to filter by: key and title. */
    filters: Record<string, string>;
    /** Instead of the usual look: what stands for a record in the list, and the record itself. */
    card?: (record: ExplorerRecord) => Node;
    article?: (record: ExplorerRecord) => HTMLElement;
}
export declare function startExplorer({ noun, records: load, filters: wanted, card, article: whole }: Explorer): void;
