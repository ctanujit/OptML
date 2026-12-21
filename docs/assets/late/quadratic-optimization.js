(()=>{
'use strict';
const byId=id=>document.getElementById(id);
const fmt=(x,n=5)=>!Number.isFinite(x)?'—':(Math.abs(x)>=1e5 || (Math.abs(x)<1e-4 && x!==0)? x.toExponential(3):x.toFixed(n));
const norm=x=>Math.hypot(x[0],x[1]);
const dot=(x,y)=>x[0]*y[0]+x[1]*y[1];
const add=(x,y)=>[x[0]+y[0],x[1]+y[1]];
const sub=(x,y)=>[x[0]-y[0],x[1]-y[1]];
const mul=(a,x)=>[a*x[0],a*x[1]];
const mat=(A,x)=>[A[0][0]*x[0]+A[0][1]*x[1],A[1][0]*x[0]+A[1][1]*x[1]];
function solve(A,b){const det=A[0][0]*A[1][1]-A[0][1]*A[1][0];if(!(det>0))throw Error('Not SPD');return [(A[1][1]*b[0]-A[0][1]*b[1])/det,(-A[1][0]*b[0]+A[0][0]*b[1])/det];}
function eigen(A){const tr=A[0][0]+A[1][1],dx=A[0][0]-A[1][1], disc=Math.sqrt(dx*dx+4*A[0][1]*A[0][1]);return [(tr-disc)/2,(tr+disc)/2];}
const f=(A,b,x)=>0.5*dot(x,mat(A,x))-dot(b,x);
const grad=(A,b,x)=>sub(mat(A,x),b);
function mainPlot(canvas,bounds,xTitle,yTitle,equal=false){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
 const margin={left:80,right:22,top:25,bottom:57},pw=w-margin.left-margin.right,ph=h-margin.top-margin.bottom;
 if (equal) {
   const scale = Math.max((bounds.xmax - bounds.xmin) / pw, (bounds.ymax - bounds.ymin) / ph);
   const cx = (bounds.xmin + bounds.xmax) / 2, cy = (bounds.ymin + bounds.ymax) / 2;
   bounds = {xmin:cx - scale * pw / 2, xmax:cx + scale * pw / 2, ymin:cy - scale * ph / 2, ymax:cy + scale * ph / 2};
 }
 const X=x=>margin.left+(x-bounds.xmin)/(bounds.xmax-bounds.xmin)*pw;
 const Y=y=>h-margin.bottom-(y-bounds.ymin)/(bounds.ymax-bounds.ymin)*ph;
 ctx.fillStyle='#f8fafc';ctx.fillRect(margin.left,margin.top,pw,ph);
 ctx.lineWidth=1;ctx.font='14px Segoe UI, Arial';
 for(let i=0;i<=5;i++){let x=bounds.xmin+(bounds.xmax-bounds.xmin)*i/5,v=X(x);ctx.strokeStyle='#dce6f1';ctx.beginPath();ctx.moveTo(v,margin.top);ctx.lineTo(v,h-margin.bottom);ctx.stroke();ctx.fillStyle='#475569';ctx.textAlign='center';ctx.fillText(Math.abs(x)>1e4?x.toExponential(1):x.toFixed(2),v,h-margin.bottom+22)}
 for(let i=0;i<=4;i++){let y=bounds.ymin+(bounds.ymax-bounds.ymin)*i/4,v=Y(y);ctx.strokeStyle='#dce6f1';ctx.beginPath();ctx.moveTo(margin.left,v);ctx.lineTo(w-margin.right,v);ctx.stroke();ctx.fillStyle='#475569';ctx.textAlign='right';ctx.fillText(Math.abs(y)>1e4?y.toExponential(1):y.toFixed(2),margin.left-10,v+5)}
 ctx.strokeStyle='#64748b';ctx.strokeRect(margin.left,margin.top,pw,ph);
 ctx.fillStyle='#334155';ctx.textAlign='center';ctx.font='16px Segoe UI, Arial';ctx.fillText(xTitle,margin.left+pw/2,h-8);
 ctx.save();ctx.translate(24,margin.top+ph/2);ctx.rotate(-Math.PI/2);ctx.fillText(yTitle,0,0);ctx.restore();
 ctx.save();ctx.beginPath();ctx.rect(margin.left,margin.top,pw,ph);ctx.clip();
 return {ctx,X,Y,finish:()=>ctx.restore()};
}
function stroke(P,points,color='#1d4ed8',weight=2.4,dash=[]){const {ctx,X,Y}=P;ctx.save();ctx.beginPath();let drawing=false;for(const p of points){if(!Number.isFinite(p[0])||!Number.isFinite(p[1])){drawing=false;continue;}if(!drawing){ctx.moveTo(X(p[0]),Y(p[1]));drawing=true;}else ctx.lineTo(X(p[0]),Y(p[1]));}ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.setLineDash(dash);ctx.stroke();ctx.restore();}
function circle(P,x,y,color,r=5){if(!Number.isFinite(x)||!Number.isFinite(y))return;const{ctx,X,Y}=P;ctx.beginPath();ctx.arc(X(x),Y(y),r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=1.6;ctx.stroke();}
function star(P,x,y,color='#b91c1c'){const {ctx,X,Y}=P;ctx.save();ctx.translate(X(x),Y(y));ctx.beginPath();for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,r=j%2?6:12;if(j===0)ctx.moveTo(r*Math.cos(a),r*Math.sin(a));else ctx.lineTo(r*Math.cos(a),r*Math.sin(a));}ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.4;ctx.stroke();ctx.restore();}
function arrow(P,x1,y1,x2,y2,color='#d97706'){const{ctx,X,Y}=P;const sx=X(x1),sy=Y(y1),tx=X(x2),ty=Y(y2);const d=Math.hypot(tx-sx,ty-sy);if(!(d>2))return;const a=Math.atan2(ty-sy,tx-sx);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(tx,ty);ctx.stroke();ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx-10*Math.cos(a-.5),ty-10*Math.sin(a-.5));ctx.moveTo(tx,ty);ctx.lineTo(tx-10*Math.cos(a+.5),ty-10*Math.sin(a+.5));ctx.stroke();}
function numericValue(id){return Number(byId(id).value);}
function updateRows(id,rows){const tb=byId(id);tb.replaceChildren();const visible=rows.slice(-9);for(const row of visible){const tr=document.createElement('tr');for(const v of row){const td=document.createElement('td');td.textContent=v;tr.appendChild(td);}tb.appendChild(tr);}}

// ------------------- Quadratic study lab -------------------
const presets={
 handout:{A:[[4,1],[1,3]],b:[1,2],name:'Week 13 main example',init:[0,0],rate:.25},
 elongated:{A:[[10,9],[9,10]],b:[1,2],name:'Elongated contours',init:[-1,-1],rate:.08},
 round:{A:[[3,0],[0,3]],b:[1,2],name:'Round contours',init:[0,0],rate:.25}
};
let q={name:'handout',A:presets.handout.A,b:presets.handout.b,star:solve(presets.handout.A,presets.handout.b),points:[],steps:[]};
function makeRecord(A,b,star,x,alpha=null){return {x:[...x],gap:Math.max(0,f(A,b,x)-f(A,b,star)),gn:norm(grad(A,b,x)),alpha};}
function qpresetChange(){let p=presets[byId('q-preset').value];byId('q-x1').value=p.init[0];byId('q-x2').value=p.init[1];byId('q-alpha').value=p.rate;qreset();}
function qreset(){const name=byId('q-preset').value,p=presets[name],x=[numericValue('q-x1'),numericValue('q-x2')];if(x.some(v=>!Number.isFinite(v)||Math.abs(v)>10)){byId('q-status').textContent='Starting coordinates must be finite values from -10 to 10.';return;}q={name,A:p.A,b:p.b,star:solve(p.A,p.b),points:[makeRecord(p.A,p.b,solve(p.A,p.b),x)],steps:[]};qdraw();}
function qstep(silent=false){let last=q.points.at(-1),x=last.x,g=grad(q.A,q.b,x),ng=norm(g);if(ng<1e-9){if(!silent)byId('q-status').textContent='The gradient is approximately zero. The optimum has been reached.';return false;}if(q.points.length>=101)return false;
 const method=byId('q-method').value;let step=0,d;
 if(method==='fixed'){step=numericValue('q-alpha');if(!(step>0&&step<2)){byId('q-status').textContent='Choose a positive finite step below 2.';return false;}d=mul(-step,g);}
 else if(method==='exact'){step=dot(g,g)/dot(g,mat(q.A,g));d=mul(-step,g);}
 else{step=1;d=solve(q.A,mul(-1,g));}
 const next=add(x,d);if(next.some(v=>!Number.isFinite(v)||Math.abs(v)>1e7)){byId('q-status').textContent='Divergence: the iterate became too large. Reduce the fixed step.';return false;}
 last.alpha=step;q.points.push(makeRecord(q.A,q.b,q.star,next));q.steps.push(step);if(!silent)qdraw();return true;
}
function qcontour(){const A=q.A,opt=q.star,points=q.points.map(r=>r.x),x0=points[0];const bound=Math.max(1.2,Math.min(9,Math.max(...points.map(v=>norm(sub(v,opt))),norm(sub(x0,opt)))*1.35));const P=mainPlot(byId('q-contour'),{xmin:opt[0]-bound,xmax:opt[0]+bound,ymin:opt[1]-bound,ymax:opt[1]+bound},'First coordinate x₁','Second coordinate x₂',true);
 const alpha=.5*Math.atan2(2*A[0][1],A[0][0]-A[1][1]),hi=eigen(A)[1],lo=eigen(A)[0],u=[Math.cos(alpha),Math.sin(alpha)],v=[-Math.sin(alpha),Math.cos(alpha)];
 const base=Math.max(.06,Math.min(3,q.points[0].gap/.85||.15));
 for(let j=1;j<=7;j++){const L=base*(j/3)**2, rx=Math.sqrt(2*L/hi),ry=Math.sqrt(2*L/lo),arc=[];for(let t=0;t<=250;t++){const a=2*Math.PI*t/250;arc.push([opt[0]+rx*Math.cos(a)*u[0]+ry*Math.sin(a)*v[0],opt[1]+rx*Math.cos(a)*u[1]+ry*Math.sin(a)*v[1]]);}stroke(P,arc,j===3?'#8ab7ed':'#c7d9ee',j===3?2.1:1.2);}
 for(let i=1;i<points.length;i++)arrow(P,...points[i-1],...points[i],'#d97706');
 points.forEach((x,i)=>circle(P,x[0],x[1],i===points.length-1?'#1d4ed8':'#ed9d35',i===points.length-1?6.8:4.7));star(P,opt[0],opt[1]);P.finish();
}
function qhistory(){const rec=q.points,ymax=Math.max(.06,...rec.map(v=>v.gap))*1.14;const P=mainPlot(byId('q-history'),{xmin:0,xmax:Math.max(6,rec.length-1),ymin:0,ymax},'Iteration k','Objective gap');stroke(P,rec.map((r,i)=>[i,r.gap]),'#0f766e',3.1);rec.forEach((r,i)=>circle(P,i,r.gap,i===rec.length-1?'#b91c1c':'#0f766e',4.4));P.finish();}
function qslice(){const last=q.points.at(-1),x=last.x,A=q.A,b=q.b,g=grad(A,b,x),d=dot(g,mat(A,g)),gg=dot(g,g);const aopt=gg>1e-16?gg/d:0,max=Math.max(.6,1.6*aopt,1.12*numericValue('q-alpha'));let maxf=0;const values=[];for(let i=0;i<=180;i++){const alpha=i*max/180,y=f(A,b,sub(x,mul(alpha,g)))-f(A,b,q.star);values.push([alpha,y]);maxf=Math.max(maxf,y);}const P=mainPlot(byId('q-slice'),{xmin:0,xmax:max,ymin:0,ymax:Math.max(.12,maxf*1.05)},'Trial step α','Objective gap along −gradient');stroke(P,values,'#1d4ed8',3);if(gg>1e-16){let y=f(A,b,sub(x,mul(aopt,g)))-f(A,b,q.star);circle(P,aopt,y,'#d97706',7);}
 const fixed=numericValue('q-alpha');if(fixed>0&&fixed<=max){const yf=f(A,b,sub(x,mul(fixed,g)))-f(A,b,q.star);circle(P,fixed,yf,'#b91c1c',5.5);}P.finish();}
function qdraw(){const last=q.points.at(-1),A=q.A,b=q.b,ev=eigen(A),xp=q.star,method=byId('q-method').value;byId('q-current').textContent=`(${fmt(last.x[0],4)}, ${fmt(last.x[1],4)})`;byId('q-gap').textContent=fmt(last.gap,7);byId('q-grad').textContent=fmt(last.gn,7);byId('q-count').textContent=q.points.length-1;byId('q-alpha').disabled=method!=='fixed';byId('q-model').textContent=`A = [[${A[0][0]}, ${A[0][1]}], [${A[1][0]}, ${A[1][1]}]], b = (${b[0]}, ${b[1]}), x* = (${fmt(xp[0],5)}, ${fmt(xp[1],5)}). Eigenvalues: ${fmt(ev[0],3)}, ${fmt(ev[1],3)}. Stable fixed-step interval: 0 < α < ${fmt(2/ev[1],4)}.`;
 qcontour();qhistory();qslice();const status=q.points.length===1?'Initial point plotted.':last.gn<1e-8?'Gradient approximately zero: optimal point reached.':method==='newton'?'With a full Newton step, a quadratic reaches the exact optimizer (up to rounding).':method==='exact'?'Exact line search chooses the best distance along the current negative-gradient direction.':'Fixed-step GD: compare α with the stable interval shown above.';
 byId('q-status').textContent=status+(method==='fixed'&&numericValue('q-alpha')>=2/ev[1]?' WARNING: the chosen fixed step lies outside the convergence range.':'');
 updateRows('q-rows',q.points.map((r,i)=>[i,fmt(r.x[0],6),fmt(r.x[1],6),fmt(r.gap,7),fmt(r.gn,7),r.alpha===null?'—':fmt(r.alpha,5)]));}
byId('q-preset').addEventListener('change',qpresetChange);
byId('q-method').addEventListener('change',qreset);
['q-alpha','q-x1','q-x2'].forEach(id=>byId(id).addEventListener('change',qreset));
byId('q-reset').addEventListener('click',qreset);
byId('q-step').addEventListener('click',()=>qstep());
byId('q-run').addEventListener('click',()=>{for(let i=0;i<15;i++){if(!qstep(true))break;}qdraw();});
qreset();

// ------------------- Week 14 regression lab -------------------
const rx=[3.2,1.9,2.4,3.7,3.3,.5,2.4,1.3,1.4,1.9];
const ry=[2.6,2,2.2,2.8,2.6,1.2,2.3,1.6,1.6,1.8];
const n=rx.length;
const rA=[[rx.reduce((s,v)=>s+v*v,0)/n,rx.reduce((s,v)=>s+v,0)/n],[rx.reduce((s,v)=>s+v,0)/n,1]];
const rb=[rx.reduce((s,v,i)=>s+v*ry[i],0)/n,ry.reduce((s,v)=>s+v,0)/n];
const rStar=solve(rA,rb);
const rloss=w=>rx.reduce((s,x,i)=>s+Math.pow(ry[i]-w[0]*x-w[1],2),0)/(2*n);
let r={points:[]};
function rrecord(w,alpha=null){return{x:[...w],gap:rloss(w)-rloss(rStar),gn:norm(grad(rA,rb,w)),loss:rloss(w),alpha};}
function rreset(){let w=[numericValue('r-slope'),numericValue('r-intercept')];if(w.some(z=>!Number.isFinite(z)||Math.abs(z)>10)){byId('r-status').textContent='Use finite starting coefficients between -10 and 10.';return;}r={points:[rrecord(w)]};rdraw();}
function rstep(silent=false){let last=r.points.at(-1),w=last.x,g=grad(rA,rb,w);if(norm(g)<1e-9){if(!silent)byId('r-status').textContent='The least-squares optimum has been reached.';return false;}if(r.points.length>=201)return false;
 const method=byId('r-method').value;let alpha,d;if(method==='fixed'){alpha=numericValue('r-alpha');if(!(alpha>0&&alpha<2)){byId('r-status').textContent='Choose a positive finite step below 2.';return false;}d=mul(-alpha,g);}else if(method==='exact'){alpha=dot(g,g)/dot(g,mat(rA,g));d=mul(-alpha,g);}else{alpha=1;d=solve(rA,mul(-1,g));}
 let next=add(w,d);if(next.some(z=>!Number.isFinite(z)||Math.abs(z)>1e8)){byId('r-status').textContent='Divergence: reduce the fixed step size.';return false;}last.alpha=alpha;r.points.push(rrecord(next));if(!silent)rdraw();return true;}
function rfit(){const last=r.points.at(-1),w=last.x,xmin=0,xmax=4,ymin=Math.min(0,...ry.map((y)=>y),w[1],w[0]*4+w[1])-0.25,ymax=Math.max(3.2,...ry,w[1],w[0]*4+w[1])+0.3;
 const P=mainPlot(byId('r-fit'),{xmin,xmax,ymin:Math.max(-8,ymin),ymax:Math.min(9,ymax)},'Predictor x','Response y');
 stroke(P,[[.15,rStar[0]*.15+rStar[1]],[3.85,rStar[0]*3.85+rStar[1]]],'#64748b',2,[7,6]);
 stroke(P,[[.15,w[0]*.15+w[1]],[3.85,w[0]*3.85+w[1]]],'#1d4ed8',3.3);
 rx.forEach((x,i)=>circle(P,x,ry[i],'#c2410c',5));P.finish();}
function rhistory(){const rec=r.points,min=Math.min(...rec.map(v=>v.loss)),max=Math.max(...rec.map(v=>v.loss)),span=Math.max(.12,max-min);const P=mainPlot(byId('r-history'),{xmin:0,xmax:Math.max(6,rec.length-1),ymin:Math.max(0,min-.08*span),ymax:max+.18*span},'Iteration k','Least-squares loss');stroke(P,rec.map((v,i)=>[i,v.loss]),'#0f766e',3.2);rec.forEach((v,i)=>circle(P,i,v.loss,i===rec.length-1?'#b91c1c':'#0f766e',4.1));P.finish();}
function rdraw(){const last=r.points.at(-1),method=byId('r-method').value,ev=eigen(rA);byId('r-alpha').disabled=method!=='fixed';byId('r-b1').textContent=fmt(last.x[0],6);byId('r-b0').textContent=fmt(last.x[1],6);byId('r-loss').textContent=fmt(last.loss,7);byId('r-count').textContent=r.points.length-1;
 byId('r-model').textContent=`Reference least-squares coefficients (slope, intercept) = (${fmt(rStar[0],5)}, ${fmt(rStar[1],5)}). For fixed-step GD on the mean objective: 0 < α < ${fmt(2/ev[1],4)}.`;
 rfit();rhistory();byId('r-status').textContent= r.points.length===1?'Start at your chosen coefficients and advance.':last.gn<1e-8?'The gradient is approximately zero: coefficients match the least-squares solution.':method==='newton'?'A single full Newton step reaches the least-squares coefficients.':`Current coefficient error ||w−w*|| = ${fmt(norm(sub(last.x,rStar)),7)}.`;
 if(method==='fixed'&&numericValue('r-alpha')>=2/ev[1])byId('r-status').textContent+=' WARNING: fixed step is outside the stable range.';
 updateRows('r-rows',r.points.map((v,i)=>[i,fmt(v.x[0],5),fmt(v.x[1],5),fmt(v.loss,7),fmt(v.gn,7),v.alpha===null?'—':fmt(v.alpha,5)]));}
['r-alpha','r-slope','r-intercept','r-method'].forEach(id=>byId(id).addEventListener('change',rreset));
byId('r-reset').addEventListener('click',rreset);byId('r-step').addEventListener('click',()=>rstep());byId('r-run').addEventListener('click',()=>{for(let i=0;i<30;i++){if(!rstep(true))break;}rdraw();});rreset();

})();
