(function () {
  "use strict";
  const root = document.documentElement;
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const redraws = [];
  let uid = 0;

  function colors() {
    return {
      ink: css("--ink"), muted: css("--muted"), line: css("--line"), surface: css("--surface"),
      curve: css("--curve"), accent: css("--accent"), green: css("--green"), water: css("--water"),
      fill: css("--fill"), cookie: css("--cookie"), font: css("--font-body")
    };
  }
  function build(container, ar, label) {
    const canvas = document.createElement("canvas");
    canvas.style.aspectRatio = ar;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", label);
    const controls = document.createElement("div");
    controls.className = "controls";
    const out = document.createElement("p");
    out.className = "readout";
    out.setAttribute("aria-live", "polite");
    container.append(canvas, controls, out);
    return { canvas, controls, out };
  }
  function surface(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 600, h = canvas.clientHeight || 375;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }
  function slider(controls, label, min, max, step, value, onInput) {
    const id = "demo-input-" + (++uid);
    const l = document.createElement("label");
    l.htmlFor = id;
    l.textContent = label;
    const i = document.createElement("input");
    i.type = "range"; i.id = id; i.min = min; i.max = max; i.step = step; i.value = value;
    i.addEventListener("input", onInput);
    controls.append(l, i);
    return i;
  }
  function button(controls, label, onClick, ghost) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    if (ghost) b.className = "ghost";
    b.addEventListener("click", onClick);
    controls.append(b);
    return b;
  }
  function view(w, h, x0, x1, y0, y1, pad) {
    const p = Object.assign({ l: 16, r: 16, t: 16, b: 16 }, pad || {});
    return {
      sx: x => p.l + (x - x0) / (x1 - x0) * (w - p.l - p.r),
      sy: y => h - p.b - (y - y0) / (y1 - y0) * (h - p.t - p.b)
    };
  }
  function label(ctx, s, x, y, color, align, base, size) {
    ctx.fillStyle = color;
    ctx.textAlign = align || "left";
    ctx.textBaseline = base || "alphabetic";
    ctx.font = "700 " + (size || 12) + "px " + css("--font-body");
    ctx.fillText(s, x, y);
  }
  function line(ctx, x1, y1, x2, y2, color, width, dash) {
    ctx.strokeStyle = color; ctx.lineWidth = width || 1; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
  }
  function plot(ctx, v, f, a, b, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width || 3; ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i <= 240; i++) {
      const x = a + (b - a) * i / 240, X = v.sx(x), Y = v.sy(f(x));
      i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
    }
    ctx.stroke();
  }
  function dot(ctx, x, y, r, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function tangent(ctx, v, x, y, m, len, color) {
    const X = v.sx(x), Y = v.sy(y);
    const dX = v.sx(x + 0.01) - X, dY = v.sy(y + m * 0.01) - Y;
    const n = Math.hypot(dX, dY) || 1, ux = dX / n * len, uy = dY / n * len;
    ctx.lineCap = "round";
    line(ctx, X - ux, Y - uy, X + ux, Y + uy, color, 3.5);
  }
  function fmt(n) {
    if (n < 0.000001) return "less than 0.000001";
    return String(Number(n.toPrecision(3)));
  }
  // A road strip with a car, used by two demos.
  function road(ctx, c, L, R, y, meters, maxMeters) {
    line(ctx, L, y + 12, R, y + 12, c.line, 3);
    label(ctx, "0 m", L, y + 18, c.muted, "left", "top", 11);
    label(ctx, maxMeters + " m", R, y + 18, c.muted, "right", "top", 11);
    const x = L + Math.min(1, meters / maxMeters) * (R - L);
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - 18, y - 6, 36, 14, 5); else ctx.rect(x - 18, y - 6, 36, 14);
    ctx.fill();
    dot(ctx, x - 10, y + 9, 4, c.ink);
    dot(ctx, x + 10, y + 9, 4, c.ink);
  }

  const demos = {
    frog(el) {
      const { canvas, controls, out } = build(el, "16 / 4.5", "A frog jumping halfway to a lily pad");
      let d = 8, shown = 8, hop = 0, jumps = 0, anim = 0;
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors();
        const left = 30, right = w - 46, ground = h * 0.66;
        const X = m => right - (m / 8) * (right - left);
        ctx.globalAlpha = 0.3; ctx.fillStyle = c.water; ctx.fillRect(right - 34, ground, w, h); ctx.globalAlpha = 1;
        line(ctx, 0, ground, right - 34, ground, c.line, 2);
        for (let i = 0; i <= 8; i++) {
          line(ctx, X(i), ground, X(i), ground + 6, c.muted, 1);
          label(ctx, i + " m", X(i), ground + 10, c.muted, "center", "top", 11);
        }
        ctx.globalAlpha = 0.6; ctx.fillStyle = c.green;
        ctx.beginPath(); ctx.ellipse(right, ground, 28, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        const fx = X(shown), fy = ground - 12 - hop;
        ctx.fillStyle = c.green;
        ctx.beginPath(); ctx.ellipse(fx, fy, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
        dot(ctx, fx - 6, fy - 10, 5, c.green); dot(ctx, fx + 6, fy - 10, 5, c.green);
        dot(ctx, fx - 6, fy - 10, 3, c.surface); dot(ctx, fx + 6, fy - 10, 3, c.surface);
        dot(ctx, fx - 5, fy - 10, 1.5, c.ink); dot(ctx, fx + 7, fy - 10, 1.5, c.ink);
      }
      function say() {
        out.innerHTML = jumps === 0
          ? "The frog is <b>8 m</b> from the lily pad."
          : `Jumps: ${jumps} · Distance left: <b>${fmt(d)} m</b>` + (jumps >= 5 ? " · Tiny, but still not 0!" : "");
      }
      button(controls, "Jump halfway", () => {
        const from = shown; d /= 2; jumps++; say();
        if (reduceMotion) { shown = d; draw(); return; }
        const me = ++anim, t0 = performance.now(), to = d;
        (function step(now) {
          if (me !== anim) return;
          const p = Math.min(1, (now - t0) / 420);
          shown = from + (to - from) * p;
          hop = Math.sin(Math.PI * p) * Math.min(30, 8 + (from - to) * 6);
          draw();
          if (p < 1) requestAnimationFrame(step); else hop = 0;
        })(t0);
      });
      button(controls, "Start over", () => { anim++; d = shown = 8; jumps = 0; hop = 0; draw(); say(); }, true);
      redraws.push(draw); draw(); say();
    },

    polygon(el) {
      const { canvas, controls, out } = build(el, "16 / 9", "A shape with more and more sides inside a circle");
      const s = slider(controls, "Sides", 3, 60, 1, 5, () => { draw(); say(); });
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), n = +s.value;
        const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.42;
        ctx.strokeStyle = c.muted; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const a = -Math.PI / 2 + 2 * Math.PI * i / n;
          i ? ctx.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a)) : ctx.moveTo(cx + R * Math.cos(a), cy + R * Math.sin(a));
        }
        ctx.fillStyle = c.fill; ctx.fill();
        ctx.strokeStyle = c.accent; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke();
        if (n <= 12) for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + 2 * Math.PI * i / n;
          dot(ctx, cx + R * Math.cos(a), cy + R * Math.sin(a), 4, c.accent);
        }
      }
      function say() {
        const n = +s.value;
        out.innerHTML = `${n} sides · Distance around: <b>${(n * Math.sin(Math.PI / n)).toFixed(4)}</b> · Circle: 3.1416`;
      }
      redraws.push(draw); draw(); say();
    },

    cookie(el) {
      const { canvas, controls, out } = build(el, "16 / 8", "A cookie cut into equal slices, and a number line from 0 to 1");
      const s = slider(controls, "Friends", 1, 100, 1, 4, () => { draw(); say(); });
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), n = +s.value;
        const R = Math.min(w * 0.22, h * 0.42), cx = R + 12, cy = h / 2;
        ctx.fillStyle = c.cookie; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI / n); ctx.closePath(); ctx.fill();
        if (n > 1) {
          ctx.strokeStyle = c.surface; ctx.lineWidth = n > 40 ? 1 : 2;
          for (let i = 0; i < n; i++) {
            const a = -Math.PI / 2 + 2 * Math.PI * i / n;
            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a)); ctx.stroke();
          }
        }
        const L = cx + R + 40, Rr = w - 24, y = cy + 6;
        line(ctx, L, y, Rr, y, c.line, 3);
        [0, 0.5, 1].forEach(t => {
          const x = L + t * (Rr - L);
          line(ctx, x, y - 7, x, y + 7, c.muted, 2);
          label(ctx, String(t), x, y + 12, c.muted, "center", "top", 12);
        });
        const x = L + (1 / n) * (Rr - L);
        dot(ctx, x, y, 7, c.accent);
        label(ctx, "1/" + n, x, y - 14, c.ink, "center", "bottom", 14);
      }
      function say() {
        const n = +s.value;
        out.innerHTML = `Each friend gets <b>1/${n}</b> = ${fmt(1 / n)} of the cookie` + (n >= 50 ? " · Almost 0!" : "");
      }
      redraws.push(draw); draw(); say();
    },

    hill(el) {
      const { canvas, controls, out } = build(el, "16 / 8", "A hill with a walker and a line showing how steep it is");
      const f = x => 3 + 2 * Math.sin(0.6 * x), df = x => 1.2 * Math.cos(0.6 * x);
      const s = slider(controls, "Walk", 0, 10, 0.05, 1.2, () => { draw(); say(); });
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), x = +s.value;
        const v = view(w, h, 0, 10, 0, 6, { l: 10, r: 10, t: 20, b: 10 });
        ctx.beginPath(); ctx.moveTo(v.sx(0), v.sy(0));
        for (let i = 0; i <= 200; i++) { const t = 10 * i / 200; ctx.lineTo(v.sx(t), v.sy(f(t))); }
        ctx.lineTo(v.sx(10), v.sy(0)); ctx.closePath();
        ctx.globalAlpha = 0.22; ctx.fillStyle = c.green; ctx.fill(); ctx.globalAlpha = 1;
        plot(ctx, v, f, 0, 10, c.green, 3);
        tangent(ctx, v, x, f(x), df(x), 60, c.accent);
        dot(ctx, v.sx(x), v.sy(f(x)) - 9, 8, c.ink);
      }
      function say() {
        const m = df(+s.value);
        const word = m > 0.7 ? "steep uphill" : m > 0.15 ? "gentle uphill" : m < -0.7 ? "steep downhill" : m < -0.15 ? "gentle downhill" : "flat";
        out.innerHTML = `Steepness: <b>${m > 0 ? "+" : ""}${m.toFixed(2)}</b> · ${word}`;
      }
      redraws.push(draw); draw(); say();
    },

    zoom(el) {
      const { canvas, controls, out } = build(el, "16 / 9", "A curvy line seen up close around one point");
      const f = x => 0.5 * x * x * x - x, a = 1.2, m = 1.5 * a * a - 1;
      const s = slider(controls, "Zoom", 0, 6, 0.1, 0, () => { draw(); say(); });
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), z = Math.pow(2, +s.value);
        const hw = 2.4 / z, hh = hw * h / w, y0 = f(a);
        const v = view(w, h, a - hw, a + hw, y0 - hh, y0 + hh, { l: 0, r: 0, t: 0, b: 0 });
        line(ctx, v.sx(a - hw), v.sy(y0 - m * hw), v.sx(a + hw), v.sy(y0 + m * hw), c.muted, 1.5, [6, 6]);
        plot(ctx, v, f, a - hw, a + hw, c.curve, 3.5);
        dot(ctx, w / 2, h / 2, 7, c.accent);
      }
      function say() {
        const z = Math.pow(2, +s.value);
        const note = z >= 16 ? "It looks like a straight line!" : z >= 4 ? "Getting straighter…" : "Very bendy.";
        out.innerHTML = `Zoom: <b>${z < 10 ? z.toFixed(1) : Math.round(z)}×</b> · ${note}`;
      }
      redraws.push(draw); draw(); say();
    },

    speed(el) {
      const { canvas, controls, out } = build(el, "16 / 11", "A car on a road and a graph of how far it has gone");
      const P = t => 50 * (1 - Math.cos(Math.PI * t / 10)), V = t => 5 * Math.PI * Math.sin(Math.PI * t / 10);
      const s = slider(controls, "Time", 0, 10, 0.05, 2, () => { draw(); say(); });
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), t = +s.value;
        const L = 46, roadY = 22;
        road(ctx, c, L, w - 18, roadY, P(t), 100);
        const v = view(w, h, 0, 10, 0, 100, { l: L, r: 18, t: roadY + 66, b: 28 });
        [0, 50, 100].forEach(y => { line(ctx, L, v.sy(y), w - 18, v.sy(y), c.line, 1); label(ctx, y + " m", L - 6, v.sy(y), c.muted, "right", "middle", 11); });
        [0, 5, 10].forEach(x => label(ctx, x + " s", v.sx(x), h - 22, c.muted, "center", "top", 11));
        label(ctx, "distance gone", L, v.sy(100) - 8, c.muted, "left", "bottom", 12);
        plot(ctx, v, P, 0, 10, c.curve, 3);
        tangent(ctx, v, t, P(t), V(t), 40, c.accent);
        dot(ctx, v.sx(t), v.sy(P(t)), 6, c.ink);
      }
      function say() {
        const t = +s.value, sp = V(t);
        out.innerHTML = `Time: ${t.toFixed(1)} s · Gone: ${P(t).toFixed(0)} m · Speed: <b>${sp.toFixed(1)} m/s</b> (${sp < 4 ? "slow" : sp < 11 ? "medium" : "fast"})`;
      }
      redraws.push(draw); draw(); say();
    },

    rects(el) {
      const { canvas, controls, out } = build(el, "16 / 8", "Rectangles filling the space under a curvy line");
      const f = x => 1 + 3 * Math.sin(Math.PI * x / 4), exact = 4 + 24 / Math.PI;
      const s = slider(controls, "Rectangles", 1, 50, 1, 4, () => { draw(); say(); });
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), n = +s.value, dx = 4 / n;
        const v = view(w, h, 0, 4, 0, 4.4, { l: 12, r: 12, t: 12, b: 12 });
        for (let i = 0; i < n; i++) {
          const x = v.sx(i * dx), top = v.sy(f((i + 0.5) * dx)), wd = v.sx((i + 1) * dx) - x;
          ctx.fillStyle = c.fill; ctx.fillRect(x, top, wd, v.sy(0) - top);
          if (n <= 25) { ctx.strokeStyle = c.curve; ctx.lineWidth = 1; ctx.strokeRect(x, top, wd, v.sy(0) - top); }
        }
        line(ctx, v.sx(0), v.sy(0), v.sx(4), v.sy(0), c.muted, 2);
        plot(ctx, v, f, 0, 4, c.accent, 3);
      }
      function say() {
        const n = +s.value, dx = 4 / n;
        let sum = 0;
        for (let i = 0; i < n; i++) sum += f((i + 0.5) * dx) * dx;
        out.innerHTML = `${n} rectangle${n > 1 ? "s" : ""} · Total area: <b>${sum.toFixed(2)}</b> · Real area: ${exact.toFixed(2)}`;
      }
      redraws.push(draw); draw(); say();
    },

    grid(el) {
      const { canvas, controls, out } = build(el, "16 / 9", "A circle covered by small squares");
      const s = slider(controls, "Squares across", 2, 60, 1, 6, () => { draw(); say(); });
      function count(n) {
        let k = 0;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1;
          if (x * x + y * y <= 1) k++;
        }
        return k;
      }
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), n = +s.value;
        const S = Math.min(w, h) - 24, x0 = (w - S) / 2, y0 = (h - S) / 2, cell = S / n, R = S / 2;
        ctx.globalAlpha = 0.5; ctx.fillStyle = c.water;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1;
          if (x * x + y * y <= 1) ctx.fillRect(x0 + i * cell, y0 + j * cell, cell, cell);
        }
        ctx.globalAlpha = 1;
        if (n <= 40) for (let k = 0; k <= n; k++) {
          line(ctx, x0 + k * cell, y0, x0 + k * cell, y0 + S, c.line, 1);
          line(ctx, x0, y0 + k * cell, x0 + S, y0 + k * cell, c.line, 1);
        }
        ctx.strokeStyle = c.accent; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x0 + R, y0 + R, R, 0, Math.PI * 2); ctx.stroke();
      }
      function say() {
        const n = +s.value, k = count(n), est = k * (2 / n) * (2 / n);
        out.innerHTML = `Squares inside: ${k} · Area guess: <b>${est.toFixed(2)}</b> · Real area: 3.14`;
      }
      redraws.push(draw); draw(); say();
    },

    rain(el) {
      const { canvas, controls, out } = build(el, "16 / 9", "Bars for rain each hour, and a bucket holding the total");
      const MAX = 5;
      let vals = [1, 3, 2, 0, 4, 1], dragging = false;
      canvas.style.touchAction = "none";
      canvas.style.cursor = "pointer";
      function geo(w, h) {
        const L = 34, R = w * 0.64, top = 22, bottom = h - 30;
        return { L, R, top, bottom, col: (R - L) / 6, tL: w * 0.73, tR: w - 16 };
      }
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), g = geo(w, h);
        const per = (g.bottom - g.top) / MAX;
        for (let k = 0; k <= MAX; k++) {
          line(ctx, g.L, g.bottom - k * per, g.R, g.bottom - k * per, c.line, 1);
          label(ctx, String(k), g.L - 8, g.bottom - k * per, c.muted, "right", "middle", 11);
        }
        label(ctx, "cm", g.L - 8, g.top - 10, c.muted, "right", "middle", 11);
        vals.forEach((v, i) => {
          const x = g.L + i * g.col + g.col * 0.15, bw = g.col * 0.7;
          ctx.fillStyle = c.water; ctx.fillRect(x, g.bottom - v * per, bw, v * per);
          label(ctx, String(i + 1), x + bw / 2, g.bottom + 8, c.muted, "center", "top", 11);
        });
        label(ctx, "hour", g.R, g.bottom + 8, c.muted, "left", "top", 11);
        const total = vals.reduce((a, b) => a + b, 0), cap = MAX * 6, tper = (g.bottom - g.top) / cap;
        let y = g.bottom;
        vals.forEach((v, i) => {
          ctx.globalAlpha = i % 2 ? 0.6 : 1; ctx.fillStyle = c.water;
          ctx.fillRect(g.tL, y - v * tper, g.tR - g.tL, v * tper);
          ctx.globalAlpha = 1;
          y -= v * tper;
        });
        ctx.strokeStyle = c.ink; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(g.tL, g.top); ctx.lineTo(g.tL, g.bottom); ctx.lineTo(g.tR, g.bottom); ctx.lineTo(g.tR, g.top); ctx.stroke();
        label(ctx, total + " cm", (g.tL + g.tR) / 2, y - 6, c.ink, "center", "bottom", 13);
        label(ctx, "bucket", (g.tL + g.tR) / 2, g.bottom + 8, c.muted, "center", "top", 11);
      }
      function say() {
        const total = vals.reduce((a, b) => a + b, 0);
        out.innerHTML = `Total rain: <b>${total} cm</b> = ${vals.join(" + ")}`;
      }
      function setFrom(e) {
        const r = canvas.getBoundingClientRect(), g = geo(r.width, r.height);
        const i = Math.floor((e.clientX - r.left - g.L) / g.col);
        if (i < 0 || i > 5) return;
        const v = Math.round((g.bottom - (e.clientY - r.top)) / (g.bottom - g.top) * MAX);
        vals[i] = Math.max(0, Math.min(MAX, v));
        draw(); say();
      }
      canvas.addEventListener("pointerdown", e => { dragging = true; canvas.setPointerCapture(e.pointerId); setFrom(e); });
      canvas.addEventListener("pointermove", e => { if (dragging) setFrom(e); });
      canvas.addEventListener("pointerup", () => { dragging = false; });
      canvas.addEventListener("pointercancel", () => { dragging = false; });
      button(controls, "Random rain", () => { vals = vals.map(() => Math.floor(Math.random() * (MAX + 1))); draw(); say(); });
      redraws.push(draw); draw(); say();
    },

    car(el) {
      const { canvas, controls, out } = build(el, "16 / 11", "A car on a road and a graph of its speed with the area underneath shaded");
      const TMAX = 10;
      let t = 0, dist = 0, steps = [], playing = false, last = 0;
      const sp = slider(controls, "Speed", 0, 10, 0.5, 4, () => { draw(); say(); });
      const play = button(controls, "Play", toggle);
      button(controls, "Start over", reset, true);
      function toggle() {
        if (t >= TMAX) reset();
        playing = !playing;
        play.textContent = playing ? "Pause" : "Play";
        if (playing) { last = performance.now(); requestAnimationFrame(tick); }
      }
      function tick(now) {
        if (!playing) return;
        const dt = Math.min(0.05, (now - last) / 1000), v = +sp.value;
        last = now;
        const step = Math.min(dt, TMAX - t);
        steps.push([t, t + step, v]);
        t += step; dist += v * step;
        if (t >= TMAX) { playing = false; play.textContent = "Play again"; }
        draw(); say();
        if (playing) requestAnimationFrame(tick);
      }
      function reset() {
        playing = false; t = 0; dist = 0; steps = []; play.textContent = "Play"; draw(); say();
      }
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors();
        const L = 52, roadY = 22;
        road(ctx, c, L, w - 18, roadY, dist, 100);
        const v = view(w, h, 0, TMAX, 0, 10, { l: L, r: 18, t: roadY + 66, b: 28 });
        [0, 5, 10].forEach(y => { line(ctx, L, v.sy(y), w - 18, v.sy(y), c.line, 1); label(ctx, y + " m/s", L - 6, v.sy(y), c.muted, "right", "middle", 11); });
        [0, 5, 10].forEach(x => label(ctx, x + " s", v.sx(x), h - 22, c.muted, "center", "top", 11));
        label(ctx, "speed", L, v.sy(10) - 8, c.muted, "left", "bottom", 12);
        if (steps.length) {
          ctx.beginPath(); ctx.moveTo(v.sx(0), v.sy(0));
          steps.forEach(s => { ctx.lineTo(v.sx(s[0]), v.sy(s[2])); ctx.lineTo(v.sx(s[1]), v.sy(s[2])); });
          ctx.lineTo(v.sx(t), v.sy(0)); ctx.closePath();
          ctx.globalAlpha = 0.35; ctx.fillStyle = c.green; ctx.fill(); ctx.globalAlpha = 1;
          ctx.strokeStyle = c.green; ctx.lineWidth = 2.5; ctx.stroke();
        }
        dot(ctx, v.sx(t), v.sy(+sp.value), 6, c.accent);
      }
      function say() {
        out.innerHTML = `Time: ${t.toFixed(1)} s · Car went: <b>${dist.toFixed(1)} m</b> · Shaded area: <b>${dist.toFixed(1)}</b>`;
      }
      redraws.push(draw); draw(); say();
    },

    tank(el) {
      const { canvas, controls, out } = build(el, "16 / 11", "A water tank with graphs of the flow and the water level");
      const TMAX = 20, CAP = 40, START = 10;
      let t = 0, level = START, steps = [], playing = false, last = 0;
      const fl = slider(controls, "Tap", -5, 5, 0.5, 2, say);
      const play = button(controls, "Play", toggle);
      button(controls, "Start over", reset, true);
      function toggle() {
        if (t >= TMAX) reset();
        playing = !playing;
        play.textContent = playing ? "Pause" : "Play";
        if (playing) { last = performance.now(); requestAnimationFrame(tick); }
      }
      function tick(now) {
        if (!playing) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const step = Math.min(dt, TMAX - t);
        if (step > 0) {
          const nl = Math.max(0, Math.min(CAP, level + (+fl.value) * step));
          steps.push([t, t + step, (nl - level) / step, nl]);
          level = nl; t += step;
        }
        if (t >= TMAX) { playing = false; play.textContent = "Play again"; }
        draw(); say();
        if (playing) requestAnimationFrame(tick);
      }
      function reset() {
        playing = false; t = 0; level = START; steps = []; play.textContent = "Play"; draw(); say();
      }
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors();
        const top = 26, bottom = h - 26, tL = 12, tR = Math.max(56, w * 0.18);
        const lv = (level / CAP) * (bottom - top);
        ctx.fillStyle = c.water; ctx.fillRect(tL, bottom - lv, tR - tL, lv);
        ctx.strokeStyle = c.ink; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(tL, top); ctx.lineTo(tL, bottom); ctx.lineTo(tR, bottom); ctx.lineTo(tR, top); ctx.stroke();
        label(ctx, level.toFixed(0) + " L", (tL + tR) / 2, bottom - lv - 6, c.ink, "center", "bottom", 13);
        const gL = tR + 44, gR = w - 12, mid = (top + bottom) / 2;
        const sx = x => gL + x / TMAX * (gR - gL);
        const fTop = top, fBot = mid - 12, lTop = mid + 18, lBot = bottom;
        const syF = f => (fTop + fBot) / 2 - f / 5 * (fBot - fTop) / 2;
        const syL = l => lBot - l / CAP * (lBot - lTop);
        line(ctx, gL, syF(0), gR, syF(0), c.muted, 1.5);
        line(ctx, gL, lBot, gR, lBot, c.muted, 1.5);
        label(ctx, "+5", gL - 6, syF(5), c.muted, "right", "middle", 11);
        label(ctx, "0", gL - 6, syF(0), c.muted, "right", "middle", 11);
        label(ctx, "−5", gL - 6, syF(-5), c.muted, "right", "middle", 11);
        label(ctx, "40 L", gL - 6, syL(CAP), c.muted, "right", "middle", 11);
        label(ctx, "0", gL - 6, syL(0), c.muted, "right", "middle", 11);
        label(ctx, "flow", gL + 4, fTop - 4, c.muted, "left", "bottom", 12);
        label(ctx, "water in tank", gL + 4, lTop - 4, c.muted, "left", "bottom", 12);
        steps.forEach(s => {
          ctx.fillStyle = s[2] >= 0 ? c.green : c.accent;
          const y0 = syF(0), y1 = syF(s[2]);
          ctx.fillRect(sx(s[0]), Math.min(y0, y1), sx(s[1]) - sx(s[0]) + 0.5, Math.abs(y1 - y0));
        });
        ctx.beginPath(); ctx.moveTo(sx(0), syL(START));
        steps.forEach(s => ctx.lineTo(sx(s[1]), syL(s[3])));
        ctx.strokeStyle = c.water; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.stroke();
        dot(ctx, sx(t), syL(level), 5, c.water);
      }
      function say() {
        const v = +fl.value;
        out.innerHTML = `Tap: <b>${v > 0 ? "+" : ""}${v} L/s</b> ${v > 0 ? "(filling)" : v < 0 ? "(draining)" : "(off)"} · Water: <b>${level.toFixed(1)} L</b>`;
      }
      redraws.push(draw); draw(); say();
    }
  };

  function init() {
    document.querySelectorAll("[data-demo]").forEach(el => {
      const fn = demos[el.dataset.demo];
      if (fn) fn(el);
    });
  }
  const redrawAll = () => redraws.forEach(f => f());
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(redrawAll, 60); });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redrawAll);
  new MutationObserver(redrawAll).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawAll);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
