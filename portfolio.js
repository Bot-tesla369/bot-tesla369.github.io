"use strict";

const periods = ["Ene", "Feb", "Mar", "Abr", "May", "Jun"];
const segments = {
  consumo: { name: "Consumo", rates: [3.1, 3.2, 3.5, 3.4, 3.7, 3.8] },
  mype: { name: "MYPE", rates: [5.8, 5.7, 5.9, 6.2, 6.1, 6.4] },
  hipotecario: { name: "Hipotecario", rates: [2.6, 2.5, 2.5, 2.4, 2.3, 2.3] },
};
const rateFormat = new Intl.NumberFormat("es-PE", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const changeFormat = new Intl.NumberFormat("es-PE", {
  signDisplay: "exceptZero",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const canvas = document.querySelector("#risk-chart");
const context = canvas.getContext("2d");
const inputs = document.querySelectorAll('input[name="segment"]');
const formatRate = (rate) => rateFormat.format(rate / 100);

function drawChart(rates) {
  if (!context) return;

  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const density = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  context.setTransform(density, 0, 0, density, 0, 0);

  const left = 32;
  const right = width - 14;
  const top = 10;
  const bottom = height - 24;
  const x = (index) => left + (right - left) * index / (periods.length - 1);
  const y = (rate) => bottom - (bottom - top) * rate / 8;

  context.font = "12px system-ui";
  context.fillStyle = "#c3cfe2";
  context.strokeStyle = "#40536f";
  context.lineWidth = 1;
  context.textBaseline = "middle";
  for (const tick of [0, 2, 4, 6, 8]) {
    context.fillText(tick + "%", 0, y(tick));
    context.beginPath();
    context.moveTo(left, y(tick));
    context.lineTo(right, y(tick));
    context.stroke();
  }
  context.textAlign = "center";
  periods.forEach((period, index) => context.fillText(period, x(index), height - 8));

  const line = new Path2D();
  line.moveTo(x(0), y(rates[0]));
  rates.forEach((rate, index) => line.lineTo(x(index), y(rate)));
  const area = new Path2D(line);
  area.lineTo(right, bottom);
  area.lineTo(left, bottom);
  area.closePath();
  const fill = context.createLinearGradient(0, top, 0, bottom);
  fill.addColorStop(0, "#8bf1c555");
  fill.addColorStop(1, "#8bf1c505");
  context.fillStyle = fill;
  context.fill(area);
  context.strokeStyle = "#8bf1c5";
  context.lineWidth = 2.5;
  context.stroke(line);
  context.fillStyle = "#8bf1c5";
  rates.forEach((rate, index) => {
    context.beginPath();
    context.arc(x(index), y(rate), 3, 0, Math.PI * 2);
    context.fill();
  });
}

function selectedSegment() {
  return segments[document.querySelector('input[name="segment"]:checked').value];
}

function updateChart() {
  const { name, rates } = selectedSegment();
  const latest = rates[rates.length - 1];
  const change = Math.round((latest - rates[0]) * 10) / 10;
  document.querySelector("#latest-rate").textContent = formatRate(latest);
  document.querySelector("#rate-change").textContent = "Junio · " + changeFormat.format(change) + " pp desde enero";
  document.querySelector("#chart-summary").textContent =
    "Datos simulados de " + name + ", de " + formatRate(rates[0]) + " en enero a " + formatRate(latest) + " en junio.";
  const rows = rates.map((rate, index) => {
    const row = document.createElement("tr");
    const period = document.createElement("th");
    period.scope = "row";
    period.textContent = periods[index];
    const value = document.createElement("td");
    value.textContent = formatRate(rate);
    row.append(period, value);
    return row;
  });
  document.querySelector("#chart-rows").replaceChildren(...rows);
  drawChart(rates);
}

document.querySelector(".chart-content").hidden = false;
inputs.forEach((input) => input.addEventListener("change", updateChart));
window.addEventListener("resize", () => drawChart(selectedSegment().rates));
updateChart();
