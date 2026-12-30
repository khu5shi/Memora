// @vitest-environment jsdom
import { it, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Themes } from "@/components/Themes";
it("switches the live sky preview with accessible controls", () => {
  render(<Themes />);
  const btn = screen.getByRole("button", { name: "Winter Glow" });
  fireEvent.click(btn);
  expect(btn.getAttribute("aria-pressed")).toEqual("true");
  expect(
    screen.getByText("Midnight Magic").getAttribute("aria-pressed"),
  ).toEqual("false");
});
