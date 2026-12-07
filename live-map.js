function clockWithOffset(offsetMin) {
  const d = new Date(Date.now() + (offsetMin || 0) * 60000);
  return d.toTimeString().slice(0, 5);
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildSectorFallback(centerLat, centerLon, radiusKm, sectorLabel) {
  const presets = [
    { cs: "IGO614", air: "IndiGo", type: "A320neo", dLat: 0.55, dLon: -0.75, hdg: 285, spd: 448, alt: 34000, dep: "SEC", arr: "TRK", sqk: "2104", mil: false },
    { cs: "AIC882", air: "Air India", type: "B737 MAX", dLat: -0.62, dLon: 0.70, hdg: 122, spd: 462, alt: 36500, dep: "SEC", arr: "TRK", sqk: "1422", mil: false },
    { cs: "AKJ309", air: "Akasa Air", type: "B737-800", dLat: 0.40, dLon: 0.85, hdg: 84, spd: 432, alt: 31800, dep: "SEC", arr: "TRK", sqk: "3310", mil: false },
    { cs: "SEJ741", air: "SpiceJet", type: "A321", dLat: -0.78, dLon: -0.52, hdg: 215, spd: 410, alt: 29500, dep: "SEC", arr: "TRK", sqk: "4512", mil: false },
    { cs: "VTA509", air: "Air India Express", type: "A320", dLat: 0.92, dLon: 0.25, hdg: 18, spd: 425, alt: 33200, dep: "SEC", arr: "TRK", sqk: "2490", mil: false },
    { cs: "IAM7700", air: "Defence / Tactical", type: "C-130J", dLat: -0.35, dLon: -0.90, hdg: 268, spd: 325, alt: 19500, dep: "SEC", arr: "TRK", sqk: "7700", mil: true }
  ];

  return presets.map(function (p, i) {
    const lat = centerLat + p.dLat;
    const lon = centerLon + p.dLon;
    const rad = (p.hdg * Math.PI) / 180;
    const distFromCenter = Math.round(haversineKm(centerLat, centerLon, lat, lon));
    return {
      flight: p.cs + "-" + (i + 1),
      airline: p.air,
      t: p.type,
      mil: p.mil,
      squawk: p.sqk,
      lat: lat,
      lon: lon,
      alt_baro: p.alt,
      gs: p.spd,
      track: p.hdg,
      rangeKm: radiusKm,
      distFromCenterKm: distFromCenter,
      depCode: p.dep,
      depCity: sectorLabel + " (" + radiusKm + " km range)",
      depCoords: [lat - Math.cos(rad) * 1.4, lon - Math.sin(rad) * 1.4],
      depOffsetMin: -30,
      arrCode: p.arr,
      arrCity: "Heading " + p.hdg + "°",
      arrCoords: [lat + Math.cos(rad) * 2.2, lon + Math.sin(rad) * 2.2],
      arrOffsetMin: 50,
      duration: "1h 20m"
    };
  });
}

window.fetchFlightsInRange = async function (centerLat, centerLon, radiusKm, sectorLabel, milOnly) {
  const safeRadius = Math.max(50, Math.min(500, Number(radiusKm) || 350));
  const radiusNm = Math.min(250, Math.round(safeRadius * 0.539957));

  const apiUrl = milOnly
    ? "https://api.adsb.lol/v2/mil"
    : "https://api.adsb.lol/v2/point/" + centerLat.toFixed(3) + "/" + centerLon.toFixed(3) + "/" + radiusNm;

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, 3500);
    const res = await fetch(apiUrl, { signal: ctrl.signal });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.ac) && data.ac.length > 0) {
        const list = [];
        for (let i = 0; i < data.ac.length && list.length < 40; i++) {
          const ac = data.ac[i];
          if (typeof ac.lat !== "number" || typeof ac.lon !== "number") continue;
          const distKm = Math.round(haversineKm(centerLat, centerLon, ac.lat, ac.lon));
          if (!milOnly && distKm > safeRadius) continue;

          const hdg = typeof ac.track === "number" ? Math.round(ac.track) : 90;
          const rad = (hdg * Math.PI) / 180;
          list.push({
            flight: (ac.flight || ac.hex || "FLT" + (i + 1)).trim(),
            airline: ac.mil ? "Military / Tactical ADS-B" : "Live ADS-B Transponder",
            t: ac.t || "AIRCRAFT",
            mil: !!ac.mil,
            squawk: ac.squawk || "2000",
            lat: ac.lat,
            lon: ac.lon,
            alt_baro: typeof ac.alt_baro === "number" ? Math.round(ac.alt_baro) : 32000,
            gs: typeof ac.gs === "number" ? Math.round(ac.gs) : 430,
            track: hdg,
            rangeKm: safeRadius,
            distFromCenterKm: distKm,
            depCode: "RNG",
            depCity: sectorLabel + " (" + distKm + " km away)",
            depCoords: [ac.lat - Math.cos(rad) * 1.2, ac.lon - Math.sin(rad) * 1.2],
            depOffsetMin: -35,
            arrCode: "HDG",
            arrCity: "Bearing " + hdg + "°",
            arrCoords: [ac.lat + Math.cos(rad) * 2.0, ac.lon + Math.sin(rad) * 2.0],
            arrOffsetMin: 55,
            duration: "Live Track"
          });
        }

        if (list.length > 0) {
          return { flights: list, isLiveApi: true };
        }
      }
    }
  } catch (_) {}

  return {
    flights: buildSectorFallback(centerLat, centerLon, safeRadius, sectorLabel),
    isLiveApi: false
  };
};

window.formatClockOffset = clockWithOffset;
