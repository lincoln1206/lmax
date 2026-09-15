import "./styles.css";

document.documentElement.classList.add("js");

void import("./universe/mount").then(({ mountUniverse }) => {
  mountUniverse(document.getElementById("universe"));
});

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
const navLinks = [...(nav?.querySelectorAll<HTMLAnchorElement>('a[href^="#"]') ?? [])].filter(
  (link) => !link.classList.contains("btn"),
);
const linkById = new Map(
  navLinks
    .map((link) => [link.hash.replace("#", ""), link] as const)
    .filter(([id]) => id),
);

const setActive = (id: string) => {
  for (const [key, link] of linkById) {
    const on = key === id;
    link.classList.toggle("is-active", on);
    if (on) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
};

const syncActiveNav = () => {
  if (!linkById.size) return;
  const line = window.innerHeight * 0.3;
  let current = "";
  for (const id of linkById.keys()) {
    const section = document.getElementById(id);
    if (!section) continue;
    const rect = section.getBoundingClientRect();
    if (rect.top <= line && rect.bottom > line) current = id;
  }
  if (current) setActive(current);
  else if (window.scrollY < 80) setActive("");
};

const onScrollFrame = () => {
  header?.classList.toggle("is-scrolled", window.scrollY > 8);
  syncActiveNav();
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
  const open = !nav?.classList.contains("is-open");
  setNavOpen(Boolean(open));
});

scrim?.addEventListener("click", () => setNavOpen(false));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setNavOpen(false);
});

nav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => setNavOpen(false));
});

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
const compact = window.matchMedia("(max-width: 900px)").matches;

const revealEls = [...document.querySelectorAll("[data-reveal]")];

if (!reduceMotion && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target;
        if (entry.isIntersecting) {
          el.classList.add("is-visible");
          el.classList.remove("is-exit-up");
        } else {
          el.classList.remove("is-visible");
          el.classList.toggle("is-exit-up", entry.boundingClientRect.top < 0);
        }
      }
    },
    { threshold: 0, rootMargin: "0px 0px -8% 0px" },
  );

  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("is-visible"));
}

const atmosphereFor = (id: string) => {
  if (id === "hero") return "hero";
  if (id === "projetos") return "cases";
  if (id === "contato" || id === "institucional") return "end";
  return "mid";
};

if ("IntersectionObserver" in window) {
  const sections = [...document.querySelectorAll<HTMLElement>("main > section[id], .hero")];
  const setAtmosphere = (id: string) => {
    document.documentElement.dataset.atmosphere = atmosphereFor(id);
  };

  const atmosphereObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const id = visible.target.id || "hero";
      setAtmosphere(id);
    },
    { threshold: [0.2, 0.45, 0.7], rootMargin: "-18% 0px -42% 0px" },
  );

  sections.forEach((section) => atmosphereObserver.observe(section));
  setAtmosphere("hero");
}

function bindTilt() {
  if (reduceMotion || coarsePointer || compact) return;

  document.querySelectorAll("[data-tilt]").forEach((node) => {
    const el = node as HTMLElement;
    const current = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let frame = 0;

    const tick = () => {
      current.x += (target.x - current.x) * 0.08;
      current.y += (target.y - current.y) * 0.08;
      const still =
        Math.abs(target.x - current.x) < 0.01 && Math.abs(target.y - current.y) < 0.01;
      if (still) {
        current.x = target.x;
        current.y = target.y;
      }
      el.style.transform = `perspective(1200px) rotateY(${current.x}deg) rotateX(${current.y}deg)`;
      if (!still || target.x !== 0 || target.y !== 0) frame = requestAnimationFrame(tick);
      else {
        if (current.x === 0 && current.y === 0) el.style.transform = "";
        frame = 0;
      }
    };

    const ensure = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    el.addEventListener("mousemove", (event) => {
      const rect = el.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      target.x = x * 2.4;
      target.y = -y * 2.2;
      ensure();
    });

    el.addEventListener("mouseleave", () => {
      target.x = 0;
      target.y = 0;
      ensure();
    });
  });
}

bindTilt();
