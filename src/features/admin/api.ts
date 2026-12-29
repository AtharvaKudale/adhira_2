import { PROFILES, type MediaAsset, type Placement, type ProfileId } from "@/lib/media/types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(`/api/admin/${path}`, {
    method,
    ...(body === undefined
      ? {}
      : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = (await res
    .json()
    .catch(() => ({ error: "The server did not answer properly." }))) as T & { error?: string };
  if (!res.ok) throw new ApiError(data.error ?? "Something went wrong.", res.status);
  return data;
}

export type Result = { asset: MediaAsset; duplicate: boolean };
export type Step = "Uploading" | "Converting";

/** Sends the original file with progress; fetch can't report upload progress. */
export function sendFile(
  url: string,
  headers: Record<string, string>,
  file: Blob,
  onProgress: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.setRequestHeader("content-type", "application/octet-stream");
    xhr.upload.onprogress = (e) =>
      e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onerror = () => reject(new Error("The upload was interrupted. Try again."));
    xhr.onload = () => {
      if (xhr.status < 300) return resolve();
      let message = "The upload failed.";
      try {
        message = (JSON.parse(xhr.responseText) as { error?: string }).error ?? message;
      } catch {
        // Keep the general message.
      }
      reject(new Error(message));
    };
    xhr.send(file);
  });
}

export async function uploadImage(
  file: Blob,
  fileName: string,
  profile: ProfileId,
  onStep: (step: Step, percent: number) => void = () => {},
  text = { alt: "", caption: "" },
): Promise<Result> {
  const { asset, target } = await api<{
    asset: MediaAsset;
    target: { url: string; headers: Record<string, string> };
  }>("uploads", "POST", { fileName, size: file.size, profile, ...text });
  onStep("Uploading", 0);
  await sendFile(target.url, target.headers, file, (p) => onStep("Uploading", p));
  onStep("Converting", 100);
  return api<Result>(`uploads/${asset.id}/process`, "POST");
}

export const importImage = (url: string, profile: ProfileId) =>
  api<Result>("import", "POST", { url, profile });

export const savePlacements = (slot: string, items: Placement[] | null) =>
  api(`slots/${slot}`, "PUT", { items });

export const fileUrl = (a: MediaAsset, which: "original" | "full" | "thumb" = "thumb") =>
  `/api/admin/file/${a.id}/${which === "thumb" ? (a.variants[0]?.width ?? "full") : which}`;

export const formatBytes = (n: number) =>
  n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

export const profileLabel = (p: ProfileId) => PROFILES[p].label;
