// What all elements share that draw data of a contract: loading it, checking it, and saying what is wrong with it.
import { type ContractName, type Contracts, checked } from "./contracts.js";
import { element } from "./util.js";

export abstract class View<Name extends ContractName> extends HTMLElement {
  protected abstract readonly contract: Name;
  #data?: Contracts[Name];
  protected abstract draw(data: Contracts[Name]): void;
  /** Another contract can be accepted here, if it says the same. */
  protected accept(data: unknown): Contracts[Name] { return checked(this.contract, data); }

  get data(): Contracts[Name] | undefined { return this.#data; }
  set data(data: Contracts[Name]) { this.#show(data); }

  connectedCallback(): void {
    const src = this.getAttribute("src");
    if (src && !this.#data) void this.#load(src);
  }

  async #load(src: string): Promise<void> {
    this.setAttribute("aria-busy", "true");
    this.replaceChildren(element("p", { role: "status" }, "Loading …"));
    try {
      const answer = await fetch(src);
      if (!answer.ok) throw new Error(`${src} was not found (${answer.status})`);
      const text = await answer.text();
      let data: Contracts[Name];
      try { data = JSON.parse(text) as Contracts[Name]; } catch { throw new Error(`${src} is not JSON`); }
      this.#show(data);
    } catch (error) { this.#fail(error); } finally { this.removeAttribute("aria-busy"); }
  }

  #fail(error: unknown): void {
    this.#data = undefined;
    this.dataset.state = "wrong";
    this.replaceChildren(element("p", { class: "ui-chart-wrong", role: "alert" }, element("strong", {}, "This cannot be shown. "), `${error instanceof Error ? error.message : String(error)}.`));
    this.#settled();
  }

  #show(data: Contracts[Name]): void {
    try {
      this.#data = this.accept(data);
      this.draw(this.#data);
    } catch (error) { this.#fail(error); return; }
    this.dataset.state = "drawn";
    this.#settled();
  }
  #settled(): void { this.dispatchEvent(new CustomEvent("ui-view", { bubbles: true, detail: { state: this.dataset.state } })); }
}
