import { interpretQuery } from "./client.js";
import { executeAction } from "./actions.js";

export function setupAssistant({ getDataset, focus }) {
  const form = document.getElementById("aiSearchForm");
  const input = document.getElementById("aiQuery");
  const status = document.getElementById("aiStatus");
  const results = document.getElementById("aiResults");
  const submit = document.getElementById("aiSubmit");
  let generation = 0;

  function reset() {
    generation++;
    results.replaceChildren();
    status.textContent = "";
    submit.disabled = false;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    reset();
    const dataset = getDataset();
    const query = input.value.trim();
    if (!dataset || !query) {
      status.textContent = !dataset ? "Load a map dataset first." : "Enter a search request.";
      return;
    }

    const request = generation;
    submit.disabled = true;
    status.textContent = "Interpreting request locally…";
    try {
      const action = await interpretQuery(query);
      if (request !== generation || dataset !== getDataset()) return;
      if (action.action === "clarify") {
        status.textContent = "Please specify a place name or category, such as cafés or historical landmarks.";
        return;
      }
      if (action.action === "unsupported") {
        status.textContent = "Only place names and categories in the loaded map are supported; routing, distance and live information are unavailable.";
        return;
      }
      const matches = executeAction(action, dataset.searchIndex || []);
      status.textContent = matches.length
        ? `Found ${matches.length} matching POIs in the loaded dataset${matches.length > 20 ? " (first 20 shown)" : ""}.`
        : "No matching POIs in the loaded dataset.";
      for (const item of matches.slice(0, 20)) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = `${item.name} • ${item.type}`;
        button.addEventListener("click", () => {
          if (dataset === getDataset()) focus(item);
        });
        results.append(button);
      }
      if (matches.length === 1) focus(matches[0]);
    } catch (error) {
      if (request !== generation || dataset !== getDataset()) return;
      status.textContent = error instanceof TypeError || error.name === "TimeoutError"
        ? "Local AI service unavailable or timed out. Start FastAPI and Ollama. Ordinary search still works."
        : error.message;
    } finally {
      if (request === generation) submit.disabled = false;
    }
  });
  return { reset };
}
