import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SECTION_NAMES } from "@/lib/cms/documents";
import { EMBED_NAMES, embedSrc } from "@/lib/cms/embeds";
import {
  ANCHORS,
  cleanId,
  emptyValues,
  optionLabel,
  optionValue,
  type Field,
  type Values,
} from "@/lib/cms/fields";
import { cn } from "@/lib/utils";
import { api } from "./api";
import { useAdmin } from "./context";
import { SlotField } from "./SlotField";
import { Btn, fieldClass, labelClass, useDebounced, useLoad } from "./ui";

type FormProps = {
  fields: Field[];
  value: Values;
  onChange: (value: Values) => void;
  /** What visitors see now. Fields that differ show it underneath. */
  live?: Values | null | undefined;
  disabled?: boolean | ((f: Field) => boolean);
  /** Runs after an image was changed. */
  onImage?: (() => void) | undefined;
  heading?: boolean;
};

export function Form({
  fields,
  value,
  onChange,
  live,
  disabled = false,
  onImage,
  heading = true,
}: FormProps) {
  const groups = [...new Set(fields.map((f) => f.group ?? ""))];
  // A field may answer late, for example after adding a new list entry. It must not
  // bring back what the other fields held when it started.
  const latest = useRef(value);
  latest.current = value;
  const set = (key: string, v: unknown) => {
    latest.current = { ...latest.current, [key]: v };
    onChange(latest.current);
  };
  return (
    <div className="space-y-8">
      {groups.map((g) => (
        <fieldset key={g} className="min-w-0 space-y-5">
          {heading && g && groups.length > 1 && (
            <legend className="mb-4 w-full border-b border-border pb-2 text-sm font-semibold text-primary">
              {g}
            </legend>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            {fields
              .filter((f) => (f.group ?? "") === g)
              .map((f) => (
                <FieldRow
                  key={f.key}
                  field={f}
                  value={value[f.key]}
                  live={live?.[f.key]}
                  hasLive={Boolean(live)}
                  disabled={typeof disabled === "function" ? disabled(f) : disabled}
                  onImage={onImage}
                  onChange={(v) => set(f.key, v)}
                />
              ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

const WIDE = new Set<Field["kind"]>(["area", "lines", "items", "refs", "table", "embed", "multi"]);

/** A value as a person would read it, for comparing versions. */
export function readable(f: Field, v: unknown, names: Record<string, string> = {}): string {
  if (v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0))
    return "Empty";
  if (f.kind === "bool") return v ? "Yes" : "No";
  if (f.kind === "datetime" || f.kind === "date")
    return new Date(v as string).toLocaleString(
      "en-IN",
      f.kind === "date" ? { dateStyle: "medium" } : { dateStyle: "medium", timeStyle: "short" },
    );
  if (f.kind === "ref") return names[v as string] ?? String(v);
  if (f.kind === "refs") return (v as string[]).map((x) => names[x] ?? x).join(", ");
  if (f.kind === "items")
    return (v as Values[])
      .map((i, n) => {
        const inner = f.fields?.length
          ? f.fields
              .map((x) => (i[x.key] ? readable(x, i[x.key], names) : ""))
              .filter(Boolean)
              .join(" | ")
          : (SECTION_NAMES[i["id"] as keyof typeof SECTION_NAMES] ?? String(i["id"]));
        return `${n + 1}. ${inner}${i["on"] === false ? " (off)" : ""}`;
      })
      .join("\n");
  if (f.kind === "table") return (v as string[][]).map((r) => r.join(" | ")).join("\n");
  if (Array.isArray(v)) return v.join("\n");
  return String(v);
}

function FieldRow({
  field: f,
  value,
  live,
  hasLive,
  disabled,
  onChange,
  onImage,
}: {
  field: Field;
  value: unknown;
  live: unknown;
  hasLive: boolean;
  disabled: boolean;
  onChange: (v: unknown) => void;
  onImage?: (() => void) | undefined;
}) {
  const id = useId();
  const changed = hasLive && JSON.stringify(value) !== JSON.stringify(live);
  const count = f.ideal && typeof value === "string" ? value.length : null;
  const input = (
    <Input
      id={id}
      field={f}
      value={value}
      disabled={disabled}
      onChange={onChange}
      onImage={onImage}
    />
  );
  const plain = !["items", "lines", "refs", "multi", "table", "bool"].includes(f.kind);
  return (
    <div
      className={cn(
        "min-w-0",
        (WIDE.has(f.kind) || f.max === undefined || f.max > 80) &&
          f.kind !== "bool" &&
          f.kind !== "number" &&
          f.kind !== "ref" &&
          f.kind !== "select" &&
          f.kind !== "date" &&
          f.kind !== "datetime" &&
          f.kind !== "phone" &&
          f.kind !== "email" &&
          "sm:col-span-2",
      )}
    >
      {f.kind !== "bool" && (
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          {plain ? (
            <label htmlFor={id} className={labelClass}>
              {f.label}
              {f.required && <span className="text-crimson"> *</span>}
            </label>
          ) : (
            <span id={`${id}-label`} className={labelClass}>
              {f.label}
              {f.required && <span className="text-crimson"> *</span>}
            </span>
          )}
          <span className="flex shrink-0 gap-2 text-[0.68rem] font-medium text-muted-foreground">
            {f.internal && <span className="rounded bg-slate-100 px-1.5 py-0.5">Team only</span>}
            {changed && (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">Changed</span>
            )}
          </span>
        </div>
      )}
      {input}
      {f.help && <p className="mt-1.5 text-xs text-muted-foreground">{f.help}</p>}
      {count !== null && f.ideal && (
        <p
          className={cn(
            "mt-1.5 text-xs",
            count > f.ideal[1] ? "text-amber-800" : "text-muted-foreground",
          )}
        >
          {count} characters. {f.ideal[0]} to {f.ideal[1]} usually shows in full.
        </p>
      )}
      {changed &&
        !f.internal &&
        !["items", "table"].includes(f.kind) &&
        !["ref", "refs"].includes(f.kind) && (
          <p className="mt-1.5 line-clamp-3 text-xs whitespace-pre-line text-amber-900">
            On the website now: {readable(f, live)}
          </p>
        )}
    </div>
  );
}

function Input({
  id,
  field: f,
  value,
  disabled,
  onChange,
  onImage,
}: {
  id: string;
  field: Field;
  value: unknown;
  disabled: boolean;
  onChange: (v: unknown) => void;
  onImage?: (() => void) | undefined;
}) {
  const text = typeof value === "string" ? value : "";
  const common = { id, disabled, className: fieldClass };
  switch (f.kind) {
    case "area":
      return (
        <textarea
          {...common}
          rows={Math.min(Math.max(3, Math.ceil(text.length / 90) + 1), 12)}
          maxLength={f.max ?? 5000}
          value={text}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "bool":
      return (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <Switch
            checked={value === true}
            disabled={disabled}
            onChange={onChange}
            label={f.label}
          />
          {f.label}
          {f.internal && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.68rem] text-muted-foreground">
              Team only
            </span>
          )}
        </label>
      );
    case "number":
      return (
        <input
          {...common}
          type="number"
          step={f.step ?? "any"}
          min={f.min ?? 0}
          max={f.max}
          value={typeof value === "number" ? value : ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        />
      );
    case "select":
      return (
        <select {...common} value={text} onChange={(e) => onChange(e.target.value)}>
          {!f.required && <option value="">Not set</option>}
          {f.required && !text && <option value="">Choose</option>}
          {f.options?.map((o) => (
            <option key={optionValue(o)} value={optionValue(o)}>
              {optionLabel(o)}
            </option>
          ))}
        </select>
      );
    case "multi":
      return (
        <div
          className="flex flex-wrap gap-x-5 gap-y-2"
          role="group"
          aria-labelledby={`${id}-label`}
        >
          {f.options?.map((o) => {
            const v = optionValue(o);
            const list = (value as string[] | undefined) ?? [];
            return (
              <label key={v} className="flex min-h-9 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={list.includes(v)}
                  onChange={(e) =>
                    onChange(e.target.checked ? [...list, v] : list.filter((x) => x !== v))
                  }
                />
                {optionLabel(o)}
              </label>
            );
          })}
        </div>
      );
    case "ref":
      return (
        <RefSelect
          id={id}
          from={f.from ?? ""}
          label={f.label}
          value={text || null}
          disabled={disabled}
          onChange={onChange}
          required={f.required ?? false}
        />
      );
    case "refs":
      return (
        <RefList
          id={id}
          from={f.from ?? ""}
          label={f.label}
          value={(value as string[] | undefined) ?? []}
          disabled={disabled}
          onChange={onChange}
        />
      );
    case "link": {
      const anchor = text === "" || text.startsWith("#");
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          <select
            {...common}
            value={anchor ? text : "other"}
            onChange={(e) => onChange(e.target.value === "other" ? "https://" : e.target.value)}
          >
            {text === "" && <option value="">Choose</option>}
            {ANCHORS.map(([a, name]) => (
              <option key={a} value={a}>
                {name}
              </option>
            ))}
            <option value="other">Another address</option>
          </select>
          {!anchor && (
            <input
              aria-label={`${f.label}, address`}
              disabled={disabled}
              value={text}
              onChange={(e) => onChange(e.target.value)}
              className={fieldClass}
              placeholder="https://"
            />
          )}
        </div>
      );
    }
    case "embed": {
      const src = text ? embedSrc(text, f.providers) : null;
      const names = (f.providers ?? []).map((p) => EMBED_NAMES[p]).join(" or ");
      return (
        <div className="space-y-3">
          <textarea
            {...common}
            rows={2}
            placeholder={`Paste a link or embed code from ${names}`}
            value={text}
            onChange={(e) => onChange(e.target.value)}
          />
          {text && !src && (
            <p className="text-xs text-destructive">Only {names} can be used here.</p>
          )}
          {src && (
            <iframe
              title={`Preview of ${f.label}`}
              src={src}
              loading="lazy"
              sandbox="allow-scripts allow-same-origin allow-popups"
              className="aspect-video w-full rounded-md border border-border"
            />
          )}
          {text && !disabled && <Btn onClick={() => onChange("")}>Remove</Btn>}
        </div>
      );
    }
    case "date":
      return (
        <input
          {...common}
          type="date"
          value={text}
          onChange={(e) => onChange(e.target.value || null)}
        />
      );
    case "datetime":
      return <WhenInput {...common} value={text || null} onChange={onChange} />;
    case "tags":
      return (
        <TagsInput {...common} value={(value as string[] | undefined) ?? []} onChange={onChange} />
      );
    case "lines":
      return (
        <Lines
          id={id}
          field={f}
          value={(value as string[] | undefined) ?? []}
          disabled={disabled}
          onChange={onChange}
        />
      );
    case "table":
      return (
        <TableInput
          label={f.label}
          value={(value as string[][] | undefined) ?? []}
          disabled={disabled}
          onChange={onChange}
        />
      );
    case "items":
      return (
        <Items
          field={f}
          value={(value as Item[] | undefined) ?? []}
          disabled={disabled}
          onChange={onChange}
          onImage={onImage}
        />
      );
    case "image":
      return null;
    default:
      return (
        <input
          {...common}
          type={
            f.kind === "email"
              ? "email"
              : f.kind === "phone"
                ? "tel"
                : f.kind === "url"
                  ? "url"
                  : "text"
          }
          placeholder={f.kind === "url" ? "https://" : undefined}
          maxLength={f.max ?? (f.kind === "url" ? 2000 : 300)}
          value={text}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

export function Switch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors disabled:opacity-50",
        checked ? "bg-primary" : "bg-slate-300",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition-transform",
          checked && "translate-x-5",
        )}
      />
    </button>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
/** Shows the time in the person's own time zone and stores it as an exact moment. */
export function WhenInput({
  value,
  onChange,
  ...rest
}: {
  id?: string;
  disabled?: boolean;
  className?: string;
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const d = value ? new Date(value) : null;
  const local =
    d && !Number.isNaN(d.getTime())
      ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
      : "";
  return (
    <input
      {...rest}
      type="datetime-local"
      value={local}
      onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)}
    />
  );
}

function TagsInput({
  value,
  onChange,
  ...rest
}: {
  id: string;
  disabled: boolean;
  className: string;
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const [text, setText] = useState(value.join(", "));
  const joined = value.join(", ");
  useEffect(() => setText((now) => (split(now).join(", ") === joined ? now : joined)), [joined]);
  return (
    <input
      {...rest}
      placeholder="Separate with commas"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(split(e.target.value));
      }}
    />
  );
}
const split = (s: string) => [
  ...new Set(
    s
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];

function Lines({
  id,
  field: f,
  value,
  disabled,
  onChange,
}: {
  id: string;
  field: Field;
  value: string[];
  disabled: boolean;
  onChange: (v: string[]) => void;
}) {
  const long = (f.max ?? 1000) > 300;
  const set = (i: number, v: string) => onChange(value.map((x, j) => (j === i ? v : x)));
  return (
    <div className="space-y-2" role="group" aria-labelledby={`${id}-label`}>
      {value.map((line, i) => (
        <div key={i} className="flex items-start gap-2">
          {long ? (
            <textarea
              aria-label={`${f.label} ${i + 1}`}
              rows={Math.min(Math.ceil(line.length / 90) + 1, 10)}
              disabled={disabled}
              maxLength={f.max ?? 1000}
              value={line}
              onChange={(e) => set(i, e.target.value)}
              className={fieldClass}
            />
          ) : (
            <input
              aria-label={`${f.label} ${i + 1}`}
              disabled={disabled}
              maxLength={f.max}
              value={line}
              onChange={(e) => set(i, e.target.value)}
              className={fieldClass}
            />
          )}
          {!disabled && (
            <RowButtons
              index={i}
              count={value.length}
              name={`${f.label} ${i + 1}`}
              onMove={(by) => onChange(moved(value, i, by))}
              onRemove={() => onChange(value.filter((_, j) => j !== i))}
            />
          )}
        </div>
      ))}
      {!disabled && (
        <Btn onClick={() => onChange([...value, ""])}>
          <Plus className="size-4" aria-hidden /> Add a line
        </Btn>
      )}
    </div>
  );
}

export function moved<T>(list: T[], from: number, by: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(from + by, 0, item);
  return next;
}

const iconBtn =
  "grid size-9 shrink-0 cursor-pointer place-items-center rounded-md border border-border text-muted-foreground hover:border-primary hover:text-primary disabled:cursor-default disabled:opacity-40";
export function RowButtons({
  index,
  count,
  name,
  onMove,
  onRemove,
  onCopy,
}: {
  index: number;
  count: number;
  name: string;
  onMove: (by: number) => void;
  onRemove?: () => void;
  onCopy?: () => void;
}) {
  return (
    <span className="flex shrink-0 gap-1">
      <button
        type="button"
        className={iconBtn}
        disabled={index === 0}
        aria-label={`Move ${name} up`}
        onClick={() => onMove(-1)}
      >
        <ArrowUp className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        className={iconBtn}
        disabled={index === count - 1}
        aria-label={`Move ${name} down`}
        onClick={() => onMove(1)}
      >
        <ArrowDown className="size-4" aria-hidden />
      </button>
      {onCopy && (
        <button type="button" className={iconBtn} aria-label={`Duplicate ${name}`} onClick={onCopy}>
          <Copy className="size-4" aria-hidden />
        </button>
      )}
      {onRemove && (
        <button type="button" className={iconBtn} aria-label={`Remove ${name}`} onClick={onRemove}>
          <Trash2 className="size-4" aria-hidden />
        </button>
      )}
    </span>
  );
}

type Item = Values & { id: string; on: boolean };
function Items({
  field: f,
  value,
  disabled,
  onChange,
  onImage,
}: {
  field: Field;
  value: Item[];
  disabled: boolean;
  onChange: (v: Item[]) => void;
  onImage?: (() => void) | undefined;
}) {
  // Entries with no fields of their own, such as page sections, can only be ordered and switched.
  const fixed = !f.fields?.length;
  const [open, setOpen] = useState<string | null>(null);
  const patch = (id: string, change: Values) =>
    onChange(value.map((x) => (x.id === id ? { ...x, ...change } : x)));
  const nameOf = (x: Item, i: number) =>
    fixed
      ? (SECTION_NAMES[x.id as keyof typeof SECTION_NAMES] ?? x.id)
      : String(x[f.title ?? ""] || `New entry ${i + 1}`);
  const add = (from?: Item) => {
    const item: Item = { ...emptyValues(f.fields ?? []), ...from, id: cleanId(), on: true };
    onChange([...value, item]);
    setOpen(item.id);
  };
  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {value.map((x, i) => {
          const name = nameOf(x, i);
          return (
            <li
              key={x.id}
              className={cn("rounded-lg border border-border bg-card", !x.on && "bg-muted")}
            >
              <div className="flex flex-wrap items-center gap-3 p-3">
                <Switch
                  checked={x.on}
                  disabled={disabled}
                  onChange={(on) => patch(x.id, { on })}
                  label={`Show ${name}`}
                />
                {fixed ? (
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
                ) : (
                  <button
                    type="button"
                    aria-expanded={open === x.id}
                    onClick={() => setOpen(open === x.id ? null : x.id)}
                    className="min-h-9 min-w-0 flex-1 cursor-pointer truncate text-left text-sm font-medium text-primary hover:underline"
                  >
                    {name}
                  </button>
                )}
                {!x.on && <span className="text-xs text-muted-foreground">Hidden</span>}
                {!disabled && (
                  <RowButtons
                    index={i}
                    count={value.length}
                    name={name}
                    onMove={(by) => onChange(moved(value, i, by))}
                    {...(fixed
                      ? {}
                      : {
                          onCopy: () => add(x),
                          onRemove: () => onChange(value.filter((y) => y.id !== x.id)),
                        })}
                  />
                )}
              </div>
              {open === x.id && !fixed && (
                <div className="space-y-5 border-t border-border p-4">
                  {f.slot && (
                    <SlotField
                      slot={f.slot.replace("{id}", x.id)}
                      disabled={disabled}
                      onSaved={onImage}
                    />
                  )}
                  <Form
                    fields={f.fields ?? []}
                    value={x}
                    disabled={disabled}
                    heading={false}
                    onChange={(v) => patch(x.id, v)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {value.length === 0 && <p className="text-sm text-muted-foreground">Nothing here yet.</p>}
      {!disabled && !fixed && (
        <Btn disabled={f.max !== undefined && value.length >= f.max} onClick={() => add()}>
          <Plus className="size-4" aria-hidden /> Add
        </Btn>
      )}
    </div>
  );
}

function TableInput({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string[][];
  disabled: boolean;
  onChange: (v: string[][]) => void;
}) {
  if (value.length === 0)
    return disabled ? (
      <p className="text-sm">No table</p>
    ) : (
      <Btn
        onClick={() =>
          onChange([
            ["", ""],
            ["", ""],
          ])
        }
      >
        Add a table
      </Btn>
    );
  const cols = value[0]?.length ?? 2;
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-separate border-spacing-1">
          <tbody>
            {value.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c}>
                    <input
                      aria-label={`${label}, row ${r + 1}, column ${c + 1}`}
                      disabled={disabled}
                      value={cell}
                      maxLength={500}
                      onChange={(e) =>
                        onChange(
                          value.map((x, i) =>
                            i === r ? x.map((y, j) => (j === c ? e.target.value : y)) : x,
                          ),
                        )
                      }
                      className={cn(fieldClass, "min-w-40", r === 0 && "font-semibold")}
                    />
                  </td>
                ))}
                {!disabled && r > 0 && (
                  <td>
                    <button
                      type="button"
                      className={iconBtn}
                      aria-label={`Remove row ${r + 1}`}
                      onClick={() => onChange(value.filter((_, i) => i !== r))}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!disabled && (
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => onChange([...value, Array<string>(cols).fill("")])}>Add row</Btn>
          <Btn disabled={cols >= 8} onClick={() => onChange(value.map((r) => [...r, ""]))}>
            Add column
          </Btn>
          <Btn disabled={cols <= 2} onClick={() => onChange(value.map((r) => r.slice(0, -1)))}>
            Remove last column
          </Btn>
          <Btn onClick={() => onChange([])}>Remove table</Btn>
        </div>
      )}
    </div>
  );
}

export type Option = { id: string; name: string; active: boolean };

/** Typing searches; entries of a managed list can be added on the spot by staff who may. */
function useOptions(from: string, q: string) {
  const big = ["leads", "customers", "deals"].includes(from);
  const asked = useDebounced(big ? q : "");
  const load = useLoad<Option[]>(
    from ? `options/${from}${asked ? `?q=${encodeURIComponent(asked)}` : ""}` : null,
  );
  return {
    ...load,
    options: (load.data ?? []).filter(
      (o) => big || o.name.toLowerCase().includes(q.trim().toLowerCase()),
    ),
  };
}
const listPermission = (from: string) =>
  from === "master:category" ? "categories" : from === "master:amenity" ? "amenities" : "lists";
async function addOption(from: string, name: string) {
  return api<{ id: string }>(`data/${from}`, "POST", { data: { name: name.trim(), active: true } });
}

export function RefSelect({
  id,
  from,
  label,
  value,
  onChange,
  disabled = false,
  required = false,
  none = "Not set",
}: {
  id?: string;
  from: string;
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  disabled?: boolean;
  required?: boolean;
  none?: string;
}) {
  const { can } = useAdmin();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const { data, options, error, reload } = useOptions(from, q);
  const [failed, setFailed] = useState("");
  const [seen, setSeen] = useState<Option | null>(null);
  const current = data?.find((o) => o.id === value) ?? (seen?.id === value ? seen : null);
  // A chosen record that is not among the latest is looked up by itself.
  const lookup = useLoad<Record<string, string>>(
    value && data && !current && ["leads", "customers", "deals"].includes(from)
      ? `data/${from}/${value}`
      : null,
  );
  const pick = (o: Option | null) => {
    setSeen(o);
    onChange(o?.id ?? null);
    setOpen(false);
    setQ("");
  };
  const row =
    "flex min-h-10 w-full cursor-pointer items-center rounded-md px-3 text-left text-sm hover:bg-secondary";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        disabled={disabled}
        aria-label={id ? undefined : label}
        className={cn(
          fieldClass,
          "cursor-pointer truncate text-left disabled:opacity-60",
          !value && "text-muted-foreground",
        )}
      >
        {value
          ? (current?.name ??
            lookup.data?.["name"] ??
            lookup.data?.["title"] ??
            (data ? "No longer available" : "Loading"))
          : none}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-64 bg-card p-2"
      >
        <input
          autoFocus
          type="search"
          aria-label={`Search ${label}`}
          placeholder="Search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={fieldClass}
        />
        <div className="mt-2 max-h-64 overflow-y-auto">
          {(error || failed) && <p className="p-3 text-xs text-destructive">{error || failed}</p>}
          {!required && value && (
            <button
              type="button"
              className={cn(row, "text-muted-foreground")}
              onClick={() => pick(null)}
            >
              {none}
            </button>
          )}
          {options
            .filter((o) => o.active || o.id === value)
            .map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={o.id === value}
                className={cn(row, o.id === value && "font-semibold text-primary")}
                onClick={() => pick(o)}
              >
                {o.name}
              </button>
            ))}
          {data && options.length === 0 && (
            <p className="p-3 text-xs text-muted-foreground">Nothing matches.</p>
          )}
          {from.startsWith("master:") &&
            q.trim() &&
            can(`${listPermission(from)}.create`) &&
            !options.some((o) => o.name.toLowerCase() === q.trim().toLowerCase()) && (
              <button
                type="button"
                className={cn(row, "text-primary")}
                onClick={() =>
                  void addOption(from, q)
                    .then(async (made) => {
                      await reload();
                      pick({ id: made.id, name: q.trim(), active: true });
                    })
                    .catch((e: unknown) => setFailed(e instanceof Error ? e.message : "Not added."))
                }
              >
                <Plus className="mr-2 size-4" aria-hidden /> Add “{q.trim()}”
              </button>
            )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function RefList({
  id,
  from,
  label,
  value,
  onChange,
  disabled,
}: {
  id: string;
  from: string;
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  disabled: boolean;
}) {
  const { can } = useAdmin();
  const [q, setQ] = useState("");
  const [failed, setFailed] = useState("");
  const chosen = useRef(value);
  chosen.current = value;
  const { data, options, reload } = useOptions(from, q);
  const shown = options.filter((o) => o.active || value.includes(o.id));
  const canAdd =
    !disabled &&
    q.trim() !== "" &&
    can(`${listPermission(from)}.create`) &&
    data &&
    !data.some((o) => o.name.toLowerCase() === q.trim().toLowerCase());
  return (
    <div role="group" aria-labelledby={`${id}-label`} className="space-y-3">
      <div className="flex gap-2">
        <input
          type="search"
          aria-label={`Search ${label}`}
          placeholder={`Search ${label.toLowerCase()}`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={fieldClass}
        />
        {canAdd && (
          <Btn
            className="shrink-0"
            onClick={() =>
              void addOption(from, q)
                .then(async (made) => {
                  await reload();
                  onChange([...chosen.current, made.id]);
                  setQ("");
                })
                .catch((e: unknown) => setFailed(e instanceof Error ? e.message : "Not added."))
            }
          >
            Add “{q.trim()}”
          </Btn>
        )}
      </div>
      <div className="grid max-h-80 gap-x-4 overflow-y-auto rounded-md border border-border p-3 sm:grid-cols-2">
        {shown.map((o) => (
          <label key={o.id} className="flex min-h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              disabled={disabled}
              checked={value.includes(o.id)}
              onChange={(e) =>
                onChange(e.target.checked ? [...value, o.id] : value.filter((v) => v !== o.id))
              }
            />
            {o.name}
          </label>
        ))}
        {data && shown.length === 0 && (
          <p className="text-sm text-muted-foreground">Nothing in this list yet.</p>
        )}
      </div>
      {failed && <p className="text-xs text-destructive">{failed}</p>}
      <p className="text-xs text-muted-foreground">{value.length} chosen</p>
    </div>
  );
}
