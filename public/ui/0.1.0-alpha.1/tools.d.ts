import { type Contracts, type ContractName, type Lesson, type Unit } from "./contracts.js";
import "./games.js";
import "./commits.js";
import "./symbols.js";
/** Loads a file and measures it by its contract. */
export declare function load<Name extends ContractName>(name: Name, src: string): Promise<Contracts[Name]>;
export declare function startApiReference({ src }: {
    src: string;
}): Promise<void>;
export interface Registry {
    title: string;
    src: string;
}
/** The same page for every registry: the choice in the toolbar changes the data and nothing else. */
export declare function startRegistry({ sources }: {
    sources: Registry[];
}): Promise<void>;
export declare function startRepository({ files, code, changes, history, entries }: {
    files: string;
    code: string;
    changes: string;
    history: string;
    entries: string;
}): Promise<void>;
export declare const lessonsOf: (units: Unit[], way?: Unit[]) => {
    lesson: Lesson;
    way: Unit[];
}[];
/** What is finished is kept in this browser only. */
export declare function startLearning({ src, keep }: {
    src: string;
    keep: string;
}): Promise<void>;
