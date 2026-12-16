import { POI_CATEGORIES, categoryMatches } from "../map/poiCategories.js";

export function validateAction(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).sort().join(",") !== "action,category,name") {
    throw new Error("Invalid response from local AI service.");
  }
  const { action, category, name } = value;
  if (!["search_pois", "clarify", "unsupported"].includes(action) ||
      (category !== null && !POI_CATEGORIES.includes(category)) ||
      (name !== null && (typeof name !== "string" || !name.trim() || name.length > 120)) ||
      (action === "search_pois" ? !category && !name : category !== null || name !== null)) {
    throw new Error("Invalid response from local AI service.");
  }
  return { action, category, name: name?.trim() ?? null };
}

// The LLM never supplies IDs, coordinates, code or map data. Resolve every
// match against the actual loaded search index, including its raw record.
export function executeAction(action, items) {
  const checked = validateAction(action);
  if (checked.action !== "search_pois") return [];
  const name = checked.name?.toLowerCase();
  return items.filter(item => item.kind === "poi" &&
    Number.isFinite(item.x) && Number.isFinite(item.y) &&
    (!checked.category || categoryMatches(item.type, checked.category)) &&
    (!name || item.name.toLowerCase().includes(name)));
}
