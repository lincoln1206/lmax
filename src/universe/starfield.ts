type Star = {
  x: number;
  y: number;
  r: number;
  a: number;
  da: number;
  blue: boolean;
};

type Meteor = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
};

export function mountStarfield(node: Element | null) {
  if (!(node instanceof HTMLElement)) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = window.matchMedia("(max-width: 900px)").matches;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "width:100%;height:100%;display:block;pointer-events:none";
  node.replaceChildren(canvas);

  const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
  if (!ctx) return;

  const maxStars = reduce ? 80 : mobile ? 140 : 220;
  let stars: Star[] = [];
  let meteor: Meteor | null = null;
  let nextMeteor = 6 + Math.random() * 8;
  let raf = 0;
  let last = 0;
  let w = 0;
  let h = 0;

  const seed = () => {
    const count = Math.min(maxStars, Math.max(48, Math.round((w * h) / 9000)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() < 0.1 ? 1.25 + Math.random() : 0.45 + Math.random() * 0.7,
      a: 0.22 + Math.random() * 0.65,
      da: (Math.random() < 0.5 ? -1 : 1) * (0.004 + Math.random() * 0.01),
      blue: Math.random() < 0.14,
    }));
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.2 : 1.4);
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  };

  const paint = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, w, h);

    for (const star of stars) {
      if (!reduce) {
        star.a += star.da;
        if (star.a > 0.92 || star.a < 0.16) star.da *= -1;
        star.y -= dt * 0.006;
        if (star.y < 0) star.y += 1;
      }
      ctx.fillStyle = star.blue
        ? `rgba(142,200,255,${star.a})`
        : `rgba(232,241,255,${star.a})`;
      ctx.beginPath();
      ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!reduce && meteor) {
      meteor.life += dt;
      meteor.x += meteor.vx * dt;
      meteor.y += meteor.vy * dt;
      const fade = 1 - meteor.life / meteor.max;
      ctx.strokeStyle = `rgba(185,220,255,${(0.5 * fade).toFixed(3)})`;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(meteor.x, meteor.y);
      ctx.lineTo(meteor.x - meteor.vx * 0.07, meteor.y - meteor.vy * 0.07);
      ctx.stroke();
      if (fade <= 0 || meteor.x > w + 48 || meteor.y > h + 48) meteor = null;
    } else if (!reduce) {
      nextMeteor -= dt;
      if (nextMeteor <= 0) {
        nextMeteor = 10 + Math.random() * 14;
        meteor = {
          x: w * (0.08 + Math.random() * 0.55),
          y: h * (0.04 + Math.random() * 0.22),
          vx: 380 + Math.random() * 160,
          vy: 130 + Math.random() * 70,
          life: 0,
          max: 0.42 + Math.random() * 0.18,
        };
      }
    }
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < 33) return;
    paint(now);
  };

  const start = () => {
    if (raf || document.hidden || reduce) return;
    last = performance.now() - 33;
    raf = requestAnimationFrame(loop);
  };

  const stop = () => {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
  };

  resize();
  paint(performance.now());
  if (!reduce) start();

  window.addEventListener(
    "resize",
    () => {
      resize();
      paint(performance.now());
    },
    { passive: true },
  );
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });
}
