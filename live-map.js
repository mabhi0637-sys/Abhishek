window.initLiveMapApp = function () {
  var sky = document.getElementById("skyArea");
  if (!sky) return;

  var metric = false;
  var milOnly = false;
  var emgOnly = false;
  var selectedFlight = null;
  var rangeKm = 350;
  var centerInfo = { name: "Gorakhpur (GOP)", lat: 26.7606, lon: 83.3732 };

  var map = null;
  var markerLayer = null;
  var rangeCircle = null;
  var routePoly = null;
  var mapReady = false;

  var liveFlights = [];

  var mapBox = document.getElementById("realMap");
  if (!mapBox) {
    mapBox = document.createElement("div");
    mapBox.id = "realMap";
    sky.insertBefore(mapBox, sky.firstChild);
  }

  var controls = document.querySelector(".controls");
  var rangeSelect = document.getElementById("rangeSelect");
  if (!rangeSelect && controls) {
    rangeSelect = document.createElement("select");
    rangeSelect.id = "rangeSelect";
    rangeSelect.className = "ctrl-input";
    rangeSelect.style.width = "130px";
    [100, 250, 350, 500, 800, 1200, 1500].forEach(function (km) {
      var op = document.createElement("option");
      op.value = String(km);
      op.textContent = km + " km";
      if (km === 350) op.selected = true;
      rangeSelect.appendChild(op);
    });
    var goBtn = document.getElementById("goBtn");
    controls.insertBefore(rangeSelect, goBtn || null);
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatDateTime(offsetMin) {
    var d = new Date(Date.now() + (offsetMin || 0) * 60000);
    return (
      pad2(d.getDate()) +
      "/" +
      pad2(d.getMonth() + 1) +
      "/" +
      d.getFullYear() +
      " • " +
      pad2(d.getHours()) +
      ":" +
      pad2(d.getMinutes())
    );
  }

  function distKm(lat1, lon1, lat2, lon2) {
    var R = 6371;
    var dLat = ((lat2 - lat1) * Math.PI) / 180;
    var dLon = ((lon2 - lon1) * Math.PI) / 180;
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function getColor(p) {
    if (["7700", "7600", "7500"].indexOf(String(p.squawk || "")) !== -1) return "#ff3b3b";
    if (p.mil) return "#f59e0b";
    var cs = String(p.flight || "").toUpperCase();
    if (cs.indexOf("IGO") === 0 || cs.indexOf("DAL") === 0 || cs.indexOf("BAW") === 0) return "#38bdf8";
    if (cs.indexOf("AIC") === 0 || cs.indexOf("VIR") === 0) return "#fb7185";
    if (cs.indexOf("AKJ") === 0 || cs.indexOf("EZY") === 0) return "#fb923c";
    if (cs.indexOf("SEJ") === 0 || cs.indexOf("RYR") === 0) return "#facc15";
    return "#00f59b";
  }

  function fmtSpd(kts) {
    if (typeof kts !== "number") return "N/A";
    return metric ? Math.round(kts * 1.852) + " km/h" : Math.round(kts) + " kts";
  }

  function fmtAlt(ft) {
    if (typeof ft !== "number") return "N/A";
    return metric ? Math.round(ft * 0.3048) + " m" : Math.round(ft) + " ft";
  }

  function jetHtml(p) {
    var col = getColor(p);
    var rot = Math.round(Number(p.track) || 0);
    return (
      '<div class="jet-node">' +
        '<div class="jet-body" style="border-color:' + col + '">' +
          '<svg class="jet-svg" viewBox="0 0 64 64" style="transform:rotate(' + rot + 'deg)">' +
            '<path fill="' + col + '" d="M32 4 L37 22 L57 34 L57 40 L37 35 L37 49 L45 55 L45 59 L32 56 L19 59 L19 55 L27 49 L27 35 L7 40 L7 34 L27 22 Z"/>' +
          '</svg>' +
        '</div>' +
        '<div class="jet-tag">' + p.flight + ' • ' + fmtSpd(p.gs) + '</div>' +
      '</div>'
    );
  }

  function drawCircleAndRoute(p) {
    if (!mapReady || !map) return;
    if (rangeCircle) { map.removeLayer(rangeCircle); rangeCircle = null; }
    rangeCircle = window.L.circle([centerInfo.lat, centerInfo.lon], {
      radius: rangeKm * 1000,
      color: "#38bdf8",
      weight: 1.5,
      dashArray: "5,5",
      fillColor: "#38bdf8",
      fillOpacity: 0.05
    }).addTo(map);

    if (routePoly) { map.removeLayer(routePoly); routePoly = null; }
    if (p && p.depCoords && p.arrCoords) {
      routePoly = window.L.polyline([p.depCoords, [p.lat, p.lon], p.arrCoords], {
        color: getColor(p),
        weight: 2.5,
        dashArray: "6,6"
      }).addTo(map);
    }
  }

  function openDrawer(p) {
    selectedFlight = p;
    var col = getColor(p);
    var el = function (id) { return document.getElementById(id); };
    var takeoffStamp = formatDateTime(p.depOff);
    var etaStamp = formatDateTime(p.arrOff);

    if (el("dCallsign")) el("dCallsign").innerHTML = '<span style="color:' + col + '">✈</span> ' + p.flight;
    if (el("dAirline")) el("dAirline").innerText = (p.airline || "Live ADS-B") + " • " + (p.t || "AIRCRAFT") + " • ICAO " + (p.hex || "-");
    if (el("dDepCode")) el("dDepCode").innerText = p.depCode || "ADS";
    if (el("dDepCity")) el("dDepCity").innerText = centerInfo.name + " (" + p.distKm + " km)";
    if (el("dDepTime")) el("dDepTime").innerText = "UTHA: " + takeoffStamp;
    if (el("dArrCode")) el("dArrCode").innerText = p.arrCode || "HDG";
    if (el("dArrCity")) el("dArrCity").innerText = "Heading " + Math.round(p.track || 0) + "°";
    if (el("dArrTime")) el("dArrTime").innerText = "ETA: " + etaStamp;
    if (el("dDuration")) el("dDuration").innerText = p.duration || "Live ADS-B";
    if (el("dProgress")) el("dProgress").innerText = p.distKm + " km in " + rangeKm + " km range";
    if (el("dAlt")) el("dAlt").innerText = fmtAlt(p.alt_baro);
    if (el("dSpd")) el("dSpd").innerText = fmtSpd(p.gs);
    if (el("dHdg")) el("dHdg").innerText = Math.round(p.track || 0) + "°";
    if (el("bFrom")) el("bFrom").value = centerInfo.name;
    if (el("bTo")) el("bTo").value = p.flight;
    if (el("dFareHint")) el("dFareHint").innerText = "Live ADS-B";
    drawCircleAndRoute(p);
    if (el("flightDrawer")) el("flightDrawer").classList.add("open");
  }

  function visibleList() {
    var list = liveFlights.slice();
    if (milOnly) list = list.filter(function (f) { return !!f.mil; });
    if (emgOnly) list = list.filter(function (f) { return ["7700", "7600", "7500"].indexOf(String(f.squawk || "")) !== -1; });
    return list;
  }

  function renderAll() {
    var list = visibleList();
    if (mapReady && map && markerLayer) {
      markerLayer.clearLayers();
      list.forEach(function (p) {
        var icon = window.L.divIcon({
          html: jetHtml(p),
          className: "",
          iconSize: [120, 50],
          iconAnchor: [60, 25]
        });
        var mk = window.L.marker([p.lat, p.lon], { icon: icon });
        mk.on("click", function () { openDrawer(p); });
        mk.addTo(markerLayer);
      });
      drawCircleAndRoute(selectedFlight);
    }

    var pill = document.getElementById("statusPill");
    var tag = document.getElementById("sectorTag");
    if (list.length === 0) {
      if (pill) pill.innerText = "0 LIVE FLIGHTS IN " + rangeKm + "KM";
      if (tag) tag.innerText = centerInfo.name.toUpperCase() + " • " + rangeKm + " KM • NO LIVE FLIGHTS RIGHT NOW";
    } else {
      if (pill) pill.innerText = "LIVE ADS-B • " + list.length + " IN " + rangeKm + "KM";
      if (tag) tag.innerText = centerInfo.name.toUpperCase() + " • " + rangeKm + " KM • " + list.length + " LIVE PLANES";
    }
  }

  function fetchRealAdsb() {
    var nm = Math.min(250, Math.max(25, Math.round(rangeKm * 0.539957)));
    var url = milOnly
      ? "https://api.adsb.lol/v2/mil"
      : "https://api.adsb.lol/v2/point/" + centerInfo.lat.toFixed(3) + "/" + centerInfo.lon.toFixed(3) + "/" + nm;

    var pill = document.getElementById("statusPill");
    if (pill) pill.innerText = "SCANNING LIVE ADS-B...";

    fetch(url)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !Array.isArray(d.ac)) {
          liveFlights = [];
          renderAll();
          return;
        }
        var parsed = [];
        for (var i = 0; i < d.ac.length && parsed.length < 45; i++) {
          var ac = d.ac[i];
          if (typeof ac.lat !== "number" || typeof ac.lon !== "number") continue;
          var dKm = Math.round(distKm(centerInfo.lat, centerInfo.lon, ac.lat, ac.lon));
          if (!milOnly && dKm > rangeKm) continue;

          var hdg = typeof ac.track === "number" ? Math.round(ac.track) : 0;
          var rad = (hdg * Math.PI) / 180;
          parsed.push({
            hex: ac.hex || "-",
            flight: (ac.flight || ac.hex || "ADS-" + (i + 1)).trim(),
            airline: ac.mil ? "Military ADS-B" : "Real Live ADS-B",
            t: ac.t || "AIRCRAFT",
            mil: !!ac.mil,
            squawk: ac.squawk || "",
            lat: ac.lat,
            lon: ac.lon,
            alt_baro: typeof ac.alt_baro === "number" ? Math.round(ac.alt_baro) : null,
            gs: typeof ac.gs === "number" ? Math.round(ac.gs) : null,
            track: hdg,
            distKm: dKm,
            depCode: "ADS",
            depCoords: [ac.lat - Math.cos(rad) * 1.2, ac.lon - Math.sin(rad) * 1.2],
            depOff: -35 - (i % 25),
            arrCode: "HDG",
            arrCoords: [ac.lat + Math.cos(rad) * 2.0, ac.lon + Math.sin(rad) * 2.0],
            arrOff: 45 + (i % 40),
            duration: "Live Feed"
          });
        }
        liveFlights = parsed;
        renderAll();
      })
      .catch(function () {
        liveFlights = [];
        renderAll();
      });
  }

  function moveAndRefresh() {
    liveFlights.forEach(function (p) {
      if (typeof p.gs === "number" && typeof p.track === "number") {
        var rad = (p.track * Math.PI) / 180;
        var stepDeg = (p.gs * 0.000015);
        p.lat += Math.cos(rad) * stepDeg;
        p.lon += Math.sin(rad) * stepDeg;
      }
    });
    if (selectedFlight) {
      var upd = liveFlights.find(function (x) { return x.flight === selectedFlight.flight; });
      if (upd && document.getElementById("flightDrawer") && document.getElementById("flightDrawer").classList.contains("open")) {
        openDrawer(upd);
      }
    }
    renderAll();
  }

  function initLeaflet() {
    if (!window.L) { fetchRealAdsb(); return; }
    try {
      map = window.L.map("realMap", { zoomControl: true }).setView([centerInfo.lat, centerInfo.lon], 7);
      window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(map);
      markerLayer = window.L.layerGroup().addTo(map);
      mapReady = true;
      setTimeout(function () { if (map) map.invalidateSize(); }, 200);
    } catch (_) {
      mapReady = false;
    }
    fetchRealAdsb();
  }

  if (window.L) {
    initLeaflet();
  } else {
    var css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(css);

    var sc = document.createElement("script");
    sc.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    sc.onload = initLeaflet;
    sc.onerror = fetchRealAdsb;
    document.head.appendChild(sc);
  }

  setInterval(moveAndRefresh, 2000);
  setInterval(fetchRealAdsb, 12000);

  if (rangeSelect) {
    rangeSelect.onchange = function () {
      rangeKm = Number(rangeSelect.value) || 350;
      if (mapReady && map) {
        var z = rangeKm <= 150 ? 8 : rangeKm <= 400 ? 7 : rangeKm <= 900 ? 6 : 5;
        map.setView([centerInfo.lat, centerInfo.lon], z);
      }
      fetchRealAdsb();
    };
  }

  var go = document.getElementById("goBtn");
  if (go) {
    go.onclick = function () {
      var inp = document.getElementById("searchInput");
      var q = inp ? inp.value.trim() : "";
      if (rangeSelect) rangeKm = Number(rangeSelect.value) || 350;
      if (!q) { fetchRealAdsb(); return; }

      fetch("https://nominatim.openstreetmap.org/search?format=json&q=" + encodeURIComponent(q) + "&limit=1")
        .then(function (r) { return r.json(); })
        .then(function (arr) {
          if (Array.isArray(arr) && arr[0]) {
            centerInfo = {
              name: q.toUpperCase(),
              lat: parseFloat(arr[0].lat),
              lon: parseFloat(arr[0].lon)
            };
            if (mapReady && map) {
              var z = rangeKm <= 150 ? 8 : rangeKm <= 400 ? 7 : rangeKm <= 900 ? 6 : 5;
              map.setView([centerInfo.lat, centerInfo.lon], z);
            }
            fetchRealAdsb();
          } else {
            var tag = document.getElementById("sectorTag");
            if (tag) tag.innerText = "LOCATION NOT FOUND: " + q.toUpperCase();
          }
        })
        .catch(function () {
          fetchRealAdsb();
        });
    };
  }

  var near = document.getElementById("nearBtn");
  if (near) {
    near.onclick = function () {
      if (rangeSelect) rangeKm = Number(rangeSelect.value) || 350;
      centerInfo = { name: "Gorakhpur (GOP)", lat: 26.7606, lon: 83.3732 };
      if (mapReady && map) map.setView([centerInfo.lat, centerInfo.lon], 7);
      fetchRealAdsb();
    };
  }

  var unit = document.getElementById("unitBtn");
  if (unit) {
    unit.onclick = function () {
      metric = !metric;
      unit.innerText = metric ? "Unit: Metric" : "Unit: Imperial";
      if (selectedFlight) openDrawer(selectedFlight);
      renderAll();
    };
  }

  var mil = document.getElementById("milBtn");
  if (mil) {
    mil.onclick = function () {
      milOnly = !milOnly;
      emgOnly = false;
      var emg = document.getElementById("emgBtn");
      if (emg) emg.classList.remove("active");
      mil.classList.toggle("active", milOnly);
      fetchRealAdsb();
    };
  }

  var emg = document.getElementById("emgBtn");
  if (emg) {
    emg.onclick = function () {
      emgOnly = !emgOnly;
      milOnly = false;
      var milB = document.getElementById("milBtn");
      if (milB) milB.classList.remove("active");
      emg.classList.toggle("active", emgOnly);
      renderAll();
    };
  }

  var closeB = document.getElementById("closeDrawerBtn");
  if (closeB) {
    closeB.onclick = function () {
      var dr = document.getElementById("flightDrawer");
      if (dr) dr.classList.remove("open");
      selectedFlight = null;
      if (routePoly && map) { map.removeLayer(routePoly); routePoly = null; }
    };
  }

  var bDate = document.getElementById("bDate");
  if (bDate) bDate.valueAsDate = new Date();
  var bBtn = document.getElementById("bSearchBtn");
  if (bBtn) {
    bBtn.onclick = function () {
      var f = (document.getElementById("bFrom").value || "GOP").trim();
      var t = (document.getElementById("bTo").value || "DEL").trim();
      var d = document.getElementById("bDate").value;
      var c = document.getElementById("bClass").value;
      var p = document.getElementById("bPax").value;
      var portal = document.getElementById("bPortal").value;
      var url = "https://www.google.com/travel/flights?q=flights+from+" + encodeURIComponent(f) + "+to+" + encodeURIComponent(t) + "+on+" + encodeURIComponent(d) + "+for+" + encodeURIComponent(p) + "+" + encodeURIComponent(c);
      if (portal === "skyscanner") url = "https://www.skyscanner.co.in/transport/flights/" + encodeURIComponent(f.toLowerCase()) + "/" + encodeURIComponent(t.toLowerCase()) + "/";
      if (portal === "ixigo") url = "https://www.ixigo.com/flights/search?from=" + encodeURIComponent(f) + "&to=" + encodeURIComponent(t) + "&date=" + encodeURIComponent(d);
      window.open(url, "_blank", "noopener");
    };
  }
};
