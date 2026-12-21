(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const blue = '#1855a6', orange = '#d46912', purple = '#7651b6', teal = '#087f78', grey = '#64748b';
  const fmt = (x, d = 4) => Number.isFinite(x) ? (Math.abs(x) < 0.5 * 10 ** (-d) ? 0 : x).toFixed(d) : 'not finite';
  const short = (x, step) => {
    const a = Math.abs(x);
    if (a && (a >= 10000 || (a < .0001 && step < .0001))) return x.toExponential(2);
    const decimals = Math.max(0, Math.min(8, 1 - Math.floor(Math.log10(step))));
    return String(Number(fmt(x, decimals)));
  };
  const read = (id, fallback) => {const v = Number($(id).value); return Number.isFinite(v) ? v : fallback;};
  const linspace = (a, b, n) => Array.from({length: n}, (_, i) => a + (b - a) * i / (n - 1));
  const soft = (v, t) => Math.sign(v) * Math.max(Math.abs(v) - t, 0);
  const norm = a => Math.hypot(...a);
  const series = (name, color, values, dashed = false) => ({name, color, values, dashed});
  function chart(id, curves, opts = {}) {
    const cv = $(id); if (!cv) return;
    const width = Math.max(250, cv.parentElement.clientWidth - 24);
    const height = 320, dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(width * dpr); cv.height = Math.round(height * dpr);
    cv.style.width = '100%'; cv.style.height = height + 'px';
    const ctx = cv.getContext('2d'); if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
    ctx.font = '600 13px DejaVu Sans, Segoe UI, Arial, sans-serif'; ctx.fillStyle = '#22344d';
    ctx.fillText(opts.title || '', 12, 18);
    ctx.font = '11px DejaVu Sans, Segoe UI, Arial, sans-serif';
    let lx = 12, ly = 38;
    curves.filter(c => c.name).forEach(c => {
      const len = ctx.measureText(c.name).width + 32;
      if (lx + len > width - 8) {lx = 12; ly += 17;}
      ctx.strokeStyle = c.color; ctx.lineWidth = 2; ctx.setLineDash(c.dashed ? [4, 3] : []);
      ctx.beginPath(); ctx.moveTo(lx, ly - 4); ctx.lineTo(lx + 17, ly - 4); ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = '#334155'; ctx.fillText(c.name, lx + 22, ly);
      lx += len;
    });
    const margin = {left: 60, right: 18, top: ly + 18, bottom: 46};
    const pw = width - margin.left - margin.right, ph = height - margin.top - margin.bottom;
    const all = curves.flatMap(c => c.values).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
    let xmin = opts.xmin ?? Math.min(...all.map(p => p[0])), xmax = opts.xmax ?? Math.max(...all.map(p => p[0]));
    let ymin = opts.ymin ?? Math.min(...all.map(p => p[1])), ymax = opts.ymax ?? Math.max(...all.map(p => p[1]));
    if (!Number.isFinite(xmin) || !Number.isFinite(xmax)) {xmin = 0; xmax = 1;}
    if (!Number.isFinite(ymin) || !Number.isFinite(ymax)) {ymin = 0; ymax = 1;}
    if (xmax <= xmin) xmax = xmin + 1;
    if (ymax - ymin < 1e-9) {ymin -= .1; ymax += .1;}
    if (opts.ymin === undefined && opts.ymax === undefined) {const pad = .08 * (ymax - ymin); ymin -= pad; ymax += pad;}
    const px = x => margin.left + (x - xmin) / (xmax - xmin) * pw;
    const py = y => margin.top + ph - (y - ymin) / (ymax - ymin) * ph;
    ctx.font = '11px DejaVu Sans, Segoe UI, Arial, sans-serif'; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const x = xmin + (xmax - xmin) * i / 4, y = ymin + (ymax - ymin) * i / 4;
      ctx.strokeStyle = '#e7edf4'; ctx.beginPath(); ctx.moveTo(px(x), margin.top); ctx.lineTo(px(x), margin.top + ph); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(margin.left, py(y)); ctx.lineTo(margin.left + pw, py(y)); ctx.stroke();
      ctx.fillStyle = '#556579'; ctx.textAlign = 'center'; ctx.fillText(short(x, (xmax - xmin) / 4), px(x), margin.top + ph + 17);
      ctx.textAlign = 'right'; ctx.fillText(short(y, (ymax - ymin) / 4), margin.left - 7, py(y) + 4);
    }
    ctx.strokeStyle = '#94a3b8'; ctx.strokeRect(margin.left, margin.top, pw, ph);
    ctx.save(); ctx.beginPath(); ctx.rect(margin.left, margin.top, pw, ph); ctx.clip();
    if (xmin < 0 && xmax > 0) {ctx.strokeStyle = '#c2cddd'; ctx.beginPath(); ctx.moveTo(px(0), margin.top); ctx.lineTo(px(0), margin.top + ph); ctx.stroke();}
    if (ymin < 0 && ymax > 0) {ctx.strokeStyle = '#c2cddd'; ctx.beginPath(); ctx.moveTo(margin.left, py(0)); ctx.lineTo(margin.left + pw, py(0)); ctx.stroke();}
    curves.forEach(c => {
      ctx.strokeStyle = c.color; ctx.fillStyle = c.color; ctx.lineWidth = c.width || 2.3; ctx.setLineDash(c.dashed ? [5, 4] : []);
      ctx.beginPath(); let begun = false;
      c.values.forEach(p => {if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) {begun = false; return;} if (!begun) {ctx.moveTo(px(p[0]), py(p[1])); begun = true;} else ctx.lineTo(px(p[0]), py(p[1]));});
      ctx.stroke(); ctx.setLineDash([]);
      if (c.dot || c.values.length === 1) c.values.forEach(p => {ctx.beginPath(); ctx.arc(px(p[0]), py(p[1]), 4.5, 0, 2 * Math.PI); ctx.fill();});
    });
    ctx.restore(); ctx.textAlign = 'center'; ctx.fillStyle = '#334155'; ctx.font = '12px DejaVu Sans, Segoe UI, Arial, sans-serif';
    ctx.fillText(opts.xlabel || '', margin.left + pw / 2, height - 10);
    ctx.save(); ctx.translate(14, margin.top + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(opts.ylabel || '', 0, 0); ctx.restore();
    ctx.textAlign = 'left';
  }

  function updateSubgradient() {
    const s = read('l10-sub-s', .5); $('l10-sub-s-out').textContent = fmt(s, 2);
    const x = linspace(-2, 2, 121);
    chart('l10-sub-canvas', [series('|z|', blue, x.map(z => [z, Math.abs(z)])), series('candidate s·z', orange, x.map(z => [z, s * z])), {name:'anchor', color:purple, values:[[0,0]], dot:true}],
      {title:'Supporting line at the corner', xlabel:'z', ylabel:'Function / line value', xmin:-2, xmax:2, ymin:-3.2, ymax:3.2});
    const valid = Math.abs(s) <= 1 + 1e-12;
    $('l10-sub-status').textContent = valid ? 'Valid subgradient: s = ' + fmt(s, 2) + ' is in [−1, 1]. The orange line stays below |z| everywhere.' : 'Not a subgradient: |s| > 1. On the ' + (s > 0 ? 'positive' : 'negative') + ' side, the orange line rises above |z|.';
  }

  function updateProx() {
    const v = read('l10-prox-v', 1.4), lam = read('l10-prox-lam', 1), alpha = read('l10-prox-alpha', .6), tau = alpha * lam, u = soft(v, tau);
    for (const [id, value] of [['v',v],['lam',lam],['alpha',alpha]]) $('l10-prox-' + id + '-out').textContent = fmt(value, 2);
    $('l10-prox-tau').textContent = fmt(tau, 3); $('l10-prox-u').textContent = fmt(u, 3);
    $('l10-prox-status').textContent = tau === 0 ? 'No penalty: unchanged' : (Math.abs(u) < 1e-12 ? 'Set exactly to zero' : 'Moved toward zero');
    const x = linspace(-3.5, 3.5, 241), q = z => lam * Math.abs(z) + (z - v) ** 2 / (2 * alpha);
    chart('l10-prox-objective', [series('proximal objective q(u)', blue, x.map(z => [z, q(z)])), {name:'minimizer u*', color:purple, values:[[u,q(u)]], dot:true}],
      {title:'Scalar proximal objective', xlabel:'u', ylabel:'q(u)', xmin:-3.5, xmax:3.5, ymin:0, ymax:Math.max(...x.map(q)) * 1.05});
    chart('l10-prox-map', [series('Sτ(v)', teal, x.map(z => [z, soft(z,tau)])), series('identity', grey, [[-3.5,-3.5],[3.5,3.5]], true), {name:'current input/output', color:orange, values:[[v,u]], dot:true}],
      {title:'The input-to-output map', xlabel:'input v', ylabel:'output Sτ(v)', xmin:-3.5, xmax:3.5, ymin:-3.5, ymax:3.5});
  }

  const lassoGrad = b => [1.5 * b[0] + b[1] - 2.55, b[0] + 1.5 * b[1] - 2];
  const lassoLoss = (b, lam) => .75 * b[0] ** 2 + b[0] * b[1] + .75 * b[1] ** 2 - 2.55 * b[0] - 2 * b[1] + 2.2225 + lam * (Math.abs(b[0]) + Math.abs(b[1]));
  function lassoStep(b, lam) {const g = lassoGrad(b); return b.map((z,i) => soft(z - .4 * g[i], .4 * lam));}
  function lassoHistory(lam, maxSteps = 120, stop = false) {
    let b = [0,0], coefficients = [b.slice()], losses = [lassoLoss(b,lam)], mapping = 0;
    for (let k = 0; k < maxSteps; k++) {
      const nb = lassoStep(b,lam); mapping = norm(b.map((z,i) => (z - nb[i]) / .4));
      if (stop && mapping <= 1e-9) break;
      b = nb; coefficients.push(b.slice()); losses.push(lassoLoss(b,lam));
    }
    const nb = lassoStep(b,lam); mapping = norm(b.map((z,i) => (z - nb[i]) / .4));
    const g = lassoGrad(b), residual = Math.max(...b.map((z,i) => Math.abs(z) > 1e-10 ? Math.abs(g[i] + lam * Math.sign(z)) : Math.max(Math.abs(g[i]) - lam, 0)));
    return {b,coefficients,losses,mapping,residual,steps:coefficients.length-1};
  }
  function updateLasso() {
    const lam = read('l10-lasso-lam', .35), k = Math.round(read('l10-lasso-k', 30)), result = lassoHistory(lam,k);
    $('l10-lasso-lam-out').textContent = fmt(lam,2); $('l10-lasso-k-out').textContent = k;
    chart('l10-lasso-coef', [series('β₁',blue,result.coefficients.map((b,i) => [i,b[0]])), series('β₂',purple,result.coefficients.map((b,i) => [i,b[1]]))],
      {title:'Coefficient trajectories',xlabel:'Proximal update k',ylabel:'Coefficient',xmin:0,xmax:Math.max(k,1),ymin:-.05,ymax:1.65});
    chart('l10-lasso-loss', [series('smooth loss + L1 penalty',teal,result.losses.map((f,i) => [i,f]))],
      {title:'The complete objective',xlabel:'Proximal update k',ylabel:'F(β)',xmin:0,xmax:Math.max(k,1)});
    $('l10-lasso-b1').textContent = fmt(result.b[0],6); $('l10-lasso-b2').textContent = fmt(result.b[1],6);
    $('l10-lasso-f').textContent = fmt(result.losses.at(-1),6); $('l10-lasso-map').textContent = result.mapping < .001 ? result.mapping.toExponential(2) : fmt(result.mapping,5);
    const zeros = result.b.filter(z => z === 0).length;
    const certificate = result.mapping <= 1e-9 ? 'Tolerance reached.' : 'Tolerance not yet reached; use “Run to tolerance” or increase the update count.';
    $('l10-lasso-status').textContent = certificate + ' Step α = 0.4; L = 2.5. ' + zeros + ' of 2 current coefficients are exactly zero. Coordinatewise optimality residual: ' + (result.residual < .001 ? result.residual.toExponential(2) : fmt(result.residual,5)) + '.';
  }

  const n = 48, t = linspace(-2,2,n), dataX = t.map(z => [1,z]), dataY = t.map(z => .7 + 1.4 * z + .5 * Math.sin(4*z) + .25 * Math.cos(7*z));
  const mean = arr => arr.reduce((s,z) => s + z,0) / arr.length;
  const xMean = mean(t), yMean = mean(dataY), slopeRef = mean(t.map((z,i) => (z-xMean) * (dataY[i]-yMean))) / mean(t.map(z => (z-xMean)**2));
  const betaRef = [yMean - slopeRef*xMean, slopeRef];
  const meanLoss = b => .5 * mean(t.map((z,i) => (b[0] + b[1]*z - dataY[i])**2));
  const lossRef = meanLoss(betaRef);
  function generator(seed) {let state = seed >>> 0; return () => {state = (Math.imul(1664525,state) + 1013904223) >>> 0; return state / 4294967296;};}
  function stochasticFit(batch, alpha0, epochs, seed, decreasing) {
    const rng = generator(seed); let b = [0,0], updates = 0, status = 'budget completed';
    const coefficients = [b.slice()], losses = [meanLoss(b)];
    for (let e = 0; e < epochs; e++) {
      const alpha = decreasing ? alpha0 / (1 + .1 * e) : alpha0;
      for (let k = 0; k < n / batch; k++) {
        let g = [0,0];
        for (let j = 0; j < batch; j++) {
          const i = batch === n ? j : Math.floor(rng() * n);
          const err = b[0] + b[1] * t[i] - dataY[i];
          g[0] += err / batch; g[1] += t[i] * err / batch;
        }
        b = b.map((z,i) => z - alpha * g[i]); updates++;
        if (!b.every(Number.isFinite) || norm(b) > 1e8) {status = 'stopped: numerical divergence'; break;}
      }
      coefficients.push(b.slice()); losses.push(meanLoss(b));
      if (status !== 'budget completed') break;
    }
    return {b, coefficients, losses, updates, gradients:updates * batch, status};
  }
  let lastComparison = null;
  function drawComparison() {
    if (!lastComparison) return;
    const {runs,epochs} = lastComparison;
    const zoom = $('l10-sgd-zoom')?.checked || false, start = zoom ? Math.floor(epochs/2) : 0;
    const lossCurves = runs.map(r => series(r.name,r.color,r.result.losses.map((v,k) => [k,v]).filter(p => p[0]>=start)));
    lossCurves.push(series('LS minimum',grey,[[start,lossRef],[epochs,lossRef]],true));
    chart('l10-sgd-loss',lossCurves,{title:zoom?'Full loss: final half of run':'Full mean loss',xlabel:'Work epoch (48 observation-gradients)',ylabel:'Full mean loss',xmin:start,xmax:epochs});
    const slopeCurves = runs.map(r => series(r.name,r.color,r.result.coefficients.map((b,k) => [k,b[1]]).filter(p => p[0]>=start)));
    slopeCurves.push(series('LS slope',grey,[[start,betaRef[1]],[epochs,betaRef[1]]],true));
    chart('l10-sgd-slope',slopeCurves,{title:zoom?'Slope: final half of run':'Slope trajectories',xlabel:'Work epoch',ylabel:'Slope β₁',xmin:start,xmax:epochs});
  }
  function updateSGD() {
    const alpha = read('l10-sgd-alpha',.08), epochs = Math.round(read('l10-sgd-epochs',40)), batch = Math.round(read('l10-sgd-batch',8));
    const seed = Math.max(1,Math.min(999999,Math.round(read('l10-sgd-seed',22410)))), decreasing = $('l10-sgd-schedule').value === 'decreasing';
    $('l10-sgd-seed').value = seed; $('l10-sgd-alpha-out').textContent = fmt(alpha,3); $('l10-sgd-epochs-out').textContent = epochs;
    const runs = [{name:'Full batch',color:blue,batch:n},{name:'SGD',color:orange,batch:1},{name:'Mini-batch '+batch,color:purple,batch}].map(r => ({...r,result:stochasticFit(r.batch,alpha,epochs,seed,decreasing)}));
    lastComparison = {runs,epochs}; drawComparison();
    $('l10-sgd-table').replaceChildren();
    runs.forEach(r => {const row = document.createElement('tr'); [r.name,fmt(r.result.b[0],5),fmt(r.result.b[1],5),fmt(r.result.losses.at(-1),6),r.result.updates,r.result.gradients].forEach(v => {const td = document.createElement('td'); td.textContent = v; row.appendChild(td);}); $('l10-sgd-table').appendChild(row);});
    const statuses = runs.filter(r => r.result.status !== 'budget completed').map(r => r.name + ': ' + r.result.status);
    $('l10-sgd-status').textContent = (statuses.length ? statuses.join('; ') : 'Training budget completed for all methods.') + ' Least-squares reference: intercept ' + fmt(betaRef[0],6) + ', slope ' + fmt(betaRef[1],6) + ', full mean loss ' + fmt(lossRef,6) + '. Each completed run uses ' + (epochs*n) + ' observation-gradient evaluations. Smaller final loss in one random run is not a general method ranking.';
  }

  $('l10-sub-s').addEventListener('input',updateSubgradient);
  $('l10-sub-reset').addEventListener('click',() => {$('l10-sub-s').value=.5; updateSubgradient();});
  ['v','lam','alpha'].forEach(id => $('l10-prox-'+id).addEventListener('input',updateProx));
  $('l10-prox-reset').addEventListener('click',() => {$('l10-prox-v').value=1.4; $('l10-prox-lam').value=1; $('l10-prox-alpha').value=.6; updateProx();});
  ['lam','k'].forEach(id => $('l10-lasso-'+id).addEventListener('input',updateLasso));
  $('l10-lasso-reset').addEventListener('click',() => {$('l10-lasso-lam').value=.35; $('l10-lasso-k').value=30; updateLasso();});
  $('l10-lasso-solve').addEventListener('click',() => {const r = lassoHistory(read('l10-lasso-lam',.35),2000,true); $('l10-lasso-k').max = Math.max(120,r.steps); $('l10-lasso-k').value=r.steps; updateLasso();});
  ['alpha','epochs'].forEach(id => $('l10-sgd-'+id).addEventListener('input',updateSGD));
  ['batch','schedule','seed'].forEach(id => $('l10-sgd-'+id).addEventListener('change',updateSGD));
  $('l10-sgd-run').addEventListener('click',updateSGD);
  $('l10-sgd-zoom')?.addEventListener('change',drawComparison);
  $('l10-sgd-reset').addEventListener('click',() => {$('l10-sgd-alpha').value=.08; $('l10-sgd-epochs').value=40; $('l10-sgd-batch').value=8; $('l10-sgd-schedule').value='constant'; $('l10-sgd-seed').value=22410; if ($('l10-sgd-zoom')) $('l10-sgd-zoom').checked=true; updateSGD();});
  let resizeTimer;
  window.addEventListener('resize',() => {window.clearTimeout(resizeTimer); resizeTimer=window.setTimeout(() => {updateSubgradient();updateProx();updateLasso();drawComparison();},120);});
  updateSubgradient(); updateProx(); updateLasso(); updateSGD();
  // Numerical hooks let the build verify that the demos and Python agree.
  window.MATH224Lecture10 = {soft, lassoHistory, stochasticFit, betaRef, lossRef};
})();
