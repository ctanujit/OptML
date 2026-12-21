(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const DATA = JSON.parse($('mm-demo-data').textContent);
  const C = {blue:'#1955a6',orange:'#d66a16',teal:'#087c72',purple:'#7c4db3',grey:'#65748b',ink:'#22344d'};
  const FONT = 'DejaVu Sans, Segoe UI, Arial, sans-serif';
  const fmt = (x,d=4) => Number.isFinite(x) ? (Math.abs(x)<.5*10**(-d)?0:x).toFixed(d) : 'not finite';
  const scientific = x => Math.abs(x)<.001 && x!==0 ? x.toExponential(2) : fmt(x,5);
  const tick = (x,step) => {
    const a=Math.abs(x);
    if(a && (a>=1e5 || (a<1e-4 && step<1e-4))) return x.toExponential(1);
    return String(Number(fmt(x,Math.max(0,Math.min(8,1-Math.floor(Math.log10(step)))))));
  };
  const seq = (a,b,n=241) => Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1));
  const normInf = a => Math.max(...a.map(Math.abs));
  const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i],0);
  const curve = (label,color,points,extra={}) => ({label,color,points,...extra});
  const metric = (label,value) => `<div class="metric"><span>${label}</span><strong>${value}</strong></div>`;
  function tableRow(values) {const row=document.createElement('tr'); for(const value of values){const td=document.createElement('td');td.textContent=value;row.appendChild(td);}return row;}
  function csvDownload(filename,rows) {
    const text=rows.map(row=>row.map(v=>String(v).includes(',')?'"'+String(v).replaceAll('"','""')+'"':String(v)).join(',')).join('\n')+'\n';
    const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  // One small plotting helper; all values are computed locally from the dataset.
  function chart(id,curves,opts={}) {
    const cv=$(id), width=Math.max(250,cv.clientWidth||cv.parentElement.clientWidth-24), height=360;
    const ratio=Math.min(window.devicePixelRatio||1,2);
    cv.width=Math.round(width*ratio);cv.height=Math.round(height*ratio);cv.style.height=height+'px';
    const ctx=cv.getContext('2d');if(!ctx)return;
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
    ctx.fillStyle=C.ink;ctx.font='600 13px '+FONT;
    let titleY=18,line='',titleLines=0;
    for(const word of (opts.title||'').split(' ')) {
      const trial=line?line+' '+word:word;
      if(line && ctx.measureText(trial).width>width-24){ctx.fillText(line,12,titleY);titleY+=17;titleLines++;line=word;}else line=trial;
    }
    ctx.fillText(line,12,titleY);
    ctx.font='11px '+FONT;
    let lx=12,ly=titleY+20;
    for(const c of curves.filter(c=>c.label)) {
      const len=ctx.measureText(c.label).width+33;
      if(lx>12 && lx+len>width-8){lx=12;ly+=17;}
      ctx.strokeStyle=c.color;ctx.fillStyle=c.color;ctx.lineWidth=2;ctx.setLineDash(c.dash?[4,3]:[]);
      ctx.beginPath();ctx.moveTo(lx,ly-4);ctx.lineTo(lx+17,ly-4);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#334155';ctx.fillText(c.label,lx+22,ly);lx+=len;
    }
    const m={left:62,right:20,top:ly+18,bottom:45};
    const pw=width-m.left-m.right,ph=height-m.top-m.bottom;
    const all=curves.flatMap(c=>c.points).filter(p=>p.every(Number.isFinite));
    let xmin=opts.xmin??Math.min(...all.map(p=>p[0])),xmax=opts.xmax??Math.max(...all.map(p=>p[0]));
    let ymin=opts.ymin??Math.min(...all.map(p=>p[1])),ymax=opts.ymax??Math.max(...all.map(p=>p[1]));
    if(!Number.isFinite(xmin)||!Number.isFinite(xmax)){xmin=0;xmax=1;}
    if(!Number.isFinite(ymin)||!Number.isFinite(ymax)){ymin=0;ymax=1;}
    if(xmax-xmin<1e-10){xmin-=.5;xmax+=.5;}
    if(ymax-ymin<1e-9){ymin-=.1;ymax+=.1;}
    if(opts.ymin===undefined&&opts.ymax===undefined){const p=.08*(ymax-ymin);ymin-=p;ymax+=p;}
    const X=x=>m.left+(x-xmin)/(xmax-xmin)*pw,Y=y=>m.top+ph-(y-ymin)/(ymax-ymin)*ph;
    ctx.font='11px '+FONT;ctx.lineWidth=1;
    for(let i=0;i<=4;i++){
      const x=xmin+(xmax-xmin)*i/4,y=ymin+(ymax-ymin)*i/4;
      ctx.strokeStyle='#e7edf4';ctx.beginPath();ctx.moveTo(X(x),m.top);ctx.lineTo(X(x),m.top+ph);ctx.stroke();
      ctx.beginPath();ctx.moveTo(m.left,Y(y));ctx.lineTo(m.left+pw,Y(y));ctx.stroke();
      ctx.fillStyle='#526278';ctx.textAlign='center';ctx.fillText(opts.xlabels?opts.xlabels[i]:tick(x,(xmax-xmin)/4),X(x),m.top+ph+17);
      ctx.textAlign='right';ctx.fillText(tick(y,(ymax-ymin)/4),m.left-7,Y(y)+4);
    }
    ctx.strokeStyle='#94a3b8';ctx.strokeRect(m.left,m.top,pw,ph);
    ctx.save();ctx.beginPath();ctx.rect(m.left,m.top,pw,ph);ctx.clip();
    if(ymin<0&&ymax>0){ctx.strokeStyle='#b4c1d1';ctx.beginPath();ctx.moveTo(m.left,Y(0));ctx.lineTo(m.left+pw,Y(0));ctx.stroke();}
    for(const c of curves){
      ctx.strokeStyle=c.color;ctx.fillStyle=c.color;ctx.lineWidth=c.width||2.2;ctx.setLineDash(c.dash?[5,4]:[]);
      if(c.mode==='bar') {
        const barWidth=pw/(xmax-xmin)*(c.barWidth||.17);
        for(const [x,y] of c.points){const z=Y(0);ctx.fillRect(X(x)-barWidth/2,Math.min(z,Y(y)),barWidth,Math.max(1,Math.abs(Y(y)-z)));}
      }else if(c.mode!=='scatter'){
        ctx.beginPath();let started=false;
        for(const p of c.points){if(!p.every(Number.isFinite)){started=false;continue;}if(!started){ctx.moveTo(X(p[0]),Y(p[1]));started=true;}else ctx.lineTo(X(p[0]),Y(p[1]));}
        ctx.stroke();
      }
      ctx.setLineDash([]);
      if(c.mode==='scatter'||c.dot||c.points.length===1){ctx.globalAlpha=c.opacity||1;for(const [x,y]of c.points){ctx.beginPath();ctx.arc(X(x),Y(y),c.radius||4,0,2*Math.PI);ctx.fill();}ctx.globalAlpha=1;}
    }
    for(const marker of opts.markers||[]){ctx.fillStyle=marker.color||C.ink;ctx.beginPath();ctx.arc(X(marker.x),Y(marker.y),marker.radius||5,0,2*Math.PI);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();}
    if(opts.rug){ctx.strokeStyle='#9ca9ba';ctx.lineWidth=1;for(const x of opts.rug){ctx.beginPath();ctx.moveTo(X(x),m.top+ph-2);ctx.lineTo(X(x),m.top+ph-8);ctx.stroke();}}
    ctx.restore();ctx.fillStyle='#334155';ctx.font='12px '+FONT;ctx.textAlign='center';
    ctx.fillText(opts.xlabel||'',m.left+pw/2,height-9);
    ctx.save();ctx.translate(14,m.top+ph/2);ctx.rotate(-Math.PI/2);ctx.fillText(opts.ylabel||'',0,0);ctx.restore();ctx.textAlign='left';
  }

  // Cauchy: the summed log-likelihood, its derivatives and its global minorizer.
  function loglik(mu,x){return -x.length*Math.log(Math.PI)-x.reduce((s,z)=>s+Math.log1p((z-mu)**2),0);}
  function score(mu,x){return 2*x.reduce((s,z)=>{const r=z-mu;return s+r/(1+r*r);},0);}
  function hessian(mu,x){return 2*x.reduce((s,z)=>{const r=z-mu;return s+(r*r-1)/(1+r*r)**2;},0);}
  function minorizingFunction(mu,anchor,x,kappa=1){const d=mu-anchor;return loglik(anchor,x)+score(anchor,x)*d-kappa*x.length*d*d;}
  let cState=null,cTimer=null;
  function stopC(){if(cTimer!==null){clearInterval(cTimer);cTimer=null;}$('mm-c-play').textContent='Play';}
  function cReset(){
    stopC();const key=$('mm-c-dataset').value,preset=DATA.cauchy[key],mu=Number($('mm-c-start').value),kappa=Number($('mm-c-kappa').value);
    cState={key,preset,x:preset.x,kappa,history:[{mu,ll:loglik(mu,preset.x),score:score(mu,preset.x)}],status:'ready'};drawC();
  }
  function cAdvance(steps=1){
    let changed=false;
    for(let i=0;i<steps;i++){
      const h=cState.history,old=h.at(-1);
      if(Math.abs(old.score)<=1e-8){cState.status='score tolerance reached';stopC();break;}
      if(h.length>5000){cState.status='iteration limit reached';stopC();break;}
      const mu=old.mu+old.score/(2*cState.kappa*cState.x.length),ll=loglik(mu,cState.x);
      if(!Number.isFinite(ll)||ll<old.ll-1e-9){cState.status='numerical check failed';stopC();break;}
      h.push({mu,ll,score:score(mu,cState.x)});changed=true;cState.status='running';
    }
    if(Math.abs(cState.history.at(-1).score)<=1e-8){cState.status='score tolerance reached';stopC();}
    drawC();return changed;
  }
  function drawC(){
    const {preset,x,kappa,history}=cState,cur=history.at(-1),mu=cur.mu,muNext=mu+cur.score/(2*kappa*x.length),qNext=minorizingFunction(muNext,mu,x,kappa),llNext=loglik(muNext,x);
    const xmin=Math.min(-5,history[0].mu-1,mu-2,muNext-2),xmax=Math.max(7,history[0].mu+1,mu+2,muNext+2);
    const grid=seq(xmin,xmax,401),values=grid.map(t=>loglik(t,x)),ymin=Math.min(...values),ymax=Math.max(...values),pad=.1*(ymax-ymin);
    chart('mm-c-minorizing',[
      curve('f(μ): log-likelihood',C.blue,grid.map((t,i)=>[t,values[i]])),
      curve('f̃(μ | μ₍ₖ₎)',C.orange,grid.map(t=>[t,minorizingFunction(t,mu,x,kappa)]),{dash:true}),
      curve('',C.teal,[[muNext,qNext],[muNext,llNext]],{dash:true,width:1.4})
    ],{title:'Minorize–Maximize',xlabel:'Location μ',ylabel:'f(μ) and minorizing function',xmin,xmax,ymin:ymin-pad,ymax:ymax+pad,markers:[{x:mu,y:cur.ll,color:C.ink},{x:muNext,y:qNext,color:C.orange,radius:4.2},{x:muNext,y:llNext,color:C.teal,radius:4.2}],rug:x});
    chart('mm-c-history',[curve('MM iterates',C.teal,history.map((h,k)=>[k,h.ll]),{dot:history.length<20,radius:2.7})],{title:'Nondecreasing log-likelihood',xlabel:'MM update k',ylabel:'Log-likelihood',xmin:0,xmax:Math.max(1,history.length-1)});
    $('mm-c-start-out').textContent=fmt(Number($('mm-c-start').value),2);$('mm-c-kappa-out').textContent=fmt(kappa,2);
    $('mm-c-metrics').innerHTML=metric('MM updates',history.length-1)+metric('Current μ',fmt(mu,6))+metric('Log-likelihood',fmt(cur.ll,5))+metric('Absolute score',scientific(Math.abs(cur.score)));
    $('mm-c-chain').innerHTML=`<div><small>Log-likelihood at proposed μ</small><strong>${fmt(llNext,6)}</strong></div><div><small>Lower bound at proposed μ</small><strong>${fmt(qNext,6)}</strong></div><div><small>Current log-likelihood</small><strong>${fmt(cur.ll,6)}</strong></div>`;
    const curvature=hessian(mu,x),stationary=Math.abs(cur.score)<=1e-8;
    let description='The next proposal is μ = '+fmt(muNext,6)+'. Current second derivative: '+fmt(curvature,5)+'.';
    if(stationary)description=curvature>1e-6?'Score tolerance reached with positive curvature, consistent with a local likelihood minimum rather than a maximum. For the symmetric sample at exactly μ = 0, the point is analytically a stationary local minimum and the MM update stays there. Try another start.':curvature< -1e-6?'Approximately stationary: the score tolerance is reached and negative curvature is consistent with a local likelihood maximum. The monotonicity argument alone does not establish global optimality.':'Score tolerance reached. The second-derivative classification is inconclusive at this tolerance.';
    if(cState.status==='iteration limit reached'||cState.status==='numerical check failed')description=cState.status+'. '+description;
    $('mm-c-status').textContent=description;
    $('mm-c-table').replaceChildren(...history.slice(-12).map((h,i)=>tableRow([Math.max(0,history.length-12)+i,fmt(h.mu,6),fmt(h.ll,6),scientific(Math.abs(h.score))])));
    const sorted=x.slice().sort((a,b)=>a-b),outside=x.filter(z=>z<xmin||z>xmax).length;
    $('mm-c-data-note').textContent=preset.label+'. n = '+x.length+'. Sample range: '+fmt(sorted[0],2)+' to '+fmt(sorted.at(-1),2)+'. '+outside+' observations lie outside the displayed location window; all are included in the likelihood. Grey marks show observations within the window.';
  }

  // The smoothing is part of the defined objective, not an undocumented epsilon.
  function penalty(t,a,eps){return ((t*t+eps*eps)**(a/2)-eps**a)/a;}
  function penaltyBound(t,v,a,eps){return penalty(v,a,eps)+.5*(v*v+eps*eps)**(a/2-1)*(t*t-v*v);}
  function drawPenalty(){
    const a=Number($('mm-p-alpha').value),v=Number($('mm-p-anchor').value),eps=Number($('mm-p-eps').value),grid=seq(-2.5,2.5,301);
    $('mm-p-alpha-out').textContent=fmt(a,1);$('mm-p-anchor-out').textContent=fmt(v,1);$('mm-p-eps-out').textContent=fmt(eps,2);
    const yMax=Math.max(...grid.map(t=>Math.abs(t)**a/a))*1.18;
    chart('mm-p-plot',[
      curve('Smoothed penalty',C.blue,grid.map(t=>[t,penalty(t,a,eps)])),
      curve('Original penalty',C.grey,grid.map(t=>[t,Math.abs(t)**a/a]),{dash:true,width:1.5}),
      curve('Upper bound',C.orange,grid.map(t=>[t,penaltyBound(t,v,a,eps)]),{dash:true})
    ],{title:'An upper bound that touches',xlabel:'Coefficient t',ylabel:'Penalty / bound',xmin:-2.5,xmax:2.5,ymin:-.08*yMax,ymax:yMax,markers:[{x:v,y:penalty(v,a,eps),color:C.ink}],rug:[v]});
    const weight=(v*v+eps*eps)**(a/2-1);
    $('mm-p-metrics').innerHTML=metric('Current coefficient v',fmt(v,2))+metric('Weight mᵢ,₍ₖ₎/α',fmt(weight,5))+metric('Penalty at anchor',fmt(penalty(v,a,eps),5))+metric('Contact gap',fmt(penaltyBound(v,v,a,eps)-penalty(v,a,eps),6));
    $('mm-p-status').textContent=a===2?'At α = 2, the smoothed and original penalties are both t²/2, and the upper bound is the same quadratic for every anchor.': 'Concavity of u^(α/2) gives the global upper bound after substituting u = t² + ε². ε > 0 makes the weight finite even at v = 0. Parts of a steep majorizing function can extend above the displayed window.';
  }

  // A small Cholesky solver for the symmetric positive-definite 5×5 systems.
  function solveSPD(A,b){
    const n=b.length,L=Array.from({length:n},()=>Array(n).fill(0));
    for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
      let value=A[i][j];for(let k=0;k<j;k++)value-=L[i][k]*L[j][k];
      if(i===j){if(!(value>1e-14))throw Error('The linear system is not positive definite.');L[i][j]=Math.sqrt(value);}else L[i][j]=value/L[j][j];
    }
    const z=Array(n).fill(0),x=Array(n).fill(0);
    for(let i=0;i<n;i++){let value=b[i];for(let j=0;j<i;j++)value-=L[i][j]*z[j];z[i]=value/L[i][i];}
    for(let i=n-1;i>=0;i--){let value=z[i];for(let j=i+1;j<n;j++)value-=L[j][i]*x[j];x[i]=value/L[i][i];}
    return x;
  }
  const X=DATA.bridge.X,y=DATA.bridge.y,p=DATA.bridge.p;
  const G=Array.from({length:p},(_,j)=>Array.from({length:p},(_,k)=>X.reduce((s,row)=>s+row[j]*row[k],0)));
  const h=Array.from({length:p},(_,j)=>X.reduce((s,row,i)=>s+row[j]*y[i],0));
  const ols=solveSPD(G,h);
  const maskFor = intercept => Array.from({length:p},(_,j)=>j===0&&!intercept?0:1);
  function bridgeValue(b,a,lam,eps,mask){return .5*X.reduce((s,row,i)=>s+(dot(row,b)-y[i])**2,0)+lam*b.reduce((s,z,j)=>s+mask[j]*penalty(z,a,eps),0);}
  function bridgeGradient(b,a,lam,eps,mask){return b.map((z,j)=>dot(G[j],b)-h[j]+lam*mask[j]*z*(z*z+eps*eps)**(a/2-1));}
  function bridgeSolve(a=1.5,lam=10,eps=.001,intercept=true,tol=1e-8,maxIter=5000){
    const mask=maskFor(intercept),ridgeMatrix=G.map((row,j)=>row.map((z,k)=>z+(j===k?lam*mask[j]:0)));
    const ridge=solveSPD(ridgeMatrix,h);let b=ridge.slice(),status='iteration limit reached';
    const coefficients=[b.slice()],objectives=[bridgeValue(b,a,lam,eps,mask)],gradients=[normInf(bridgeGradient(b,a,lam,eps,mask))];
    for(let k=0;k<maxIter;k++){
      if(gradients.at(-1)<=tol){status='full-gradient tolerance reached';break;}
      const weights=b.map((z,j)=>mask[j]*(z*z+eps*eps)**(a/2-1));
      const A=G.map((row,j)=>row.map((z,l)=>z+(j===l?lam*weights[j]:0))),next=solveSPD(A,h),value=bridgeValue(next,a,lam,eps,mask);
      if(!next.every(Number.isFinite)||!Number.isFinite(value)||value>objectives.at(-1)+1e-9*Math.max(1,Math.abs(objectives.at(-1)))){status='numerical descent check failed';break;}
      b=next;coefficients.push(b.slice());objectives.push(value);gradients.push(normInf(bridgeGradient(b,a,lam,eps,mask)));
    }
    if(gradients.at(-1)<=tol)status='full-gradient tolerance reached';
    return {a,lam,eps,intercept,mask,ridge,b,coefficients,objectives,gradients,status,iterations:coefficients.length-1};
  }
  let bState=null,bTimer=null;
  function stopB(){if(bTimer!==null){clearInterval(bTimer);bTimer=null;}$('mm-b-play').textContent='Replay';}
  function bCompute(){
    stopB();const a=Number($('mm-b-alpha').value),lam=Number($('mm-b-lam').value),eps=Number($('mm-b-eps').value),intercept=$('mm-b-intercept').checked;
    bState=bridgeSolve(a,lam,eps,intercept);$('mm-b-k').max=bState.iterations;$('mm-b-k').value=bState.iterations;drawB();
  }
  function drawB(){
    const k=Math.min(bState.iterations,Math.max(0,Math.round(Number($('mm-b-k').value)))),b=bState.coefficients[k],{a,lam,eps,mask,ridge}=bState;
    $('mm-b-k-out').textContent=k+' of '+bState.iterations;$('mm-b-lam-out').textContent=fmt(lam,0);
    $('mm-b-metrics').innerHTML=metric('Inspected iteration',k)+metric('Full smoothed objective',fmt(bState.objectives[k],6))+metric('Gradient norm (∞)',scientific(bState.gradients[k]))+metric('Training RMSE',fmt(Math.sqrt(X.reduce((s,row,i)=>s+(dot(row,b)-y[i])**2,0)/y.length),4));
    const groups=[{label:'True',color:C.grey,b:DATA.bridge.beta_true},{label:'OLS',color:C.orange,b:ols},{label:'Ridge',color:C.purple,b:ridge},{label:'Current MM',color:C.blue,b}];
    const curves=groups.map((g,i)=>curve(g.label,g.color,g.b.map((z,j)=>[j+(i-1.5)*.18,z]),{mode:'bar',barWidth:.16}));
    const all=groups.flatMap(g=>g.b),lo=Math.min(0,...all),hi=Math.max(0,...all),range=Math.max(.2,hi-lo);
    chart('mm-b-coefs',curves,{title:'Coefficients at this update',xlabel:'Coefficient (β₁ is intercept)',ylabel:'Coefficient',xmin:-.5,xmax:4.5,ymin:lo-.15*range,ymax:hi+.15*range,xlabels:['','','','','']});
    // Coefficient positions are labelled on a separate unobtrusive axis line.
    const cv=$('mm-b-coefs'),ctx=cv.getContext('2d'),width=cv.clientWidth||470;
    ctx.font='11px '+FONT;ctx.fillStyle='#526278';ctx.textAlign='center';
    const subs=['₁','₂','₃','₄','₅'];for(let j=0;j<p;j++)ctx.fillText('β'+subs[j],62+(j+.5)/5*(Math.max(250,width)-82),332);ctx.textAlign='left';
    chart('mm-b-history',[curve('Full smoothed objective',C.teal,bState.objectives.map((v,i)=>[i,v]))],{title:'Descent of the objective',xlabel:'MM update k',ylabel:'Q_B,ε(β)',xmin:0,xmax:Math.max(1,bState.iterations),markers:[{x:k,y:bState.objectives[k],color:C.orange}]});
    const pred=X.map(row=>dot(row,b)),vmin=Math.min(...y,...pred),vmax=Math.max(...y,...pred),pad=.07*(vmax-vmin);
    chart('mm-b-predictions',[curve('Observed / fitted',C.blue,y.map((z,i)=>[z,pred[i]]),{mode:'scatter',radius:2.7,opacity:.7}),curve('Perfect fit',C.grey,[[vmin-pad,vmin-pad],[vmax+pad,vmax+pad]],{dash:true,width:1.5})],{title:'Fitted values on the sample',xlabel:'Observed response',ylabel:'Current fitted response',xmin:vmin-pad,xmax:vmax+pad,ymin:vmin-pad,ymax:vmax+pad});
    $('mm-b-table').replaceChildren(...b.map((z,j)=>tableRow([j===0?'β₁ (intercept)':'β'+subs[j],fmt(DATA.bridge.beta_true[j],5),fmt(z,6),scientific(mask[j]*(z*z+eps*eps)**(a/2-1))])));
    let message='Final run: '+bState.status+' after '+bState.iterations+' MM updates; final gradient norm '+scientific(bState.gradients.at(-1))+'. ';
    if(k<bState.iterations)message+='You are inspecting an earlier iterate; its optimality diagnostic is shown above. ';
    if(a===2)message+='At α = 2 the ridge starting estimate already minimizes the same objective, so no further updates are needed. ';
    if(lam===0)message+='At λ = 0 the starting estimate is already the ordinary least-squares solution. ';
    if(a===1)message+='This is ε-smoothed L1: small coefficients are not automatically exact zeros. ';
    message+='The objective is RSS/2 plus λ times the smoothed penalty. Training error and objective values do not by themselves select α or λ for prediction.';
    $('mm-b-status').textContent=message;
  }

  $('mm-c-dataset').addEventListener('change',()=>{$('mm-c-start').value=DATA.cauchy[$('mm-c-dataset').value].start;cReset();});
  ['mm-c-start','mm-c-kappa'].forEach(id=>$(id).addEventListener('input',cReset));
  $('mm-c-step').addEventListener('click',()=>{stopC();cAdvance(1);});$('mm-c-run').addEventListener('click',()=>{stopC();cAdvance(50);});
  $('mm-c-reset').addEventListener('click',cReset);
  $('mm-c-play').addEventListener('click',()=>{if(cTimer!==null){stopC();return;}stopB();$('mm-c-play').textContent='Pause';cTimer=setInterval(()=>cAdvance(1),600);});
  $('mm-c-download').addEventListener('click',()=>csvDownload('MATH224_Lecture9_Cauchy_'+cState.key+'.csv',[['observation','x'],...cState.x.map((x,i)=>[i+1,x])]));
  ['mm-p-alpha','mm-p-anchor','mm-p-eps'].forEach(id=>$(id).addEventListener('input',drawPenalty));
  $('mm-p-reset').addEventListener('click',()=>{$('mm-p-alpha').value=1.5;$('mm-p-anchor').value=1;$('mm-p-eps').value=.1;drawPenalty();});
  ['mm-b-alpha','mm-b-eps','mm-b-intercept'].forEach(id=>$(id).addEventListener('change',bCompute));$('mm-b-lam').addEventListener('input',bCompute);
  $('mm-b-k').addEventListener('input',()=>{stopB();drawB();});
  $('mm-b-first').addEventListener('click',()=>{stopB();$('mm-b-k').value=0;drawB();});
  $('mm-b-step').addEventListener('click',()=>{stopB();$('mm-b-k').value=Math.min(bState.iterations,Number($('mm-b-k').value)+1);drawB();});
  $('mm-b-last').addEventListener('click',()=>{stopB();$('mm-b-k').value=bState.iterations;drawB();});
  $('mm-b-play').addEventListener('click',()=>{if(bTimer!==null){stopB();return;}stopC();$('mm-b-k').value=0;drawB();if(!bState.iterations)return;$('mm-b-play').textContent='Pause';bTimer=setInterval(()=>{const k=Number($('mm-b-k').value)+1;$('mm-b-k').value=Math.min(bState.iterations,k);drawB();if(k>=bState.iterations)stopB();},400);});
  $('mm-b-reset').addEventListener('click',()=>{$('mm-b-alpha').value='1.5';$('mm-b-lam').value=10;$('mm-b-eps').value='0.001';$('mm-b-intercept').checked=true;bCompute();});
  $('mm-b-download-data').addEventListener('click',()=>csvDownload('MATH224_Lecture9_bridge_data.csv',[['intercept','x1','x2','x3','x4','y'],...X.map((row,i)=>[...row,y[i]])]));
  $('mm-b-download-path').addEventListener('click',()=>csvDownload('MATH224_Lecture9_bridge_MM_iterations.csv',[['iteration','objective','gradient_inf','beta1','beta2','beta3','beta4','beta5'],...bState.coefficients.map((b,k)=>[k,bState.objectives[k],bState.gradients[k],...b])]));
  let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{drawC();drawPenalty();drawB();},120);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopC();stopB();}});window.addEventListener('pagehide',()=>{stopC();stopB();});
  cReset();drawPenalty();bCompute();
  window.MATH224MM9={data:DATA,loglik,score,hessian,minorizingFunction,penalty,penaltyBound,solveSPD,bridgeValue,bridgeGradient,bridgeSolve,getCauchy:()=>cState,getBridge:()=>bState};
})();
