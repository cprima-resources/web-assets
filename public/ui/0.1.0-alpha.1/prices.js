// <ui-prices currency="EUR" tax="including 19 % tax"> switches the prices inside it between monthly and yearly.
// A price says both itself: <p class="ui-price" data-month="12" data-year="120">12 € per month</p>. The text in it is for
// readers without JavaScript. Price and period always change together, and the change is read out to screen readers.
//
// <ui-compare> around a table: on a narrow screen every row becomes a block of its own, with the names of the columns.
import { define, element } from "./util.js";
let number = 0;
export class UiPrices extends HTMLElement {
    #said;
    #period = "month";
    connectedCallback() {
        if (this.#said)
            return;
        const name = `ui-prices-${++number}`;
        const option = (value, title) => {
            const box = element("input", { type: "radio", name, value });
            box.checked = value === this.#period;
            box.addEventListener("change", () => { this.period = value; });
            return element("label", {}, box, element("span", {}, title));
        };
        this.#said = element("p", { role: "status", class: "ui-price-note" });
        this.prepend(element("fieldset", { class: "ui-period" }, element("legend", {}, this.getAttribute("label") ?? "Pay"), option("month", "Monthly"), option("year", "Yearly")), this.#said);
        this.#show();
    }
    get period() { return this.#period; }
    set period(period) {
        this.#period = period;
        for (const box of this.querySelectorAll(".ui-period input"))
            box.checked = box.value === period;
        this.#show();
    }
    #show() {
        const currency = this.getAttribute("currency") ?? "EUR";
        const tax = this.getAttribute("tax") ?? "";
        const money = (value) => new Intl.NumberFormat(this.lang || document.documentElement.lang || "en", { style: "currency", currency, minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 }).format(value);
        for (const price of this.querySelectorAll(".ui-price")) {
            const value = Number(price.dataset[this.#period]);
            const perMonth = this.#period === "year" && value ? `, that is ${money(Math.round(value / 12 * 100) / 100)} per month` : "";
            price.replaceChildren(element("strong", {}, money(value)), ` per ${this.#period}`, element("small", {}, `${tax}${perMonth}`));
        }
        this.#said.textContent = `All prices are per ${this.#period}${tax ? `, ${tax}` : ""}.`;
        this.dispatchEvent(new CustomEvent("ui-period", { bubbles: true, detail: { period: this.#period } }));
    }
}
export class UiCompare extends HTMLElement {
    connectedCallback() {
        const table = this.querySelector("table");
        if (!table)
            return;
        const titles = [...table.querySelectorAll("thead th")].map((cell) => cell.textContent.trim());
        // As blocks the parts of a table lose their meaning for screen readers, unless it is written down.
        table.setAttribute("role", "table");
        for (const part of table.querySelectorAll("thead, tbody"))
            part.setAttribute("role", "rowgroup");
        for (const row of table.rows) {
            row.setAttribute("role", "row");
            [...row.cells].forEach((cell, at) => {
                cell.setAttribute("role", cell.localName === "td" ? "cell" : row.parentElement.localName === "thead" ? "columnheader" : "rowheader");
                if (cell.localName === "td")
                    cell.dataset.label = titles[at] ?? "";
            });
        }
    }
}
define("ui-prices", UiPrices);
define("ui-compare", UiCompare);
