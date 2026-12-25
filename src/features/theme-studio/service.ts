import { LocalStorageThemeAdapter } from "./local-storage-adapter";
import {
  colorEntries,
  isThemePalette,
  parsePaletteDocument,
  type PaletteDocument,
  type ThemeDraft,
  type ThemePalette,
  type ThemeStudioRepository,
  type ThemeSubmission,
} from "./model";

function createId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `theme-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

function cleanText(value: string, label: string, required: boolean) {
  const text = value.trim().slice(0, 100);
  if (required && !text) throw new Error(`${label} is required.`);
  return text;
}

export function createPaletteDocument(input: {
  themeName: string;
  clientName: string;
  palette: ThemePalette;
  preparedAt?: string;
}): PaletteDocument {
  const themeName = cleanText(input.themeName, "Theme name", true);
  const clientName = cleanText(input.clientName, "Client name", false);
  if (!isThemePalette(input.palette)) {
    throw new Error("Enter valid six-digit HEX colours before continuing.");
  }

  return {
    format: "adhira-theme-palette",
    schemaVersion: 1,
    themeName,
    clientName,
    preparedAt: input.preparedAt ?? new Date().toISOString(),
    colors: colorEntries(input.palette),
    preview: {
      title: "Isolated responsive website preview",
      description:
        "A local preview of Adhira Realtors using the selected palette. It does not change an official theme.",
      modes: ["desktop", "tablet", "mobile"],
    },
  };
}

export class ThemeStudioService {
  constructor(private readonly repository: ThemeStudioRepository) {}

  listDrafts() {
    return this.repository.listDrafts();
  }

  saveDraft(input: {
    id?: string;
    name: string;
    clientName: string;
    palette: ThemePalette;
  }): ThemeDraft {
    const name = cleanText(input.name, "Theme name", true);
    const clientName = cleanText(input.clientName, "Client name", false);
    if (!isThemePalette(input.palette)) {
      throw new Error("Enter a valid six-digit HEX value for each colour.");
    }

    const existing = input.id
      ? this.repository.listDrafts().find((draft) => draft.id === input.id)
      : undefined;
    const now = new Date().toISOString();
    const draft: ThemeDraft = {
      id: existing?.id ?? createId(),
      name,
      clientName,
      palette: { ...input.palette },
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.repository.saveDraft(draft);
    return draft;
  }

  duplicateDraft(draft: ThemeDraft): ThemeDraft {
    return this.saveDraft({
      name: `${draft.name} copy`.slice(0, 100),
      clientName: draft.clientName,
      palette: draft.palette,
    });
  }

  deleteDraft(id: string) {
    this.repository.deleteDraft(id);
  }

  listSubmissions() {
    return this.repository.listSubmissions();
  }

  prepareSubmission(input: {
    themeName: string;
    clientName: string;
    palette: ThemePalette;
  }): ThemeSubmission {
    const submission: ThemeSubmission = {
      ...createPaletteDocument(input),
      submissionId: createId(),
      deliveryState: "prepared_for_manual_share",
    };
    this.repository.saveSubmission(submission);
    return submission;
  }

  parseImportedPalette(input: unknown): PaletteDocument {
    const document = parsePaletteDocument(input);
    if (!document) {
      throw new Error("This file is not a valid Adhira Theme Studio palette JSON.");
    }
    return document;
  }
}

export const themeStudioService = new ThemeStudioService(new LocalStorageThemeAdapter());
