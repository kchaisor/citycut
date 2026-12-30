export type BuildingDetailMode = "simple" | "detailed" | "photo" | "google";

export function buildingDetailMode(search = typeof window === "undefined" ? "" : window.location.search): BuildingDetailMode {
  const value = new URLSearchParams(search).get("detail");
  return value === "detailed" || value === "photo" || value === "google" ? value : "simple";
}

export function photoMeshBaseUrl(search = typeof window === "undefined" ? "" : window.location.search): string {
  return new URLSearchParams(search).get("photomesh") ?? `${import.meta.env.BASE_URL}photomesh/`;
}
