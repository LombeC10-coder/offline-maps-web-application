import { validateAction } from "./actions.js";

export async function interpretQuery(query, fetchImpl = fetch) {
  const response = await fetchImpl("http://127.0.0.1:8000/api/interpret", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(95000),
    cache: "no-store",
  });
  if (!response.ok) {
    if (response.status === 503) throw new Error("Local model unavailable. Start Ollama and download the configured model.");
    if (response.status === 502) throw new Error("The model returned an invalid action. Try a simpler search.");
    throw new Error("Local AI request failed. Try again.");
  }
  return validateAction(await response.json());
}
