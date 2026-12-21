(() => {
  'use strict';
  const data = window.math224StochasticGradient;
  const byId = id => document.getElementById(id);
  if (!data || !byId('sgdCanvas') || !byId('quadCanvas')) return;
  const scenario = byId('scenarioSelect');
  const metric = byId('metricSelect');
  const iterations = byId('iterRange');
  const colours = ['#172e3d', '#ac491e', '#00665c', '#6e58a0'];
  const labels = {
    grad_norm: 'Full gradient norm',
    dist: 'Distance to numerical MLE',
    loglik: 'Average log-likelihood'
  };
  const methods = ['GA', 'SGA', 'MB-SGA-10', 'MB-SGA-100'];
  let quadraticStep = data.quadratic_demo.gd.length;
  let replayTimer;
  function formatValue(value) {
    if (value === 0) return '0';
    if (Math.abs(value) < 0.001) return value.toExponential(1);
    return Number(value.toPrecision(3)).toString();
  }
  function plot(canvas, curves, count, total, yLabel, target) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = Math.max(210, Math.round(canvas.parentElement.getBoundingClientRect().width));
    const height = Math.round(Math.max(220, Math.min(420, width * 0.58)));
    const ratio = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    canvas.style.width = '100%';
    canvas.style.height = height + 'px';
    const left = 53, right = width - 13, top = 40, bottom = height - 44;
    // Preserve the final vertical scale during replay.
    const values = curves.flatMap(curve => curve.values.slice(0, total));
    if (target !== undefined) values.push(target);
    const min = Math.min(...values), max = Math.max(...values);
    const pad = (max - min || 1) * 0.07;
    const yMin = min - pad, yMax = max + pad;
    const x = index => left + (right - left) * index / Math.max(1, total - 1);
    const y = value => bottom - (bottom - top) * (value - yMin) / (yMax - yMin);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#253e36'; ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillText(yLabel, left, 17);
    for (let j = 0; j <= 4; j++) {
      const val = yMin + (yMax - yMin) * j / 4;
      const yy = y(val);
      ctx.strokeStyle = '#dce3db'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(right, yy); ctx.stroke();
      ctx.textAlign = 'right'; ctx.fillText(formatValue(val), left - 6, yy);
    }
    ctx.strokeStyle = '#87978d'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bottom); ctx.lineTo(right, bottom); ctx.stroke();
    const xTicks = width < 390 ? 3 : 5;
    ctx.textAlign = 'center';
    for (let j = 0; j < xTicks; j++) {
      const idx = Math.round(j * (total - 1) / (xTicks - 1));
      ctx.fillText(String(idx + 1), x(idx), bottom + 13);
    }
    ctx.fillText('Iteration', (left + right) / 2, bottom + 31);
    if (target !== undefined) {
      ctx.strokeStyle = '#63786c'; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(left, y(target)); ctx.lineTo(right, y(target)); ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const curve of curves) {
      ctx.strokeStyle = curve.colour; ctx.lineWidth = 1.8; ctx.beginPath();
      curve.values.slice(0, count).forEach((v, i) => {
        if (i === 0) ctx.moveTo(x(i), y(v));
        else ctx.lineTo(x(i), y(v));
      });
      ctx.stroke();
    }
    canvas.hidden = false;
    canvas.previousElementSibling.hidden = true;
  }
  function logisticPlot() {
    const series = data.scenarios[scenario.value];
    const key = metric.value;
    const maximum = series.methods.GA[key].length;
    const count = Math.max(1,Math.min(Number(iterations.value), maximum));
    iterations.max = maximum;
    iterations.value = count;
    byId('iterLabel').textContent = count;
    const curves = methods.map((name, i) => ({
      colour: colours[i],
      values: series.methods[name][key]
    }));
    plot(byId('sgdCanvas'), curves, count, count, labels[key]);
    byId('plotCaption').textContent = labels[key] + ' at iteration ' + count + ' · ' +
      methods.map((name, i) => name + ' ' + formatValue(curves[i].values[count-1])).join(' · ');
  }
  function quadraticPlot() {
    const quad = data.quadratic_demo;
    const curves = ['gd', 'sgd', 'mb'].map((name, i) => ({colour:colours[i], values:quad[name]}));
    plot(byId('quadCanvas'), curves, quadraticStep, quad.gd.length, 'Parameter θ', quad.target);
  }
  function replay() {
    clearInterval(replayTimer);
    const length = data.quadratic_demo.gd.length;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      quadraticStep = length;
      quadraticPlot();
      return;
    }
    quadraticStep = 1;
    quadraticPlot();
    replayTimer = setInterval(() => {
      quadraticStep++;
      quadraticPlot();
      if (quadraticStep >= length) clearInterval(replayTimer);
    }, 45);
  }
  scenario.addEventListener('change', logisticPlot);
  metric.addEventListener('change', logisticPlot);
  iterations.addEventListener('input', logisticPlot);
  byId('quadReplay').addEventListener('click', replay);
  let pendingResize = false;
  window.addEventListener('resize', () => {
    if (pendingResize) return;
    pendingResize = true;
    requestAnimationFrame(() => { pendingResize = false; logisticPlot(); quadraticPlot(); });
  });
  logisticPlot();
  quadraticPlot();
})();
