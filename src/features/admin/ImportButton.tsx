import { useState } from "react";
import { api } from "./api";
import { Btn, Drawer, Notice, useAction } from "./ui";

type Result = {
  rows: number;
  ready: number;
  saved: number;
  problems: { row: number; message: string }[];
};
/** Checks the whole file first. Nothing is saved until the person has seen the result. */
export function ImportButton({
  what,
  onDone,
}: {
  what: "properties" | "leads";
  onDone: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const { busy, error, run } = useAction();
  const send = (body: string, commit: boolean) =>
    run(async () => {
      setResult(await api<Result>(`importfile/${what}`, "POST", { text: body, commit }));
      if (commit) await onDone();
    });
  return (
    <>
      <Btn
        onClick={() => {
          setOpen(true);
          setText("");
          setName("");
          setResult(null);
        }}
      >
        Import
      </Btn>
      {open && (
        <Drawer
          title={`Import ${what}`}
          hint={`Choose a CSV file. Use Export first to get a file with the right columns.${what === "properties" ? " New properties are added as drafts." : ""}`}
          onClose={() => setOpen(false)}
        >
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label="CSV file"
            className="block w-full text-sm"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setName(f.name);
              void f.text().then((t) => {
                setText(t);
                void send(t, false);
              });
            }}
          />
          {busy && (
            <p role="status" className="text-sm">
              Checking…
            </p>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          {result && (
            <div className="space-y-4 text-sm">
              <Notice>
                {result.saved > 0
                  ? `${result.saved} saved.`
                  : `${name}: ${result.ready} of ${result.rows} rows can be imported. Nothing is saved yet.`}
              </Notice>
              {result.problems.length > 0 && (
                <ul className="space-y-1.5">
                  {result.problems.map((p, i) => (
                    <li key={i}>
                      Row {p.row}: {p.message}
                    </li>
                  ))}
                </ul>
              )}
              {result.saved === 0 && result.ready > 0 && (
                <Btn kind="primary" disabled={busy} onClick={() => void send(text, true)}>
                  Import {result.ready} {result.ready === 1 ? "row" : "rows"}
                </Btn>
              )}
            </div>
          )}
        </Drawer>
      )}
    </>
  );
}
