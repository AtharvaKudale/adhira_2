import { z } from "zod";
import { embedSrc, EMBED_NAMES } from "./embeds";

/**
 * One description of a form drives three things: the admin editor, the server's validation, and
 * the list of what may be saved. Anything not described here is refused.
 */
export type Field = {
  key: string;
  label: string;
  kind:
    | "text"
    | "area"
    | "lines"
    | "items"
    | "bool"
    | "number"
    | "select"
    | "multi"
    | "ref"
    | "refs"
    | "link"
    | "url"
    | "email"
    | "phone"
    | "embed"
    | "date"
    | "datetime"
    | "tags"
    | "table"
    | "image";
  help?: string;
  required?: boolean;
  max?: number;
  min?: number;
  /** Recommended length, shown as guidance only. */
  ideal?: [number, number];
  options?: readonly (string | readonly [string, string])[];
  /** ref and refs: which list to choose from, such as "master:amenity" or "users". */
  from?: string;
  /** items: the fields of each entry. */
  fields?: Field[];
  /** items: which field names an entry in the list. */
  title?: string;
  /** items: image place owned by each entry; {id} is the entry's id. */
  slot?: string;
  /** embed: which providers are accepted. */
  providers?: readonly string[];
  group?: string;
  /** Kept for the team only. Never sent to the public website. */
  internal?: boolean;
  step?: number;
};

export type Values = Record<string, unknown>;

export const optionValue = (o: string | readonly [string, string]) =>
  typeof o === "string" ? o : o[0];
export const optionLabel = (o: string | readonly [string, string]) =>
  typeof o === "string" ? o : o[1];

/** Section names on the page that a link may point to. */
export const ANCHORS = [
  ["#home", "Top of the page"],
  ["#trust", "Company facts"],
  ["#about", "About"],
  ["#projects", "Projects"],
  ["#categories", "Domains"],
  ["#why", "Why Adhira"],
  ["#gallery", "Gallery"],
  ["#journey", "Buying journey"],
  ["#reviews", "Reviews"],
  ["#blogs", "Blogs"],
  ["#locations", "Locations"],
  ["#faq", "Questions"],
  ["#visit", "Contact and site visit form"],
] as const;

/** Page sections, pages on this site, and ordinary web, phone and email addresses. */
export function validLink(value: string): boolean {
  if (value.startsWith("#")) return ANCHORS.some(([a]) => a === value);
  if (/^\/(?!\/)[\w\-./?=&%#]*$/.test(value)) return !/^\/(admin|api)\b/.test(value);
  if (/^tel:\+?[\d\s-]{6,20}$/.test(value)) return true;
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return true;
  return validUrl(value);
}

export function validUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && u.hostname.includes(".");
  } catch {
    return false;
  }
}

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const PHONE = /^\+?[\d\s()-]{6,20}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const cleanId = () => crypto.randomUUID().slice(0, 8);

function check(f: Field, test: (v: string) => boolean, message: string) {
  return z
    .string()
    .trim()
    .max(f.max ?? 500, `${f.label}: too long.`)
    .refine((v) => v === "" || test(v), `${f.label}: ${message}`);
}

function base(f: Field): z.ZodType {
  switch (f.kind) {
    case "text":
    case "area":
      return z
        .string(`${f.label}: must be text.`)
        .trim()
        .max(
          f.max ?? (f.kind === "area" ? 5000 : 300),
          `${f.label}: keep it under ${f.max ?? (f.kind === "area" ? 5000 : 300)} characters.`,
        );
    case "lines":
    case "tags":
    case "refs":
    case "multi": {
      const allowed = f.kind === "multi" ? f.options?.map(optionValue) : undefined;
      return z
        .array(
          z
            .string()
            .trim()
            .min(1)
            .max(f.max ?? 1000, `${f.label}: one of the lines is too long.`)
            .refine((v) => !allowed || allowed.includes(v), `${f.label}: not one of the choices.`),
        )
        .max(100, `${f.label}: too many entries.`);
    }
    case "items": {
      // Entries saved before an optional field existed do not have it yet.
      const optional = emptyValues((f.fields ?? []).filter((x) => !x.required));
      const list = z
        .array(
          z.strictObject({
            id: z.string().regex(/^[\w-]{1,60}$/, `${f.label}: an entry has no valid id.`),
            on: z.boolean(),
            ...shape(f.fields ?? []),
          }),
        )
        .max(f.max ?? 60, `${f.label}: too many entries.`)
        .refine(
          (list) => new Set(list.map((i) => (i as { id: string }).id)).size === list.length,
          `${f.label}: two entries have the same id.`,
        );
      return z.preprocess(
        (v) =>
          Array.isArray(v)
            ? v.map((i) => (i && typeof i === "object" ? { ...optional, ...i } : i))
            : v,
        list,
      );
    }
    case "bool":
      return z.boolean(`${f.label}: must be on or off.`);
    case "number":
      return z
        .number(`${f.label}: must be a number.`)
        .min(f.min ?? 0, `${f.label}: must be ${f.min ?? 0} or more.`)
        .max(f.max ?? 1e13, `${f.label}: is too large.`)
        .nullable();
    case "select": {
      const allowed = f.options?.map(optionValue) ?? [];
      return z
        .string()
        .refine((v) => v === "" || allowed.includes(v), `${f.label}: not one of the choices.`);
    }
    case "ref":
      return z.string().max(80).nullable();
    case "link":
      return check(
        f,
        validLink,
        "choose a section of the page, or enter a full address that starts with https://",
      );
    case "url":
      return check(
        { ...f, max: f.max ?? 2000 },
        validUrl,
        "enter a full address that starts with https://",
      );
    case "email":
      return check(f, (v) => EMAIL.test(v), "is not a valid email address.");
    case "phone":
      return check(f, (v) => PHONE.test(v), "is not a valid phone number.");
    case "embed":
      return z
        .string()
        .max(5000)
        .transform((v, ctx) => {
          if (!v.trim()) return "";
          const src = embedSrc(v, f.providers);
          if (!src) {
            ctx.addIssue({
              code: "custom",
              message: `${f.label}: only ${(f.providers ?? Object.keys(EMBED_NAMES)).map((p) => EMBED_NAMES[p] ?? p).join(", ")} can be used here.`,
            });
            return z.NEVER;
          }
          return src;
        });
    case "date":
      return check(
        f,
        (v) => DATE.test(v) && !Number.isNaN(Date.parse(v)),
        "is not a valid date.",
      ).nullable();
    case "datetime":
      return z
        .string()
        .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), `${f.label}: is not a valid time.`)
        .nullable();
    case "table":
      return z
        .array(
          z
            .array(z.string().max(500, `${f.label}: a cell has more than 500 characters.`))
            .max(8, `${f.label}: use up to 8 columns.`),
        )
        .max(40, `${f.label}: use up to 40 rows.`);
    case "image":
      return z.undefined();
  }
}

export function shape(fields: Field[]) {
  return Object.fromEntries(
    fields
      .filter((f) => f.kind !== "image")
      .map((f) => {
        const s = base(f);
        return [
          f.key,
          f.required
            ? s.refine(
                (v) => v !== "" && v !== null && !(Array.isArray(v) && v.length === 0),
                `${f.label}: please fill this in.`,
              )
            : s,
        ];
      }),
  );
}

/** Every field must be present: used when the whole document is saved. */
export const strictSchema = (fields: Field[]) => z.strictObject(shape(fields));

/** Any subset of the fields, and nothing else: used for tables. */
export const patchSchema = (fields: Field[]) => strictSchema(fields).partial();

/** What a new record starts with. */
export function emptyValue(f: Field): unknown {
  switch (f.kind) {
    case "items":
    case "lines":
    case "tags":
    case "refs":
    case "multi":
    case "table":
      return [];
    case "bool":
      return false;
    case "number":
    case "ref":
    case "date":
    case "datetime":
      return null;
    default:
      return "";
  }
}
export const emptyValues = (fields: Field[]): Values =>
  Object.fromEntries(fields.filter((f) => f.kind !== "image").map((f) => [f.key, emptyValue(f)]));

/** Leaves out team-only fields, at every depth, before anything is sent to a visitor. */
export function publicValues(fields: Field[], data: Values): Values {
  const out: Values = {};
  for (const f of fields) {
    if (f.internal || f.kind === "image") continue;
    const v = data[f.key];
    out[f.key] =
      f.kind === "items" && Array.isArray(v)
        ? (v as Values[])
            .filter((i) => i["on"] !== false)
            .map((i) => ({ id: i["id"], on: true, ...publicValues(f.fields ?? [], i) }))
        : v;
  }
  return out;
}
