
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const fmt = (v,d=3) => Number.isFinite(v) ? Number(v).toFixed(d) : '—';
  const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
  const range = (a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1));
  function frame(canvas,{xmin,xmax,ymin,ymax},xlabel,ylabel){
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
    const m={l:82,r:24,t:22,b:60}, pw=w-m.l-m.r,ph=h-m.t-m.b;
    const sx=x=>m.l+(x-xmin)/(xmax-xmin)*pw, sy=y=>h-m.b-(y-ymin)/(ymax-ymin)*ph;
    ctx.fillStyle='#f8fafc';ctx.fillRect(m.l,m.t,pw,ph);
    ctx.font='14px Segoe UI, Arial';ctx.lineWidth=1;
    for(let i=0;i<=5;i++){
      let x=xmin+(xmax-xmin)*i/5, xx=sx(x);
      ctx.strokeStyle='#e2e8f0';ctx.beginPath();ctx.moveTo(xx,m.t);ctx.lineTo(xx,h-m.b);ctx.stroke();
      ctx.fillStyle='#64748b';ctx.textAlign='center';ctx.fillText(Math.abs(x)>100?x.toFixed(0):x.toFixed(1),xx,h-m.b+21);
    }
    for(let i=0;i<=4;i++){
      let y=ymin+(ymax-ymin)*i/4, yy=sy(y);
      ctx.strokeStyle='#e2e8f0';ctx.beginPath();ctx.moveTo(m.l,yy);ctx.lineTo(w-m.r,yy);ctx.stroke();
      ctx.fillStyle='#64748b';ctx.textAlign='right';ctx.fillText(Math.abs(y)>100?y.toFixed(0):y.toFixed(2),m.l-12,yy+5);
    }
    ctx.strokeStyle='#475569';ctx.lineWidth=1.4;ctx.strokeRect(m.l,m.t,pw,ph);
    ctx.fillStyle='#334155';ctx.textAlign='center';ctx.font='16px Segoe UI, Arial';ctx.fillText(xlabel,m.l+pw/2,h-7);
    ctx.save();ctx.translate(20,m.t+ph/2);ctx.rotate(-Math.PI/2);ctx.fillText(ylabel,0,0);ctx.restore();
    ctx.save();ctx.beginPath();ctx.rect(m.l,m.t,pw,ph);ctx.clip();
    return {ctx,sx,sy,m,pw,ph,done:()=>ctx.restore()};
  }
  function line(P,arr,color='#1d4ed8',width=2.5,dash=[]){
    const {ctx,sx,sy}=P;let drawing=false;ctx.beginPath();
    for (const [x,y] of arr){if(!Number.isFinite(x)||!Number.isFinite(y)){drawing=false;continue;}
      if(!drawing){ctx.moveTo(sx(x),sy(y));drawing=true;}else ctx.lineTo(sx(x),sy(y));}
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
  }
  function point(P,x,y,color,r=6){if(!Number.isFinite(x)||!Number.isFinite(y))return;
    const{ctx,sx,sy}=P;ctx.fillStyle=color;ctx.beginPath();ctx.arc(sx(x),sy(y),r,0,2*Math.PI);ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=1.3;ctx.stroke();}
  function vline(P,x,color){line(P,[[x,-1e6],[x,1e6]],color,2,[7,5]);}
  function history(canvas,vals,ylab){
    const max=Math.max(...vals.filter(Number.isFinite));const min=Math.min(...vals.filter(Number.isFinite));
    const span=Math.max(0.03,max-min);
    const lo=min-0.12*span, hi=max+0.12*span;
    const P=frame(canvas,{xmin:0,xmax:Math.max(5,vals.length-1),ymin:lo,ymax:hi},'Iteration k',ylab);
    line(P,vals.map((v,i)=>[i,v]),'#0f766e',2.7);vals.forEach((v,i)=>{if(i===0||i===vals.length-1||vals.length<=15)point(P,i,v,i===vals.length-1?'#dc2626':'#f59e0b',4.5)});
    P.done();
  }
  // A: Basic quadratic gradient descent
  const Qf=x=>0.5*(x-1)*(x-1),Qg=x=>x-1;
  let q={path:[5]};
  const qrate=()=>Number($('qRate').value);
  function qreset(){const v=Number($('qStart').value); if(!Number.isFinite(v)||v<-8||v>10){$('qStatus').textContent='Choose an initial point between -8 and 10.';return;}
    q={path:[v]};qdraw();}
  function qstep(){if(q.path.length>61)return;let x=q.path[q.path.length-1],t=qrate();q.path.push(x-t*Qg(x));qdraw();}
  function qdraw(){const t=qrate();$('qRateValue').textContent=fmt(t,1);const x=q.path.at(-1);$('qCurrent').textContent=fmt(x);$('qLoss').textContent=fmt(Qf(x));$('qGrad').textContent=fmt(Qg(x));$('qIter').textContent=q.path.length-1;
    const loc=Math.max(7,...q.path.map(v=>Math.abs(v-1)+2)),lim=clamp(loc,7,20);
    const Ymax=0.5*(lim+1)**2;
    const P=frame($('qPlot'),{xmin:1-lim,xmax:1+lim,ymin:0,ymax:Ymax},'x','F(x)');
    line(P,range(1-lim,1+lim,350).map(v=>[v,Qf(v)]),'#1d4ed8',3.3);vline(P,1,'#15803d');
    line(P,q.path.map(v=>[v,Qf(v)]),'#f59e0b',1.8);q.path.forEach((v,i)=>point(P,v,Qf(v),i===q.path.length-1?'#b91c1c':'#f59e0b',i===q.path.length-1?6:4));P.done();
    history($('qHistory'),q.path.map(Qf),'F(xₖ)');
    let explanation=t<1?'Small steps approach the minimum without oscillation.':t===1?'For this quadratic, t=1 reaches the minimizer in one step.':t<2?'Oscillatory but convergent: steps alternate across x*=1.':t===2?'At t=2 the iterates normally oscillate without converging.':'The step exceeds 2: the iterates diverge (out-of-range points are clipped on the plot).';
    $('qStatus').textContent=`${explanation}  Error |x−1| = ${fmt(Math.abs(x-1),5)}.`;
  }
  $('qReset').addEventListener('click',qreset);$('qStep').addEventListener('click',qstep);$('qRun').addEventListener('click',()=>{for(let i=0;i<18&&q.path.length<=61;i++)qstep();});$('qRate').addEventListener('input',qreset);qreset();

  // B: Cauchy likelihood: fixed illustrative dataset to make multiple peaks reproducible.
  const CX=[3.4,4.7,5.5,16.5];
  const cll=mu=>-CX.length*Math.log(Math.PI)-CX.reduce((acc,x)=>acc+Math.log1p((x-mu)**2),0);
  const cscore=mu=>CX.reduce((acc,x)=>acc+2*(x-mu)/(1+(x-mu)**2),0);
  let c={path:[5.1]};
  function cstart(){const choice=$('cChoice').value;if(choice==='median')return (CX[1]+CX[2])/2;if(choice==='custom')return Number($('cCustom').value);return Number(choice);}
  function creset(){let mu=cstart();if(!Number.isFinite(mu)||mu<-30||mu>40){$('cStatus').textContent='Choose a finite starting value between −30 and 40.';return;} c={path:[mu]};cdraw();}
  function cstep(){if(c.path.length>151)return;let a=c.path.at(-1);let b=a+Number($('cRate').value)*cscore(a);if(!Number.isFinite(b)||Math.abs(b)>1e5){$('cStatus').textContent='Iteration left the plotted numerical range.';return;}c.path.push(b);cdraw();}
  const cgrid=range(-10,30,400),cvals=cgrid.map(cll),cmax=Math.max(...cvals),cmin=Math.min(...cvals);
  function cdraw(){let mu=c.path.at(-1);$('cCurrent').textContent=fmt(mu,4);$('cLoss').textContent=fmt(cll(mu),4);$('cScore').textContent=fmt(cscore(mu),4);$('cIter').textContent=c.path.length-1;
    const P=frame($('cPlot'),{xmin:-10,xmax:30,ymin:cmin-1,ymax:cmax+1},'μ','ℓ(μ)');line(P,cgrid.map(v=>[v,cll(v)]),'#111827',3);
    line(P,c.path.map(v=>[v,cll(v)]),'#f97316',2.5);
    c.path.forEach((v,i)=>point(P,v,cll(v),i===c.path.length-1?'#dc2626':'#2563eb',i===c.path.length-1?6:4));P.done();
    history($('cHistory'),c.path.map(cll),'ℓ(μₖ)');
    const nonmono=c.path.some((v,i)=>i>0 && cll(v)+1e-9<cll(c.path[i-1]));
    let msg=nonmono?'Some steps reduced the log-likelihood: this step size is too aggressive here.':'So far the log-likelihood has not decreased along the path.';
    if(c.path.length>1 && Math.abs(c.path.at(-1)-c.path.at(-2))<1e-6)msg+=' The iterate has nearly stabilized; check whether this is the global peak.';
    $('cStatus').textContent=msg+' Compare the highest black-curve peak near μ≈4.78 with any local peak near μ≈16.22.';
  }
  ['cChoice','cRate','cCustom'].forEach(id=>$(id).addEventListener('change',creset));$('cReset').addEventListener('click',creset);$('cStep').addEventListener('click',cstep);
  $('cRun').addEventListener('click',()=>{for(let i=0;i<40&&c.path.length<=151;i++)cstep();});creset();

  // C: overlapping 2D synthetic classification data, intentionally not separable.
  const pos=[[1,1.8],[2,1.5],[-.2,1.4],[1.5,.4],[2.1,-.2],[.5,.9],[.1,1.2],[1.3,1.2],[-.4,.8],[.8,-.5],[1.8,.5],[0,0]];
  const neg=[[-1,-1],[-2,-1.7],[-.8,-1.9],[-1.7,.3],[-.3,-.7],[-2,.6],[.4,-1],[-1.5,-.5],[.4,.5],[-.6,.5],[.8,-1.5],[1.2,.2]];
  const data=[...pos.map(p=>({x:p,y:1})),...neg.map(p=>({x:p,y:0}))];
  const sigmoid=z=>z>=0?1/(1+Math.exp(-z)):Math.exp(z)/(1+Math.exp(z));
  const log1pexp=z=>z>0?z+Math.log1p(Math.exp(-z)):Math.log1p(Math.exp(z));
  const prob=(b,p)=>sigmoid(b[0]+b[1]*p[0]+b[2]*p[1]);
  const lobj=b=>data.reduce((s,d)=>{let z=b[0]+b[1]*d.x[0]+b[2]*d.x[1];return s+log1pexp(z)-d.y*z;},0)/data.length;
  const lgrad=b=>{let g=[0,0,0];for(const d of data){let delta=prob(b,d.x)-d.y;g[0]+=delta;g[1]+=delta*d.x[0];g[2]+=delta*d.x[1];}return g.map(v=>v/data.length);};
  let l={beta:[0,0,0],history:[Math.log(2)],iter:0};
  function lreset(){l={beta:[0,0,0],history:[Math.log(2)],iter:0};ldraw();}
  function lstep(){if(l.iter>=1000)return;let t=Number($('lRate').value),g=lgrad(l.beta);l.beta=l.beta.map((v,i)=>v-t*g[i]);l.iter++;l.history.push(lobj(l.beta));ldraw();}
  function ldraw(){let b=l.beta,loss=lobj(b),g=lgrad(b),norm=Math.hypot(...g),acc=data.filter(d=>(prob(b,d.x)>=.5?1:0)===d.y).length/data.length;
    $('lLoss').textContent=fmt(loss,5);$('lGrad').textContent=fmt(norm,5);$('lAcc').textContent=fmt(100*acc,1)+'%';$('lIter').textContent=l.iter;
    const P=frame($('lBoundary'),{xmin:-2.7,xmax:2.7,ymin:-2.7,ymax:2.7},'Feature x₁','Feature x₂');
    if(Math.hypot(b[1],b[2])>1e-7){
      let candidates=[];
      if(Math.abs(b[2])>1e-8){candidates=[[-2.7,(-b[0]-b[1]*-2.7)/b[2]],[2.7,(-b[0]-b[1]*2.7)/b[2]]];}
      else if(Math.abs(b[1])>1e-8){const xx=-b[0]/b[1];candidates=[[xx,-2.7],[xx,2.7]];}
      if(candidates.length)line(P,candidates,'#475569',3,[7,5]);
    }
    for(const d of data)point(P,d.x[0],d.x[1],d.y?'#2563eb':'#dc2626',6);
    P.done(); history($('lHistory'),l.history,'Mean NLL');
    const bad=l.history.some((v,i)=>i>0&&v>l.history[i-1]+1e-8);
    $('lStatus').textContent=`β = (${b.map(v=>fmt(v,3)).join(', ')}); gradient norm ${fmt(norm,5)}. ${bad?'Some iterations increased the loss.':'Loss has been nonincreasing.'} Blue = class 1; red = class 0.`;
  }
  $('lReset').addEventListener('click',lreset);$('lStep').addEventListener('click',lstep);$('lRun').addEventListener('click',()=>{for(let i=0;i<100 && l.iter<1000;i++){let t=Number($('lRate').value),g=lgrad(l.beta);l.beta=l.beta.map((v,j)=>v-t*g[j]);l.iter++;l.history.push(lobj(l.beta));}ldraw();});$('lRate').addEventListener('change',lreset);lreset();

})();
