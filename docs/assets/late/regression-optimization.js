
(() => {
  'use strict';
  const by = (root, css) => root.querySelector(css);
  const DS = JSON.parse(document.getElementById('data-source').textContent);
  const finite = x => Number.isFinite(x);
  const fmt = (x, d=3) => finite(x) ? x.toFixed(d) : '—';
  const norm = v => Math.hypot(...v);
  const grid = (a,b,N) => Array.from({length:N},(_,i) => a+(b-a)*i/(N-1));
  const sigmoid = z => z >= 0 ? 1/(1+Math.exp(-z)) : Math.exp(z)/(1+Math.exp(z));
  const softplus = z => z >= 0 ? z + Math.log1p(Math.exp(-z)) : Math.log1p(Math.exp(z));

  function evalModel(model, b, data, withDerivatives=true) {
    const x = data.x, y = data.y, n = x.length;
    let f=0, g0=0, g1=0, h00=0, h01=0, h11=0;
    const fitted=[];
    for(let i=0;i<n;i++){
      const z = b[0] + b[1]*x[i];
      let mu, e, weight;
      if(model === 'linear') {
        mu=z; e=mu-y[i]; weight=1;
        f += e*e/2;
      } else if(model === 'logistic') {
        mu=sigmoid(z); e=mu-y[i]; weight=mu*(1-mu);
        f += softplus(z)-y[i]*z;
      } else if(model === 'poisson') {
        // Stop, rather than silently clipping or changing the objective.
        if(z > 40) return {f:Infinity,g:[NaN,NaN],h:[NaN,NaN,NaN],pred:[]};
        mu=Math.exp(z); e=mu-y[i]; weight=mu;
        f += mu-y[i]*z;
      }
      if(!finite(f) || !finite(mu)) return {f:Infinity,g:[NaN,NaN],h:[NaN,NaN,NaN],pred:[]};
      fitted.push(mu);
      if(withDerivatives){
        g0+=e;g1+=e*x[i];h00+=weight;h01+=weight*x[i];h11+=weight*x[i]*x[i];
      }
    }
    if(!withDerivatives) return {f:f/n};
    return {f:f/n,g:[g0/n,g1/n],h:[h00/n,h01/n,h11/n],pred:fitted};
  }

  // Canvas plotting helpers (SVG math in the lecture is unaffected by this code).
  function frame(canvas,xrange,yrange,xLabel,yLabel){
    const c=canvas.getContext('2d'); const w=canvas.width,h=canvas.height;
    const m={l:76,r:22,t:23,b:57};
    const pw=w-m.l-m.r,ph=h-m.t-m.b;
    const minx=xrange[0],maxx=xrange[1],miny=yrange[0],maxy=yrange[1];
    const sx=x=>m.l+(x-minx)/(maxx-minx)*pw;
    const sy=y=>h-m.b-(y-miny)/(maxy-miny)*ph;
    c.clearRect(0,0,w,h);c.fillStyle='#fff';c.fillRect(0,0,w,h);
    c.fillStyle='#f8fafc';c.fillRect(m.l,m.t,pw,ph);
    c.font='14px Segoe UI,Arial'; c.lineWidth=1;
    for(let j=0;j<=5;j++){
      const xx=minx+(maxx-minx)*j/5, px=sx(xx);
      c.strokeStyle='#e2e8f0';c.beginPath();c.moveTo(px,m.t);c.lineTo(px,h-m.b);c.stroke();
      c.fillStyle='#526078';c.textAlign='center';c.fillText(fmt(xx,Math.abs(maxx-minx)>40?0:1),px,h-m.b+22);
    }
    for(let j=0;j<=4;j++){
      const yy=miny+(maxy-miny)*j/4, py=sy(yy);
      c.strokeStyle='#e2e8f0';c.beginPath();c.moveTo(m.l,py);c.lineTo(w-m.r,py);c.stroke();
      c.fillStyle='#526078';c.textAlign='right';
      c.fillText(fmt(yy,Math.abs(maxy-miny)>20?1:2),m.l-9,py+5);
    }
    c.strokeStyle='#475569';c.lineWidth=1.1;c.strokeRect(m.l,m.t,pw,ph);
    c.fillStyle='#334155';c.textAlign='center';c.font='16px Segoe UI,Arial';c.fillText(xLabel,m.l+pw/2,h-8);
    c.save();c.translate(18,m.t+ph/2);c.rotate(-Math.PI/2);c.fillText(yLabel,0,0);c.restore();
    c.save();c.beginPath();c.rect(m.l,m.t,pw,ph);c.clip();
    return {c,sx,sy,m,pw,ph,done:()=>c.restore()};
  }
  function line(P, points, color='#1d4ed8', thickness=3, dash=[]){
    const {c,sx,sy}=P;let drawing=false;c.beginPath();
    points.forEach(([x,y])=>{
      if(!finite(x)||!finite(y)){drawing=false;return;}
      if(!drawing){c.moveTo(sx(x),sy(y));drawing=true;}
      else{c.lineTo(sx(x),sy(y));}
    });
    c.strokeStyle=color;c.lineWidth=thickness;c.setLineDash(dash);c.stroke();c.setLineDash([]);
  }
  function point(P,x,y,color='#1d4ed8',size=5){
    if(!finite(x)||!finite(y))return;
    const {c,sx,sy}=P;c.fillStyle=color;c.beginPath();c.arc(sx(x),sy(y),size,0,Math.PI*2);c.fill();c.strokeStyle='white';c.lineWidth=1;c.stroke();
  }

  function drawFit(model, data, beta, canvas){
    const x=data.x,y=data.y;
    const xmin=Math.min(...x)-.35,xmax=Math.max(...x)+.35;
    const xs=grid(xmin,xmax,200);
    const preds=xs.map(z=>{
      const eta=beta[0]+beta[1]*z;
      return model==='linear'?eta:model==='logistic'?sigmoid(eta):Math.exp(Math.min(eta,40));
    });
    const finitePred=preds.filter(Number.isFinite);
    let lo,hi;
    if(model==='logistic'){lo=-.09;hi=1.09;}
    else if(model==='poisson'){
      lo=-.1;hi=Math.max(Math.max(...y),Math.min(Math.max(...finitePred),Math.max(...y)*3),1)+1.0;
    } else {
      lo=Math.min(...y,...finitePred)-.7;hi=Math.max(...y,...finitePred)+.7;
    }
    if(hi<=lo){hi=lo+1;}
    const P=frame(canvas,[xmin,xmax],[lo,hi],'Predictor x',model==='logistic'?'Probability of 1':model==='poisson'?'Count / expected count':'Continuous response');
    if(model==='linear'){
      for(let i=0;i<x.length;i++){
        line(P,[[x[i],y[i]],[x[i],beta[0]+beta[1]*x[i]]],'#94a3b8',1.25);
      }
    }
    line(P,xs.map((t,i)=>[t,preds[i]]),'#1d4ed8',3.6);
    for(let i=0;i<x.length;i++){
      const color=model==='logistic'?(y[i]===1?'#2563eb':'#dc2626'):'#9b2c14';
      point(P,x[i],y[i],color,model==='logistic'?5.1:4.7);
    }
    P.done();
  }

  function drawLoss(model, data, path, canvas){
    const costs=path.map(b=>evalModel(model,b,data,false).f);
    const low=Math.min(...costs),high=Math.max(...costs);
    const span=Math.max(0.012,high-low);
    const P=frame(canvas,[0,Math.max(path.length-1,5)],[low-.13*span,high+.13*span],'Iteration k','Mean negative log-likelihood');
    line(P,costs.map((v,i)=>[i,v]),'#0f766e',3);
    costs.forEach((v,i)=>{if(i===0||i===costs.length-1||costs.length<=15)point(P,i,v,i===costs.length-1?'#b91c1c':'#f59e0b',4.8);});
    P.done();
  }

  function drawParams(model, data, path, canvas){
    const ref=data.opt;
    const c0=path.map(v=>v[0]),c1=path.map(v=>v[1]);
    const min0=Math.min(...c0,ref[0])-1.2,max0=Math.max(...c0,ref[0])+1.2;
    const min1=Math.min(...c1,ref[1])-1.2,max1=Math.max(...c1,ref[1])+1.2;
    const P=frame(canvas,[min0,max0],[min1,max1],'Intercept β₀','Slope β₁');
    // Light heatmap of the excess loss, evaluated only over finite coefficients.
    const cols=51,rows=25,dx=P.pw/cols,dy=P.ph/rows;
    const fOpt=evalModel(model,ref,data,false).f;
    const maxGap=4.0;
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const b0=min0+(i+.5)*(max0-min0)/cols;
      const b1=min1+(j+.5)*(max1-min1)/rows;
      const v=evalModel(model,[b0,b1],data,false).f;
      const gap=finite(v)?Math.max(0,v-fOpt):100;
      const s=Math.min(1,Math.log1p(gap)/Math.log1p(maxGap));
      P.c.fillStyle=`rgb(${Math.round(246-81*s)},${Math.round(250-65*s)},${Math.round(255-16*s)})`;
      P.c.fillRect(P.m.l+i*dx,P.m.t+(rows-j-1)*dy,dx+1,dy+1);
    }
    line(P,path.map(b=>[b[0],b[1]]),'#e07c22',3.5);
    for(let i=0;i<path.length;i++){
      if(i===0||i===path.length-1||path.length<=14){point(P,path[i][0],path[i][1],i===path.length-1?'#b91c1c':'#f59e0b',i===path.length-1?6.4:4.3);}
    }
    // Mark the (independently computed) reference optimum.
    const px=P.sx(ref[0]),py=P.sy(ref[1]);
    P.c.strokeStyle='#111827';P.c.lineWidth=2.8;P.c.beginPath();P.c.moveTo(px-7,py-7);P.c.lineTo(px+7,py+7);P.c.moveTo(px-7,py+7);P.c.lineTo(px+7,py-7);P.c.stroke();
    P.done();
  }

  function setupLab(el) {
    const model=el.dataset.model,data=DS[model];
    const R=selector=>by(el,selector);
    const controls={method:R('.method'),b0:R('.b0'),b1:R('.b1'),rate:R('.rate'),rateLabel:R('.rate-label'),safe:R('.safeguard')};
    let state={path:[],message:''};
    const beta=()=>state.path[state.path.length-1];

    function reset() {
      const a=Number(controls.b0.value),b=Number(controls.b1.value);
      if(!finite(a)||!finite(b)||Math.abs(a)>8||Math.abs(b)>8){
        R('.status').textContent='Please use finite starting coefficients between −8 and 8.';return;
      }
      state={path:[[a,b]],message:'Starting point selected. Take an optimization step.'};
      render();
    }
    function advance() {
      if(state.path.length>600){state.message='Stop: the demonstration is limited to 600 updates.';return false;}
      const b=beta(),v=evalModel(model,b,data);
      if(!finite(v.f)||!v.g.every(finite)) {state.message='The current objective or gradient is not finite.';return false;}
      const ng=norm(v.g);
      if(ng<1e-8){state.message='Gradient is close to zero: the optimizer has nearly reached a stationary point.';return false;}
      let direction;
      if(controls.method.value==='gd') direction=[-v.g[0],-v.g[1]];
      else {
        const [h00,h01,h11]=v.h,det=h00*h11-h01*h01;
        if(!finite(det)||Math.abs(det)<1e-12){state.message='Newton cannot solve the Hessian system safely at this point.';return false;}
        direction=[-(h11*v.g[0]-h01*v.g[1])/det,-(-h01*v.g[0]+h00*v.g[1])/det];
      }
      let t=Number(controls.rate.value),cand=null,trial=null,accepted=false;
      const maxTry=controls.safe.checked?36:1;
      for(let j=0;j<maxTry;j++){
        cand=[b[0]+t*direction[0],b[1]+t*direction[1]];
        trial=evalModel(model,cand,data,false);
        if(finite(trial.f)&&(!controls.safe.checked||trial.f<=v.f+1e-12)){accepted=true;break;}
        t*=.5;
      }
      if(!accepted){state.message='No finite improving update found; try resetting or reducing the step size.';return false;}
      const newstep=norm([cand[0]-b[0],cand[1]-b[1]]);
      if(newstep<1e-12){state.message='Updates are numerically tiny; check the gradient and stopping tolerance.';return false;}
      state.path.push(cand);
      const improvement=trial.f-v.f;
      state.message=`${controls.method.value==='gd'?'GD':'Newton'} accepted t=${fmt(t,4)}; change in objective = ${fmt(improvement,7)}. ${improvement>1e-8?'This step increased the loss—overshooting can occur without safeguards.':'The objective did not increase.'}`;
      if(model==='linear'&&controls.method.value==='newton'&&Math.abs(t-1)<1e-12){
        state.message+=' A full Newton step solves this full-rank quadratic exactly.';
      }
      return true;
    }
    function render() {
      controls.rateLabel.textContent=fmt(Number(controls.rate.value),2);
      const b=beta(),v=evalModel(model,b,data);
      R('.beta-metric').textContent=`(${fmt(b[0],3)}, ${fmt(b[1],3)})`;
      R('.loss-metric').textContent=fmt(v.f,6);
      R('.grad-metric').textContent=fmt(norm(v.g),6);
      R('.step-metric').textContent=String(state.path.length-1);
      R('.status').textContent=state.message;
      drawFit(model,data,b,R('.fit-plot'));
      drawLoss(model,data,state.path,R('.loss-plot'));
      drawParams(model,data,state.path,R('.path-plot'));
      const rows=state.path.map((bp,i)=>{
        const z=evalModel(model,bp,data);
        return {i,bp,z};
      });
      R('.rows').innerHTML=rows.slice(-7).map(({i,bp,z})=>
        `<tr><td>${i}</td><td>${fmt(bp[0],5)}</td><td>${fmt(bp[1],5)}</td><td>${fmt(z.f,6)}</td><td>${fmt(norm(z.g),6)}</td></tr>`
      ).join('');
    }
    R('.reset').addEventListener('click',reset);
    R('.step').addEventListener('click',()=>{advance();render();});
    R('.run').addEventListener('click',()=>{
      let taken=0;
      for(let i=0;i<40;i++){
        if(!advance())break;
        taken++;
      }
      if(taken===40)state.message+=' Run 40 additional steps; use the button again to continue.';
      render();
    });
    controls.method.addEventListener('change',()=>{
      // Fair comparison: always use the same stated initialization for each method.
      reset();
      state.message='Method changed; restarted from the chosen starting coefficients for a fair comparison.';
      render();
    });
    controls.b0.addEventListener('change',reset);
    controls.b1.addEventListener('change',reset);
    controls.rate.addEventListener('input',()=>{controls.rateLabel.textContent=fmt(Number(controls.rate.value),2);});
    controls.safe.addEventListener('change',()=>{
      state.message=controls.safe.checked?'Step halving is enabled: updates are checked for objective improvement.':'Step halving is disabled: an aggressive step may increase the loss.';
      render();
    });
    reset();
  }
  document.querySelectorAll('.regression-lab').forEach(setupLab);

})();
