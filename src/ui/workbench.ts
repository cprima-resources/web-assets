// The layout "workbench": HTML and CSS of the visitor, shown at once in a closed frame. Nothing is sent anywhere: the
// frame has no access to the page around it, may load only from web-assets, and runs no scripts but its own.
import { element, region } from "./util.js";
import { notify } from "./notify.js";
import "./status.js";
import "./console.js";
import type { Kind } from "./console.js";

export interface WorkbenchExample { title: string; html: string; css: string }

const COLOURS = ["ground", "surface", "border", "text", "quiet", "accent", "success", "warning", "danger", "brand", "on-brand"];
const assets = (path: string): string => new URL(`../../${path}`, import.meta.url).href;

function frame(html: string, css: string, nonce: string): string {
  const root = getComputedStyle(document.documentElement);
  const colours = COLOURS.map((name) => `--theme-${name}: ${root.getPropertyValue(`--theme-${name}`)};`).join(" ");
  const from = new URL(import.meta.url).origin;
  const rules = `default-src 'none'; script-src 'nonce-${nonce}' ${from}; style-src 'unsafe-inline' ${from}; img-src data: ${from}; font-src ${from}; connect-src ${from}; form-action 'none'; base-uri 'none'`;
  const dark = document.documentElement.classList.contains("wa-dark");
  const styles = ["webawesome/3.16.0/styles/webawesome.css", "fontawesome/7.3.1/css/all.min.css", "theme/0.1.0/theme.css",
    "theme/0.1.0/fontawesome.css", "theme/0.1.0/webawesome.css"].map((path) => `<link rel="stylesheet" href="${assets(path)}">`).join("");
  return `<!DOCTYPE html><html lang="en" class="${dark ? "wa-dark" : "wa-light"}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${rules}"><title>Result</title>${styles}
<style>:root:root { color-scheme: ${dark ? "dark" : "light"}; ${colours} } body { margin: 0; padding: 1rem; }</style>
<style>${css.replace(/<\/style/gi, "<\\/style")}</style>
<script nonce="${nonce}">{
  const tell = (kind, text) => parent.postMessage({ nonce: "${nonce}", kind, text }, "*");
  addEventListener("securitypolicyviolation", (event) => tell("warning", "Not allowed here: " + event.violatedDirective + " " + event.blockedURI));
  addEventListener("error", (event) => tell("error", event.message || "Could not be loaded: " + (event.target.src || event.target.href || "")), true);
  addEventListener("click", (event) => { if (event.target.closest?.("a[href]")) { event.preventDefault(); tell("info", "Links do not lead anywhere here"); } });
  addEventListener("load", () => tell("load", ""));
}</script>
<script type="module" nonce="${nonce}" src="${assets("theme/0.1.0/components.js")}"></script></head><body>${html}</body></html>`;
}

export interface Problem { part: "html" | "css"; line: number; severity: "error" | "warning"; message: string }
const ALONE = new Set("area base br col embed hr img input link meta source track wbr".split(" "));

/** What can be said about the code without running it: tags and braces that do not match, and what the brand does not allow. */
export function diagnose(html: string, css: string): Problem[] {
  const found: Problem[] = [];
  const say = (part: Problem["part"], text: string, at: number, severity: Problem["severity"], message: string): void => { found.push({ part, line: text.slice(0, at).split("\n").length, severity, message }); };
  const blank = (text: string): string => text.replace(/[^\n]/g, " "); // keeps the lines
  const markup = html.replace(/<!--[\s\S]*?(-->|$)/g, blank).replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(?=<\/\2)/gi, (_, tag: string, _name, inside: string) => tag + blank(inside));
  const open: { name: string; at: number }[] = [];
  for (const tag of markup.matchAll(/<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi)) {
    const [, end, written, attributes] = tag as unknown as [string, string, string, string];
    const name = written.toLowerCase();
    if (end) {
      const last = open.findLastIndex((one) => one.name === name);
      if (last < 0) { say("html", html, tag.index, "error", `</${name}> closes nothing`); continue; }
      for (const left of open.splice(last).slice(1)) say("html", html, left.at, "error", `<${left.name}> is not closed`);
      continue;
    }
    if (name === "img" && !/\balt\s*=/i.test(attributes)) say("html", html, tag.index, "error", "The picture has no alt text");
    if (/\son[a-z]+\s*=/i.test(attributes)) say("html", html, tag.index, "warning", "Scripts do not run here");
    if (/\sstyle\s*=[^>]*(#[\da-f]{3,8}\b|\b(rgb|hsl)a?\()/i.test(attributes)) say("html", html, tag.index, "warning", "A fixed colour does not follow the theme; use a --theme- name");
    if (!ALONE.has(name)) open.push({ name, at: tag.index });
  }
  for (const left of open) say("html", html, left.at, "error", `<${left.name}> is not closed`);
  const rules = css.replace(/\/\*[\s\S]*?(\*\/|$)/g, blank).replace(/"[^"\n]*"|'[^'\n]*'/g, blank);
  const braces: number[] = [];
  for (const { 0: sign, index } of rules.matchAll(/[{}]/g)) if (sign === "{") braces.push(index); else if (braces.pop() === undefined) say("css", css, index, "error", "} closes nothing");
  for (const at of braces) say("css", css, at, "error", "{ is not closed");
  for (const { 1: name, index } of rules.matchAll(/var\(\s*--theme-([\w-]+)/g)) if (!COLOURS.includes(name!)) say("css", css, index, "error", `There is no --theme-${name}`);
  for (const { 0: colour, index } of rules.matchAll(/:[^;{}]*?(#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\()/gi)) say("css", css, index + colour.length - 1, "warning", "A fixed colour does not follow the theme; use a --theme- name");
  return found.sort((a, b) => a.part === b.part ? a.line - b.line : a.part === "html" ? -1 : 1);
}

/** Without what would lead the frame to another address. */
function cleaned(html: string): string {
  const page = new DOMParser().parseFromString(html, "text/html");
  for (const part of page.querySelectorAll("meta, base, link, iframe, object, embed")) part.remove();
  return page.head.innerHTML + page.body.innerHTML;
}

export function startWorkbench({ examples }: { examples: WorkbenchExample[] }): void {
  const main = region("main")!;
  const toolbar = region("toolbar")!;
  const html = main.querySelector<HTMLTextAreaElement>('textarea[data-ui="html"]')!;
  const css = main.querySelector<HTMLTextAreaElement>('textarea[data-ui="css"]')!;
  const result = main.querySelector<HTMLIFrameElement>('iframe[data-ui="result"]')!;
  const choice = toolbar.querySelector<HTMLSelectElement>('select[data-ui="example"]')!;
  const problems = document.querySelector<HTMLElement>('[data-ui="problems"]');
  const log = document.querySelector("ui-console");
  const status = document.querySelector("ui-status");
  let nonce = "";
  let timer = 0;

  function check(): void {
    const found = diagnose(html.value, css.value);
    status?.set("problems", found.length === 1 ? "1 problem" : `${found.length || "No"} problems`);
    problems?.replaceChildren(element("h2", {}, "Diagnostics"), found.length ? element("ul", {}, ...found.map(({ part, line, severity, message }) => {
      const button = element("button", { type: "button", "data-severity": severity }, element("strong", {}, `${severity === "error" ? "Error" : "Warning"}, ${part.toUpperCase()} line ${line}: `), message);
      button.addEventListener("click", () => {
        const field = part === "html" ? html : css;
        const lines = field.value.split("\n");
        const from = lines.slice(0, line - 1).reduce((sum, one) => sum + one.length + 1, 0);
        field.focus();
        field.setSelectionRange(from, from + lines[line - 1]!.length);
        field.scrollTop = (line - 3) * Number.parseFloat(getComputedStyle(field).lineHeight);
      });
      return element("li", {}, button);
    })) : element("p", {}, "Nothing was found."));
  }

  function run(): void {
    clearTimeout(timer);
    check();
    nonce = crypto.randomUUID();
    delete document.documentElement.dataset.ready;
    status?.set("state", "Running");
    result.srcdoc = frame(cleaned(html.value), css.value, nonce);
  }
  function choose(): void {
    const example = examples[Number(choice.value)]!;
    html.value = example.html;
    css.value = example.css;
    log?.write("output", `Example "${example.title}"`);
    run();
  }

  addEventListener("message", (event) => {
    if (event.source !== result.contentWindow || event.data?.nonce !== nonce) return;
    if (event.data.kind !== "load") { log?.write(event.data.kind as Kind, String(event.data.text)); return; }
    status?.set("state", "Shown");
    status?.set("size", `${html.value.length + css.value.length} characters`);
    document.documentElement.dataset.ready = "shown";
  });
  for (const field of [html, css]) {
    field.spellcheck = false;
    field.addEventListener("input", () => {
      status?.set("state", "Changed");
      clearTimeout(timer);
      timer = setTimeout(run, 500);
    });
  }
  choice.replaceChildren(...examples.map((example, at) => new Option(example.title, String(at))));
  choice.addEventListener("change", choose);
  toolbar.querySelector("button[data-ui-run]")?.addEventListener("click", run);
  toolbar.querySelector("button[data-ui-reset]")?.addEventListener("click", choose);
  toolbar.querySelector("button[data-ui-copy]")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`${html.value}\n<style>\n${css.value}\n</style>\n`);
      void notify("The code was copied.", { kind: "success" });
    } catch { void notify("The browser did not allow copying.", { kind: "error" }); }
  });
  let theme = "";
  document.addEventListener("theme-change", () => {
    if (theme !== window.themes.shown) run();
    theme = window.themes.shown;
  });
  theme = window.themes.shown;
  choose();
}
