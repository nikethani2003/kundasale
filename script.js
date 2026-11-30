// ---------- 1. Base layers ----------
const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors",
});

const imagery = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: "Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics",
  }
);

// ---------- 2. Map ----------
const map = L.map("map", {
  center: [7.8731, 80.7718], // Sri Lanka (fallback view)
  zoom: 8,
  layers: [osm], // default base layer
});

// ---------- 3. Helper: pick a label text from properties ----------
// Change the field names below to match your JSON attributes.
function getLabel(props = {}) {
  const keys = ["name", "Name", "NAME", "label", "Label", "id", "ID", "FID"];
  for (const k of keys) {
    if (props[k] !== undefined && props[k] !== null && props[k] !== "") return props[k];
  }
  // fallback: first property value
  const first = Object.values(props)[0];
  return first !== undefined ? first : "";
}

// ---------- 4. Overlay layers (empty groups, filled after loading) ----------
const boundaryLayer = L.geoJSON(null, {
  style: { color: "#d32f2f", weight: 3, fillColor: "#ff8a80", fillOpacity: 0.15 },
  onEachFeature: (feature, layer) => {
    const text = getLabel(feature.properties);
    if (text !== "") {
      // label shown in the middle of the polygon
      layer.bindTooltip(String(text), {
        permanent: true,
        direction: "center",
        className: "map-label boundary-label",
      });
    }
    layer.bindPopup(propsToTable(feature.properties));
  },
}).addTo(map);

const pointLayer = L.geoJSON(null, {
  pointToLayer: (feature, latlng) =>
    L.circleMarker(latlng, {
      radius: 7,
      color: "#ffffff",
      weight: 2,
      fillColor: "#1976d2",
      fillOpacity: 1,
    }),
  onEachFeature: (feature, layer) => {
    const text = getLabel(feature.properties);
    if (text !== "") {
      layer.bindTooltip(String(text), {
        permanent: true,
        direction: "right",
        offset: [8, 0],
        className: "map-label",
      });
    }
    layer.bindPopup(propsToTable(feature.properties));
  },
}).addTo(map);

// Build a small table for popups
function propsToTable(props = {}) {
  const rows = Object.entries(props)
    .map(([k, v]) => `<tr><td><b>${k}</b></td><td>${v}</td></tr>`)
    .join("");
  return `<table>${rows}</table>`;
}

// ---------- 5. Load the JSON files ----------
async function loadData() {
  try {
    const [boundary, points] = await Promise.all([
      fetch("boundary/boundary.json").then((r) => r.json()),
      fetch("points/point.json").then((r) => r.json()),
    ]);

    boundaryLayer.addData(boundary);
    pointLayer.addData(points);

    // zoom to the data
    const bounds = boundaryLayer.getBounds().extend(pointLayer.getBounds());
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [30, 30] });
  } catch (err) {
    console.error("Could not load data:", err);
    alert("Could not load the JSON files. Run the page with Live Server (not by double-clicking the file).");
  }
}
loadData();

// ---------- 6. Layer control (base layers + overlays) ----------
L.control
  .layers(
    { "OpenStreetMap": osm, "Imagery": imagery },
    { "Boundary": boundaryLayer, "Points": pointLayer },
    { collapsed: false }
  )
  .addTo(map);

L.control.scale({ imperial: false }).addTo(map);

// ---------- 7. Current location ----------
let locationMarker = null;
let accuracyCircle = null;

function showLocation(e) {
  if (locationMarker) map.removeLayer(locationMarker);
  if (accuracyCircle) map.removeLayer(accuracyCircle);

  accuracyCircle = L.circle(e.latlng, {
    radius: e.accuracy,
    color: "#2e7d32",
    fillOpacity: 0.1,
  }).addTo(map);

  locationMarker = L.marker(e.latlng)
    .addTo(map)
    .bindPopup(`You are here<br>Accuracy: ±${Math.round(e.accuracy)} m`)
    .openPopup();
}

map.on("locationfound", showLocation);
map.on("locationerror", (e) => alert("Location error: " + e.message));

document.getElementById("locateBtn").addEventListener("click", () => {
  map.locate({ setView: true, maxZoom: 17, enableHighAccuracy: true });
});

// Also try to find the location when the page opens
map.locate({ setView: false, enableHighAccuracy: true });
