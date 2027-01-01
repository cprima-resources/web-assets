import { type ContractName, type Contracts } from "./contracts.js";
export declare abstract class View<Name extends ContractName> extends HTMLElement {
    #private;
    protected abstract readonly contract: Name;
    protected abstract draw(data: Contracts[Name]): void;
    /** Another contract can be accepted here, if it says the same. */
    protected accept(data: unknown): Contracts[Name];
    get data(): Contracts[Name] | undefined;
    set data(data: Contracts[Name]);
    connectedCallback(): void;
}
