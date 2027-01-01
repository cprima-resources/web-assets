/**
 * Reads quiz questions in the text format GIFT into plain data.
 *
 * A learning platform imports the same file, so both have to understand it the
 * same way. What this reader does not support, or what a platform would read
 * differently from how it looks, is therefore an error with a line number. A
 * question is never dropped or changed silently.
 */
export interface ChoiceAnswer {
    text: string;
    right: boolean;
    feedback: string;
}
export interface TextAnswer {
    text: string;
    feedback: string;
}
interface Common {
    /** Empty when the file gives none. */
    title: string;
    text: string;
    /** The category in force at this place of the file, or empty. */
    category: string;
    /** Shown after every answer, right or wrong. */
    explanation: string;
    /** Line of the file where the question begins, counted from 1. */
    line: number;
}
/** One right answer among several. */
export interface ChoiceQuestion extends Common {
    kind: 'choice';
    answers: ChoiceAnswer[];
}
export interface TrueFalseQuestion extends Common {
    kind: 'true-false';
    right: boolean;
    feedbackRight: string;
    feedbackWrong: string;
}
/** Right from `min` to `max`, both included. */
export interface NumberQuestion extends Common {
    kind: 'number';
    min: number;
    max: number;
    feedback: string;
}
/** Every answer listed is right. `*` in an answer stands for any text, `\*` for the star itself. */
export interface TextQuestion extends Common {
    kind: 'text';
    answers: TextAnswer[];
}
export type Question = ChoiceQuestion | TrueFalseQuestion | NumberQuestion | TextQuestion;
export interface GiftError {
    line: number;
    message: string;
}
export interface GiftFile {
    schema: 'questions/1';
    questions: Question[];
    /** One entry for each question that could not be read. Show them: those questions are missing above. */
    errors: GiftError[];
}
export interface Verdict {
    right: boolean;
    feedback: string;
}
/** Reads a whole file. Never throws because of its content: what cannot be read is in `errors`. */
export declare function parseGift(source: string): GiftFile;
/**
 * Judges one answer: the position of the chosen answer for `choice`, true or
 * false for `true-false`, the typed text for `number` and `text`.
 */
export declare function judge(question: Question, given: number | boolean | string): Verdict;
export {};
