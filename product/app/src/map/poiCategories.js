// Shared category vocabulary for raw OSM, preprocessed JSON and AI search.
export const POI_CATEGORIES = Object.freeze([
  "cafe", "restaurant", "monument", "attraction", "memorial", "historic",
  "airport", "pharmacy", "hospital", "clinic", "supermarket", "fuel", "bank",
  "school", "hotel", "park",
]);

export function classifyPoi(tags = {}) {
  if (["cafe", "restaurant", "pharmacy", "hospital", "clinic", "fuel", "bank", "school"].includes(tags.amenity)) {
    return tags.amenity;
  }
  if (tags.shop === "supermarket") return "supermarket";
  if (tags.aeroway === "aerodrome") return "airport";
  if (tags.historic === "monument" || tags.historic === "memorial") return tags.historic;
  if (tags.historic && tags.historic !== "no") return "historic";
  if (["attraction", "hotel"].includes(tags.tourism)) return tags.tourism;
  if (tags.leisure === "park") return "park";
  return null;
}

export function canonicalCategory(value) {
  const type = String(value || "").toLowerCase();
  return type === "aerodrome" ? "airport" : type;
}

export function categoryMatches(actual, requested) {
  actual = canonicalCategory(actual);
  if (requested === "historic") return ["historic", "monument", "memorial"].includes(actual);
  return actual === requested;
}
