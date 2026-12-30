"use client";
import { useState } from "react";
import { ThemePicker } from "./Magic";
import type { Draft } from "@/lib/shared";
export function Themes() {
  const [theme, set] = useState<Draft["theme"]>("midnight");
  return <ThemePicker theme={theme} change={set} />;
}
