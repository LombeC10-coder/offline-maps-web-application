import json
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient
from pydantic import ValidationError

from ai_backend.main import MapAction, app, interpret

GOOD = {"action": "search_pois", "category": "cafe", "name": None}


class ContractTests(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(MapAction.model_validate(GOOD).category, "cafe")

    def test_invalid(self):
        cases = [
            {**GOOD, "action": "delete"},
            {**GOOD, "category": "unknown"},
            {**GOOD, "category": None},
            {**GOOD, "name": " "},
            {**GOOD, "coordinates": [1, 2]},
            {**GOOD, "action": "unsupported"},
            {"action": "clarify", "category": None},
        ]
        for value in cases:
            with self.subTest(value=value), self.assertRaises(ValidationError):
                MapAction.model_validate(value)

    def test_endpoint(self):
        with patch("ai_backend.main.interpret", new_callable=AsyncMock) as mocked:
            mocked.return_value = MapAction.model_validate(GOOD)
            client = TestClient(app)
            self.assertEqual(client.post("/api/interpret", json={"query": "coffee shops"}).json(), GOOD)
            for query in ["", " ", "x" * 501]:
                self.assertEqual(client.post("/api/interpret", json={"query": query}).status_code, 422)
            self.assertEqual(client.post("/api/interpret", json={"query": "x", "extra": 1}).status_code, 422)
            mocked.assert_awaited_once_with("coffee shops")
            mocked.side_effect = httpx.ConnectError("offline")
            self.assertEqual(client.post("/api/interpret", json={"query": "cafe"}).status_code, 503)
            mocked.side_effect = ValueError("bad JSON")
            self.assertEqual(client.post("/api/interpret", json={"query": "cafe"}).status_code, 502)


class OllamaAdapterTests(unittest.IsolatedAsyncioTestCase):
    async def test_schema_and_loopback(self):
        real_client = httpx.AsyncClient

        def fake_ollama(request):
            self.assertEqual(str(request.url), "http://127.0.0.1:11434/api/chat")
            body = json.loads(request.content)
            self.assertFalse(body["stream"])
            self.assertIn("action", body["format"]["properties"])
            self.assertEqual(body["messages"][-1]["content"], "coffee shops")
            return httpx.Response(200, json={"message": {"content": json.dumps(GOOD)}})

        with patch("ai_backend.main.httpx.AsyncClient", side_effect=lambda **kwargs:
                   real_client(transport=httpx.MockTransport(fake_ollama), **kwargs)):
            self.assertEqual((await interpret("coffee shops")).model_dump(), GOOD)
