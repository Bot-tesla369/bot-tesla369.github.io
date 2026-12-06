"use strict";

const chartContent = document.querySelector(".chart-content");
const canvas = document.querySelector("#risk-chart");
const context = canvas.getContext("2d");
const ranges = document.querySelectorAll('input[name="periodo"]');
const monthYear = new Intl.DateTimeFormat("es-PE", { month: "short", year: "numeric", timeZone: "UTC" });
const rateFormat = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const formatRate = (rate) => rateFormat.format(rate) + " %";
const formatMonth = (month) => monthYear.format(new Date(month + "-01T00:00:00Z"));
let selectedRows = [];

function drawChart() {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height || selectedRows.length < 2) return;

  const density = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  context.setTransform(density, 0, 0, density, 0, 0);

  const left = 28;
  const right = width - 13;
  const top = 12;
  const bottom = height - 25;
  const x = (index) => left + (right - left) * index / (selectedRows.length - 1);
  const y = (rate) => bottom - (bottom - top) * (rate - 2) / 3;

  context.font = "11px ui-monospace, monospace";
  context.fillStyle = "#a9afbd";
  context.strokeStyle = "#28382f";
  context.lineWidth = 1;
  context.textBaseline = "middle";
  for (const tick of [2, 3, 4, 5]) {
    context.fillText(tick + "%", 0, y(tick));
    context.beginPath();
    context.moveTo(left, y(tick));
    context.lineTo(right, y(tick));
    context.stroke();
  }

  const lastIndex = selectedRows.length - 1;
  for (const index of [0, Math.round(lastIndex / 2), lastIndex]) {
    context.textAlign = index === 0 ? "left" : index === lastIndex ? "right" : "center";
    context.fillText(formatMonth(selectedRows[index][0]), x(index), height - 9);
  }

  const line = new Path2D();
  line.moveTo(left, y(selectedRows[0][1]));
  selectedRows.forEach(([, rate], index) => line.lineTo(x(index), y(rate)));
  const area = new Path2D(line);
  area.lineTo(right, bottom);
  area.lineTo(left, bottom);
  area.closePath();

  const fill = context.createLinearGradient(0, top, 0, bottom);
  fill.addColorStop(0, "#8bffd345");
  fill.addColorStop(1, "#8bffd304");
  context.fillStyle = fill;
  context.fill(area);
  context.strokeStyle = "#8bffd3";
  context.lineWidth = 2.5;
  context.lineJoin = "round";
  context.stroke(line);
  context.fillStyle = "#8bffd3";
  context.beginPath();
  context.arc(right, y(selectedRows[lastIndex][1]), 3.5, 0, 2 * Math.PI);
  context.fill();
}

function updateChart(event) {
  const range = document.querySelector('input[name="periodo"]:checked').value;
  selectedRows = range === "all" ? morosidad : morosidad.slice(-Number(range));
  const [peakMonth, peak] = selectedRows.reduce((highest, row) => row[1] > highest[1] ? row : highest);
  document.querySelector("#chart-summary").textContent = "Máximo del período " + formatRate(peak) + " · " + formatMonth(peakMonth);

  const rows = selectedRows.map(([month, rate]) => {
    const row = document.createElement("tr");
    const monthCell = document.createElement("th");
    monthCell.scope = "row";
    monthCell.textContent = formatMonth(month);
    const rateCell = document.createElement("td");
    rateCell.textContent = formatRate(rate);
    row.append(monthCell, rateCell);
    return row;
  });
  document.querySelector("#chart-rows").replaceChildren(...rows);
  drawChart();

  if (event && !reducedMotion.matches) {
    canvas.getAnimations().forEach((animation) => animation.cancel());
    canvas.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 210, easing: "ease-out" });
  }
}

if (context && typeof morosidad !== "undefined" && morosidad.length > 1) {
  chartContent.hidden = false;
  updateChart();
  document.querySelector("#chart-fallback").hidden = true;
  ranges.forEach((input) => input.addEventListener("change", updateChart));
  new ResizeObserver(drawChart).observe(canvas);
}
