"use strict";
// Chart data comes from data.js (project totals) and morosidad-data.js (BCRPData).

const $ = (selector) => document.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const color = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function prepare(canvas) {
  const { width, height } = canvas.getBoundingClientRect();
  const density = devicePixelRatio || 1;
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.font = '14px "Instrument Sans", system-ui, sans-serif';
  return { ctx, width, height };
}

/* Theme: follows the system until the visitor chooses one. */
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const redraws = [];
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll("img[data-shot]").forEach((img) => {
    img.src = `assets/${img.dataset.shot}-${theme}.webp`;
  });
  redraws.forEach((draw) => draw());
}
systemDark.addEventListener("change", (event) => {
  if (!localStorage.getItem("theme")) setTheme(event.matches ? "dark" : "light");
});
$(".theme").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("theme", next);
  setTheme(next);
});

/* Hero: the same dots become a map, a ranking and a weekly count. */
const DOT_BUSINESSES = 50;
const DOT_LICENCES = 2;
const dots = $("#dots");
const notes = {
  map: `Miami-Dade, Florida: ${hero.total.toLocaleString("en")} businesses from public sources. Each dot is about ${DOT_BUSINESSES} businesses.`,
  types: `The same businesses, cleaned and counted by type. Each dot is about ${DOT_BUSINESSES} businesses.`,
  weeks: `New licences each week, found by an automatic check. Each dot is about ${DOT_LICENCES} licences. The tall column is 1 October, when the licence year starts.`,
};
let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Dots are shared between map cells in proportion to their businesses.
const cellDots = [];
let seen = 0;
const perDot = hero.cells.reduce((sum, cell) => sum + cell[2], 0) / Math.round(hero.total / DOT_BUSINESSES);
for (const [lon, lat, count] of hero.cells) {
  seen += count;
  while ((cellDots.length + .5) * perDot < seen) {
    cellDots.push([lon + (random() - .5) * hero.step[0], lat + (random() - .5) * hero.step[1]]);
  }
}
let from = [], to = [], view = "map", frame;

function targets(width, height) {
  if (view === "map") {
    const lons = cellDots.map((d) => d[0]), lats = cellDots.map((d) => d[1]);
    const west = Math.min(...lons), east = Math.max(...lons), south = Math.min(...lats), north = Math.max(...lats);
    const squeeze = Math.cos((25.7 * Math.PI) / 180);
    const scale = Math.min((width - 20) / ((east - west) * squeeze), (height - 20) / (north - south));
    const left = (width - (east - west) * squeeze * scale) / 2;
    return cellDots.map(([lon, lat]) => [left + (lon - west) * squeeze * scale, 10 + (north - lat) * scale, 1]);
  }
  const places = [];
  if (view === "types") {
    const row = height / hero.types.length, gap = Math.min(6.4, (row - 30) / 4);
    const deep = 4;
    const longest = Math.ceil(hero.types[0][1] / DOT_BUSINESSES / deep);
    const step = Math.min(gap, (width - 10) / longest);
    hero.types.forEach(([, count], r) => {
      for (let i = 0; i < Math.round(count / DOT_BUSINESSES); i++) {
        places.push([4 + Math.floor(i / deep) * step, r * row + 28 + (i % deep) * step, 1]);
      }
    });
  } else {
    const column = (width - 8) / hero.weeks.length;
    const across = Math.max(2, Math.floor(column / 7));
    const most = Math.max(...hero.weeks.map((w) => w[1])) / DOT_LICENCES / across;
    const step = Math.min(column / (across + .8), (height - 60) / most);
    hero.weeks.forEach(([, count], w) => {
      for (let i = 0; i < Math.round(count / DOT_LICENCES); i++) {
        places.push([4 + w * column + (i % across) * step, height - 34 - Math.floor(i / across) * step, 1]);
      }
    });
  }
  // Mix the order so dots cross the whole picture; spare dots fade out.
  return cellDots.map((_, i) => places[(i * 379) % cellDots.length] || [width / 2, height / 2, 0]);
}

function paint(progress) {
  const { ctx, width, height } = prepare(dots);
  const ease = 1 - (1 - progress) ** 3;
  ctx.fillStyle = color("--mark");
  to.forEach((end, i) => {
    const start = from[i] || end;
    ctx.globalAlpha = (start[2] + (end[2] - start[2]) * ease) * .85;
    if (ctx.globalAlpha < .02) return;
    ctx.beginPath();
    ctx.arc(start[0] + (end[0] - start[0]) * ease, start[1] + (end[1] - start[1]) * ease, 2.1, 0, 7);
    ctx.fill();
  });
  ctx.globalAlpha = ease;
  ctx.fillStyle = color("--ink");
  if (view === "types") {
    const row = height / hero.types.length;
    hero.types.forEach(([label, count], r) => ctx.fillText(`${label}: ${count.toLocaleString("en")}`, 2, r * row + 16));
  }
  if (view === "weeks") {
    const column = (width - 8) / hero.weeks.length;
    let month = "", lastX = -100;
    hero.weeks.forEach(([day], w) => {
      const name = new Date(day + "T00:00Z").toLocaleString("en", { month: "short", timeZone: "UTC" });
      if (name !== month && w * column - lastX > 34) { ctx.fillText(name, 2 + w * column, height - 8); lastX = w * column; }
      month = name;
    });
  }
  ctx.globalAlpha = 1;
}

function move(animate) {
  cancelAnimationFrame(frame);
  const { width, height } = dots.getBoundingClientRect();
  if (!width) return;
  from = to;
  to = targets(width, height);
  $(".dots-note").textContent = notes[view];
  dots.setAttribute("aria-label", notes[view]);
  if (!animate || calm.matches) return paint(1);
  const start = performance.now();
  const tick = (now) => {
    const progress = Math.max(0, Math.min(1, (now - start) / 1100));
    paint(progress);
    if (progress < 1) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
document.querySelectorAll('input[name="view"]').forEach((input) =>
  input.addEventListener("change", () => { view = input.value; move(true); }));

// First load: loose points gather into the map.
{
  const { width, height } = dots.getBoundingClientRect();
  to = cellDots.map(() => [random() * width, random() * height, .25]);
  move(true);
  let first = true;
  new ResizeObserver(() => { if (first) first = false; else move(false); }).observe(dots);
  redraws.push(() => move(false));
}

/* Bank delinquency chart */
const rate = $("#rate");
const tip = $(".tip");
const monthName = (month) => new Date(month + "-01T00:00Z").toLocaleString("en", { month: "short", year: "numeric", timeZone: "UTC" });
let rows = morosidad;
let scaleX, scaleY;

function drawRate(marked) {
  const { ctx, width, height } = prepare(rate);
  if (!width) return;
  const left = 34, right = width - 8, bottom = height - 28;
  scaleX = (i) => left + ((right - left) * i) / (rows.length - 1);
  scaleY = (value) => bottom - ((bottom - 10) * value) / 5;
  ctx.textBaseline = "middle";
  for (let tick = 0; tick <= 5; tick++) {
    ctx.strokeStyle = color("--line");
    ctx.beginPath(); ctx.moveTo(left, scaleY(tick)); ctx.lineTo(right, scaleY(tick)); ctx.stroke();
    ctx.fillStyle = color("--muted");
    ctx.fillText(tick + "%", 0, scaleY(tick));
  }
  const last = rows.length - 1;
  [[0, "left"], [Math.round(last / 2), "center"], [last, "right"]].forEach(([i, align]) => {
    ctx.textAlign = align;
    ctx.fillText(monthName(rows[i][0]), scaleX(i), height - 9);
  });
  ctx.strokeStyle = ctx.fillStyle = color("--mark");
  ctx.lineWidth = 2;
  ctx.beginPath();
  rows.forEach(([, value], i) => ctx.lineTo(scaleX(i), scaleY(value)));
  ctx.stroke();
  const point = marked ?? last;
  ctx.beginPath(); ctx.arc(scaleX(point), scaleY(rows[point][1]), 4.5, 0, 7); ctx.fill();
}

function setRange() {
  const range = $('input[name="range"]:checked').value;
  rows = range === "all" ? morosidad : morosidad.slice(-Number(range));
  const peak = rows.reduce((a, b) => (b[1] > a[1] ? b : a));
  $("#rate-note").textContent = `Highest in this period: ${peak[1].toFixed(2)}% in ${monthName(peak[0])}. Last value: ${rows.at(-1)[1].toFixed(2)}%.`;
  $("#rate-rows").innerHTML = rows.map(([month, value]) => `<tr><td>${monthName(month)}</td><td>${value.toFixed(2)}%</td></tr>`).join("");
  drawRate();
}
document.querySelectorAll('input[name="range"]').forEach((input) => input.addEventListener("change", setRange));
rate.addEventListener("pointermove", (event) => {
  const box = rate.getBoundingClientRect();
  const i = Math.max(0, Math.min(rows.length - 1, Math.round(((event.clientX - box.left - 34) / (box.width - 42)) * (rows.length - 1))));
  drawRate(i);
  tip.hidden = false;
  tip.textContent = `${monthName(rows[i][0])}: ${rows[i][1].toFixed(2)}%`;
  tip.style.left = Math.max(0, Math.min(box.width - tip.offsetWidth, scaleX(i) - tip.offsetWidth / 2)) + "px";
});
rate.addEventListener("pointerleave", () => { tip.hidden = true; drawRate(); });
setRange();
new ResizeObserver(() => drawRate()).observe(rate);
redraws.push(() => drawRate());

/* Live dashboard window */
const dialog = $("dialog");
const screen = $("iframe");
document.querySelectorAll(".shot").forEach((shot) => shot.addEventListener("click", () => {
  const title = shot.closest(".project").querySelector("h3").textContent;
  $("#window-title").textContent = title;
  $("#window-link").href = shot.dataset.url;
  screen.title = title + " dashboard";
  // The dashboard reads the same saved theme.
  screen.src = shot.dataset.url;
  dialog.showModal();
}));
$("#window-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
// Inside the window, "Portfolio" closes it and other sites open in a new tab.
screen.addEventListener("load", () => {
  const page = screen.contentDocument;
  if (!page) return;
  if (dialog.open && screen.contentWindow.location.pathname === "/") return dialog.close();
  page.querySelectorAll('a[href^="http"]').forEach((link) => { link.target = "_blank"; link.rel = "noopener"; });
});
dialog.addEventListener("close", () => { screen.src = "about:blank"; });

setTheme(document.documentElement.dataset.theme);
document.fonts.ready.then(() => redraws.forEach((draw) => draw()));
