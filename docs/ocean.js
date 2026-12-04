/* Ambient particle ocean: subtle motion shared by every journal page. */
(() => {
  "use strict";

  const canvas = document.getElementById("ocean-atmosphere");
  if (!canvas) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const smallScreen = () => window.innerWidth < 760;
  const state = {
    width: 0, height: 0, dpr: 1, frame: 0, last: 0, time: 0,
    scroll: 0, scrollTarget: 0, scrollVelocity: 0, lastScroll: 0,
    pointer: { x: -1000, y: -1000, active: false },
    ripples: [], bubbles: [], foam: [], waveDots: [], shoal: [], branches: [],
    animal: [], page: "home", textPoints: [], textUntil: 0
  };

  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const fract = n => n - Math.floor(n);
  const hash = (x, y, seed) => fract(Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453);
  const rand = (min, max) => min + Math.random() * (max - min);

  function makeAnimal(kind) {
    const pts = [];
    const step = smallScreen() ? 0.085 : 0.055;
    for (let y = -0.82; y <= 0.84; y += step) {
      for (let x = -1.12; x <= 1.14; x += step) {
        let inside = false;
        let texture = 0;
        if (kind === "turtle") {
          const shell = (x * x) / 0.34 + (y * y) / 0.27 <= 1;
          const head = ((x + 0.58) * (x + 0.58)) / 0.035 + (y * y) / 0.026 <= 1;
          const flipperA = x < -0.05 && x > -0.88 && Math.abs(y) < (-x - 0.02) * 0.56 + 0.04 && Math.abs(y) > 0.12;
          const flipperB = x > 0.12 && x < 0.83 && Math.abs(y) < (x - 0.08) * 0.48 + 0.05 && Math.abs(y) > 0.12;
          inside = shell || head || flipperA || flipperB;
          texture = shell ? (Math.sin(x * 27) * Math.cos(y * 25) + 1) * 0.5 : 0.22;
          if (shell && Math.abs(Math.sin(x * 13) + Math.cos(y * 17)) > 1.2) texture += 0.32;
        } else if (kind === "ray") {
          const body = (x * x) / 0.12 + (y * y) / 0.19 <= 1;
          const wing = Math.abs(y) <= 0.09 + (1 - Math.abs(x)) * 0.45 && Math.abs(x) <= 1;
          const tail = x > 0.15 && x < 1.1 && Math.abs(y) < 0.035 * (1.1 - x);
          inside = body || wing || tail;
          texture = body ? 0.5 + Math.sin(x * 18 + y * 11) * 0.18 : 0.22;
        } else {
          const body = (x * x) / 0.82 + (y * y) / 0.105 <= 1;
          const tail = x > 0.68 && x < 1.12 && Math.abs(y) < (x - 0.66) * 0.62;
          const dorsal = x > -0.12 && x < 0.16 && y < -0.18 && y > -0.52 + Math.abs(x) * 1.4;
          const pectoral = x > -0.03 && x < 0.48 && Math.abs(y) > 0.22 && Math.abs(y) < 0.55 - (x - 0.2) * 0.25;
          inside = body || tail || dorsal || pectoral;
          const spots = Math.sin(x * 43 + y * 17) * Math.cos(y * 39 - x * 12);
          texture = body ? 0.24 + (spots > 0.05 ? 0.55 : 0.12) : 0.16;
        }
        if (!inside) continue;
        const key = hash(Math.round(x / step), Math.round(y / step), kind.length);
        const density = clamp(0.26 + texture * 0.74 + (Math.abs(y) < 0.12 ? 0.08 : 0), 0.18, 0.94);
        if (key < density) {
          pts.push({
            x, y, texture,
            r: 0.45 + hash(x * 19, y * 19, 4) * (smallScreen() ? 0.8 : 1.05),
            phase: hash(x * 7, y * 7, 2) * Math.PI * 2,
            tail: kind === "whale" && x > 0.68
          });
        }
      }
    }
    return pts;
  }

  function makeTextPoints(label) {
    const off = document.createElement("canvas");
    const octx = off.getContext("2d", { willReadFrequently: true });
    if (!octx) return [];
    off.width = 130;
    off.height = 42;
    octx.clearRect(0, 0, off.width, off.height);
    octx.fillStyle = "#000";
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.font = '600 27px "Noto Serif TC",serif';
    octx.fillText(label, off.width / 2, off.height / 2 + 1);
    const pixels = octx.getImageData(0, 0, off.width, off.height).data;
    const pts = [];
    for (let y = 2; y < off.height; y += 3) {
      for (let x = 2; x < off.width; x += 3) {
        if (pixels[(y * off.width + x) * 4 + 3] > 80) pts.push({ x: x - off.width / 2, y: y - off.height / 2, phase: Math.random() * 6.28 });
      }
    }
    return pts;
  }

  function makeCoral(originX, originY, direction, seed) {
    const result = [];
    const branches = [
      { x: 0, y: 0, angle: -1.18 * direction, length: 54, depth: 3 },
      { x: 0, y: 0, angle: -0.35 * direction, length: 42, depth: 2 },
      { x: 0, y: 0, angle: -1.75 * direction, length: 35, depth: 2 }
    ];
    while (branches.length) {
      const b = branches.pop();
      let x = b.x, y = b.y;
      const count = Math.max(5, Math.round(b.length / 4));
      for (let i = 0; i < count; i++) {
        const t = i / count;
        x += Math.cos(b.angle) * 3.5;
        y += Math.sin(b.angle) * 3.5;
        if (hash(i, b.depth, seed) > 0.22) result.push({ x: originX + x, y: originY + y, r: 0.7 + hash(i, seed, b.depth) * 1.1, phase: hash(i, b.depth, seed + 9) * 6.28 });
        if (b.depth > 0 && i === Math.floor(count * 0.48)) {
          branches.push({ x, y, angle: b.angle - direction * 0.68, length: b.length * 0.57, depth: b.depth - 1 });
          branches.push({ x, y, angle: b.angle + direction * 0.62, length: b.length * 0.52, depth: b.depth - 1 });
        }
      }
    }
    return result;
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    state.width = w;
    state.height = h;
    state.dpr = Math.min(window.devicePixelRatio || 1, smallScreen() ? 1.15 : 1.4);
    canvas.width = Math.round(w * state.dpr);
    canvas.height = Math.round(h * state.dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    const bubbleCount = smallScreen() ? 16 : 30;
    state.bubbles = Array.from({ length: bubbleCount }, () => ({
      x: rand(8, w - 8), y: rand(0, h), r: rand(0.7, 2.2),
      speed: rand(0.12, 0.44), drift: rand(-0.18, 0.18), phase: rand(0, 6.28)
    }));

    // Small fish travel in loose, changing schools rather than a rigid grid.
    const fishCount = smallScreen() ? 4 : 8;
    state.shoal = Array.from({ length: fishCount }, (_, index) => {
      const points = [];
      for (let x = -1; x <= 0.82; x += 0.30) {
        for (let y = -0.58; y <= 0.59; y += 0.29) {
          if ((x * x) / 1.05 + (y * y) / 0.42 <= 1) {
            points.push({ x, y, r: 0.55 + hash(x * 11, y * 13, index + 5) * 0.65, phase: hash(x * 3, y * 7, index + 2) * 6.28 });
          }
        }
      }
      points.push({ x: 1.02, y: -0.44, r: 0.72 }, { x: 1.02, y: 0.44, r: 0.72 });
      return {
        x: rand(-w * 0.1, w * 1.1), y: h - (smallScreen() ? 220 : 165) + rand(-42, 42),
        size: rand(smallScreen() ? 3.0 : 3.5, smallScreen() ? 4.2 : 5.1),
        speed: rand(0.045, 0.12), direction: index % 2 ? -1 : 1,
        phase: rand(0, 6.28), points
      };
    });
    const dotCount = smallScreen() ? 82 : 150;
    state.waveDots = Array.from({ length: dotCount }, (_, i) => ({
      x: (i / dotCount) * w, offset: rand(-20, 20), phase: rand(0, 6.28), r: rand(0.45, 1.35)
    }));
    state.foam = Array.from({ length: smallScreen() ? 36 : 68 }, () => ({
      x: rand(0, w), offset: rand(-5, 7), phase: rand(0, 6.28), r: rand(0.45, 1.2)
    }));
    state.branches = [
      ...makeCoral(10, h - (smallScreen() ? 136 : 86), 1, 7),
      ...makeCoral(w - 12, h - (smallScreen() ? 135 : 88), -1, 13)
    ];
    state.animal = state.page === "home" ? [] : makeAnimal(state.page === "transport" || state.page === "budget" ? "ray" : "turtle");
    draw(0, true);
  }

  function currentPage() {
    const active = document.querySelector(".page.active");
    return active ? active.id.replace("page-", "") : location.hash.replace("#", "") || "home";
  }

  function syncPage() {
    const next = currentPage();
    if (next === state.page) return;
    state.page = next;
    const kind = next === "transport" || next === "budget" ? "ray" : "turtle";
    state.animal = next === "home" ? [] : makeAnimal(kind);
    state.textPoints = makeTextPoints(next === "preparation" ? "海風" : next === "food" ? "珊瑚" : "琉球");
    state.textUntil = performance.now() + 1550;
  }

  function drawAnimal(now) {
    if (!state.animal.length) return;
    const mobile = smallScreen();
    const scale = mobile ? 21 : 47;
    const x = state.width - (mobile ? 43 : 78) + Math.sin(now * 0.00034 + state.scroll * 0.001) * (mobile ? 8 : 20);
    const y = state.height - (mobile ? 156 : 92) + Math.sin(now * 0.0005) * 5;
    const angle = Math.sin(now * 0.0002 + state.scroll * 0.001) * 0.07;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.42;
    for (const p of state.animal) {
      const wag = p.tail ? Math.sin(now * 0.005 + p.phase) * 0.09 : Math.sin(now * 0.0012 + p.phase) * 0.012;
      const px = p.x * scale;
      const py = (p.y + wag) * scale;
      ctx.beginPath();
      ctx.arc(px, py, p.r * (mobile ? 0.72 : 0.88), 0, Math.PI * 2);
      const tone = p.texture > 0.65 ? "20,37,58" : "44,118,134";
      ctx.fillStyle = "rgba(" + tone + "," + (0.28 + p.texture * 0.32) + ")";
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(now, staticFrame) {
    const w = state.width, h = state.height;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const drift = state.scroll * 0.00034;
    const base = h - (smallScreen() ? 112 : 63);

    // A quiet tide line: several offset wave contours with a gentle scroll response.
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      const amp = 5 + layer * 4 + Math.min(8, Math.abs(state.scrollVelocity) * 0.04);
      for (let x = 0; x <= w + 4; x += 5) {
        const y = base + layer * 9 + Math.sin(x * 0.009 + now * 0.00034 + drift + layer) * amp
          + Math.sin(x * 0.022 - now * 0.0002 + layer * 2) * 2.6;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = layer === 1 ? "rgba(44,118,134,.15)" : "rgba(20,37,58,.10)";
      ctx.lineWidth = layer === 0 ? 1.15 : 0.8;
      ctx.stroke();
    }

    // Current particles rise and fall along the tide instead of forming a uniform grid.
    for (const p of state.waveDots) {
      let x = (p.x + now * 0.009 * (1 + p.phase * 0.025) + state.scroll * 0.04) % (w + 1);
      let y = base + p.offset + Math.sin(x * 0.012 + now * 0.0005 + p.phase) * 9;
      if (state.pointer.active) {
        const dx = x - state.pointer.x, dy = y - state.pointer.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < 72 && distance > 0) {
          const push = (1 - distance / 72) * 5;
          x += dx / distance * push;
          y += dy / distance * push;
        }
      }
      const shimmer = 0.09 + (Math.sin(now * 0.001 + p.phase) + 1) * 0.055;
      ctx.beginPath();
      ctx.arc(x, y, p.r, 0, 6.283);
      ctx.fillStyle = "rgba(44,118,134," + shimmer + ")";
      ctx.fill();
    }

    // Foam gathers at wave crests; spacing follows the crest rather than a regular pattern.
    for (const p of state.foam) {
      const x = (p.x + now * 0.014 + state.scroll * 0.065) % (w + 1);
      const crest = Math.sin(x * 0.009 + now * 0.00034 + drift);
      if (crest < 0.42) continue;
      const y = base - 4 - crest * 5 + p.offset;
      ctx.beginPath();
      ctx.arc(x, y, p.r, 0, 6.283);
      ctx.fillStyle = "rgba(251,251,248," + (0.30 + crest * 0.24) + ")";
      ctx.fill();
    }

    // Tiny particle fish drift across the page in loose schools.
    for (const fish of state.shoal) {
      const travel = now * fish.speed * fish.direction + state.scroll * 0.018 * fish.direction;
      const x0 = ((fish.x + travel) % (w + 80) + (w + 80)) % (w + 80) - 40;
      const y0 = fish.y + Math.sin(now * 0.0011 + fish.phase) * 8;
      for (const p of fish.points) {
        const tailMotion = p.x > 0.95 ? Math.sin(now * 0.004 + fish.phase) * 0.2 : 0;
        ctx.beginPath();
        ctx.arc(x0 + (p.x + tailMotion) * fish.size, y0 + (p.y + Math.sin(now * 0.0015 + p.phase) * 0.025) * fish.size, p.r, 0, 6.283);
        ctx.fillStyle = p.x < -0.7 ? "rgba(20,37,58,.42)" : "rgba(44,118,134,.44)";
        ctx.fill();
      }
    }

    // A handful of air bubbles with varied drift.
    for (const b of state.bubbles) {
      b.y -= b.speed * (staticFrame ? 0 : 1 + Math.min(1.5, Math.abs(state.scrollVelocity) * 0.02));
      b.x += Math.sin(now * 0.0007 + b.phase) * b.drift;
      if (b.y < -8) { b.y = h + rand(10, 90); b.x = rand(8, w - 8); }
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, 6.283);
      ctx.strokeStyle = "rgba(44,118,134,.19)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.28, b.y - b.r * 0.35, 0.55, 0, 6.283);
      ctx.fillStyle = "rgba(251,251,248,.65)";
      ctx.fill();
    }

    // Branching coral is concentrated at the lower corners, leaving the reading column clear.
    ctx.save();
    ctx.globalAlpha = 0.44;
    for (const p of state.branches) {
      const shimmer = 0.20 + (Math.sin(now * 0.001 + p.phase) + 1) * 0.08;
      ctx.beginPath();
      ctx.arc(p.x, p.y + Math.sin(now * 0.0006 + p.phase) * 1.2, p.r, 0, 6.283);
      ctx.fillStyle = "rgba(44,118,134," + shimmer + ")";
      ctx.fill();
    }
    ctx.restore();

    drawAnimal(now);

    // Touch/click makes a circular current; the same points briefly settle into a word.
    for (const r of state.ripples) {
      r.life -= staticFrame ? 0 : 0.016;
      r.radius += staticFrame ? 0 : 1.65;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, 6.283);
      ctx.strokeStyle = "rgba(44,118,134," + Math.max(0, r.life) * 0.20 + ")";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    state.ripples = state.ripples.filter(r => r.life > 0);

    if (state.textPoints.length && now < state.textUntil) {
      const alpha = clamp((state.textUntil - now) / 1550, 0, 1);
      const cx = clamp(state.width * 0.5, 80, state.width - 80);
      const cy = state.height - (smallScreen() ? 185 : 130);
      for (const p of state.textPoints) {
        const x = cx + p.x * (smallScreen() ? 0.64 : 0.82) + Math.sin(now * 0.002 + p.phase) * 1.2;
        const y = cy + p.y * (smallScreen() ? 0.64 : 0.82);
        ctx.beginPath();
        ctx.arc(x, y, 0.8, 0, 6.283);
        ctx.fillStyle = "rgba(20,37,58," + (alpha * 0.34) + ")";
        ctx.fill();
      }
    } else if (state.textPoints.length) {
      state.textPoints = [];
    }
  }

  function tick(now) {
    if (document.hidden) { state.frame = 0; return; }
    if (now - state.last > 32) {
      const elapsed = Math.max(1, now - state.last);
      state.last = now;
      state.scroll += (state.scrollTarget - state.scroll) * 0.12;
      state.scrollVelocity *= 0.86;
      draw(now, false);
    }
    state.frame = requestAnimationFrame(tick);
  }

  function run() {
    if (reduced.matches || document.hidden) {
      if (state.frame) cancelAnimationFrame(state.frame);
      state.frame = 0;
      draw(0, true);
      return;
    }
    if (!state.frame) state.frame = requestAnimationFrame(tick);
  }


  // The homepage gets a richer particle illustration: a spotted whale shark,
  // a second turtle silhouette, foam, coral, and a word formed from particles.
  let heroCanvas = null, heroCtx = null, heroHost = null, heroFrame = 0, heroResizeObserver = null;
  let heroWidth = 0, heroHeight = 0, heroDpr = 1, heroLast = 0;
  let heroWhale = [], heroTurtle = [], heroBubbles = [], heroCoral = [], heroWord = [], heroRipples = [];
  let heroPointer = { x: -1000, y: -1000, active: false };
  let heroInView = false;

  function heroHash(x, y, seed) {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 91.13) * 43758.5453;
    return n - Math.floor(n);
  }

  function heroTriangle(px, py, ax, ay, bx, by, cx, cy) {
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (!d) return false;
    const a = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d;
    const b = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
    const c = 1 - a - b;
    return a >= 0 && b >= 0 && c >= 0;
  }

  function heroMakeAnimal(kind) {
    const pts = [];
    const step = smallScreen() ? 0.052 : 0.034;
    for (let y = -0.66; y <= 0.67; y += step) {
      for (let x = -1.16; x <= 1.18; x += step) {
        let inside = false, texture = 0, tail = false, fin = false;
        if (kind === "whale") {
          const body = (x * x) / 0.83 + (y * y) / 0.105 <= 1;
          const tailA = heroTriangle(x, y, 0.66, 0, 1.08, -0.30, 0.93, -0.02);
          const tailB = heroTriangle(x, y, 0.66, 0, 1.08, 0.30, 0.93, 0.02);
          const dorsal = heroTriangle(x, y, -0.04, -0.19, 0.12, -0.19, 0.06, -0.49);
          const pectoralA = heroTriangle(x, y, -0.08, 0.15, 0.39, 0.24, 0.30, 0.54);
          const pectoralB = heroTriangle(x, y, -0.08, -0.15, 0.39, -0.24, 0.30, -0.54);
          inside = body || tailA || tailB || dorsal || pectoralA || pectoralB;
          tail = tailA || tailB;
          fin = dorsal || pectoralA || pectoralB;
          const spot = Math.sin(x * 42 + y * 19) * Math.cos(y * 46 - x * 11);
          const back = Math.max(0, 1 - Math.abs(y) / 0.36);
          texture = body ? 0.18 + (spot > 0.04 ? 0.66 : 0.12) * back : fin ? 0.32 : 0.12;
          if (body && (Math.abs(x - 0.37) < 0.035 || Math.abs(x - 0.44) < 0.035 || Math.abs(x - 0.51) < 0.035)) texture += 0.18;
        } else {
          const shell = (x * x) / 0.34 + (y * y) / 0.28 <= 1;
          const head = ((x + 0.58) * (x + 0.58)) / 0.035 + (y * y) / 0.03 <= 1;
          const frontA = heroTriangle(x, y, -0.22, -0.16, -0.68, -0.59, 0.02, -0.32);
          const frontB = heroTriangle(x, y, -0.22, 0.16, -0.68, 0.59, 0.02, 0.32);
          const rearA = heroTriangle(x, y, 0.19, -0.15, 0.72, -0.48, 0.43, -0.04);
          const rearB = heroTriangle(x, y, 0.19, 0.15, 0.72, 0.48, 0.43, 0.04);
          inside = shell || head || frontA || frontB || rearA || rearB;
          tail = head;
          fin = frontA || frontB || rearA || rearB;
          const scute = Math.sin(x * 24) * Math.cos(y * 22);
          texture = shell ? 0.24 + (scute > 0.05 ? 0.56 : 0.1) : fin ? 0.30 : 0.18;
        }
        if (!inside) continue;
        const seed = heroHash(Math.round(x / step), Math.round(y / step), kind === "whale" ? 3 : 9);
        const density = Math.max(0.2, Math.min(0.96, 0.25 + texture * 0.82 + (Math.abs(y) < 0.1 ? 0.06 : 0)));
        if (seed < density) {
          pts.push({
            x, y, texture, tail, fin,
            r: 0.48 + heroHash(x * 17, y * 21, 6) * (smallScreen() ? 0.78 : 1.12),
            phase: heroHash(x * 13, y * 9, 7) * 6.28
          });
        }
      }
    }
    return pts;
  }

  function heroMakeWord(label) {
    const off = document.createElement("canvas");
    const octx = off.getContext("2d", { willReadFrequently: true });
    if (!octx) return [];
    off.width = 240; off.height = 42;
    octx.clearRect(0, 0, off.width, off.height);
    octx.fillStyle = "#000";
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.font = '600 28px "Cormorant Garamond",Georgia,serif';
    octx.fillText(label, 120, 21);
    const pixels = octx.getImageData(0, 0, off.width, off.height).data;
    const pts = [];
    for (let y = 2; y < off.height; y += 3) {
      for (let x = 2; x < off.width; x += 3) {
        if (pixels[(y * off.width + x) * 4 + 3] > 90) pts.push({ x: x - 120, y: y - 21, phase: Math.random() * 6.28 });
      }
    }
    return pts;
  }

  function heroMakeCoral(x0, y0, direction, seed) {
    const out = [];
    const jobs = [{ x: 0, y: 0, a: -1.45 * direction, n: 14, d: 3 }, { x: 0, y: 0, a: -0.48 * direction, n: 12, d: 2 }];
    while (jobs.length) {
      const b = jobs.pop();
      let x = b.x, y = b.y;
      for (let i = 0; i < b.n; i++) {
        x += Math.cos(b.a) * 3.3;
        y += Math.sin(b.a) * 3.3;
        if (heroHash(i, b.d, seed) > 0.2) out.push({ x: x0 + x, y: y0 + y, r: 0.65 + heroHash(i, seed, b.d) * 1.1, phase: heroHash(i, b.d, seed + 4) * 6.28 });
        if (b.d > 0 && i === Math.floor(b.n * 0.48)) {
          jobs.push({ x, y, a: b.a - direction * 0.72, n: Math.max(5, Math.round(b.n * 0.58)), d: b.d - 1 });
          jobs.push({ x, y, a: b.a + direction * 0.65, n: Math.max(5, Math.round(b.n * 0.52)), d: b.d - 1 });
        }
      }
    }
    return out;
  }

  function heroResize() {
    if (!heroCanvas || !heroHost) return;
    const rect = heroHost.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height));
    if (w === heroWidth && h === heroHeight) return;
    heroWidth = w; heroHeight = h;
    heroDpr = Math.min(window.devicePixelRatio || 1, smallScreen() ? 1.12 : 1.35);
    heroCanvas.width = Math.round(heroWidth * heroDpr);
    heroCanvas.height = Math.round(heroHeight * heroDpr);
    heroCanvas.style.width = heroWidth + "px";
    heroCanvas.style.height = heroHeight + "px";
    heroCtx.setTransform(heroDpr, 0, 0, heroDpr, 0, 0);
    heroWhale = heroMakeAnimal("whale");
    heroTurtle = heroMakeAnimal("turtle");
    heroBubbles = Array.from({ length: smallScreen() ? 18 : 30 }, () => ({
      x: Math.random() * heroWidth, y: Math.random() * heroHeight,
      r: 0.7 + Math.random() * 1.8, speed: 0.15 + Math.random() * 0.35,
      drift: Math.random() * 0.5 - 0.25, phase: Math.random() * 6.28
    }));
    heroCoral = [
      ...heroMakeCoral(12, heroHeight - 8, 1, 3),
      ...heroMakeCoral(heroWidth - 10, heroHeight + 2, -1, 8)
    ];
    heroWord = heroMakeWord("OKINAWA");
    heroDraw(0, true);
  }

  function heroDrawCreature(points, x0, y0, scale, now, alpha, turtle) {
    heroCtx.save();
    heroCtx.translate(x0, y0);
    heroCtx.globalAlpha = alpha;
    for (const p of points) {
      const tailWag = p.tail ? Math.sin(now * 0.004 + p.phase) * (turtle ? 0.025 : 0.075) : 0;
      const finMove = p.fin ? Math.sin(now * 0.0018 + p.phase) * 0.012 : 0;
      let x = (p.x + tailWag + finMove) * scale;
      let y = (p.y + Math.sin(now * 0.0014 + p.phase) * 0.008) * scale;
      if (heroPointer.active) {
        const dx = x0 + x - heroPointer.x, dy = y0 + y - heroPointer.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 48 && dist > 0) {
          const force = (1 - dist / 48) * 4.2;
          x += dx / dist * force;
          y += dy / dist * force;
        }
      }
      heroCtx.beginPath();
      heroCtx.arc(x, y, p.r, 0, 6.283);
      const color = p.texture > 0.64 ? "20,37,58" : p.texture > 0.35 ? "44,118,134" : "86,103,119";
      heroCtx.fillStyle = "rgba(" + color + "," + (0.48 + p.texture * 0.42) + ")";
      heroCtx.fill();
    }
    heroCtx.restore();
  }

  function heroDraw(now, staticFrame) {
    if (!heroCtx) return;
    heroCtx.clearRect(0, 0, heroWidth, heroHeight);
    const t = staticFrame ? 0 : now;
    const scale = Math.min(heroWidth * 0.43, heroHeight * 0.62);
    const cx = heroWidth * 0.55 + Math.sin(t * 0.00032) * heroWidth * 0.045;
    const cy = heroHeight * 0.43 + Math.sin(t * 0.00055) * 5;

    // Background current layers and tiny particles of foam.
    for (let layer = 0; layer < 4; layer++) {
      heroCtx.beginPath();
      const y0 = heroHeight * (0.63 + layer * 0.085);
      for (let x = 0; x <= heroWidth + 3; x += 4) {
        const y = y0 + Math.sin(x * 0.016 + t * 0.00042 + layer) * (3 + layer * 1.4)
          + Math.sin(x * 0.032 - t * 0.0002) * 1.5;
        if (x === 0) heroCtx.moveTo(x, y); else heroCtx.lineTo(x, y);
      }
      heroCtx.strokeStyle = layer % 2 ? "rgba(44,118,134,.22)" : "rgba(20,37,58,.15)";
      heroCtx.lineWidth = layer === 0 ? 1.1 : 0.75;
      heroCtx.stroke();
    }

    for (const b of heroBubbles) {
      if (!staticFrame) {
        b.y -= b.speed;
        b.x += Math.sin(t * 0.0008 + b.phase) * b.drift;
        if (b.y < -5) { b.y = heroHeight + 5; b.x = Math.random() * heroWidth; }
      }
      heroCtx.beginPath();
      heroCtx.arc(b.x, b.y, b.r, 0, 6.283);
      heroCtx.strokeStyle = "rgba(44,118,134,.22)";
      heroCtx.lineWidth = 0.75;
      heroCtx.stroke();
    }

    for (const p of heroCoral) {
      heroCtx.beginPath();
      heroCtx.arc(p.x, p.y + Math.sin(t * 0.001 + p.phase) * 1, p.r, 0, 6.283);
      heroCtx.fillStyle = "rgba(44,118,134,.28)";
      heroCtx.fill();
    }

    // A whale shark with non-uniform density: mottled back, darker gill bands and tapered tail.
    heroDrawCreature(heroWhale, cx, cy, scale, t, 0.92, false);

    // A sea turtle drifts through the lower-left foreground with a scute-patterned shell.
    const turtleScale = scale * 0.39;
    heroDrawCreature(
      heroTurtle,
      heroWidth * 0.20 + Math.sin(t * 0.00024) * 5,
      heroHeight * 0.69 + Math.sin(t * 0.00042) * 3,
      turtleScale, t, 0.58, true
    );

    // The word itself is made of tiny particles, like a quiet chapter title under the animal.
    const wordAlpha = 0.38 + Math.sin(t * 0.0012) * 0.07;
    for (const p of heroWord) {
      const x = heroWidth * 0.56 + p.x * Math.min(0.76, heroWidth / 315) + Math.sin(t * 0.001 + p.phase) * 0.55;
      const y = heroHeight * 0.88 + p.y * 0.56;
      heroCtx.beginPath();
      heroCtx.arc(x, y, 0.75, 0, 6.283);
      heroCtx.fillStyle = "rgba(20,37,58," + wordAlpha + ")";
      heroCtx.fill();
    }

    for (const r of heroRipples) {
      r.radius += staticFrame ? 0 : 1.3;
      r.life -= staticFrame ? 0 : 0.018;
      heroCtx.beginPath();
      heroCtx.arc(r.x, r.y, r.radius, 0, 6.283);
      heroCtx.strokeStyle = "rgba(44,118,134," + Math.max(0, r.life) * 0.34 + ")";
      heroCtx.lineWidth = 1;
      heroCtx.stroke();
    }
    heroRipples = heroRipples.filter(r => r.life > 0);
  }

  function heroTick(now) {
    if (document.hidden || !heroInView || !document.querySelector("#page-home")?.classList.contains("active") || reduced.matches) {
      heroFrame = 0;
      return;
    }
    if (now - heroLast > 32) {
      heroLast = now;
      heroDraw(now, false);
    }
    heroFrame = requestAnimationFrame(heroTick);
  }

  function heroRun() {
    if (reduced.matches || document.hidden || !heroInView || !document.querySelector("#page-home")?.classList.contains("active")) {
      if (heroFrame) cancelAnimationFrame(heroFrame);
      heroFrame = 0;
      heroDraw(0, true);
      return;
    }
    if (!heroFrame) heroFrame = requestAnimationFrame(heroTick);
  }

  function mountHero() {
    const host = document.querySelector("#page-home .hero-visual");
    if (!host || host.dataset.lifeMounted === "true") return;
    host.dataset.lifeMounted = "true";
    heroHost = host;
    heroCanvas = document.createElement("canvas");
    heroCanvas.id = "hero-life-canvas";
    heroCanvas.setAttribute("aria-hidden", "true");
    host.appendChild(heroCanvas);
    heroCtx = heroCanvas.getContext("2d", { alpha: true });
    if (!heroCtx) return;
    heroResize();
    heroCanvas.addEventListener("pointermove", event => {
      const rect = heroCanvas.getBoundingClientRect();
      heroPointer = { x: event.clientX - rect.left, y: event.clientY - rect.top, active: true };
    }, { passive: true });
    heroCanvas.addEventListener("pointerleave", () => { heroPointer.active = false; }, { passive: true });
    heroCanvas.addEventListener("pointerdown", event => {
      const rect = heroCanvas.getBoundingClientRect();
      heroRipples.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, radius: 2, life: 1 });
      if (heroRipples.length > 5) heroRipples.shift();
    }, { passive: true });
    const intersection = new IntersectionObserver(entries => {
      heroInView = entries.some(entry => entry.isIntersecting);
      heroRun();
    }, { threshold: 0.04 });
    intersection.observe(host);
    if ("ResizeObserver" in window) { heroResizeObserver = new ResizeObserver(heroResize); heroResizeObserver.observe(host); }
    else window.addEventListener("resize", heroResize, { passive: true });
    reduced.addEventListener?.("change", heroRun);
    document.addEventListener("visibilitychange", heroRun);
    const pageObserver = new MutationObserver(heroRun);
    pageObserver.observe(document.querySelector("#page-home"), { attributes: true, attributeFilter: ["class"] });
    heroRun();
  }

  const homeObserver = new MutationObserver(mountHero);
  const homeRoot = document.querySelector("#page-home");
  if (homeRoot) homeObserver.observe(homeRoot, { childList: true, subtree: true });
  mountHero();

  window.addEventListener("scroll", () => {
    const current = window.scrollY || 0;
    state.scrollVelocity = current - state.lastScroll;
    state.lastScroll = current;
    state.scrollTarget = current;
  }, { passive: true });

  window.addEventListener("pointermove", event => {
    state.pointer.x = event.clientX;
    state.pointer.y = event.clientY;
    state.pointer.active = true;
  }, { passive: true });

  window.addEventListener("pointerdown", event => {
    state.ripples.push({ x: event.clientX, y: event.clientY, radius: 2, life: 1 });
    if (state.ripples.length > 7) state.ripples.shift();
    state.textPoints = makeTextPoints("海風");
    state.textUntil = performance.now() + 1500;
  }, { passive: true });

  let lastW = window.innerWidth, resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth; resize();
    }, 200);
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.frame) {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
    } else run();
  });
  reduced.addEventListener?.("change", run);

  const observer = new MutationObserver(syncPage);
  document.querySelectorAll(".page").forEach(page => observer.observe(page, { attributes: true, attributeFilter: ["class"] }));
  window.addEventListener("hashchange", syncPage);

  state.page = currentPage();
  resize();
  run();
})();
