import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Check, Copy, Download, FileUp, RotateCcw, Save, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  buildDeveloperMessage,
  buildHexSummary,
  buildPaletteJson,
  buildPalettePdf,
  copyHexes,
  downloadTextFile,
} from "./exports";
import { ColorWheel } from "./ColorWheel";
import { hexToHsv } from "./color-utils";
import { ThemePreview, type PreviewMode } from "./ThemePreview";
import {
  isHexColor,
  paletteFromEntries,
  starterPalette,
  themeColorFields,
  type ThemeColorKey,
  type ThemePalette,
  type ThemeSubmission,
} from "./model";
import { createPaletteDocument, themeStudioService } from "./service";

type Props = { onBack: () => void };
type ColorErrors = Partial<Record<ThemeColorKey, string>>;

function displayError(error: unknown) {
  return error instanceof Error ? error.message : "Theme Studio could not complete that action.";
}

function fileName(value: string) {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "custom-theme"
  );
}

export function ThemeStudio({ onBack }: Props) {
  const [themeName, setThemeName] = useState("My Custom Theme");
  const [clientName, setClientName] = useState("");
  const [palette, setPalette] = useState<ThemePalette>({ ...starterPalette });
  const [hexInputs, setHexInputs] = useState<ThemePalette>({ ...starterPalette });
  const [errors, setErrors] = useState<ColorErrors>({});
  const [activeColor, setActiveColor] = useState<ThemeColorKey>("primaryBrand");
  const [brightness, setBrightness] = useState(
    Math.round(hexToHsv(starterPalette.primaryBrand).value * 100),
  );
  const [drafts, setDrafts] = useState(
    () => [] as ReturnType<typeof themeStudioService.listDrafts>,
  );
  const [submissions, setSubmissions] = useState(
    () => [] as ReturnType<typeof themeStudioService.listSubmissions>,
  );
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);
  const [selectedDraftId, setSelectedDraftId] = useState("");
  const [selectedSubmissionId, setSelectedSubmissionId] = useState("");
  const [preparedSubmission, setPreparedSubmission] = useState<ThemeSubmission | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("desktop");
  const [isDirty, setIsDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [storageReady, setStorageReady] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);

  const refreshStorage = useCallback(() => {
    try {
      setDrafts(themeStudioService.listDrafts());
      setSubmissions(themeStudioService.listSubmissions());
      setStorageReady(true);
    } catch (error) {
      console.error("Unable to load local Theme Studio data.", error);
      setStorageReady(true);
      setNotice(displayError(error));
    }
  }, []);

  useEffect(() => {
    refreshStorage();
  }, [refreshStorage]);

  const updateColor = (key: ThemeColorKey, color: string) => {
    const normalized = color.toUpperCase();
    setPalette((current) => ({ ...current, [key]: normalized }));
    setHexInputs((current) => ({ ...current, [key]: normalized }));
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setIsDirty(true);
    setPreparedSubmission(null);
  };

  const updateHexInput = (key: ThemeColorKey, value: string) => {
    const normalizedInput = value.toUpperCase();
    setHexInputs((current) => ({ ...current, [key]: normalizedInput }));
    if (isHexColor(normalizedInput)) {
      setPalette((current) => ({ ...current, [key]: normalizedInput }));
      setErrors((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    } else {
      setErrors((current) => ({
        ...current,
        [key]: "Enter a 6-digit HEX colour, for example #335A2D.",
      }));
    }
    setIsDirty(true);
    setPreparedSubmission(null);
  };

  const selectWheelColor = (key: ThemeColorKey) => {
    setActiveColor(key);
    setBrightness(Math.max(15, Math.round(hexToHsv(palette[key]).value * 100)));
  };

  const resetColor = (key: ThemeColorKey) => updateColor(key, starterPalette[key]);

  const resetTheme = () => {
    setPalette({ ...starterPalette });
    setHexInputs({ ...starterPalette });
    setErrors({});
    setBrightness(Math.round(hexToHsv(starterPalette[activeColor]).value * 100));
    setIsDirty(true);
    setPreparedSubmission(null);
    setNotice("Colours reset to the Theme Studio starter palette. Save to update a draft.");
  };

  const loadDraft = (id: string) => {
    const draft = drafts.find((item) => item.id === id);
    if (!draft) return;
    if (isDirty && !window.confirm("Discard your unsaved changes and open this saved draft?"))
      return;

    setCurrentDraftId(draft.id);
    setSelectedDraftId(draft.id);
    setThemeName(draft.name);
    setClientName(draft.clientName);
    setPalette({ ...draft.palette });
    setHexInputs({ ...draft.palette });
    setErrors({});
    setPreparedSubmission(null);
    setIsDirty(false);
    setNotice(`Opened "${draft.name}" from local drafts.`);
  };

  const startNewTheme = () => {
    if (isDirty && !window.confirm("Discard your unsaved changes and start a new theme?")) return;
    setCurrentDraftId(null);
    setSelectedDraftId("");
    setThemeName("My Custom Theme");
    setClientName("");
    setPalette({ ...starterPalette });
    setHexInputs({ ...starterPalette });
    setErrors({});
    setPreparedSubmission(null);
    setIsDirty(false);
    setNotice("Started a new local theme draft.");
  };

  const saveTheme = () => {
    if (Object.keys(errors).length > 0) {
      setNotice("Fix the invalid HEX values before saving this theme.");
      return;
    }
    try {
      const saved = themeStudioService.saveDraft({
        ...(currentDraftId ? { id: currentDraftId } : {}),
        name: themeName,
        clientName,
        palette,
      });
      setCurrentDraftId(saved.id);
      setSelectedDraftId(saved.id);
      setIsDirty(false);
      setNotice(`"${saved.name}" saved in this browser only.`);
      refreshStorage();
    } catch (error) {
      console.error("Unable to save the local theme draft.", error);
      setNotice(displayError(error));
    }
  };

  const duplicateTheme = () => {
    if (Object.keys(errors).length > 0) {
      setNotice("Fix the invalid HEX values before duplicating this theme.");
      return;
    }
    try {
      const duplicate = themeStudioService.saveDraft({
        name: `${themeName} copy`,
        clientName,
        palette,
      });
      setCurrentDraftId(duplicate.id);
      setSelectedDraftId(duplicate.id);
      setThemeName(duplicate.name);
      setIsDirty(false);
      setNotice(`Created "${duplicate.name}" as a separate local draft.`);
      refreshStorage();
    } catch (error) {
      console.error("Unable to duplicate the local theme draft.", error);
      setNotice(displayError(error));
    }
  };

  const deleteTheme = () => {
    const id = currentDraftId ?? selectedDraftId;
    if (!id) {
      setNotice("Save a theme before deleting a draft.");
      return;
    }
    const draft = drafts.find((item) => item.id === id);
    if (!draft || !window.confirm(`Delete the local draft "${draft.name}"?`)) return;

    try {
      themeStudioService.deleteDraft(id);
      if (id === currentDraftId) {
        setCurrentDraftId(null);
        setThemeName("My Custom Theme");
        setClientName("");
        setPalette({ ...starterPalette });
        setHexInputs({ ...starterPalette });
        setErrors({});
        setPreparedSubmission(null);
        setIsDirty(false);
      }
      setSelectedDraftId("");
      setNotice(`Deleted "${draft.name}" from this browser.`);
      refreshStorage();
    } catch (error) {
      console.error("Unable to delete the local theme draft.", error);
      setNotice(displayError(error));
    }
  };

  const copyText = async (value: string, successMessage: string) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
      await navigator.clipboard.writeText(value);
      setNotice(successMessage);
    } catch (error) {
      console.error("Unable to copy the theme value.", error);
      setNotice("Copy was unavailable. Select the displayed HEX value and copy it manually.");
    }
  };

  const makeDocument = () => createPaletteDocument({ themeName, clientName, palette });

  const downloadPalette = () => {
    try {
      const document = makeDocument();
      downloadTextFile(
        `${fileName(themeName)}-palette.json`,
        buildPaletteJson(document),
        "application/json",
      );
      setNotice("Palette JSON downloaded.");
    } catch (error) {
      console.error("Unable to create the palette JSON.", error);
      setNotice(displayError(error));
    }
  };

  const downloadPdf = () => {
    try {
      const document = makeDocument();
      downloadTextFile(
        `${fileName(themeName)}-palette.pdf`,
        buildPalettePdf(document),
        "application/pdf",
      );
      setNotice("Palette report downloaded as PDF.");
    } catch (error) {
      console.error("Unable to create the palette PDF.", error);
      setNotice(displayError(error));
    }
  };

  const prepareForDeveloper = () => {
    if (Object.keys(errors).length > 0) {
      setNotice("Fix the invalid HEX values before preparing a submission.");
      return;
    }
    try {
      const submission = themeStudioService.prepareSubmission({ themeName, clientName, palette });
      setPreparedSubmission(submission);
      setNotice(
        "Submission prepared and saved locally. Choose a sharing option below; it has not been sent.",
      );
      refreshStorage();
    } catch (error) {
      console.error("Unable to prepare the local palette submission.", error);
      setNotice(displayError(error));
    }
  };

  const reviewSavedSubmission = () => {
    const submission = submissions.find((item) => item.submissionId === selectedSubmissionId);
    if (!submission) return;
    const loadedPalette = paletteFromEntries(submission.colors);
    if (!loadedPalette) {
      setNotice("This saved submission contains invalid colour data.");
      return;
    }
    setCurrentDraftId(null);
    setThemeName(submission.themeName);
    setClientName(submission.clientName);
    setPalette(loadedPalette);
    setHexInputs({ ...loadedPalette });
    setErrors({});
    setPreparedSubmission(submission);
    setIsDirty(false);
    setNotice("Loaded a locally prepared submission for preview. It is not approved or published.");
  };

  const importSubmission = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    const input = event.currentTarget;
    try {
      const payload: unknown = JSON.parse(await file.text());
      const imported = themeStudioService.parseImportedPalette(payload);
      const importedPalette = paletteFromEntries(imported.colors);
      if (!importedPalette)
        throw new Error("This palette does not include all ten valid HEX colours.");

      setCurrentDraftId(null);
      setSelectedDraftId("");
      setThemeName(imported.themeName);
      setClientName(imported.clientName);
      setPalette(importedPalette);
      setHexInputs({ ...importedPalette });
      setErrors({});
      setPreparedSubmission(null);
      setIsDirty(true);
      setNotice(
        `Imported "${imported.themeName}" for local review. No approval or publishing occurred.`,
      );
    } catch (error) {
      console.error("Unable to import the palette JSON.", error);
      setNotice(displayError(error));
    } finally {
      input.value = "";
    }
  };

  const shareWithDevice = async (submission: ThemeSubmission) => {
    const text = buildDeveloperMessage(submission);
    if (!navigator.share) {
      await copyText(
        text,
        "Device sharing is unavailable; the message was copied for manual sharing.",
      );
      return;
    }
    try {
      await navigator.share({ title: `Theme palette: ${submission.themeName}`, text });
      setNotice("The share sheet completed. Recipient delivery is not verified by this demo.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setNotice("Sharing was cancelled. Nothing was sent.");
        return;
      }
      console.error("Unable to open the device share sheet.", error);
      setNotice("Device sharing failed. Use WhatsApp, download, or copy the palette instead.");
    }
  };

  const openWhatsApp = (submission: ThemeSubmission) => {
    const url = `https://wa.me/?text=${encodeURIComponent(buildDeveloperMessage(submission))}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setNotice(
      "A WhatsApp message draft was opened if supported. Press Send in WhatsApp; this page does not send it.",
    );
  };

  const hasInvalidInput = Object.keys(errors).length > 0;

  return (
    <div className="theme-studio">
      <header className="theme-studio__header">
        <div>
          <p className="theme-studio__demo-label">Client Theme Studio - Demo Mode</p>
          <h2 className="font-display text-3xl font-medium text-primary sm:text-4xl">
            Create Your Own Theme
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            Design a palette and preview it in isolation. Drafts and prepared submissions stay in
            this browser; share a submission manually with the developer for review.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onBack}>
          Back to official themes
        </Button>
      </header>

      {!storageReady && (
        <p className="text-sm text-muted-foreground" role="status">
          Loading local drafts...
        </p>
      )}

      <div className="theme-studio__layout">
        <section className="theme-studio__editor" aria-label="Custom theme editor">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="theme-studio__field">
              Theme name
              <input
                maxLength={100}
                onChange={(event) => {
                  setThemeName(event.target.value);
                  setIsDirty(true);
                  setPreparedSubmission(null);
                }}
                value={themeName}
              />
            </label>
            <label className="theme-studio__field">
              Client name <span className="text-muted-foreground">(optional)</span>
              <input
                autoComplete="name"
                maxLength={100}
                onChange={(event) => {
                  setClientName(event.target.value);
                  setIsDirty(true);
                  setPreparedSubmission(null);
                }}
                value={clientName}
              />
            </label>
          </div>

          <section className="theme-studio__wheel-panel" aria-label="Interactive colour wheel">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-medium">Colour wheel</h3>
                <p className="text-xs text-muted-foreground">
                  Adjusting: {themeColorFields.find((field) => field.key === activeColor)?.label}
                </p>
              </div>
              <span
                className="theme-studio__hex-chip"
                style={{ backgroundColor: palette[activeColor] }}
              >
                {palette[activeColor]}
              </span>
            </div>
            <ColorWheel
              brightness={brightness}
              label={
                themeColorFields.find((field) => field.key === activeColor)?.label ?? activeColor
              }
              onBrightnessChange={setBrightness}
              onChange={(color) => updateColor(activeColor, color)}
              value={palette[activeColor]}
            />
          </section>

          <div className="theme-studio__section-heading">
            <div>
              <h3 className="font-medium">Palette colours</h3>
              <p className="text-xs text-muted-foreground">
                Use the wheel, a native colour picker, or enter a HEX value.
              </p>
            </div>
            <span className="text-xs text-muted-foreground">{themeColorFields.length} colours</span>
          </div>

          <div className="theme-studio__colour-list">
            {themeColorFields.map(({ key, label }) => {
              const errorId = `theme-color-error-${key}`;
              return (
                <article
                  key={key}
                  className={cn(
                    "theme-studio__colour-row",
                    activeColor === key && "theme-studio__colour-row--active",
                  )}
                >
                  <div className="theme-studio__colour-title">
                    <button
                      type="button"
                      aria-pressed={activeColor === key}
                      className="theme-studio__colour-swatch"
                      onClick={() => selectWheelColor(key)}
                      style={{ backgroundColor: palette[key] }}
                      title={`Edit ${label} with the colour wheel`}
                    >
                      <span className="sr-only">Select {label} for the colour wheel</span>
                    </button>
                    <label htmlFor={`theme-hex-${key}`}>{label}</label>
                    <span className="theme-studio__colour-picker">
                      <input
                        aria-label={`Pick ${label}`}
                        onChange={(event) => updateColor(key, event.target.value)}
                        type="color"
                        value={palette[key]}
                      />
                    </span>
                  </div>
                  <div className="theme-studio__hex-row">
                    <input
                      id={`theme-hex-${key}`}
                      aria-describedby={errors[key] ? errorId : undefined}
                      aria-invalid={Boolean(errors[key])}
                      autoCapitalize="characters"
                      className="theme-studio__hex-input"
                      maxLength={7}
                      onBlur={() => {
                        if (isHexColor(hexInputs[key])) {
                          setHexInputs((current) => ({
                            ...current,
                            [key]: current[key].toUpperCase(),
                          }));
                        }
                      }}
                      onChange={(event) => updateHexInput(key, event.target.value)}
                      spellCheck={false}
                      value={hexInputs[key]}
                    />
                    <button
                      type="button"
                      aria-label={`Copy ${label} HEX`}
                      className="theme-studio__icon-button"
                      onClick={() =>
                        void copyText(palette[key], `${label} ${palette[key]} copied.`)
                      }
                    >
                      <Copy aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Reset ${label}`}
                      className="theme-studio__icon-button"
                      onClick={() => resetColor(key)}
                    >
                      <RotateCcw aria-hidden className="size-4" />
                    </button>
                  </div>
                  {errors[key] && (
                    <p id={errorId} className="theme-studio__field-error" role="alert">
                      {errors[key]}
                    </p>
                  )}
                </article>
              );
            })}
          </div>

          <div className="theme-studio__actions">
            <Button type="button" onClick={saveTheme} disabled={hasInvalidInput}>
              <Save aria-hidden className="mr-2 size-4" />
              Save Theme
            </Button>
            <Button type="button" variant="outline" onClick={resetTheme}>
              <RotateCcw aria-hidden className="mr-2 size-4" />
              Reset Theme
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={downloadPalette}
              disabled={hasInvalidInput}
            >
              <Download aria-hidden className="mr-2 size-4" />
              Download Palette
            </Button>
            <Button type="button" onClick={prepareForDeveloper} disabled={hasInvalidInput}>
              <Send aria-hidden className="mr-2 size-4" />
              Send to Developer
            </Button>
          </div>

          <div className="theme-studio__saved-panel">
            <div className="theme-studio__section-heading">
              <div>
                <h3 className="font-medium">Your local themes</h3>
                <p className="text-xs text-muted-foreground">Only saved in this browser.</p>
              </div>
              <button type="button" className="theme-studio__text-button" onClick={startNewTheme}>
                New theme
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Saved custom themes"
                className="theme-studio__select min-w-0 flex-1"
                onChange={(event) => setSelectedDraftId(event.target.value)}
                value={selectedDraftId}
              >
                <option value="">Select a saved draft</option>
                {drafts.map((draft) => (
                  <option key={draft.id} value={draft.id}>
                    {draft.name}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                disabled={!selectedDraftId}
                onClick={() => loadDraft(selectedDraftId)}
              >
                Open
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={duplicateTheme}
                disabled={hasInvalidInput}
              >
                Duplicate current
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={deleteTheme}
                disabled={!currentDraftId && !selectedDraftId}
              >
                <Trash2 aria-hidden className="mr-2 size-4" />
                Delete selected
              </Button>
            </div>
          </div>

          <section className="theme-studio__saved-panel" aria-label="Developer demo tools">
            <div className="theme-studio__section-heading">
              <div>
                <h3 className="font-medium">Local submission review</h3>
                <p className="text-xs text-muted-foreground">
                  Import a JSON palette received from a client. Demo mode has no account roles or
                  server.
                </p>
              </div>
              <FileUp aria-hidden className="size-5 text-primary" />
            </div>
            <input
              ref={importInput}
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => void importSubmission(event)}
              type="file"
            />
            <Button type="button" variant="outline" onClick={() => importInput.current?.click()}>
              Import received JSON for local review
            </Button>
            {submissions.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                <select
                  aria-label="Prepared local submissions"
                  className="theme-studio__select min-w-0 flex-1"
                  onChange={(event) => setSelectedSubmissionId(event.target.value)}
                  value={selectedSubmissionId}
                >
                  <option value="">Select a locally prepared submission</option>
                  {submissions.map((submission) => (
                    <option key={submission.submissionId} value={submission.submissionId}>
                      {submission.themeName} -{" "}
                      {new Date(submission.preparedAt).toLocaleDateString()}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!selectedSubmissionId}
                  onClick={reviewSavedSubmission}
                >
                  Review
                </Button>
              </div>
            )}
          </section>
        </section>

        <section className="theme-studio__preview-panel" aria-label="Live custom theme preview">
          <div className="theme-studio__section-heading">
            <div>
              <h3 className="font-medium">Live website preview</h3>
              <p className="text-xs text-muted-foreground">
                Isolated preview only - official website colours are unchanged.
              </p>
            </div>
            <div className="theme-studio__preview-modes" aria-label="Preview size">
              {(["desktop", "tablet", "mobile"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={previewMode === mode}
                  className={cn(
                    "theme-studio__mode-button",
                    previewMode === mode && "theme-studio__mode-button--active",
                  )}
                  onClick={() => setPreviewMode(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
          <div
            className={`theme-studio__preview-frame theme-studio__preview-frame--${previewMode}`}
          >
            <ThemePreview mode={previewMode} palette={palette} />
          </div>
          {preparedSubmission && (
            <section
              className="theme-studio__submission"
              aria-label="Prepared developer submission"
            >
              <div>
                <p className="theme-studio__demo-label">Prepared locally - not sent</p>
                <h3 className="mt-1 font-display text-2xl">{preparedSubmission.themeName}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(preparedSubmission.preparedAt).toLocaleString()} · Manual developer
                  review required
                </p>
                <div
                  className="theme-studio__submission-swatches"
                  aria-label="Submission colour swatches"
                >
                  {preparedSubmission.colors.map((color) => (
                    <span
                      key={color.key}
                      aria-label={`${color.name} ${color.hex}`}
                      style={{ backgroundColor: color.hex }}
                      title={`${color.name}: ${color.hex}`}
                    />
                  ))}
                </div>
                <pre className="theme-studio__submission-hex">
                  {buildHexSummary(preparedSubmission)}
                </pre>
              </div>
              <div className="theme-studio__submission-actions">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void copyText(copyHexes(preparedSubmission), "All ten HEX values copied.")
                  }
                >
                  <Copy aria-hidden className="mr-2 size-4" />
                  Copy all HEX codes
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    downloadTextFile(
                      `${fileName(preparedSubmission.themeName)}-submission.json`,
                      buildPaletteJson(preparedSubmission),
                      "application/json",
                    )
                  }
                >
                  <Download aria-hidden className="mr-2 size-4" />
                  Download JSON
                </Button>
                <Button type="button" variant="outline" onClick={downloadPdf}>
                  <Download aria-hidden className="mr-2 size-4" />
                  Download PDF report
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openWhatsApp(preparedSubmission)}
                >
                  WhatsApp draft
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void shareWithDevice(preparedSubmission)}
                >
                  Share with device
                </Button>
              </div>
            </section>
          )}
        </section>
      </div>

      <div className="theme-studio__notice" role="status" aria-live="polite">
        {notice && (
          <>
            <Check aria-hidden className="size-4 shrink-0" />
            <span>{notice}</span>
          </>
        )}
      </div>

      <details className="theme-studio__disclaimer">
        <summary>About Demo Mode and manual submissions</summary>
        <p>
          Custom themes and prepared submissions are stored only in this browser. Nothing is sent to
          a server, and custom colours never modify or publish an official theme. Use a sharing
          option and complete the action in your chosen app to send the palette to the developer.
        </p>
      </details>
    </div>
  );
}
