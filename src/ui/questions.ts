// Questions for practice, written once as a text file (GIFT) that a learning platform can import as well. The reader is the
// package @cpmf/gift, served unchanged below packages/gift/. <ui-quiz src="questions.gift"> shows them; this file makes the form.
// Every question is checked alone and can be tried again. Nothing is kept or sent. The right answers are part of the data,
// so this is for practice and not for exams. Texts from the file are only ever shown as text.
import { type GiftFile, type Question as GiftQuestion, judge, parseGift } from "@cpmf/gift";
import { type Schema, problemsOf } from "./contracts.js";
import { DataError, must } from "./charts.js";
import { element } from "./util.js";

export { type GiftFile, parseGift };

const any: Schema = { type: "string" };
const full: Schema = { type: "string", minLength: 1 };
const line: Schema = { type: "integer", minimum: 1 };
const object = (properties: Record<string, Schema>): Schema => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
/** Written so that a new kind of question in the package, or a field with another name, is an error when this is compiled. */
type Fields<Kind extends GiftQuestion["kind"]> = Record<Exclude<keyof Extract<GiftQuestion, { kind: Kind }>, "kind">, Schema>;
const common = { title: any, text: full, category: any, explanation: any, line };
const kinds: { [Kind in GiftQuestion["kind"]]: Fields<Kind> } = {
  "choice": { ...common, answers: { type: "array", minItems: 2, items: object({ text: full, right: { type: "boolean" }, feedback: any }) } },
  "true-false": { ...common, right: { type: "boolean" }, feedbackRight: any, feedbackWrong: any },
  "number": { ...common, min: { type: "number" }, max: { type: "number" }, feedback: any },
  "text": { ...common, answers: { type: "array", minItems: 1, items: object({ text: full, feedback: any }) } },
};
/** questions/1: what the reader gives, for programs that do not use it. */
export const questionsSchema: Schema = {
  $schema: "https://json-schema.org/draft/2020-12/schema", title: "questions", description: "Questions for practice with their answers, and the lines of the file that could not be read.",
  ...object({
    schema: { const: "questions/1" },
    questions: { type: "array", items: { oneOf: Object.entries(kinds).map(([kind, fields]) => object({ kind: { const: kind }, ...fields })) } },
    errors: { type: "array", items: object({ line, message: full }) },
  }),
};

/** Data that is no questions/1 is refused with a sentence that names the place. */
export function readable(data: unknown): asserts data is GiftFile {
  const problems = problemsOf(data, questionsSchema);
  if (problems.length) throw new DataError(`the data does not keep the contract "questions": ${problems.slice(0, 3).join("; ")}`);
  const { questions, errors } = data as GiftFile;
  must(questions.length || errors.length, "there is no question in the file");
  for (const question of questions) if (question.kind === "choice") must(question.answers.filter(({ right }) => right).length === 1, `the question in line ${question.line} has not exactly one right answer`);
}

/** The questions as forms, and the count of right answers below them. */
export function practice({ questions, errors }: GiftFile, id: string): HTMLElement {
  const results = new Map<number, boolean>();
  const state = element("p", { role: "status", class: "ui-game-state" });
  const again = element("button", { type: "button", class: "ui-button" }, "Begin again");
  const resets: (() => void)[] = [];
  const say = (): void => {
    const right = [...results.values()].filter(Boolean).length;
    const open = questions.length - results.size;
    state.textContent = !results.size ? `${questions.length} ${questions.length === 1 ? "question" : "questions"}.` : open ? `${right} of ${results.size} right so far, ${open} still open.` : `All answered: ${right} of ${questions.length} right.`;
    again.hidden = !results.size;
  };
  const entry = (question: GiftQuestion, at: number): HTMLElement => {
    const name = `${id}-${at}`;
    const written = question.kind === "number" || question.kind === "text";
    const choices = question.kind === "choice" ? question.answers.map(({ text }) => text) : ["True", "False"];
    const fields = written
      ? [element("input", { type: "text", name, id: name, autocomplete: "off", ...(question.kind === "number" ? { inputmode: "decimal" } : {}) })]
      : choices.map((_, which) => element("input", { type: "radio", name, value: String(which) }));
    const note = element("div", { class: "ui-answer", role: "status" });
    const check = element("button", { type: "submit", class: "ui-button" }, "Check");
    const retry = element("button", { type: "button", class: "ui-button", hidden: "" }, "Try again");
    const title = question.title ? [element("small", {}, question.title), " "] : [];
    const form = element("form", { novalidate: "" }, element("fieldset", {}, element("legend", {}, ...title, element("span", {}, question.text)),
      ...(written ? [element("label", { for: name }, question.kind === "number" ? "Your number" : "Your answer", fields[0]!)] : fields.map((field, which) => element("label", {}, field, element("span", {}, choices[which]!)))),
      element("div", { class: "ui-game-controls" }, check, retry), note));
    const reset = (): void => {
      form.reset();
      for (const field of fields) field.disabled = false;
      [check.hidden, retry.hidden] = [false, true];
      note.replaceChildren();
      delete note.dataset.result;
      results.delete(at);
    };
    resets.push(reset);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (check.hidden) return; // it is judged already
      const chosen = written ? fields[0]!.value.trim() : fields.find(({ checked }) => checked)?.value;
      if (!chosen) {
        note.dataset.result = "open";
        note.textContent = written ? "Write an answer first." : "Choose an answer first.";
        fields[0]!.focus();
        return;
      }
      const { right, feedback } = judge(question, written ? chosen : question.kind === "true-false" ? chosen === "0" : Number(chosen));
      results.set(at, right);
      note.dataset.result = right ? "right" : "wrong";
      note.replaceChildren(element("p", {}, element("strong", {}, right ? "✓ Right." : "✗ Not right."), ...(feedback ? [` ${feedback}`] : [])), ...(question.explanation ? [element("p", {}, question.explanation)] : []));
      for (const field of fields) field.disabled = true;
      [check.hidden, retry.hidden] = [true, false];
      retry.focus();
      say();
    });
    retry.addEventListener("click", () => { reset(); fields[0]!.focus(); say(); });
    return element("li", { "data-kind": question.kind }, form);
  };

  let category: string | undefined;
  const parts: HTMLElement[] = [];
  questions.forEach((question, at) => {
    if (question.category !== category || !parts.length) {
      category = question.category;
      if (category) parts.push(element("p", { class: "ui-quiz-category" }, category.split("/").join(" › ")));
      parts.push(element("ol", { start: String(at + 1), style: `counter-reset: question ${at}` }));
    }
    parts.at(-1)!.append(entry(question, at));
  });
  again.addEventListener("click", () => {
    for (const reset of resets) reset();
    say();
    place.querySelector<HTMLElement>("input")?.focus();
  });
  const faults = errors.length ? [element("div", { class: "ui-chart-wrong", role: "alert" }, element("p", {}, element("strong", {}, `${errors.length} ${errors.length === 1 ? "part" : "parts"} of the file could not be read, and ${errors.length === 1 ? "is" : "are"} missing here.`)),
    element("ul", {}, ...errors.map(({ line: where, message }) => element("li", {}, `Line ${where}: ${message}.`))))] : [];
  const place = element("div", { class: "ui-quiz ui-practice" }, ...faults, ...parts, state, again);
  say();
  return place;
}
