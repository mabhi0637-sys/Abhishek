window.SEARCH_PRESETS = {
  LUCKNOW: { label: "Lucknow (LKO)", lat: 26.8467, lon: 80.9462, radiusKm: 350 },
  DELHI: { label: "New Delhi (DEL)", lat: 28.6139, lon: 77.209, radiusKm: 450 },
  GORAKHPUR: { label: "Gorakhpur (GOP)", lat: 26.7606, lon: 83.3732, radiusKm: 350 },
  VARANASI: { label: "Varanasi (VNS)", lat: 25.3176, lon: 82.9739, radiusKm: 350 },
  MUMBAI: { label: "Mumbai (BOM)", lat: 19.076, lon: 72.8777, radiusKm: 450 },
  BENGALURU: { label: "Bengaluru (BLR)", lat: 12.9716, lon: 77.5946, radiusKm: 400 },
  KOLKATA: { label: "Kolkata (CCU)", lat: 22.5726, lon: 88.3639, radiusKm: 400 },
  AMERICA: { label: "America / USA", lat: 39.8283, lon: -98.5795, radiusKm: 500 },
  USA: { label: "United States (USA)", lat: 39.8283, lon: -98.5795, radiusKm: 500 },
  LONDON: { label: "London (LHR)", lat: 51.5072, lon: -0.1276, radiusKm: 450 },
  DUBAI: { label: "Dubai (DXB)", lat: 25.2048, lon: 55.2708, radiusKm: 450 }
};

window.resolveLocationRange = async function (rawQuery, selectedRadiusKm) {
  const clean = String(rawQuery || "").trim();
  const radiusKm = Number(selectedRadiusKm) || 350;
  if (!clean) return null;

  const upper = clean.toUpperCase();
  for (const key of Object.keys(window.SEARCH_PRESETS)) {
    if (upper === key || upper.includes(key)) {
      const preset = window.SEARCH_PRESETS[key];
      return {
        name: preset.label,
        lat: preset.lat,
        lon: preset.lon,
        radiusKm: selectedRadiusKm ? Number(selectedRadiusKm) : preset.radiusKm
      };
    }
  }

  try {
    const endpoint =
      "https://nominatim.openstreetmap.org/search?format=json&q=" +
      encodeURIComponent(clean) +
      "&limit=1";
    const res = await fetch(endpoint);
    if (!res.ok) return null;
    const rows = await res.json();
    if (Array.isArray(rows) && rows[0]) {
      return {
        name: clean.toUpperCase(),
        lat: parseFloat(rows[0].lat),
        lon: parseFloat(rows[0].lon),
        radiusKm: radiusKm
      };
    }
  } catch (_) {}

  return null;
};
