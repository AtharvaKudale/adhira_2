import {
  isThemePalette,
  parsePaletteDocument,
  type ThemeDraft,
  type ThemeStudioRepository,
  type ThemeSubmission,
} from "./model";

const DRAFTS_KEY = "adhira-theme-studio:drafts:v1";
const SUBMISSIONS_KEY = "adhira-theme-studio:prepared-submissions:v1";

function isThemeDraft(value: unknown): value is ThemeDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Record<string, unknown>;
  return (
    typeof draft["id"] === "string" &&
    typeof draft["name"] === "string" &&
    typeof draft["clientName"] === "string" &&
    isThemePalette(draft["palette"]) &&
    typeof draft["createdAt"] === "string" &&
    typeof draft["updatedAt"] === "string"
  );
}

function isThemeSubmission(value: unknown): value is ThemeSubmission {
  if (!value || typeof value !== "object") return false;
  const submission = value as Record<string, unknown>;
  return (
    submission["format"] === "adhira-theme-palette" &&
    submission["schemaVersion"] === 1 &&
    typeof submission["submissionId"] === "string" &&
    submission["deliveryState"] === "prepared_for_manual_share" &&
    typeof submission["themeName"] === "string" &&
    typeof submission["clientName"] === "string" &&
    typeof submission["preparedAt"] === "string" &&
    parsePaletteDocument(value) !== null &&
    !!submission["preview"] &&
    typeof submission["preview"] === "object"
  );
}

export class LocalStorageThemeAdapter implements ThemeStudioRepository {
  constructor(private readonly storage?: Storage) {}

  private getStorage() {
    return this.storage ?? window.localStorage;
  }

  private readCollection<T>(key: string, isItem: (value: unknown) => value is T): T[] {
    const raw = this.getStorage().getItem(key);
    if (!raw) return [];

    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Saved Theme Studio data could not be read: ${detail}`);
    }

    if (!Array.isArray(value) || !value.every(isItem)) {
      throw new Error(
        "Saved Theme Studio data has an invalid format. Export anything important before clearing it.",
      );
    }
    return value;
  }

  private writeCollection(key: string, value: unknown[]) {
    try {
      this.getStorage().setItem(key, JSON.stringify(value));
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Theme Studio data could not be saved in this browser: ${detail}`);
    }
  }

  listDrafts() {
    return this.readCollection(DRAFTS_KEY, isThemeDraft);
  }

  saveDraft(draft: ThemeDraft) {
    const drafts = this.listDrafts();
    const index = drafts.findIndex((item) => item.id === draft.id);
    if (index === -1) drafts.unshift(draft);
    else drafts[index] = draft;
    this.writeCollection(DRAFTS_KEY, drafts);
  }

  deleteDraft(id: string) {
    this.writeCollection(
      DRAFTS_KEY,
      this.listDrafts().filter((draft) => draft.id !== id),
    );
  }

  listSubmissions() {
    return this.readCollection(SUBMISSIONS_KEY, isThemeSubmission);
  }

  saveSubmission(submission: ThemeSubmission) {
    this.writeCollection(SUBMISSIONS_KEY, [submission, ...this.listSubmissions()]);
  }
}
