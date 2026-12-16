# Local AI map assistant (milestone 1)

Search a loaded map by natural-language place name or POI category. This is a
constrained LLM-to-action workflow, not a routing engine or a general chatbot.

## First-time setup

Requires Python 3.10+, Node.js 18+ for JavaScript tests, and a local Ollama
installation (see https://ollama.com/). Install dependencies and download the
model while connected to the internet.

From the repository root:

```sh
python -m venv .venv
# Linux/macOS:
source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -r ai_backend/requirements.txt
ollama pull qwen2.5:3b
```

Start Ollama (if the desktop app already runs, this step is unnecessary):

```sh
ollama serve
```

In another terminal with the virtual environment active:

```sh
python -m uvicorn ai_backend.main:app --host 127.0.0.1 --port 8000
```

The default model is `qwen2.5:3b`. Set `OLLAMA_MODEL` before starting
FastAPI or evaluation to use another locally installed model supporting
structured output. Do not select a cloud model if testing offline operation.

Start the original app using VS Code Live Server on port 5500 or:

```sh
python -m http.server 5500 --bind 127.0.0.1
```

Open http://127.0.0.1:5500/product/app/ and upload a sample map file (e.g. the synthetic 
`product/data/ai-demo.json`, or your existing Lusaka data). Open **Ask AI (local)** and submit
"Find coffee shops", "Show historical landmarks", or a specific POI name
present in the dataset. Select a result to centre the map. A unique match
is selected automatically. The ordinary search remains unchanged.

Once dependencies, model and map data are available locally, disconnect
the internet and try again with both local processes running. The service
worker caches the application shell; users must still load their map file.
No uploaded map data is sent to Ollama. Only the typed question and action
schema are forwarded through FastAPI to the loopback Ollama API.

## Architecture

Browser → POST /api/interpret (FastAPI, port 8000) → Ollama /api/chat
(port 11434) → schema-constrained action → Pydantic validation → JS
validation → existing local POI search index → map focus.

Example response:

```json
{"action":"search_pois","category":"cafe","name":null}
```

The only executable action is read-only POI search. Category and name
filters are combined when both are provided; the name is a case-insensitive
substring. Clarify/unsupported are non-executable actions. The frontend never
executes arbitrary model code or trusts model-generated location data.
No map results are sent back to the model. Both services bind to loopback;
CORS allows the documented local origins. Keep them private and do not expose
them to a network without authentication and additional protections.

Supported categories: cafes, restaurants, monuments, attractions, memorials,
historic sites, airports, pharmacies, hospitals, clinics, supermarkets,
fuel stations, banks, schools, hotels and parks. Historic search includes
monuments and memorials. Existing processed files might contain only the
categories extracted at the time; use a fresh OSM extract or regenerate the
processed file with the existing preprocessing script to see new categories.
No live hours, road routing, distance filtering, GPS, geographic boundary
filtering or RAG is implemented. A no-match response means absence from the
loaded dataset, not absence in the real world. A model may misinterpret
requests, so results are limited to the actual dataset and the user can
inspect the returned POIs.

## Tests and evaluation

From the repository root:

```sh
python -m unittest discover -s tests -p 'test_*.py' -v
node --test tests/map_ai.test.mjs
python -m ai_backend.evaluate
```

The first two commands run deterministic tests without a model; the final
command calls Ollama and measures strict action accuracy and median latency
on the included 36-case evaluation set. It exits nonzero on mismatches/errors.
The fixed examples are a starting benchmark, not a production accuracy claim;
add held-out examples and measure task completion with users before claiming
time savings or reliability. Model responses can validly vary (e.g. including
a category with a named location), which exact-match scoring can penalise.

Manual review checklist: upload sample data; confirm pan/zoom and ordinary
search; submit an AI category search; click a result; test no-match and
unsupported queries; stop Ollama and confirm a helpful error and normal search;
reload after disconnecting the internet with local services running.

## Troubleshooting

- API unavailable: ensure FastAPI is listening at 127.0.0.1:8000.
- Model unavailable: ensure Ollama is running and the model is downloaded.
- Browser access denied: use the documented localhost/127.0.0.1 port 5500.
- If an old service worker is active, close all app tabs and reopen so the
  new cache can activate. For development, browser DevTools can unregister
  a stale worker.
