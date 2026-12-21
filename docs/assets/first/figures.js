(() => {
  "use strict";

  const color = {
    ink: "#183b42", muted: "#526969", teal: "#006b60", rust: "#a64626",
    slate: "#567394", grid: "#dbe4de", axis: "#8b9f97", wash: "#dfefe3",
    gray: "#596c76", white: "#fffefa"
  };
  const element = id => document.getElementById(id);
  const value = id => Number(element(id).value);
  const display = (id, message) => { element(id).textContent = message; };
  const fixed = (number, digits) => (Math.abs(number) < 0.5 * 10 ** -digits ? 0 : number).toFixed(digits);
  const font = (size, weight = "400") => weight + " " + size + 'px "DM Sans", Arial, sans-serif';

  function line(ctx, a, b, stroke, width = 1, dash = []) {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
    ctx.restore();
  }

  function path(ctx, points, stroke, width = 2, dash = []) {
    if (points.length < 2) return;
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.setLineDash(dash);
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    ctx.restore();
  }

  function dot(ctx, x, y, fill, radius = 4, outline = color.white) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  function label(ctx, words, x, y, options = {}) {
    ctx.save();
    ctx.font = font(options.size ?? 12, options.weight ?? "400");
    ctx.fillStyle = options.color ?? color.muted;
    ctx.textAlign = options.align ?? "left";
    ctx.textBaseline = options.baseline ?? "middle";
    ctx.fillText(words, x, y);
    ctx.restore();
  }

  function span(a, b, count = 180) {
    return Array.from({length: count + 1}, (_, i) => a + (b - a) * i / count);
  }

  function axes(ctx, w, h, spec) {
    let left = spec.left ?? 35, right = w - (spec.right ?? 16);
    let top = spec.top ?? 22, bottom = h - (spec.bottom ?? 33);
    if (spec.square) {
      const side = Math.min(right - left, bottom - top);
      left += (right - left - side) / 2;
      top += (bottom - top - side) / 2;
      right = left + side;
      bottom = top + side;
    }
    const x = t => left + (right - left) * (t - spec.xmin) / (spec.xmax - spec.xmin);
    const y = t => bottom - (bottom - top) * (t - spec.ymin) / (spec.ymax - spec.ymin);
    if (spec.background) spec.background(x, y, top, bottom);
    for (const tick of spec.xticks) {
      line(ctx, [x(tick), top], [x(tick), bottom], color.grid, 0.8);
      label(ctx, String(tick).replace("-", "−"), x(tick), bottom + 12, {align: "center", size: 11});
    }
    for (const tick of spec.yticks) {
      line(ctx, [left, y(tick)], [right, y(tick)], color.grid, 0.8);
      label(ctx, String(tick).replace("-", "−"), left - 7, y(tick), {align: "right", size: 11});
    }
    if (spec.xmin <= 0 && spec.xmax >= 0) line(ctx, [x(0), top], [x(0), bottom], color.axis, 1);
    if (spec.ymin <= 0 && spec.ymax >= 0) line(ctx, [left, y(0)], [right, y(0)], color.axis, 1);
    label(ctx, spec.ylabel, left, top - 11, {weight: "700", size: 11, color: color.ink});
    label(ctx, spec.xlabel, right + (spec.square ? 12 : 0), bottom + (spec.square ? 11 : 24),
      {weight: "700", size: 11, align: "right", color: color.ink});
    function clipped(draw) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, right - left, bottom - top);
      ctx.clip();
      draw();
      ctx.restore();
    }
    function curve(fn, a, b, stroke, width = 2.8, dash = []) {
      clipped(() => path(ctx, span(a, b).map(t => [x(t), y(fn(t))]), stroke, width, dash));
    }
    return {x, y, left, right, top, bottom, clipped, curve};
  }

  function feasiblePlot(ctx, w, h) {
    const b = value("bound");
    const f = x => (x - 2) ** 2;
    const best = Math.min(2, b);
    const p = axes(ctx, w, h, {
      xmin: -0.14, xmax: 4.14, ymin: -0.13, ymax: 4.48,
      xticks: [0, 1, 2, 3, 4], yticks: [0, 1, 2, 3, 4], xlabel: "x", ylabel: "f(x)",
      background: (x, y, top, bottom) => {
        ctx.fillStyle = color.wash;
        ctx.fillRect(x(0), top, x(b) - x(0), bottom - top);
      }
    });
    p.curve(f, 0, 4, "#83958e", 2, [4, 4]);
    p.curve(f, 0, b, color.teal, 3.3);
    line(ctx, [p.x(b), p.top], [p.x(b), p.bottom], color.rust, 1.7, [4, 4]);
    if (b < 1.97) dot(ctx, p.x(2), p.y(0), color.white, 3.5, color.gray);
    if (p.x(b) - p.x(0) > 56) {
      label(ctx, "feasible", (p.x(0) + p.x(b)) / 2, p.top + 11, {size: 11, weight: "700", align: "center", color: color.teal});
    }
    dot(ctx, p.x(best), p.y(f(best)), color.rust, 5.4);
    const ly = Math.min(p.bottom - 12, Math.max(p.top + 30, p.y(f(best)) - 16));
    label(ctx, "best choice", p.x(best) + 10, ly, {size: 11, weight: "700", color: color.rust});
  }

  function ridgePlot(ctx, w, h) {
    const slope = 33 / (30 + value("penalty"));
    const p = axes(ctx, w, h, {
      xmin: -0.05, xmax: 4.55, ymin: -0.15, ymax: 5.55, xticks: [0, 1, 2, 3, 4],
      yticks: [0, 1, 2, 3, 4, 5], xlabel: "Feature x", ylabel: "Response y"
    });
    p.curve(x => 1.1 * x, 0, 4.5, color.gray, 2.1, [6, 4]);
    const points = [[1, 1], [2, 3], [3, 2], [4, 5]];
    for (const [x, y] of points) line(ctx, [p.x(x), p.y(y)], [p.x(x), p.y(slope * x)], "#b49481", 1.4, [2, 3]);
    p.curve(x => slope * x, 0, 4.5, color.teal, 3);
    for (const [x, y] of points) dot(ctx, p.x(x), p.y(y), color.rust, 5.3);
  }

  function tangentPlot(ctx, w, h) {
    const a = value("atpoint"), step = value("increment");
    const f = x => x * x;
    const p = axes(ctx, w, h, {
      xmin: -2.9, xmax: 2.9, ymin: -1.5, ymax: 8.2, xticks: [-2, -1, 0, 1, 2],
      yticks: [0, 2, 4, 6, 8], xlabel: "x", ylabel: "f(x)"
    });
    p.curve(f, -2.85, 2.85, color.teal, 3);
    if (step !== 0) {
      p.curve(x => f(a) + (2 * a + step) * (x - a), -2.9, 2.9, color.slate, 2, [7, 4]);
      dot(ctx, p.x(a + step), p.y(f(a + step)), color.slate, 4.8);
    }
    p.curve(x => f(a) + 2 * a * (x - a), -2.9, 2.9, color.rust, 2, [3, 3]);
    dot(ctx, p.x(a), p.y(f(a)), color.rust, 5.1);
    label(ctx, "x₀", p.x(a) + 8, p.y(f(a)) - 12, {color: color.rust, size: 12, weight: "700"});
  }

  function surfacePlot(ctx, w, h) {
    const k = value("curvature"), r = 1.4, n = 24;
    const grid = span(-r, r, n);
    function project(u, v, z = u * u + k * v * v) {
      return [0.88 * u - 0.78 * v, 0.38 * u + 0.43 * v - 0.63 * z];
    }
    const projected = [];
    for (const u of grid) for (const v of grid) projected.push(project(u, v));
    const ends = [project(r * 1.12, 0, 0), project(0, r * 1.12, 0), project(0, 0, 1.1)];
    const xs = projected.concat(ends).map(a => a[0]), ys = projected.concat(ends).map(a => a[1]);
    const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
    const s = Math.min((w - 36) / (xmax - xmin), (h - 26) / (ymax - ymin));
    const sx = x => w / 2 + (x - (xmin + xmax) / 2) * s;
    const sy = y => h / 2 + (y - (ymin + ymax) / 2) * s;
    const pos = (u, v, z) => { const [a, b] = project(u, v, z); return [sx(a), sy(b)]; };
    const faces = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const u = (grid[i] + grid[i + 1]) / 2, v = (grid[j] + grid[j + 1]) / 2;
        faces.push({i, j, depth: u + v, height: u * u + k * v * v});
      }
    }
    faces.sort((a, b) => a.depth - b.depth);
    for (const face of faces) {
      const {i, j, height} = face;
      const points = [pos(grid[i], grid[j]), pos(grid[i + 1], grid[j]), pos(grid[i + 1], grid[j + 1]), pos(grid[i], grid[j + 1])];
      const amount = Math.min(1, Math.abs(height) / 4.1);
      const light = 88 - amount * 45;
      ctx.fillStyle = height >= 0 ? "hsl(161, 33%, " + light + "%)" : "hsl(28, 54%, " + light + "%)";
      ctx.strokeStyle = "rgba(40, 75, 69, 0.23)";
      ctx.lineWidth = 0.58;
      ctx.beginPath();
      points.forEach(([x, y], t) => t ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    const o = pos(0, 0, 0), uEnd = pos(r * 1.12, 0, 0), vEnd = pos(0, r * 1.12, 0);
    line(ctx, o, uEnd, "#455d58", 1.05, [3, 3]);
    line(ctx, o, vEnd, "#455d58", 1.05, [3, 3]);
    label(ctx, "u", Math.min(w - 8, uEnd[0] + 6), Math.min(h - 7, uEnd[1] + 5), {weight: "700"});
    label(ctx, "v", Math.max(6, vEnd[0] - 8), Math.min(h - 7, vEnd[1] + 5), {weight: "700"});
    dot(ctx, ...o, color.ink, 3.6);
  }

  function contourPlot(ctx, w, h) {
    const k = value("curvature"), r = 1.6;
    const p = axes(ctx, w, h, {
      xmin: -r, xmax: r, ymin: -r, ymax: r, xticks: [-1, 0, 1], yticks: [-1, 0, 1],
      xlabel: "u", ylabel: "v", square: true, left: 24, right: 18, top: 19, bottom: 24
    });
    const ts = span(-r, r);
    p.clipped(() => {
      for (const level of [-2, -1, -0.5, 0, 0.5, 1, 2]) {
        const stroke = level > 0 ? color.teal : level < 0 ? color.rust : color.ink;
        const dash = level < 0 ? [4, 3] : [];
        const draw = pts => path(ctx, pts.map(([u, v]) => [p.x(u), p.y(v)]), stroke, level ? 1.55 : 1.85, dash);
        if (k > 0 && level > 0) {
          draw(span(0, Math.PI * 2).map(a => [Math.sqrt(level) * Math.cos(a), Math.sqrt(level / k) * Math.sin(a)]));
        } else if (k === 0 && level >= 0) {
          for (const sign of level === 0 ? [1] : [-1, 1]) draw([[sign * Math.sqrt(level), -r], [sign * Math.sqrt(level), r]]);
        } else if (k < 0) {
          for (const sign of [-1, 1]) {
            if (level > 0) draw(ts.map(v => [sign * Math.sqrt(level - k * v * v), v]));
            else if (level < 0) draw(ts.map(u => [u, sign * Math.sqrt((u * u - level) / -k)]));
            else draw(ts.map(u => [u, sign * u / Math.sqrt(-k)]));
          }
        }
      }
    });
    dot(ctx, p.x(0), p.y(0), color.ink, 3.5);
  }

  const functions = {quadratic: x => x * x, well: x => (x * x - 1) ** 2, flat: () => 1};
  function chordPlot(ctx, w, h) {
    const f = functions[element("family").value], t = value("mix"), z = 2 * t - 1;
    const chord = (1 - t) * f(-1) + t * f(1);
    const p = axes(ctx, w, h, {
      xmin: -1.36, xmax: 1.36, ymin: -0.13, ymax: 1.8, xticks: [-1, -0.5, 0, 0.5, 1],
      yticks: [0, 0.5, 1, 1.5], xlabel: "x", ylabel: "Height"
    });
    p.curve(f, -1.33, 1.33, color.teal, 3.1);
    line(ctx, [p.x(-1), p.y(f(-1))], [p.x(1), p.y(f(1))], color.rust, 2, [5, 3]);
    dot(ctx, p.x(-1), p.y(f(-1)), color.ink, 3.8);
    dot(ctx, p.x(1), p.y(f(1)), color.ink, 3.8);
    line(ctx, [p.x(z), p.y(f(z))], [p.x(z), p.y(chord)], "#7d827b", 1.4, [2, 3]);
    dot(ctx, p.x(z), p.y(chord), color.rust, 5.1);
    if (Math.abs(f(z) - chord) < 0.002) dot(ctx, p.x(z), p.y(f(z)), color.teal, 2.7, null);
    else dot(ctx, p.x(z), p.y(f(z)), color.teal, 5.1);
  }

  const demos = {
    feasible: {
      charts: {feasible: feasiblePlot},
      update() {
        const b = value("bound"), best = Math.min(2, b);
        display("bound-out", fixed(b, 1));
        display("feasible-result", "Best feasible x = " + fixed(best, 1) + " · Minimum value = " + fixed((best - 2) ** 2, 2));
      }
    },
    ridge: {
      charts: {ridge: ridgePlot},
      update() {
        const penalty = value("penalty"), slope = 33 / (30 + penalty);
        const rss = 39 - 66 * slope + 30 * slope * slope;
        display("penalty-out", String(penalty));
        display("ridge-result", "Slope = " + fixed(slope, 2) + " · Squared residuals = " + fixed(rss, 3) + " · Penalty term = " + fixed(penalty * slope * slope, 3));
      }
    },
    tangent: {
      charts: {tangent: tangentPlot},
      update() {
        const a = value("atpoint"), h = value("increment");
        display("atpoint-out", fixed(a, 1));
        display("increment-out", fixed(h, 1));
        const secant = h === 0 ? "At h = 0 the secant slope is undefined" : "Secant slope = " + fixed(2 * a + h, 2);
        display("tangent-result", secant + " · Tangent slope = " + fixed(2 * a, 2));
      }
    },
    curvature: {
      charts: {surface: surfacePlot, contours: contourPlot},
      update() {
        const k = value("curvature");
        display("curvature-out", fixed(k, 2));
        const kind = k > 0 ? "Strict global minimum at the origin" : k < 0 ? "Saddle at the origin" : "Non-strict global minimum along u = 0";
        display("curvature-result", "Hessian eigenvalues 2 and " + fixed(2 * k, 2) + " · " + kind);
      }
    },
    chord: {
      charts: {chord: chordPlot},
      update() {
        const t = value("mix"), z = 2 * t - 1, f = functions[element("family").value];
        const chord = (1 - t) * f(-1) + t * f(1);
        display("mix-out", fixed(t, 2));
        display("chord-result", "Input = " + fixed(z, 2) + " · Function = " + fixed(f(z), 2) + " · Chord = " + fixed(chord, 2) + " · Gap = " + fixed(chord - f(z), 2));
      }
    }
  };

  function mount(plot, draw) {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    plot.append(canvas);
    function paint() {
      const rect = plot.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(canvas.width / rect.width, 0, 0, canvas.height / rect.height, 0, 0);
      ctx.fillStyle = getComputedStyle(plot.closest(".lab")).backgroundColor || "#fff";
      ctx.fillRect(0, 0, rect.width, rect.height);
      draw(ctx, rect.width, rect.height);
      plot.classList.add("ready");
    }
    return paint;
  }

  const allPaint = [];
  for (const lab of document.querySelectorAll("[data-lab]")) {
    const config = demos[lab.dataset.lab];
    if (!config) continue;
    const painters = Array.from(lab.querySelectorAll("[data-chart]"), plot => mount(plot, config.charts[plot.dataset.chart])).filter(Boolean);
    if (!painters.length) continue;
    function update() {
      config.update();
      painters.forEach(paint => paint());
      lab.querySelectorAll("[data-chart]").forEach(stage => {
        stage.setAttribute("role", "img");
        const caption = lab.querySelector(".readout").textContent;
        const descriptions = {
          feasible: "Parabola with the feasible interval shaded and its best point marked.",
          ridge: "Four observations and the penalized and unpenalized fitted lines.",
          tangent: "A parabola with its tangent and, for a nonzero increment, its secant.",
          surface: "Perspective view of the quadratic surface.",
          contours: "Overhead view of the quadratic surface's level curves.",
          chord: "The function, its endpoint chord and the two heights at the chosen input."
        };
        stage.setAttribute("aria-label", descriptions[stage.dataset.chart] + " " + caption);
      });
    }
    lab.classList.add("enabled");
    lab.querySelectorAll("input,select").forEach(control => control.addEventListener("input", update));
    lab.querySelectorAll("select").forEach(control => control.addEventListener("change", update));
    update();
    allPaint.push(...painters);
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(() => painters.forEach(paint => paint()));
      lab.querySelectorAll("[data-chart]").forEach(plot => observer.observe(plot));
    }
  }

  const repaint = () => allPaint.forEach(paint => paint());
  window.addEventListener("resize", repaint, {passive: true});
  if (document.fonts) document.fonts.ready.then(repaint);

  document.addEventListener("book-chapter-change", repaint);
  window.addEventListener("beforeprint", repaint);
  window.addEventListener("afterprint", repaint);
})();