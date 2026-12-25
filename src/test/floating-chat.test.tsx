import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Footer } from "@/components/site/Footer";
import { ThemeProvider } from "@/context/ThemeProvider";

afterEach(() => {
  cleanup();
  Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
});

describe("Floating chat", () => {
  it("stays hidden at the opening and appears after scrolling, then hides on return", () => {
    render(
      <ThemeProvider>
        <Footer />
      </ThemeProvider>,
    );
    const chat = screen.getByLabelText("Chat with Adhira Realtors on WhatsApp");
    expect(chat).toHaveAttribute("aria-hidden", "true");
    expect(chat).toHaveAttribute("tabindex", "-1");
    act(() => {
      Object.defineProperty(window, "scrollY", { configurable: true, value: 120 });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(chat).toHaveAttribute("aria-hidden", "false");
    expect(chat).toHaveAttribute("tabindex", "0");
    act(() => {
      Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
      window.dispatchEvent(new Event("scroll"));
    });
    expect(chat).toHaveAttribute("aria-hidden", "true");
  });
});