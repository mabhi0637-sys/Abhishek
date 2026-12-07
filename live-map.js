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
        lat: lat - 0.48, lon: lon + 0
