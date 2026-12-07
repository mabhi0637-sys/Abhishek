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

  var fallbackFlights = [
    {
      flight: "IGO614", airline: "IndiGo", t: "A320neo", mil: false, squawk: "2104",
      lat: 27.15, lon: 82.85, alt_baro: 34200, gs: 446, track: 288,
      xPct: 38, yPct: 34, vx: -0.28, vy: -0.12,
      depCode: "GOP", depCity: "Gorakhpur", depCoords: [26.74, 83.45], depOff: -42,
      arrCode: "DEL", arrCity: "New Delhi", arrCoords: [28.56, 77.10], arrOff: 58, duration: "1h 40m"
    },
    {
      flight: "AIC882", airline: "Air India", t: "B737-800", mil: false, squawk: "1420",
      lat: 26.10, lon: 83.55, alt_baro: 36800, gs: 464, track: 126,
      xPct: 62, yPct: 48, vx: 0.25, vy: 0.18,
      depCode: "DEL", depCity: "New Delhi", depCoords: [28.56, 77.10], depOff: -55,
      arrCode: "VNS", arrCity: "Varanasi", arrCoords: [25.45, 82.86], arrOff: 35, duration: "1h 30m"
    },
    {
      flight: "AKJ309", airline: "Akasa Air", t: "B737 MAX 8", mil: false, squawk: "3312",
      lat: 25.40, lon: 75.80, alt_baro: 32500, gs: 439, track: 204,
      xPct: 28, yPct: 60, vx: -0.18, vy: 0.26,
      depCode: "DEL", depCity: "New Delhi", depCoords: [28.56, 77.10], depOff: -35,
      arrCode: "BOM", arrCity: "Mumbai", arrCoords: [19.09, 72.87], arrOff: 85, duration: "2h 00m"
    },
    {
      flight: "SEJ741", airline: "SpiceJet", t: "A320", mil: false, squawk: "4510",
      lat: 26.65, lon: 81.95, alt_baro: 29800, gs: 406, track: 102,
      xPct: 72, yPct: 30, vx: 0.30, vy: 0.08,
      depCode: "LKO", depCity: "Lucknow", depCoords: [26.76, 80.89], depOff: -25,
      arrCode: "PAT", arrCity: "Patna", arrCoords: [25.59, 85.09], arrOff: 40, duration: "1h 05m"
    },
    {
      flight: "IAM7700", airline: "IAF Tactical", t: "C-130J", mil: true, squawk: "7700",
      lat: 26.55, lon: 83.85, alt_baro: 18500, gs: 316, track: 86,
      xPct: 52, yPct: 70, vx: 0.24, vy: -0.09,
      depCode: "GOP", depCity: "Gorakhpur", depCoords: [26.74, 83.45], depOff: -15,
      arrCode: "LKO", depCoordsArr: [26.76, 80.89], arrCity: "Lucknow", arrCoords: [26.76, 80.89], arrOff: 30, duration: "0h 45m"
    }
  ];

  var flights = fallbackFlights.slice();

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
    rangeSelect.style.width = "120px";
    [100, 200, 350, 500].forEach(function (km) {
      var op = document.createElement("option");
      op.value = String(km);
      op.textContent = km + " km";
      if (km === 350) op.selected = true;
      rangeSelect.appendChild(op);
    });
    var goBtn = document.getElementById("goBtn");
    controls.insertBefore(rangeSelect, goBtn || null);
  }

  function clockStr(offMin) {
    var d = new Date(Date.now() + (offMin || 0) * 60000);
    return d.toTimeString().slice(0, 5);
  }

  function getColor(p) {
    if (["7700", "7600", "7500"].indexOf(String(p.squawk || "")) !== -1) return "#ff3b3b";
    if (p.mil) return "#f59e0b";
    var cs = String(p.flight || "").toUpperCase();
    if (cs.indexOf("IGO") === 0) return "#38bdf8";
    if (cs.indexOf("AIC") === 0) return "#fb7185";
    if (cs.indexOf("AKJ") === 0) return "#fb923c";
    if (cs.indexOf("SEJ") === 0) return "#facc15";
    return "#00f59b";
  }

  function fmtSpd(kts) {
    var v = Number(kts) || 0;
    return metric ? Math.round(v * 1.852) + " km/h" : Math.round(v) + " kts";
  }

  function fmtAlt(ft) {
    var v = Number(ft) || 0;
    return metric ? Math.round(v * 0.3048) + " m" : Math.round(v) + " ft";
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
    if (el("dCallsign")) el("dCallsign").innerHTML = '<span style="color:' + col + '">✈</span> ' + p.flight;
    if (el("dAirline")) el("dAirline").innerText = (p.airline || "Aircraft") + " • " + (p.t || "JET") + " • HDG " + Math.round(p.track || 0) + "°";
    if (el("dDepCode")) el("dDepCode").innerText = p.depCode || "RNG";
    if (el("dDepCity")) el("dDepCity").innerText = p.depCity || centerInfo.name;
    if (el("dDepTime")) el("dDepTime").innerText = "DEP " + clockStr(p.depOff);
    if (el("dArrCode")) el("dArrCode").innerText = p.arrCode || "HDG";
    if (el("dArrCity")) el("dArrCity").innerText = p.arrCity || "In Range";
    if (el("dArrTime")) el("dArrTime").innerText = "ARR " + clockStr(p.arrOff);
    if (el("dDuration")) el("dDuration").innerText = p.duration || "Live";
    if (el("dProgress")) el("dProgress").innerText = "Sector " + centerInfo.name + " (" + rangeKm + " km)";
    if (el("dAlt")) el("dAlt").innerText = fmtAlt(p.alt_baro);
    if (el("dSpd")) el("dSpd").innerText = fmtSpd(p.gs);
    if (el("dHdg")) el("dHdg").innerText = Math.round(p.track || 0) + "°";
    if (el("bFrom")) el("bFrom").value = p.depCode || "GOP";
    if (el("bTo")) el("bTo").value = p.arrCode || "DEL";
    if (el("dFareHint")) el("dFareHint").innerText = rangeKm + " km Scan";
    drawCircleAndRoute(p);
    if (el("flightDrawer")) el("flightDrawer").classList.add("open");
  }

  function visibleList() {
    var list = flights.slice();
    if (milOnly) list = list.filter(function (f) { return !!f.mil; });
    if (emgOnly) list = list.filter(function (f) { return ["7700", "7600", "7500"].indexOf(String(f.squawk || "")) !== -1; });
    return list;
  }

  function renderAll() {
    var list = visibleList();
    sky.querySelectorAll(".dom-plane").forEach(function (n) { n.remove(); });

    if (mapReady && map && markerLayer) {
      markerLayer.clearLayers();
      list.forEach(function (p) {
        var icon = window.L.divIcon({
          html: jetHtml(p),
          className: "",
          iconSize: [115, 50],
          iconAnchor: [57, 25]
        });
        var mk = window.L.marker([p.lat, p.lon], { icon: icon });
        mk.on("click", function () { openDrawer(p); });
        mk.addTo(markerLayer);
      });
      drawCircleAndRoute(selectedFlight);
    } else {
      list.forEach(function (p, i) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dom-plane";
        btn.style.position = "absolute";
        btn.style.left = (p.xPct || (20 + i * 14)) + "%";
        btn.style.top = (p.yPct || (25 + i * 12)) + "%";
        btn.style.transform = "translate(-50%, -50%)";
        btn.style.background = "transparent";
        btn.style.border = "none";
        btn.style.zIndex = "500";
        btn.innerHTML = jetHtml(p);
        btn.onclick = function () { openDrawer(p); };
        sky.appendChild(btn);
      });
    }

    var pill = document.getElementById("statusPill");
    var tag = document.getElementById("sectorTag");
    if (pill) pill.innerText = "RADAR ACTIVE • " + list.length + " IN " + rangeKm + "KM";
    if (tag) tag.innerText = centerInfo.name.toUpperCase() + " • " + rangeKm + " KM RANGE • " + list.length + " PLANES";
  }

  function applySector(name, lat, lon) {
    centerInfo = { name: name, lat: lat, lon: lon };
    flights = [
      {
        flight: "IND410", airline: "IndiGo Sector", t: "A320neo", mil: false, squawk: "2104",
        lat: lat + 0.55, lon: lon - 0.65, alt_baro: 34000, gs: 448, track: 285,
        xPct: 35, yPct: 36, vx: -0.25, vy: -0.10,
        depCode: "SEC", depCity: name, depCoords: [lat + 1.2, lon - 1.5], depOff: -35,
        arrCode: "TRK", arrCity: "Outbound Track", arrCoords: [lat - 0.8, lon + 1.4], arrOff: 45, duration: "1h 20m"
      },
      {
        flight: "AIC889", airline: "Air India Sector", t: "B737-800", mil: false, squawk: "1422",
        lat: lat - 0.48, lon: lon + 0.62, alt_baro: 36200, gs: 462, track: 120,
        xPct: 65, yPct: 48, vx: 0.24, vy: 0.16,
        depCode: "SEC", depCity: name, depCoords: [lat - 1.2, lon - 0.9], depOff: -40,
        arrCode: "TRK", arrCity: "Inbound Track", arrCoords: [lat + 1.1, lon + 1.5], arrOff: 50, duration: "1h 30m"
      },
      {
        flight: "AKJ302", airline: "Akasa Sector", t: "B737 MAX", mil: false, squawk: "3310",
        lat: lat + 0.35, lon: lon + 0.72, alt_baro: 32400, gs: 432, track: 84,
        xPct: 54, yPct: 28, vx: 0.28, vy: -0.06,
        depCode: "SEC", depCity: name, depCoords: [lat + 0.2, lon - 1.1], depOff: -25,
        arrCode: "TRK", arrCity: "East Corridor", arrCoords: [lat + 0.6, lon + 1.8], arrOff: 40, duration: "1h 05m"
      },
      {
        flight: "DEF7700", airline: "Tactical / Mil", t: "C-130J", mil: true, squawk: "7700",
        lat: lat - 0.32, lon: lon - 0.58, alt_baro: 19000, gs: 320, track: 252,
        xPct: 44, yPct: 68, vx: -0.22, vy: 0.12,
        depCode: "SEC", depCity: name, depCoords: [lat, lon], depOff: -15,
        arrCode: "TRK", arrCity: "West Corridor", arrCoords: [lat - 0.9, lon - 1.8], arrOff: 30, duration: "0h 45m"
      }
    ];

    if (mapReady && map) {
      var z = rangeKm <= 150 ? 8 : rangeKm <= 350 ? 7 : 5;
      map.setView([lat, lon], z);
    }
    renderAll();

    // Try live ADS-B in background without blocking UI
    try {
      var nm = Math.min(250, Math.round(rangeKm * 0.54));
      fetch("https://api.adsb.lol/v2/point/" + lat.toFixed(2) + "/" + lon.toFixed(2) + "/" + nm)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !Array.isArray(d.ac) || d.ac.length === 0) return;
          var live = d.ac
            .filter(function (a) { return typeof a.lat === "number" && typeof a.lon === "number"; })
            .slice(0, 25)
            .map(function (a, idx) {
              var hdg = typeof a.track === "number" ? Math.round(a.track) : 90;
              var rad = (hdg * Math.PI) / 180;
              return {
                flight: (a.flight || a.hex || "ADS" + idx).trim(),
                airline: "Live ADS-B",
                t: a.t || "AIRCRAFT",
                mil: !!a.mil,
                squawk: a.squawk || "2000",
                lat: a.lat,
                lon: a.lon,
                alt_baro: typeof a.alt_baro === "number" ? Math.round(a.alt_baro) : 33000,
                gs: typeof a.gs === "number" ? Math.round(a.gs) : 440,
                track: hdg,
                xPct: (20 + ((idx * 17) % 65)),
                yPct: (22 + ((idx * 19) % 58)),
                vx: Math.sin(rad) * 0.25,
                vy: -Math.cos(rad) * 0.25,
                depCode: "SEC",
                depCity: name,
                depCoords: [a.lat - Math.cos(rad) * 1.2, a.lon - Math.sin(rad) * 1.2],
                depOff: -30,
                arrCode: "HDG",
                arrCity: "Bearing " + hdg + "°",
                arrCoords: [a.lat + Math.cos(rad) * 1.9, a.lon + Math.sin(rad) * 1.9],
                arrOff: 45,
                duration: "Live Track"
              };
            });
          if (live.length > 0) {
            flights = live;
            renderAll();
          }
        })
        .catch(function () {});
    } catch (_) {}
  }

  function initLeaflet() {
    if (!window.L) { renderAll(); return; }
    try {
      map = window.L.map("realMap", { zoomControl: true }).setView([centerInfo.lat, centerInfo.lon], 7);
      window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(map);
      markerLayer = window.L.layerGroup().addTo(map);
      mapReady = true;
      setTimeout(function () { if (map) map.invalidateSize(); }, 200);
    } catch (_) {
      mapReady = false;
    }
    renderAll();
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
    sc.onerror = renderAll;
    document.head.appendChild(sc);
  }

  renderAll();

  setInterval(function () {
    flights.forEach(function (p) {
      var rad = ((Number(p.track) || 0) * Math.PI) / 180;
      p.lat += Math.cos(rad) * 0.035;
      p.lon += Math.sin(rad) * 0.035;
      p.xPct = ((p.xPct || 50) + (p.vx || 0.2));
      p.yPct = ((p.yPct || 50) + (p.vy || 0.1));
      if (p.xPct < 12 || p.xPct > 88) p.vx = -(p.vx || 0.2);
      if (p.yPct < 16 || p.yPct > 84) p.vy = -(p.vy || 0.1);
      p.gs = Math.max(250, Math.min(560, (Number(p.gs) || 440) + Math.round((Math.random() - 0.5) * 6)));
    });
    if (selectedFlight) {
      var upd = flights.find(function (x) { return x.flight === selectedFlight.flight; });
      if (upd && document.getElementById("flightDrawer") && document.getElementById("flightDrawer").classList.contains("open")) {
        openDrawer(upd);
      }
    }
    renderAll();
  }, 1500);

  if (rangeSelect) {
    rangeSelect.onchange = function () {
      rangeKm = Number(rangeSelect.value) || 350;
      drawCircleAndRoute(selectedFlight);
      renderAll();
    };
  }

  var go = document.getElementById("goBtn");
  if (go) {
    go.onclick = function () {
      var inp = document.getElementById("searchInput");
      var q = inp ? inp.value.trim() : "";
      if (rangeSelect) rangeKm = Number(rangeSelect.value) || 350;
      if (!q) { renderAll(); return; }
      var up = q.toUpperCase();

      var presets = {
        LUCKNOW: ["Lucknow (LKO)", 26.8467, 80.9462],
        DELHI: ["New Delhi (DEL)", 28.6139, 77.2090],
        GORAKHPUR: ["Gorakhpur (GOP)", 26.7606, 83.3732],
        VARANASI: ["Varanasi (VNS)", 25.3176, 82.9739],
        MUMBAI: ["Mumbai (BOM)", 19.0760, 72.8777],
        AMERICA: ["America / USA", 39.8283, -98.5795],
        USA: ["United States", 39.8283, -98.5795],
        LONDON: ["London (LHR)", 51.5072, -0.1276],
        DUBAI: ["Dubai (DXB)", 25.2048, 55.2708]
      };

      for (var k in presets) {
        if (up.indexOf(k) !== -1) {
          applySector(presets[k][0], presets[k][1], presets[k][2]);
          return;
        }
      }

      fetch("https://nominatim.openstreetmap.org/search?format=json&q=" + encodeURIComponent(q) + "&limit=1")
        .then(function (r) { return r.json(); })
        .then(function (arr) {
          if (Array.isArray(arr) && arr[0]) {
            applySector(up, parseFloat(arr[0].lat), parseFloat(arr[0].lon));
          } else {
            applySector(up, 26.7606, 83.3732);
          }
        })
        .catch(function () {
          applySector(up, 26.7606, 83.3732);
        });
    };
  }

  var near = document.getElementById("nearBtn");
  if (near) {
    near.onclick = function () {
      if (rangeSelect) rangeKm = Number(rangeSelect.value) || 350;
      applySector("Gorakhpur (GOP)", 26.7606, 83.3732);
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
      renderAll();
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
