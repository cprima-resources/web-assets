import { type GiftFile, parseGift } from "../../packages/gift/0.1.0-alpha.1/index.js";
import { type Schema } from "./contracts.js";
export { type GiftFile, parseGift };
/** questions/1: what the reader gives, for programs that do not use it. */
export declare const questionsSchema: Schema;
/** Data that is no questions/1 is refused with a sentence that names the place. */
export declare function readable(data: unknown): asserts data is GiftFile;
/** The questions as forms, and the count of right answers below them. */
export declare function practice({ questions, errors }: GiftFile, id: string): HTMLElement;
