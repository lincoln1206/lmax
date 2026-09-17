import "./styles.css";

document.documentElement.classList.add("js");
const bootStarfield = () => {
  void import("./universe/starfield").then(({ mountStarfield }) => {
    mountStarfield(document.getElementById("universe"));
  });
};

if ("requestIdleCallback" in window) {
  requestIdleCallback(bootStarfield, { timeout: 800 });
} else {
  window.setTimeout(bootStarfield, 120);
}

const header = document.querySelector("[data-header]");
const navToggle = document.querySelector("[data-nav-toggle]");
const nav = document.querySelector("[data-nav]");
const scrim = document.querySelector("[data-nav-scrim]");

const setNavOpen = (open: boolean) => {
  nav?.classList.toggle("is-open", open);
  navToggle?.setAttribute("aria-expanded", open ? "true" : "false");
  if (navToggle) navToggle.textContent = open ? "Fechar" : "Menu";
  document.body.classList.toggle("nav-open", open);
  if (scrim instanceof HTMLElement) scrim.hidden = !open;
};

let scrollTick = false;
const onScrollFrame = () => {
  header?.classList.toggle("is-scrolled", window.scrollY > 8);
  scrollTick = false;
};

const onScroll = () => {
  if (scrollTick) return;
  scrollTick = true;
  requestAnimationFrame(onScrollFrame);
};

onScrollFrame();
window.addEventListener("scroll", onScroll, { passive: true });

navToggle?.addEventListener("click", () => {
  setNavOpen(!nav?.classList.contains("is-open"));
});

scrim?.addEventListener("click", () => setNavOpen(false));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setNavOpen(false);
});

nav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => setNavOpen(false));
});
