import { useRef } from "react";
import { FileText, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, formatBytes, sendFile } from "./api";
import { Btn, Empty, formatWhen, Notice, panel, State, useAction, useConfirm, useLoad } from "./ui";

type File_ = { id: string; name: string; size: number; at: string; by: string };
/** Private files. Visitors can never open them. */
export function Files({
  owner,
  id,
  canAdd,
  canRemove,
}: {
  owner: "property" | "customer" | "deal";
  id: string;
  canAdd: boolean;
  canRemove: boolean;
}) {
  const list = useLoad<File_[]>(`files/${owner}/${id}`);
  const input = useRef<HTMLInputElement>(null);
  const { busy, error, run } = useAction();
  const { confirm, dialog } = useConfirm();
  return (
    <section className={cn(panel, "space-y-4 p-5 sm:p-6")} aria-label="Documents">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-primary">Private documents</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            PDF, Word, Excel, JPG or PNG, up to 10 MB. Only staff with access can open them.
          </p>
        </div>
        {canAdd && (
          <>
            <input
              ref={input}
              type="file"
              multiple
              hidden
              accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg"
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = "";
                void run(async () => {
                  for (const f of files)
                    await sendFile(
                      `/api/admin/files/${owner}/${id}?name=${encodeURIComponent(f.name)}`,
                      {},
                      f,
                      () => undefined,
                    );
                }).then(() => list.reload());
              }}
            />
            <Btn kind="primary" disabled={busy} onClick={() => input.current?.click()}>
              <Upload className="size-4" aria-hidden /> {busy ? "Adding…" : "Add documents"}
            </Btn>
          </>
        )}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <State of={list}>
        {list.data?.length === 0 ? (
          <Empty>No documents yet.</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {list.data?.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <a
                    href={`/api/admin/files/open/${f.id}`}
                    className="font-medium break-all text-primary hover:underline"
                  >
                    {f.name}
                  </a>
                  <span className="block text-xs text-muted-foreground">
                    {formatBytes(f.size)}, added {formatWhen(f.at)} by {f.by}
                  </span>
                </span>
                {canRemove && (
                  <Btn
                    kind="danger"
                    onClick={() =>
                      void confirm({
                        title: "Delete this document?",
                        text: `${f.name} is deleted forever.`,
                        action: "Delete",
                        danger: true,
                      }).then(async (yes) => {
                        if (yes === null) return;
                        await run(() => api(`files/${f.id}`, "DELETE"));
                        await list.reload();
                      })
                    }
                  >
                    Delete
                  </Btn>
                )}
              </li>
            ))}
          </ul>
        )}
      </State>
      {dialog}
    </section>
  );
}
