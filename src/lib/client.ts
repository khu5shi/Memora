import { useRef, useState } from "react";
export const api = async <T = void>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> => {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-Memora": "1" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(data?.error || "Connection interrupted. Please try again.");
  return data;
};
export function useTask() {
  const working = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run(fn: () => Promise<void>) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  return { run, busy, error, setError };
}
export function download(url: string, file: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
}
export function link(slug: string, token?: string) {
  return location.origin + "/m/" + slug + (token ? "#invite=" + token : "");
}
export function sound() {
  if (localStorage.getItem("memora-audio") === "on") {
    const a = new Audio("/assets/chime.mp3");
    a.volume = 0.28;
    a.play().catch(() => {});
  }
}
