// ============================================================
// SECTION 1: RISK PATTERNS & DETERMINISTIC MUNICIPALITY ASSIGNMENT
// ============================================================

const meses = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const padraoSD = [
  "Low","Low","Low","Low","Low","Low","Medium","Medium","High",
  "Unsuitable","Unsuitable","Unsuitable","Unsuitable","Unsuitable","Unsuitable",
  "Unsuitable","Unsuitable","Unsuitable","Unsuitable","Unsuitable","Unsuitable",
  "Unsuitable","Unsuitable","Unsuitable","High","Medium","Medium",
  "Low","Low","Low","Medium","Medium","Medium","Medium","Medium","Low"
];

const padraoOutro = [
  "Medium","Medium","High","Unsuitable","Unsuitable","Unsuitable",
  "Unsuitable","Unsuitable","Unsuitable","Low","Low","Low","Low","Low","Low",
  "Medium","Medium","High","High","Medium","Medium","Low","Low","Low",
  "Low","Low","Low","Unsuitable","Unsuitable","Unsuitable",
  "Unsuitable","Unsuitable","Unsuitable","High","Medium","Medium"
];

const padroes = [padraoSD, padraoOutro];

// djb2 hash: deterministic, consistent across all browsers and page loads
function hashMunicipio(name) {
  let hash = 5381;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) + hash) + name.charCodeAt(i);
    hash = hash & hash; // force 32-bit signed integer
  }
  return Math.abs(hash) % padroes.length;
}

function getPadrao(name) {
  return padroes[hashMunicipio(name)];
}

function gerarDados(municipio, padraoRisco) {
  return d3.range(1, 37).map(i => ({
    municipio,
    decendio: i,
    mes: meses[Math.floor((i - 1) / 3)],
    risco: padraoRisco[i - 1]
  }));
}

// ============================================================
// SECTION 2: SHARED D3 UTILITIES
// ============================================================

const color = d3.scaleOrdinal()
  .domain(["Low", "Medium", "High", "Unsuitable"])
  .range(["#044279", "#009933", "#c47100", "#f7f7f7"]);

const pie = d3.pie().value(1).sort(null);
const pieDataRaw = pie(Array(36).fill(1)); // fixed angular positions, never changes

// ============================================================
// SECTION 3: CALENDAR SVG — BUILT ONCE, UPDATED ON HOVER
// ============================================================

const CAL_W = 520;
const CAL_H = 520;
const CAL_MARGIN = 65;
const radius = Math.min(CAL_W, CAL_H) / 2 - CAL_MARGIN;

const calendarSvg = d3.select("#calendar-panel")
  .append("svg")
  .attr("viewBox", `0 0 ${CAL_W} ${CAL_H}`)
  .attr("preserveAspectRatio", "xMidYMid meet");

// Main group centered in the SVG
const svg = calendarSvg.append("g")
  .attr("transform", `translate(${CAL_W / 2}, ${CAL_H / 2})`);

// Arc generators
const arc = d3.arc()
  .innerRadius(radius * 0.5)
  .outerRadius(radius * 0.8);

const labelArc = d3.arc()
  .innerRadius(radius * 0.83)
  .outerRadius(radius * 0.83);

// --- Fixed elements: month dividers ---
const monthBoundaries = pieDataRaw.filter((_d, i) => i % 3 === 0);

svg.selectAll(".month-divider")
  .data(monthBoundaries)
  .enter().append("line")
  .attr("class", "month-divider")
  .attr("x1", d => Math.sin(d.startAngle) * (radius * 0.5))
  .attr("y1", d => -Math.cos(d.startAngle) * (radius * 0.5))
  .attr("x2", d => Math.sin(d.startAngle) * (radius * 0.9))
  .attr("y2", d => -Math.cos(d.startAngle) * (radius * 0.9));

// --- Fixed elements: month label arc paths in <defs> ---
const r = radius * 0.9;
const defs = svg.append("defs");

defs.selectAll("path")
  .data(d3.range(12))
  .enter().append("path")
  .attr("id", i => `monthPath_${i}`)
  .attr("d", i => {
    const startAngle = pieDataRaw[i * 3].startAngle;
    const endAngle   = pieDataRaw[i * 3 + 2].endAngle;
    const midAngle   = (startAngle + endAngle) / 2;
    const x1 = Math.sin(startAngle) * r, y1 = -Math.cos(startAngle) * r;
    const x2 = Math.sin(endAngle) * r,   y2 = -Math.cos(endAngle) * r;
    const isBottomHalf = midAngle > Math.PI / 2 && midAngle < 3 * Math.PI / 2;
    return isBottomHalf
      ? `M ${x2},${y2} A ${r},${r},0,0,0,${x1},${y1}`
      : `M ${x1},${y1} A ${r},${r},0,0,1,${x2},${y2}`;
  });

svg.selectAll(".month-label")
  .data(d3.range(12))
  .enter().append("text")
  .attr("class", "month-label")
  .append("textPath")
  .attr("xlink:href", i => `#monthPath_${i}`)
  .attr("startOffset", "50%")
  .style("text-anchor", "middle")
  .text(i => meses[i]);

// --- Legend (horizontal, below the circle) ---
const legendItems = ["Low", "Medium", "High", "Unsuitable"];
const legendItemW = 95; // width per item (square + text)
const legendX = -(legendItems.length * legendItemW) / 2;
const legendY = radius * 1.05;

const legend = svg.append("g")
  .attr("transform", `translate(${legendX}, ${legendY})`);

legendItems.forEach((item, i) => {
  const col = legend.append("g").attr("transform", `translate(${i * legendItemW}, 0)`);
  col.append("rect")
    .attr("width", 14).attr("height", 14)
    .attr("fill", color(item))
    .attr("stroke", "#ccc");
  col.append("text")
    .attr("x", 20).attr("y", 12)
    .attr("class", "legend-text")
    .text(item);
});

// --- Center text (municipality name, updated on hover) ---
const centerText = svg.append("text")
  .attr("class", "center-text")
  .attr("y", -10);

const centerTextState = svg.append("text")
  .attr("class", "center-text")
  .attr("y", 12);

// Placeholder shown before any hover
const centerPlaceholder = svg.append("text")
  .attr("class", "center-placeholder")
  .attr("y", 5)
  .text("← hover a municipality");

// --- Initial arc paths (gray placeholder fill) ---
// Created once here; updateChart() only transitions fills, never re-enters
const initialPieData = pie(d3.range(36).map(i => ({
  decendio: i + 1,
  mes: meses[Math.floor(i / 3)],
  risco: "placeholder"
})));

svg.selectAll(".arc-path")
  .data(initialPieData, d => d.data.decendio)
  .enter().append("path")
  .attr("class", "arc-path")
  .attr("d", arc)
  .attr("fill", "#d0dde8")
  .each(function(d) { this._current = d; });

// --- Decendio number labels (created once, not inside updateChart) ---
svg.selectAll(".decendio-label")
  .data(initialPieData)
  .enter().append("text")
  .attr("class", "decendio-label")
  .attr("transform", d => {
    const pos = labelArc.centroid(d);
    const angle = (d.startAngle + d.endAngle) / 2 * 180 / Math.PI - 90;
    const rotate = (angle > 90 && angle < 270) ? angle + 180 : angle;
    return `translate(${pos}) rotate(${rotate})`;
  })
  .text(d => d.data.decendio);

// ============================================================
// SECTION 4: CALENDAR UPDATE FUNCTION
// ============================================================

function updateChart(municipioName, stateName) {
  const padrao  = getPadrao(municipioName);
  const data    = gerarDados(municipioName, padrao);
  const pieData = pie(data);

  // Hide placeholder text on first hover
  centerPlaceholder.style("display", "none");

  // Transition arc fill colors only — geometry never changes
  svg.selectAll(".arc-path")
    .data(pieData, d => d.data.decendio)
    .transition()
    .duration(400)
    .ease(d3.easeCubicOut)
    .attr("fill", d => color(d.data.risco));

  // Update center text
  centerText.text(municipioName);
  centerTextState.text(stateName ? `— ${stateName}` : "");

  // Update header label
  d3.select("#hover-label")
    .text(`${municipioName}${stateName ? " — " + stateName : ""}`)
    .classed("active", true);
}

// ============================================================
// SECTION 5: BRAZIL MAP
// ============================================================

const mapPanel  = document.getElementById("map-panel");
const mapW      = mapPanel.clientWidth;
const mapH      = mapPanel.clientHeight;

const mapSvg = d3.select("#map-panel")
  .append("svg")
  .attr("width", "100%")
  .attr("height", "100%");

const projection    = d3.geoMercator();
const pathGenerator = d3.geoPath().projection(projection);

let hoveredPath    = null;
let brazilGeoJSON  = null;

d3.json("./GEO/municipios.geojson").then(function(geojson) {
  brazilGeoJSON = geojson;

  projection.fitExtent(
    [[Math.round(mapW * 0.08), 15], [mapW - 5, mapH - 15]],
    geojson
  );

  mapSvg.selectAll(".municipality")
    .data(geojson.features)
    .enter().append("path")
    .attr("class", "municipality")
    .attr("d", pathGenerator)
    .on("mouseover", function(_event, d) {
      // Remove highlight from previous municipality
      if (hoveredPath) d3.select(hoveredPath).classed("hovered", false);
      hoveredPath = this;
      d3.select(this).classed("hovered", true);

      // Update the calendar
      updateChart(d.properties.name_muni, d.properties.abbrev_state);
    });

}).catch(function(err) {
  console.error("Failed to load GeoJSON:", err);
  d3.select("#map-panel").append("p")
    .style("padding", "20px")
    .style("color", "#c00")
    .style("font-size", "14px")
    .html(
      "Erro ao carregar o mapa.<br><br>" +
      "Execute um servidor HTTP local na pasta <code>calendario/</code>:<br><br>" +
      "<code>python -m http.server 8080</code><br><br>" +
      "Depois abra: <code>http://localhost:8080/index.html</code>"
    );
});

// ============================================================
// SECTION 6: RESPONSIVE RESIZE (debounced)
// ============================================================

let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!brazilGeoJSON) return;
    const newW = mapPanel.clientWidth;
    const newH = mapPanel.clientHeight;
    projection.fitExtent([[Math.round(newW * 0.08), 15], [newW - 5, newH - 15]], brazilGeoJSON);
    mapSvg.selectAll(".municipality").attr("d", pathGenerator);
  }, 150);
});
