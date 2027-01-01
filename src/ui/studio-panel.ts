// The layout studio-panel: a web view inside UiPath Studio. studio-panel.css says what belongs to it.
//
//   <html lang="en" data-layout="studio-panel" data-scheme="light">
//   <body><studio-panel heading="Findings" version="1.4.0" supports="2025.10, 2026.4">
//     <div data-panel="content"> ... </div>               scrolls; the host's script fills it
//     <button data-panel="action" data-action="export">   buttons above the status line, as many as needed
//   </studio-panel></body>
//
// The panel owns the frame: bar, strip for a failed read, one line that sums up, messages, status line. The page sets
//   panel.summary   one line that answers the question of the panel
//   panel.read      how far the reading is; see Read
//   panel.messages  messages; each goes away for good when the reader closes it, and the page hears "panel-dismiss"
//   panel.status    what the status line says while nothing is being read
// and listens to "panel-action" with { action }: cancel, reload, retry, diagnostics, or data-action of an own button.
import { define, element } from "./util.js";

export type Read =
  | { state: "idle" }
  /** Without "all" nobody knows how much is left, and no percentage is shown. */
  | { state: "reading"; what: string; done: number; all?: number; cancel?: boolean }
  /** Some of it could not be read. That is a result and not a failure. */
  | { state: "partly"; what: string; done: number; all: number; why: string }
  | { state: "done"; text: string }
  | { state: "cancelled"; what: string; done: number }
  | { state: "failed"; why: string; retry?: boolean };
export interface PanelMessage { id: string; kind?: "note" | "warning" | "error"; title: string; text: string }

const count = (value: number): string => value.toLocaleString("en-US");
export const readText = (read: Read): string => {
  switch (read.state) {
    case "idle": return "";
    case "reading": return read.all === undefined ? `Reading ${read.what}… ${count(read.done)} so far` : `Reading ${count(read.done)} of ${count(read.all)} ${read.what}…`;
    case "partly": return `${count(read.done)} of ${count(read.all)} ${read.what} read: ${read.why}`;
    case "done": return read.text;
    case "cancelled": return `Cancelled after ${count(read.done)} ${read.what}`;
    case "failed": return "The last read failed";
  }
};

export class StudioPanel extends HTMLElement {
  #read: Read = { state: "idle" };
  #status = "";
  #messages: PanelMessage[] = [];
  #made = false;
  readonly #title = element("h1");
  readonly #cancel = element("button", { type: "button", "data-action": "cancel", "aria-label": "Cancel the read", title: "Cancel the read" }, "✕");
  readonly #problem = element("div", { class: "panel-problem", role: "alert" });
  readonly #summary = element("p", { class: "panel-summary", "aria-live": "polite" });
  readonly #list = element("div", { class: "panel-messages", role: "region", "aria-label": "Messages", tabindex: "0" });
  readonly #state = element("span", { class: "panel-state", role: "status" });
  readonly #version = element("span", { class: "panel-version" });
  readonly #body = element("main", { class: "panel-body", "data-region": "main", tabindex: "-1" });

  connectedCallback(): void {
    if (this.#made) return;
    this.#made = true;
    this.#title.textContent = this.getAttribute("heading") ?? "";
    this.#title.title = this.#title.textContent;
    const supports = this.getAttribute("supports");
    this.#version.textContent = `v${this.getAttribute("version") ?? "?"}${supports ? ` · supports ${supports}` : ""}`;
    const content = this.querySelector('[data-panel="content"]') ?? element("div");
    const actions = [...this.querySelectorAll<HTMLElement>('[data-panel="action"]')];
    for (const action of actions) action.classList.add("panel-quiet");
    this.#body.append(this.#summary, content);
    this.replaceChildren(
      element("header", { class: "panel-bar", "data-region": "toolbar" }, this.#title,
        element("span", { class: "panel-actions" }, this.#cancel, element("button", { type: "button", "data-action": "reload", "aria-label": "Read again", title: "Read again" }, "⟳"))),
      this.#problem, this.#body, this.#list,
      element("footer", { class: "panel-foot", "data-region": "status" },
        element("div", { class: "panel-foot-actions" }, ...actions), element("div", { class: "panel-status" }, this.#state, this.#version)));
    this.addEventListener("click", ({ target }) => {
      const button = (target as Element).closest<HTMLElement>("button[data-action]");
      if (button) this.dispatchEvent(new CustomEvent("panel-action", { bubbles: true, detail: { action: button.dataset.action } }));
    });
    this.#draw();
    this.#drawMessages();
  }

  get summary(): string { return this.#summary.textContent ?? ""; }
  set summary(text: string) { this.#summary.textContent = text; this.#summary.hidden = !text; }

  get status(): string { return this.#status; }
  set status(text: string) { this.#status = text; this.#draw(); }

  get read(): Read { return this.#read; }
  set read(read: Read) { this.#read = read; this.#draw(); }

  get messages(): PanelMessage[] { return this.#messages; }
  set messages(messages: PanelMessage[]) { this.#messages = [...messages]; this.#drawMessages(); }

  #draw(): void {
    const read = this.#read;
    this.dataset.state = read.state;
    this.#body.setAttribute("aria-busy", String(read.state === "reading"));
    // A button that goes away must not take the keyboard with it.
    const [onCancel, onProblem] = [document.activeElement === this.#cancel, this.#problem.contains(document.activeElement)];
    this.#cancel.hidden = !(read.state === "reading" && read.cancel);
    this.#problem.hidden = read.state !== "failed";
    this.#problem.replaceChildren();
    if (read.state === "failed") {
      this.#problem.append(element("span", {}, read.why), element("div", { class: "panel-actions" },
        ...(read.retry ? [element("button", { type: "button", "data-action": "retry" }, "Retry")] : []),
        element("button", { type: "button", "data-action": "diagnostics" }, "Copy diagnostics")));
    }
    if (onProblem || (onCancel && this.#cancel.hidden)) this.#body.focus();
    const text = readText(read) || this.#status;
    this.#state.textContent = text;
    this.#state.title = text;
    this.#summary.hidden = !this.#summary.textContent;
  }

  #drawMessages(): void {
    this.#list.hidden = !this.#messages.length;
    this.#list.replaceChildren(...this.#messages.map((message) => {
      const kind = message.kind ?? "note";
      const close = element("button", { type: "button", class: "panel-quiet", "aria-label": `Close: ${message.title}`, title: "Close" }, "✕");
      close.addEventListener("click", () => {
        const at = this.#messages.indexOf(message);
        this.messages = this.#messages.filter((one) => one !== message);
        (this.#list.querySelectorAll("button")[Math.min(at, this.#messages.length - 1)] ?? this.#body).focus();
        this.dispatchEvent(new CustomEvent("panel-dismiss", { bubbles: true, detail: { id: message.id } }));
      });
      return element("div", { class: "panel-message", "data-kind": kind },
        element("p", {}, element("strong", {}, `${kind === "note" ? "" : `${kind === "error" ? "Error" : "Warning"}: `}${message.title}`), element("br"), message.text), close);
    }));
  }
}

define("studio-panel", StudioPanel);
declare global { interface HTMLElementTagNameMap { "studio-panel": StudioPanel } }
