import "./status.js";
import "./console.js";
export interface WorkbenchExample {
    title: string;
    html: string;
    css: string;
}
export interface Problem {
    part: "html" | "css";
    line: number;
    severity: "error" | "warning";
    message: string;
}
/** What can be said about the code without running it: tags and braces that do not match, and what the brand does not allow. */
export declare function diagnose(html: string, css: string): Problem[];
export declare function startWorkbench({ examples }: {
    examples: WorkbenchExample[];
}): void;
