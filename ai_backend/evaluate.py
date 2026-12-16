"""Live evaluation (requires the local Ollama model); strict exact action match."""
import asyncio
import json
import statistics
import time
from pathlib import Path

from ai_backend.main import interpret


async def main():
    cases = json.loads((Path(__file__).resolve().parents[1] / "tests/ai_eval_cases.json").read_text())
    passed, errors, durations = 0, 0, []
    for case in cases:
        start = time.perf_counter()
        try:
            actual = (await interpret(case["query"])).model_dump()
            match = actual == case["expected"]
            passed += int(match)
            print(("PASS" if match else "FAIL"), case["query"],
                  "" if match else f"expected {case['expected']}, got {actual}")
        except Exception as error:
            errors += 1
            print("ERROR", case["query"], type(error).__name__)
        durations.append(time.perf_counter() - start)
    print(f"Exact match: {passed}/{len(cases)} ({passed / len(cases):.1%}); "
          f"errors: {errors}; median latency: {statistics.median(durations):.2f}s")
    return int(passed != len(cases))


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
