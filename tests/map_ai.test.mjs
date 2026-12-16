import test from "node:test";
import assert from "node:assert/strict";
import { executeAction, validateAction } from "../product/app/src/ai/actions.js";
import { interpretQuery } from "../product/app/src/ai/client.js";
import { extractPois } from "../product/app/src/map/poiExtractor.js";
import { classifyPoi, POI_CATEGORIES } from "../product/app/src/map/poiCategories.js";
import { parseOSMFile } from "../product/app/src/map/osmParser.js";

const cafe = { id: "1", name: "Example Coffee", type: "cafe", kind: "poi", x: 1, y: 2 };
const items = [cafe, { ...cafe, id: "2", kind: "label" },
  { ...cafe, id: "3", type: "pharmacy", name: "Example Chemist" },
  { ...cafe, id: "4", type: "cafe", x: NaN },
  { ...cafe, id: "5", type: "memorial", name: "Memorial" }];
const action = { action: "search_pois", category: "cafe", name: null };

test("grounded category and name searches return only actual matching POIs", () => {
  assert.deepEqual(executeAction(action, items), [cafe]);
  assert.deepEqual(executeAction({ ...action, name: "missing" }, items), []);
  assert.deepEqual(executeAction({ ...action, category: null, name: "coffee" }, items), [cafe]);
  assert.equal(executeAction({ ...action, category: "historic" }, items)[0].id, "5");
  assert.deepEqual(executeAction({ action: "unsupported", category: null, name: null }, items), []);
});
test("strict contract rejects unsupported actions and invented coordinates", () => {
  for (const invalid of [{ ...action, coordinates: [1, 2] }, { ...action, action: "eval" },
    { ...action, category: "invented" }, { ...action, category: null },
    { ...action, name: "" }, { ...action, action: "clarify" }, null]) {
    assert.throws(() => validateAction(invalid));
  }
});
test("raw node and way categories expanded, IDs preserved", () => {
  const node = { id: "1", tags: { amenity: "pharmacy" }, x: 1, y: 2, lat: 0, lon: 0 };
  const way = { id: "2", tags: { shop: "supermarket" }, nodeRefs: ["1"] };
  const pois = extractPois({ nodeList: [node], waysList: [way], nodesById: new Map([["1", node]]) });
  assert.deepEqual(pois.map(p => p.type), ["pharmacy", "supermarket"]);
  assert.equal(classifyPoi({ aeroway: "aerodrome" }), "airport");
  assert.equal(classifyPoi({ amenity: "cafe" }), "cafe");
  assert.ok(POI_CATEGORIES.includes("hospital"));
});
test("processed JSON categories normalized, tags preferred", async () => {
  const payload = { pois: [{ id: "1", x: 1, y: 2, category: "aerodrome" },
    { id: "2", x: 2, y: 3, category: "poi", tags: { amenity: "hospital" } }] };
  const result = await parseOSMFile({ name: "test.json", text: async () => JSON.stringify(payload) });
  assert.deepEqual(result.poiList.map(p => p.category), ["airport", "hospital"]);
});
test("client sends local POST and validates response", async () => {
  const result = await interpretQuery("coffee", async (url, options) => {
    assert.equal(url, "http://127.0.0.1:8000/api/interpret");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), { query: "coffee" });
    return { ok: true, json: async () => action };
  });
  assert.deepEqual(result, action);
  await assert.rejects(interpretQuery("x", async () => ({ ok: false, status: 503 })), /unavailable/);
  await assert.rejects(interpretQuery("x", async () => ({ ok: true, json: async () => ({ action: "bad" }) })), /Invalid/);
});
