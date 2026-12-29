"use strict";
// Theme button and theme images of the services pages.
const root = document.documentElement;
const systemDark = matchMedia("(prefers-color-scheme: dark)");
function setTheme(theme) {
  root.dataset.theme = theme;
  document.querySelectorAll("img[data-shot]").forEach((img) => {
    img.src = `/assets/${img.dataset.shot}-${theme}.webp`;
  });
}
systemDark.addEventListener("change", (event) => {
  if (!localStorage.getItem("theme")) setTheme(event.matches ? "dark" : "light");
});
document.querySelector(".theme").addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("theme", next);
  setTheme(next);
});
setTheme(root.dataset.theme);
