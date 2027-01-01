// Games and entertainment, each from a data file, built like the charts of charts.js:
//   <ui-crossword>     words with clues; with the attribute "solution" the filled grid in the same shape
//   <ui-sudoku>        81 signs; refused unless there is exactly one solution
//   <ui-word-search>   letters and the words in them; refused unless every word stands there once
//   <ui-comic>         frames in a row with drawn figures; one frame is a cartoon
//   <ui-quiz>          questions, answers, points, and why an answer is right (contract assessment/1); or questions for
//                      practice from a file "….gift" or as questions/1, see questions.js; then with the attributes label and summary
//   <ui-horoscope>     twelve short entries
// Nothing is sent or kept. What is right or wrong is said in words and by a sign, never by colour alone.
import { DataError, UiChart, isText, list, must, svg } from "./charts.js";
import { kept } from "./press.js";
import { PuzzleError, crossword, sudoku, wordSearch } from "./puzzles.js";
import { parseGift, practice, readable } from "./questions.js";
import { define, element } from "./util.js";
/** What the rules refuse is said in the words of the rules. */
function ruled(work) {
    try {
        return work();
    }
    catch (error) {
        throw error instanceof PuzzleError ? new DataError(error.message) : error;
    }
}
/** A game is drawn once, so that nothing that was filled in is lost when the window changes. */
class Game extends UiChart {
    #for;
    #node;
    draw(data) {
        if (this.#for !== data)
            [this.#for, this.#node] = [data, this.build(data)];
        return this.#node;
    }
    rows() { return undefined; }
}
const button = (words, run) => {
    const made = element("button", { type: "button", class: "ui-button" }, words);
    made.addEventListener("click", run);
    return made;
};
/** One stop for the Tab key; the arrow keys go from cell to cell, over what is blocked. */
function filling({ rows, cols, accept, numeric, cell }, name, filled) {
    const inputs = new Map();
    const answers = new Map();
    let way = "across";
    const node = element("div", { class: "ui-cells", role: "group", "aria-label": name, style: `--columns: ${cols}` });
    const at = (input) => input.dataset.at.split(",").map(Number);
    const focus = (input) => {
        if (!input)
            return false;
        for (const one of inputs.values())
            one.tabIndex = one === input ? 0 : -1;
        input.focus();
        input.select();
        return true;
    };
    const step = (from, down, right, over) => {
        let [row, col] = at(from);
        for (;;) {
            [row, col] = [row + down, col + right];
            if (row < 0 || col < 0 || row >= rows || col >= cols)
                return false;
            const next = inputs.get(`${row},${col}`);
            if (next)
                return focus(next);
            if (!over)
                return false;
        }
    };
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const open = cell(row, col);
            if (!open) {
                node.append(element("span", { class: "ui-blocked" }));
                continue;
            }
            const box = element("span", { class: `ui-cell ${open.edge ?? ""}`.trim() }, ...(open.number ? [element("small", { "aria-hidden": "true" }, String(open.number))] : []));
            if (open.fixed || filled)
                box.append(element("b", { "aria-label": `${open.label}: ${open.answer}`, role: "img" }, open.answer));
            else {
                const input = element("input", { type: "text", maxlength: "1", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": open.label, tabindex: inputs.size ? "-1" : "0", "data-at": `${row},${col}`, ...(numeric ? { inputmode: "numeric" } : {}) });
                inputs.set(`${row},${col}`, input);
                answers.set(input, open.answer);
                box.append(input);
            }
            node.append(box);
        }
    }
    node.addEventListener("focusin", (event) => { if (event.target instanceof HTMLInputElement)
        for (const one of inputs.values())
            one.tabIndex = one === event.target ? 0 : -1; });
    node.addEventListener("input", (event) => {
        const input = event.target;
        const sign = input.value.toUpperCase();
        input.value = accept.test(sign) ? sign : "";
        input.removeAttribute("aria-invalid");
        if (input.value && !numeric)
            step(input, way === "down" ? 1 : 0, way === "across" ? 1 : 0, false);
    });
    node.addEventListener("keydown", (event) => {
        const input = event.target;
        const moves = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
        const move = moves[event.key];
        if (move) {
            event.preventDefault();
            way = move[0] ? "down" : "across";
            step(input, ...move, true);
        }
        else if (event.key === "Backspace" && !input.value && !numeric) {
            event.preventDefault();
            step(input, way === "down" ? -1 : 0, way === "across" ? -1 : 0, false);
        }
    });
    return {
        node,
        go(row, col, direction) { way = direction; focus(inputs.get(`${row},${col}`)); },
        check() {
            let [wrong, empty] = [0, 0];
            for (const [input, answer] of answers) {
                const bad = input.value !== "" && input.value !== answer;
                input.toggleAttribute("aria-invalid", bad);
                if (bad) {
                    input.setAttribute("aria-invalid", "true");
                    wrong++;
                }
                if (!input.value)
                    empty++;
            }
            return { wrong, empty };
        },
        fill(show) { for (const [input, answer] of answers) {
            input.value = show ? answer : "";
            input.removeAttribute("aria-invalid");
        } },
    };
}
/** Check, show the solution, begin again; and a line that says how it stands. */
function controls(grid) {
    const state = element("p", { role: "status", class: "ui-game-state" });
    return [element("div", { class: "ui-game-controls" }, button("Check", () => {
            const { wrong, empty } = grid.check();
            state.textContent = wrong ? `${wrong} ${wrong === 1 ? "cell is" : "cells are"} wrong, and crossed out.${empty ? ` ${empty} still empty.` : ""}` : empty ? `Nothing wrong so far. ${empty} still empty.` : "Solved.";
        }), button("Show the solution", () => { grid.fill(true); state.textContent = "This is the solution."; }), button("Begin again", () => { grid.fill(false); state.textContent = "All cells are empty."; })), state];
}
export class UiCrossword extends Game {
    check({ words }) { ruled(() => crossword(words)); }
    build({ title, words }) {
        const filled = this.hasAttribute("solution");
        const puzzle = crossword(words);
        const grid = filling({
            rows: puzzle.rows, cols: puzzle.cols, accept: /^[A-Z]$/,
            cell: (row, col) => {
                const cell = puzzle.cells.get(`${row},${col}`);
                return cell && {
                    answer: cell.letter, ...(cell.number ? { number: cell.number } : {}),
                    label: [`Row ${row + 1}, column ${col + 1}`, cell.across ? `${cell.across} across` : "", cell.down ? `${cell.down} down` : ""].filter(Boolean).join(", "),
                };
            },
        }, title, filled);
        const clues = (direction, heading) => element("section", {}, element("h3", {}, heading), element("ol", {}, ...puzzle.entries.filter((entry) => entry.direction === direction).map((entry) => {
            const words = `${entry.clue} (${entry.answer.length})`;
            if (filled)
                return element("li", { value: String(entry.number) }, `${entry.clue}: `, element("b", {}, entry.answer));
            const jump = element("button", { type: "button", class: "ui-clue" }, words);
            jump.addEventListener("click", () => grid.go(entry.row, entry.col, direction));
            return element("li", { value: String(entry.number) }, jump);
        })));
        return element("div", { class: "ui-crossword" }, element("div", {}, grid.node, ...(filled ? [] : controls(grid))), element("div", { class: "ui-clues" }, clues("across", "Across"), clues("down", "Down")));
    }
}
export class UiSudoku extends Game {
    check({ puzzle }) {
        const found = ruled(() => sudoku(puzzle)).length;
        must(found === 1, found ? "this sudoku has more than one solution" : "this sudoku has no solution");
    }
    build({ title, puzzle }) {
        const solution = sudoku(puzzle)[0];
        const grid = filling({
            rows: 9, cols: 9, accept: /^[1-9]$/, numeric: true,
            cell: (row, col) => ({
                answer: solution[row * 9 + col], fixed: puzzle[row * 9 + col] !== ".", label: `Row ${row + 1}, column ${col + 1}`,
                edge: [col % 3 === 2 && col < 8 ? "ui-edge-right" : "", row % 3 === 2 && row < 8 ? "ui-edge-below" : ""].filter(Boolean).join(" "),
            }),
        }, title, this.hasAttribute("solution"));
        grid.node.classList.add("ui-sudoku");
        return element("div", {}, grid.node, ...(this.hasAttribute("solution") ? [] : controls(grid)));
    }
}
export class UiWordSearch extends Game {
    check({ letters, words }) { ruled(() => wordSearch(letters, words)); }
    build({ title, letters, words }) {
        const places = wordSearch(letters, words);
        const cols = letters[0].length;
        const state = element("p", { role: "status", class: "ui-game-state" }, "Choose the first and the last letter of a word.");
        const all = letters.flatMap((line, row) => [...line].map((letter, col) => element("button", { type: "button", "aria-label": `${letter}, row ${row + 1}, column ${col + 1}`, "aria-pressed": "false", tabindex: row || col ? "-1" : "0" }, letter)));
        const entries = new Map(words.map((word) => [word, element("li", {}, word)]));
        let first = -1;
        const index = ({ row, col }) => row * cols + col;
        const mark = (word) => {
            for (const one of places.get(word))
                all[index(one)].dataset.found = "";
            const entry = entries.get(word);
            if (!entry.dataset.found)
                entry.append(element("span", {}, ", found"));
            entry.dataset.found = "yes";
        };
        const left = () => [...entries.values()].filter((entry) => !entry.dataset.found).length;
        const choose = (at) => {
            if (first < 0) {
                first = at;
                all[at].setAttribute("aria-pressed", "true");
                state.textContent = `From ${all[at].textContent}. Now the last letter.`;
                return;
            }
            all[first].setAttribute("aria-pressed", "false");
            const word = words.find((one) => { const place = places.get(one); const ends = [index(place[0]), index(place.at(-1))]; return ends.includes(first) && ends.includes(at) && first !== at; });
            if (word)
                mark(word);
            state.textContent = word ? `${word} found. ${left() ? `${left()} to go.` : "That was the last one."}` : "No word from there to there.";
            first = -1;
        };
        const grid = element("div", { class: "ui-letters", role: "group", "aria-label": title, style: `--columns: ${cols}` }, ...all);
        all.forEach((one, at) => one.addEventListener("click", () => choose(at)));
        const go = (at) => { all.forEach((one, other) => { one.tabIndex = other === at ? 0 : -1; }); all[at].focus(); };
        grid.addEventListener("focusin", (event) => { all.forEach((one) => { one.tabIndex = one === event.target ? 0 : -1; }); });
        grid.addEventListener("keydown", (event) => {
            const at = all.indexOf(event.target);
            const to = { ArrowRight: at % cols < cols - 1 ? at + 1 : at, ArrowLeft: at % cols ? at - 1 : at, ArrowDown: at + cols < all.length ? at + cols : at, ArrowUp: at >= cols ? at - cols : at }[event.key];
            if (to === undefined)
                return;
            event.preventDefault();
            go(to);
        });
        return element("div", { class: "ui-word-search" }, element("div", {}, grid, state, element("div", { class: "ui-game-controls" }, button("Show the solution", () => { words.forEach(mark); state.textContent = "All words are marked."; }))), element("ul", { class: "ui-words", "aria-label": "Words to find" }, ...entries.values()));
    }
}
const SHAPES = { circle: "M60 36a30 30 0 1 0 .01 0z", square: "M32 38h56v58H32z", triangle: "M60 30L94 96H26z" };
const MOUTHS = { glad: "M48 76q12 12 24 0", flat: "M48 79h24", sad: "M48 83q12 -11 24 0", surprised: "M60 74a5 6 0 1 0 .01 0z" };
export class UiComic extends UiChart {
    check({ frames }) {
        for (const [at, frame] of list(frames, "frames", 8).entries()) {
            must(isText(frame.alt), `frame ${at + 1} has no description (alt)`);
            for (const [which, figure] of list(frame.figures, `figures of frame ${at + 1}`, 3).entries()) {
                must(Object.hasOwn(SHAPES, figure.shape), `frame ${at + 1}, figure ${which + 1}: the shape is none of ${Object.keys(SHAPES).join(", ")}`);
                must(figure.mood === undefined || Object.hasOwn(MOUTHS, figure.mood), `frame ${at + 1}, figure ${which + 1}: the mood is none of ${Object.keys(MOUTHS).join(", ")}`);
            }
        }
    }
    draw({ frames }) {
        const names = { circle: "Circle", square: "Square", triangle: "Triangle" };
        return element("ol", { class: `ui-comic${frames.length === 1 ? " ui-cartoon" : ""}` }, ...frames.map(({ alt, caption, figures }) => element("li", {}, element("figure", {}, element("div", { class: "ui-says" }, ...figures.flatMap(({ shape, says }, at) => says ? [element("p", { "data-speaker": figures.length === 1 || (figures.length === 3 && at === 1) ? "middle" : at ? "right" : "left" }, element("span", { class: "ui-for-readers" }, `${names[shape]}: `), says)] : [])), svg("svg", { viewBox: `0 0 ${120 * figures.length} 112`, role: "img", "aria-label": alt }, svg("path", { class: "ui-ground", d: `M6 97H${120 * figures.length - 6}` }), ...figures.map(({ shape, mood = "flat" }, at) => svg("g", { transform: `translate(${120 * at} 0)`, class: `ui-figure-${shape}` }, svg("path", { class: "ui-body", d: SHAPES[shape] }), svg("path", { class: "ui-face", d: MOUTHS[mood] }), svg("circle", { class: "ui-eye", cx: 51, cy: 63, r: 3 }), svg("circle", { class: "ui-eye", cx: 69, cy: 63, r: 3 })))), ...(caption ? [element("figcaption", {}, caption)] : [])))));
    }
    rows() { return undefined; }
}
// ------------------------------------------------ quiz
let quizzes = 0;
export class UiQuiz extends Game {
    read(text, src) { return new URL(src, location.href).pathname.endsWith(".gift") ? this.#practice(parseGift(text)) : super.read(text, src); }
    prepare(data) { return "schema" in data ? this.#practice(data) : data; }
    #practice(file) { return { title: this.getAttribute("label") ?? "Questions", summary: this.getAttribute("summary") ?? "For practice. Nothing is kept or sent.", file }; }
    check(data) { if ("file" in data)
        readable(data.file);
    else
        kept("assessment", data); }
    build(data) {
        const id = `ui-quiz-${++quizzes}`;
        if ("file" in data)
            return practice(data.file, id);
        const { questions, pass } = data;
        const state = element("p", { role: "status", class: "ui-game-state" });
        const points = (count) => `${count} ${count === 1 ? "point" : "points"}`;
        const form = element("form", { class: "ui-quiz" }, element("ol", {}, ...questions.map(({ question, answers, kind, points: worth }, at) => element("li", {}, element("fieldset", {}, element("legend", {}, question, " ", element("small", {}, `${points(worth)}${kind === "several" ? "; several answers are right" : ""}`)), ...(kind === "text" ? [element("textarea", { rows: "3", name: `${id}-${at}`, "aria-label": question })] : answers.map((answer, which) => element("label", {}, element("input", { type: kind === "several" ? "checkbox" : "radio", name: `${id}-${at}`, value: String(which) }), element("span", {}, answer)))), element("p", { class: "ui-answer" }))))), element("div", { class: "ui-game-controls" }, element("button", { type: "submit", class: "ui-button" }, "Check the answers"), element("button", { type: "reset", class: "ui-button" }, "Begin again")), state);
        const notes = [...form.querySelectorAll(".ui-answer")];
        form.addEventListener("submit", (event) => {
            event.preventDefault();
            let [given, own] = [0, 0];
            questions.forEach(({ kind, answers, right, why = "", points: worth }, at) => {
                const note = notes[at];
                if (kind === "text") {
                    const text = form.querySelector("textarea[name=\"" + `${id}-${at}` + "\"]");
                    own += worth;
                    note.dataset.result = "open";
                    note.textContent = text.value.trim() ? `Compare it yourself. ${why}` : "No answer yet.";
                    return;
                }
                const chosen = [...form.querySelectorAll(`input[name="${id}-${at}"]:checked`)].map((one) => Number(one.value));
                const fine = chosen.length === right.length && chosen.every((one) => right.includes(one));
                if (fine)
                    given += worth;
                note.dataset.result = chosen.length ? fine ? "right" : "wrong" : "open";
                note.textContent = chosen.length ? fine ? `Right. ${why}` : `Wrong. ${right.length === 1 ? "The answer is" : "The answers are"}: ${right.map((one) => answers[one]).join("; ")}. ${why}` : "No answer yet.";
            });
            const all = questions.reduce((sum, one) => sum + one.points, 0) - own;
            state.textContent = `${given} of ${points(all)}${own ? `; ${points(own)} more only you can give` : ""}. ${given >= pass ? "That is enough." : `${pass} are needed.`}`;
        });
        form.addEventListener("reset", () => { for (const note of notes) {
            note.textContent = "";
            delete note.dataset.result;
        } state.textContent = ""; });
        return form;
    }
}
export class UiHoroscope extends UiChart {
    check({ entries }) {
        must(list(entries, "entries", 12).length === 12, `a horoscope has twelve entries, and not ${entries.length}`);
        entries.forEach((entry, at) => { for (const field of ["sign", "from", "to", "text"])
            must(isText(entry[field]), `entry ${at + 1} has no "${field}"`); });
    }
    draw({ entries, lang }) {
        return element("div", { class: "ui-horoscope" }, ...entries.map(({ sign, from, to, text }) => element("article", {}, element("h3", {}, sign), element("p", { class: "ui-days" }, `${from} to ${to}`), element("p", lang ? { lang } : {}, text))));
    }
    rows() { return undefined; }
}
define("ui-crossword", UiCrossword);
define("ui-sudoku", UiSudoku);
define("ui-word-search", UiWordSearch);
define("ui-comic", UiComic);
define("ui-quiz", UiQuiz);
define("ui-horoscope", UiHoroscope);
