// City / town name for a point, using BigDataCloud's free client-side reverse geocoding (no key, CORS enabled).
// Called only when the user taps "My location" or moves to another area. Returns null on any failure.
export async function placeName(lat: number, lng: number, lang: "en" | "hi"): Promise<string | null> {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&localityLanguage=${lang}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const j = await res.json();
    return j.city || j.locality || j.principalSubdivision || null;
  } catch {
    return null;
  }
}
