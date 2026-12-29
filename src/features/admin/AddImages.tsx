import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ACCEPT_ATTR,
  ACCEPTED_LABEL,
  MAX_UPLOAD_BYTES,
  type MediaAsset,
  type ProfileId,
} from "@/lib/media/types";
import { importImage, uploadImage, type Step } from "./api";
import { Btn, fieldClass, labelClass, Notice, useAction } from "./ui";

type Row = {
  key: string;
  file: File;
  step: Step | "Waiting" | "Ready" | "Failed";
  percent: number;
  note: string;
};
type Props = { profile: ProfileId; multiple: boolean; onAdded: (assets: MediaAsset[]) => void };

const AT_ONCE = 2;

export function UploadPanel({ profile, multiple, onAdded }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [over, setOver] = useState(false);
  const working = rows.some((r) => r.step !== "Ready" && r.step !== "Failed");

  const patch = (key: string, p: Partial<Row>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const start = async (batch: Row[]) => {
    const queue = [...batch];
    const added: MediaAsset[] = [];
    const worker = async () => {
      for (let row = queue.shift(); row; row = queue.shift()) {
        const { key, file } = row;
        try {
          if (file.size > MAX_UPLOAD_BYTES) throw new Error("The image is larger than 20 MB.");
          const { asset, duplicate } = await uploadImage(
            file,
            file.name,
            profile,
            (step, percent) => patch(key, { step, percent, note: "" }),
          );
          added.push(asset);
          patch(key, {
            step: "Ready",
            note: duplicate
              ? "Already in the library, so the existing image is used"
              : "Converted to WebP",
          });
        } catch (e) {
          patch(key, {
            step: "Failed",
            note: e instanceof Error ? e.message : "The upload failed.",
          });
        }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
    if (added.length) onAdded(added);
  };

  const add = (files: FileList | null) => {
    const list = [...(files ?? [])].slice(0, multiple ? 50 : 1);
    const next = list.map((file): Row => ({
      key: crypto.randomUUID(),
      file,
      step: "Waiting",
      percent: 0,
      note: "",
    }));
    setRows((all) => (multiple ? [...all, ...next] : next));
    void start(next);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!working) add(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-input bg-muted px-6 py-10 text-center",
          over && "border-primary bg-primary/5",
        )}
      >
        <Upload className="size-6 text-crimson" strokeWidth={1.5} aria-hidden />
        <p className="text-sm">Drop {multiple ? "images" : "an image"} here, or</p>
        <Btn kind="primary" disabled={working} onClick={() => input.current?.click()}>
          Choose {multiple ? "images" : "an image"}
        </Btn>
        <p className="text-xs text-muted-foreground">
          {ACCEPTED_LABEL}. Converted to WebP automatically.
        </p>
        <input
          ref={input}
          type="file"
          accept={ACCEPT_ATTR}
          multiple={multiple}
          className="sr-only"
          aria-label="Choose image files"
          tabIndex={-1}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {rows.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border" aria-live="polite">
          {rows.map((r) => (
            <li
              key={r.key}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm"
            >
              <span className="min-w-0 flex-1 truncate">{r.file.name}</span>
              {r.step === "Uploading" && (
                <progress
                  value={r.percent}
                  max={100}
                  className="h-2 w-28"
                  aria-label="Upload progress"
                />
              )}
              <span className={cn("font-semibold", r.step === "Failed" && "text-destructive")}>
                {r.step}
                {r.step === "Uploading" ? ` ${r.percent}%` : ""}
              </span>
              {r.step === "Failed" && (
                <Btn
                  className="min-h-8"
                  onClick={() => {
                    patch(r.key, { step: "Waiting", note: "" });
                    void start([r]);
                  }}
                >
                  Retry
                </Btn>
              )}
              {r.note && <span className="w-full text-xs text-muted-foreground">{r.note}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function UrlPanel({
  profile,
  hosts,
  onAdded,
}: {
  profile: ProfileId;
  hosts: string[];
  onAdded: Props["onAdded"];
}) {
  const [url, setUrl] = useState("");
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setNote("");
        void run(async () => {
          const { asset, duplicate } = await importImage(url, profile);
          setUrl("");
          setNote(
            duplicate
              ? "That image was already in the library, so the existing one is used."
              : "Imported and converted to WebP.",
          );
          onAdded([asset]);
        });
      }}
    >
      <label className={labelClass} htmlFor="image-url">
        Image address
      </label>
      <input
        id="image-url"
        type="url"
        required
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://res.cloudinary.com/your-cloud/image/upload/f_webp,q_auto/your-image"
        className={fieldClass}
      />
      <p className="text-xs text-muted-foreground">
        The image is copied to your own storage, so it keeps working if the other site changes.
        Approved sites: {hosts.join(", ")}.
      </p>
      <Btn kind="primary" type="submit" disabled={busy || !url}>
        {busy ? "Importing and converting…" : "Import image"}
      </Btn>
      {error && <Notice tone="error">{error}</Notice>}
      {note && <Notice>{note}</Notice>}
    </form>
  );
}
