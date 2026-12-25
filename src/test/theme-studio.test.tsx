import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeStudio } from "@/features/theme-studio/ThemeStudio";
import {
  buildDeveloperMessage,
  buildPaletteJson,
  buildPalettePdf,
} from "@/features/theme-studio/exports";
import { LocalStorageThemeAdapter } from "@/features/theme-studio/local-storage-adapter";
import { isHexColor, starterPalette, type ThemePalette } from "@/features/theme-studio/model";
import { ThemeStudioService } from "@/features/theme-studio/service";
import { ThemePreview } from "@/features/theme-studio/ThemePreview";
import { applyPreviewPalette, clearPreviewPalette } from "@/features/theme-studio/preview-protocol";

const draftStorageKey = "adhira-theme-studio:drafts:v1";
const submissionStorageKey = "adhira-theme-studio:prepared-submissions:v1";

afterEach(() => {
  cleanup();
  window.localStorage.removeItem(draftStorageKey);
  window.localStorage.removeItem(submissionStorageKey);
  document.documentElement.removeAttribute("data-theme");
  clearPreviewPalette();
});

function createService() {
  return new ThemeStudioService(new LocalStorageThemeAdapter(window.localStorage));
}

describe("Theme Studio local services", () => {
  it("validates six-digit HEX values and preserves separate editable drafts", () => {
    expect(isHexColor("#12aBcF")).toBe(true);
    expect(isHexColor("#ABC")).toBe(false);
    expect(isHexColor("123456")).toBe(false);

    const service = createService();
    const first = service.saveDraft({
      name: "Client Sage",
      clientName: "A Client",
      palette: starterPalette,
    });
    const editedPalette: ThemePalette = { ...starterPalette, primaryBrand: "#112233" };
    const edited = service.saveDraft({
      id: first.id,
      name: first.name,
      clientName: first.clientName,
      palette: editedPalette,
    });
    const duplicate = service.duplicateDraft(edited);

    expect(edited.id).toBe(first.id);
    expect(edited.createdAt).toBe(first.createdAt);
    expect(duplicate.id).not.toBe(first.id);
    expect(duplicate.palette.primaryBrand).toBe("#112233");
    expect(createService().listDrafts()).toHaveLength(2);

    service.deleteDraft(first.id);
    expect(
      createService()
        .listDrafts()
        .map((draft) => draft.id),
    ).toEqual([duplicate.id]);
  });

  it("prepares a local submission with a valid JSON package, WhatsApp text, and PDF report", () => {
    const service = createService();
    const submission = service.prepareSubmission({
      themeName: "Client Forest",
      clientName: "",
      palette: starterPalette,
    });

    expect(submission.deliveryState).toBe("prepared_for_manual_share");
    expect(submission.colors).toHaveLength(10);
    expect(submission.colors.every(({ hex }) => isHexColor(hex))).toBe(true);
    expect(createService().listSubmissions()).toHaveLength(1);
    expect(service.parseImportedPalette(JSON.parse(buildPaletteJson(submission))).themeName).toBe(
      "Client Forest",
    );
    expect(buildDeveloperMessage(submission)).toContain("Primary Brand Colour: #3E7B27");
    expect(buildPalettePdf(submission)).toContain("%PDF-1.4");
    expect(buildPalettePdf(submission)).toContain("%%EOF");
  });

  it("loads the actual homepage in an iframe without styling the parent page", () => {
    const palette = { ...starterPalette, primaryBrand: "#112233" };
    render(<ThemePreview palette={palette} mode="mobile" />);
    const preview = screen.getByTitle("Actual Adhira Realtors website preview");

    expect(preview.tagName).toBe("IFRAME");
    expect(preview).toHaveAttribute("src", "/?theme-preview=1");
    expect(preview).toHaveStyle("width: 390px");
    expect(document.documentElement).not.toHaveAttribute("data-theme");
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("");
  });

  it("maps validated custom colors to the preview document's existing site tokens", () => {
    const palette = {
      ...starterPalette,
      primaryBrand: "#112233",
      mainBackground: "#AABBCC",
      button: "#DDEEFF",
    };

    expect(applyPreviewPalette(palette)).toBe(true);
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("#112233");
    expect(document.documentElement.style.getPropertyValue("--background")).toBe("#AABBCC");
    expect(document.documentElement.style.getPropertyValue("--cta")).toBe("#DDEEFF");
    expect(applyPreviewPalette({ ...palette, primaryBrand: "invalid" })).toBe(false);
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("#112233");
  });
});

describe("Theme Studio editor", () => {
  it("prepares a locally saved, validated theme submission for manual sharing", async () => {
    render(<ThemeStudio onBack={() => {}} />);
    const primaryHex = screen.getByRole("textbox", { name: "Primary Brand Colour" });
    const preview = screen.getByTitle("Actual Adhira Realtors website preview");

    fireEvent.change(primaryHex, { target: { value: "#123" } });
    expect(screen.getByRole("alert")).toHaveTextContent("6-digit HEX");
    expect(screen.getByRole("button", { name: "Save Theme" })).toBeDisabled();
    expect(preview).toHaveAttribute("src", "/?theme-preview=1");

    fireEvent.change(primaryHex, { target: { value: "#123456" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("");

    fireEvent.click(screen.getByRole("button", { name: "Send to Developer" }));
    await waitFor(() => {
      expect(screen.getByText(/prepared and saved locally/)).toBeInTheDocument();
    });
    const savedSubmissions = JSON.parse(
      window.localStorage.getItem(submissionStorageKey) ?? "[]",
    ) as {
      colors: Array<{ key: string; hex: string }>;
    }[];
    expect(savedSubmissions).toHaveLength(1);
    expect(savedSubmissions[0]?.colors.find(({ key }) => key === "primaryBrand")?.hex).toBe(
      "#123456",
    );
    expect(document.documentElement).not.toHaveAttribute("data-theme");
  });
});
