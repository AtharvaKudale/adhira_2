import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeSwitcher } from "@/components/site/ThemeSwitcher";
import { ThemeProvider } from "@/context/ThemeProvider";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

function renderThemeSwitcher() {
  return render(
    <ThemeProvider>
      <ThemeSwitcher />
    </ThemeProvider>,
  );
}

describe("Theme switcher", () => {
  it("switches between all themes immediately and persists the selection", async () => {
    renderThemeSwitcher();
    await waitFor(() => expect(document.documentElement).toHaveAttribute("data-theme", "v1"));

    fireEvent.click(screen.getByRole("button", { name: "Website themes" }));
    const applyTheme = (name: string) => {
      const card = screen.getByRole("article", { name });
      fireEvent.click(within(card).getByRole("button", { name: "Apply Theme" }));
    };

    applyTheme("Forest Green & Lime");
    expect(document.documentElement).toHaveAttribute("data-theme", "v2");
    expect(window.localStorage.getItem("adhira-realtors-theme")).toBe("v2");

    applyTheme("Emerald & Earth");
    expect(document.documentElement).toHaveAttribute("data-theme", "v3");

    applyTheme("Original Sage & Stone");
    expect(document.documentElement).toHaveAttribute("data-theme", "v1");
    expect(window.localStorage.getItem("adhira-realtors-theme")).toBe("v1");
  });

  it("restores the saved theme when the provider mounts", async () => {
    window.localStorage.setItem("adhira-realtors-theme", "v3");

    renderThemeSwitcher();

    await waitFor(() => expect(document.documentElement).toHaveAttribute("data-theme", "v3"));
    fireEvent.click(screen.getByRole("button", { name: "Website themes" }));
    expect(screen.getByRole("status")).toHaveTextContent("Currently active");
    expect(screen.getAllByRole("button", { name: "Apply Theme" })[2]).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
