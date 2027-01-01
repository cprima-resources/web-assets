// Reads what a PNG says about itself: one iTXt chunk with the keyword "artifact-metadata", holding JSON in UTF-8.
// Nothing leaves the browser. A picture that is damaged or not understood is refused, with a reason.
//   const { metadata, pixels } = await readArtifact(blob, { schemas: { "0.1.1-draft": schema } });
//
// <ui-artifact src="picture.png"></ui-artifact> shows it; .show(blob) does the same for a file of the visitor.
// The format is a draft: 0.1.x, and with a schema given by the page also other versions.
import { define, element } from "./util.js";
import "./state.js";
import { misplaced, type Annotation } from "./annotated.js";

const KEYWORD = "artifact-metadata";
const LARGEST_METADATA = 1024 * 1024;
const LARGEST_FILE = 50 * 1024 * 1024;
const LARGEST_PICTURE = 64 * 1000 * 1000;

export type Reason = "file" | "absent" | "duplicate" | "size" | "json" | "version" | "schema";
const WORDS: Record<Reason, string> = {
  file: "This is not a complete PNG file", absent: "The picture carries no metadata", duplicate: "The picture carries metadata twice",
  size: "The metadata or the picture is too large", json: "The metadata cannot be read", version: "The version of the metadata is not known here",
  schema: "The metadata does not have the form its version asks for",
};
export class ArtifactError extends Error {
  constructor(readonly reason: Reason, readonly detail = "") { super(WORDS[reason] + (detail ? `: ${detail}` : "")); }
}

interface Schema {
  type?: string; const?: unknown; enum?: unknown[]; pattern?: string; minLength?: number; minimum?: number; maximum?: number; exclusiveMinimum?: number; format?: string;
  items?: Schema; oneOf?: Schema[]; required?: string[]; properties?: Record<string, Schema>; additionalProperties?: boolean; $ref?: string; $defs?: Record<string, Schema>;
}
export interface Artifact {
  metadata: {
    schema: string; schemaVersion: string; kind: string; id: string; title: string; createdAt: string;
    producer: { name: string; version: string }; image: { width: number; height: number; pixelsSha256: string }; details: Record<string, unknown>;
  };
  /** The checksum of the pixels, calculated now, and whether it is the one in the metadata. */
  pixels: { sha256: string; match: boolean; width: number; height: number };
}

// The common part of 0.1. What "details" holds is not checked for 0.1, unless the page gives a schema.
const sha256: Schema = { type: "string", pattern: "^[0-9a-f]{64}$" };
const text: Schema = { type: "string", minLength: 1 };
const COMMON: Schema = {
  type: "object", additionalProperties: false,
  required: ["schema", "schemaVersion", "kind", "id", "title", "createdAt", "producer", "image", "details"],
  properties: {
    schema: { const: KEYWORD }, schemaVersion: text, kind: text, id: { type: "string", format: "uuid" }, title: text, createdAt: { type: "string", format: "date-time" },
    producer: { type: "object", required: ["name", "version"], additionalProperties: false, properties: { name: text, version: text } },
    image: { type: "object", required: ["width", "height", "pixelsSha256"], additionalProperties: false,
      properties: { width: { type: "integer", minimum: 1 }, height: { type: "integer", minimum: 1 }, pixelsSha256: sha256 } },
    details: { type: "object" },
  },
};
const FORMATS: Record<string, RegExp> = {
  uuid: /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, "date-time": /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/,
};

/** The first thing wrong, or nothing. Knows the words of JSON Schema that are listed in the interface above, and refuses others. */
function wrong(value: unknown, schema: Schema, root: Schema, at: string): string | undefined {
  const known = ["type", "const", "enum", "pattern", "minLength", "minimum", "maximum", "exclusiveMinimum", "format", "items", "oneOf", "required", "properties", "additionalProperties", "$ref", "$defs", "$schema", "$id", "title", "description"];
  for (const word of Object.keys(schema)) if (!known.includes(word)) return `the schema uses "${word}", which is not supported`;
  if (schema.$ref) {
    const target = root.$defs?.[schema.$ref.replace("#/$defs/", "")];
    return target ? wrong(value, target, root, at) : `the schema has no ${schema.$ref}`;
  }
  if (schema.oneOf) {
    const fitting = schema.oneOf.filter((form) => !wrong(value, form, root, at)).length;
    if (fitting !== 1) return `${at} has none of the forms this version knows`;
  }
  const type = Array.isArray(value) ? "array" : value === null ? "null" : Number.isInteger(value) && schema.type === "integer" ? "integer" : typeof value;
  if (schema.type && type !== schema.type) return `${at} is not of the type ${schema.type}`;
  if ("const" in schema && value !== schema.const) return `${at} is not "${schema.const}"`;
  if (schema.enum && !schema.enum.includes(value)) return `${at} is none of ${schema.enum.join(", ")}`;
  if (typeof value === "string") {
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) return `${at} has the wrong form`;
    if (schema.minLength && value.length < schema.minLength) return `${at} is empty`;
    if (schema.format && !FORMATS[schema.format]?.test(value)) return `${at} is not a ${schema.format}`;
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) return `${at} is too small`;
    if (schema.maximum !== undefined && value > schema.maximum) return `${at} is too large`;
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) return `${at} is too small`;
  }
  if (Array.isArray(value) && schema.items) {
    for (const [number, item] of value.entries()) {
      const problem = wrong(item, schema.items, root, `${at}[${number}]`);
      if (problem) return problem;
    }
  }
  if (type === "object") {
    const fields = value as Record<string, unknown>;
    for (const name of schema.required ?? []) if (!Object.hasOwn(fields, name)) return `${at}.${name} is missing`;
    for (const [name, field] of Object.entries(fields)) {
      const part = schema.properties && Object.hasOwn(schema.properties, name) ? schema.properties[name] : undefined;
      if (part) {
        const problem = wrong(field, part, root, `${at}.${name}`);
        if (problem) return problem;
      } else if (schema.additionalProperties === false) return `${at}.${name} is not a field of this version`;
    }
  }
  return undefined;
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = TABLE[(crc ^ byte) & 255]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read().catch(() => { throw new ArtifactError("json", "it cannot be unpacked"); });
    if (done) break;
    size += value.length;
    if (size > LARGEST_METADATA) { void reader.cancel(); throw new ArtifactError("size"); }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) { all.set(part, at); at += part.length; }
  return all;
}

/** Goes through all parts of the file, and returns the metadata as bytes, and the size of the picture. */
async function unpack(bytes: Uint8Array<ArrayBuffer>): Promise<{ metadata: Uint8Array; width: number; height: number }> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 45 || ![137, 80, 78, 71, 13, 10, 26, 10].every((sign, at) => bytes[at] === sign)) throw new ArtifactError("file");
  const found: Uint8Array<ArrayBuffer>[] = [];
  let width = 0;
  let height = 0;
  for (let at = 8, first = true; ; first = false) {
    if (at + 12 > bytes.length) throw new ArtifactError("file", "it ends too early");
    const size = view.getUint32(at);
    const end = at + 12 + size;
    if (end > bytes.length) throw new ArtifactError("file", "it ends too early");
    if (crc32(bytes.subarray(at + 4, end - 4)) !== view.getUint32(end - 4)) throw new ArtifactError("file", "a checksum is wrong");
    const kind = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (first) {
      if (kind !== "IHDR" || size !== 13) throw new ArtifactError("file");
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      if (width * height > LARGEST_PICTURE) throw new ArtifactError("size");
    }
    const body = bytes.subarray(at + 8, end - 4);
    if (kind === "iTXt" && String.fromCharCode(...body.subarray(0, KEYWORD.length + 1)) === `${KEYWORD}\0`) found.push(body.subarray(KEYWORD.length + 1));
    if (kind === "IEND") break;
    at = end;
  }
  if (!found.length) throw new ArtifactError("absent");
  if (found.length > 1) throw new ArtifactError("duplicate");
  // compressed or not, method, language, 0, translated keyword, 0, text
  const body = found[0]!;
  const language = body.indexOf(0, 2);
  const keyword = language < 0 ? -1 : body.indexOf(0, language + 1);
  if (keyword < 0) throw new ArtifactError("file");
  const packed = body.subarray(keyword + 1);
  if (!body[0] && packed.length > LARGEST_METADATA) throw new ArtifactError("size");
  return { metadata: body[0] ? await inflate(packed) : packed, width, height };
}

/** SHA-256 over the decoded 8-bit RGB pixels, row by row, so that embedding metadata does not change it. */
async function checksum(blob: Blob): Promise<string> {
  const picture = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" })
    .catch(() => { throw new ArtifactError("file", "the picture cannot be shown"); });
  const pen = new OffscreenCanvas(picture.width, picture.height).getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(picture, 0, 0);
  const { data } = pen.getImageData(0, 0, picture.width, picture.height);
  picture.close();
  const rgb = new Uint8Array(data.length / 4 * 3);
  for (let from = 0, to = 0; from < data.length; from += 4) {
    rgb[to++] = data[from]!;
    rgb[to++] = data[from + 1]!;
    rgb[to++] = data[from + 2]!;
  }
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", rgb))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function readArtifact(file: Blob, { schemas = {} }: { schemas?: Record<string, object> } = {}): Promise<Artifact> {
  if (file.size > LARGEST_FILE) throw new ArtifactError("size");
  const { metadata: bytes, width, height } = await unpack(new Uint8Array(await file.arrayBuffer()));
  let metadata: Artifact["metadata"];
  try {
    metadata = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch { throw new ArtifactError("json"); }
  const version: unknown = metadata?.schemaVersion;
  if (typeof version !== "string") throw new ArtifactError("version", "it is missing");
  const schema = (Object.hasOwn(schemas, version) ? schemas[version] : /^0\.1\.(0|[1-9]\d*)$/.test(version) ? COMMON : undefined) as Schema | undefined;
  if (!schema) throw new ArtifactError("version", version.slice(0, 40));
  const problem = wrong(metadata, schema, schema, "metadata");
  if (problem) throw new ArtifactError("schema", problem);
  // Only after the form is known to be right. 0.1 has no annotations.
  if (schema !== COMMON && Array.isArray(metadata.details.annotations)) {
    const outside = misplaced(metadata.details.annotations as Annotation[], width, height);
    if (outside) throw new ArtifactError("schema", outside);
  }
  const sum = await checksum(file);
  const { image } = metadata;
  return { metadata, pixels: { sha256: sum, width, height, match: sum === image.pixelsSha256 && width === image.width && height === image.height } };
}

/** The fields one below the other, "details.subject.name" for what is inside. */
function* fields(value: object, before = ""): Generator<[string, string]> {
  for (const [name, field] of Object.entries(value)) {
    if (field && typeof field === "object") yield* fields(field, `${before}${name}.`);
    else yield [before + name, String(field)];
  }
}

export class UiArtifact extends HTMLElement {
  /** Schemas of further versions, by version. */
  schemas: Record<string, object> = {};
  #visit = 0;

  connectedCallback(): void {
    const src = this.getAttribute("src");
    if (src && !this.childElementCount) queueMicrotask(() => void this.load(src));
  }

  async load(address: string): Promise<void> {
    const visit = ++this.#visit;
    this.replaceChildren(element("ui-state", { kind: "loading", heading: "Reading the picture" }));
    try {
      const answer = await fetch(address);
      if (!answer.ok) throw new Error(`The picture could not be loaded (${answer.status})`);
      const blob = await answer.blob();
      if (visit === this.#visit) await this.show(blob);
    } catch (error) { if (visit === this.#visit) this.#failed(error as Error); }
  }

  async show(file: Blob): Promise<void> {
    const visit = ++this.#visit;
    delete this.dataset.state;
    try {
      const { metadata, pixels } = await readArtifact(file, { schemas: this.schemas });
      if (visit !== this.#visit) return;
      // Everything from the file goes in as text. It is never read as HTML.
      const list = element("dl", {}, ...[...fields(metadata)].flatMap(([name, value]) => [element("dt", {}, name), element("dd", {}, value)]));
      this.replaceChildren(element("p", { class: "ui-artifact-sum", "data-match": String(pixels.match) },
        element("strong", {}, pixels.match ? "The pixels match." : "The pixels DO NOT match."), ` Calculated now: ${pixels.sha256}`), list);
      this.dataset.state = pixels.match ? "match" : "changed";
      this.dispatchEvent(new CustomEvent("ui-artifact", { bubbles: true, detail: { metadata, pixels } }));
    } catch (error) { if (visit === this.#visit) this.#failed(error as Error); }
  }

  #failed(error: Error): void {
    this.replaceChildren(element("ui-state", { kind: "error", heading: error.message.slice(0, 300) }));
    this.dataset.state = error instanceof ArtifactError ? error.reason : "failed";
  }
}

define("ui-artifact", UiArtifact);
declare global { interface HTMLElementTagNameMap { "ui-artifact": UiArtifact } }
