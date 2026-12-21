(() => {
"use strict";
const $ = id => document.getElementById(id);
const fmt = (x, d=4) => Number.isFinite(x) ? (Math.abs(x) < 1e-10 ? "0" : (Math.abs(x)>1e5 || Math.abs(x)<1e-4 ? x.toExponential(2) : x.toFixed(d))) : "not finite";
const colours = ["#205d9a", "#b84d24", "#6d45a3", "#087f75", "#a64676"];
const dot = (x,y) => x[0]*y[0]+x[1]*y[1];
const mul = (A,x) => [A[0][0]*x[0]+A[0][1]*x[1], A[1][0]*x[0]+A[1][1]*x[1]];
const add = (x,y,t=1) => [x[0]+t*y[0],x[1]+t*y[1]];
const norm = x => Math.hypot(...x);
const solve2 = (A,b) => {const det=A[0][0]*A[1][1]-A[0][1]*A[1][0]; return [(A[1][1]*b[0]-A[0][1]*b[1])/det, (A[0][0]*b[1]-A[1][0]*b[0])/det];};
const qCases = {standard:{A:[[4,1],[1,3]],b:[1,2]},elongated:{A:[[10,9],[9,10]],b:[1,2]},round:{A:[[3,0],[0,3]],b:[1,2]}};
const qValue = (x,A,b) => .5*dot(x,mul(A,x))-dot(b,x);
const eigen = A => {let tr=A[0][0]+A[1][1],v=Math.hypot(A[0][0]-A[1][1],2*A[0][1]);return [(tr-v)/2,(tr+v)/2];};
const plotHeights = new WeakMap();
function makePlot(id,xlo,xhi,ylo,yhi,xlabel="x",ylabel="f(x)",equal=false) {
  const canvas=$(id), width=Math.max(240,canvas.clientWidth || 520), height=plotHeights.get(canvas) || Number(canvas.getAttribute("height")) || 320;
  plotHeights.set(canvas,height);
  const dpr=Math.min(window.devicePixelRatio || 1,2);
  canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
  canvas.style.height=height+"px"; const ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);
  const m={l:55,r:18,t:24,b:42},pw=width-m.l-m.r,ph=height-m.t-m.b;
  if(equal) {
    const cx=(xlo+xhi)/2,cy=(ylo+yhi)/2,scale=Math.max((xhi-xlo)/pw,(yhi-ylo)/ph);
    xlo=cx-pw*scale/2;xhi=cx+pw*scale/2;ylo=cy-ph*scale/2;yhi=cy+ph*scale/2;
  }
  const X=x=>m.l+(x-xlo)/(xhi-xlo)*pw,Y=y=>height-m.b-(y-ylo)/(yhi-ylo)*ph;
  ctx.clearRect(0,0,width,height);ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);ctx.font="11px DejaVu Sans, Arial, sans-serif";
  for(let i=0;i<=4;i++){const x=xlo+(xhi-xlo)*i/4,y=ylo+(yhi-ylo)*i/4;ctx.strokeStyle="#e6ebf2";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(X(x),m.t);ctx.lineTo(X(x),height-m.b);ctx.moveTo(m.l,Y(y));ctx.lineTo(width-m.r,Y(y));ctx.stroke();ctx.fillStyle="#455469";ctx.textAlign="center";ctx.fillText(fmt(x,2),X(x),height-m.b+18);ctx.textAlign="right";ctx.fillText(fmt(y,2),m.l-7,Y(y)+4);}
  ctx.strokeStyle="#788698";ctx.strokeRect(m.l,m.t,pw,ph);
  ctx.fillStyle="#29394e";ctx.textAlign="center";ctx.font="12px DejaVu Sans, Arial, sans-serif";ctx.fillText(xlabel,m.l+pw/2,height-5);ctx.textAlign="left";ctx.fillText(ylabel,m.l,m.t-8);
  const clip=fn=>{ctx.save();ctx.beginPath();ctx.rect(m.l,m.t,pw,ph);ctx.clip();fn();ctx.restore();};
  function line(points,colour="#205d9a",dash=[],lineWidth=2) {
    clip(()=>{ctx.strokeStyle=colour;ctx.lineWidth=lineWidth;ctx.setLineDash(dash);ctx.beginPath();let begun=false;for(const p of points){if(!p.every(Number.isFinite)){begun=false;continue;}if(!begun){ctx.moveTo(X(p[0]),Y(p[1]));begun=true;}else ctx.lineTo(X(p[0]),Y(p[1]));}ctx.stroke();});
  }
  function point(x,y,colour="#205d9a",r=4,shape="circle") {
    if(!Number.isFinite(x+y)) return;
    clip(()=>{ctx.strokeStyle=colour;ctx.fillStyle=colour;ctx.lineWidth=2;ctx.beginPath();const xx=X(x),yy=Y(y);if(shape==="cross"){ctx.moveTo(xx-r,yy-r);ctx.lineTo(xx+r,yy+r);ctx.moveTo(xx-r,yy+r);ctx.lineTo(xx+r,yy-r);ctx.stroke();}else if(shape==="star"){for(let i=0;i<10;i++){const angle=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.42:r;const px=xx+rr*Math.cos(angle),py=yy+rr*Math.sin(angle);i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.fill();}else{ctx.arc(xx,yy,r,0,2*Math.PI);ctx.fill();}});
  }
  function shade(left,right,colour="rgba(19,130,76,.10)"){clip(()=>{ctx.fillStyle=colour;ctx.fillRect(X(left),m.t,X(right)-X(left),ph);});}
  return {ctx,X,Y,xlo,xhi,ylo,yhi,line,point,shade,inside:p=>p[0]>=xlo&&p[0]<=xhi&&p[1]>=ylo&&p[1]<=yhi};
}
const sample=(fn,a,b,n=240)=>Array.from({length:n+1},(_,i)=>{const x=a+(b-a)*i/n;return [x,fn(x)];});
function metric(label,value) {return '<div class="metric"><span class="small">'+label+'</span><strong style="display:block">'+value+'</strong></div>';}
let qState;
function qReset() {
  const selected=qCases[$("l9-q-case").value];
  let x0=[Number($("l9-q-x").value),Number($("l9-q-y").value)].map(x=>Number.isFinite(x)?Math.max(-3,Math.min(3,x)):0);
  ["l9-q-x","l9-q-y"].forEach((id,i)=>{if(Math.abs(Number($(id).value))>3)$(id).value=x0[i];});
  qState={A:selected.A,b:selected.b,method:$("l9-q-method").value,alpha:Number($("l9-q-alpha").value),path:[x0],steps:[],status:"Ready. Choose one update or run 12 updates."};
  $("l9-q-alpha-val").textContent=fmt(qState.alpha,2);
  $("l9-q-alpha").disabled=qState.method!=="fixed";
  qRender();
}
function qAdvance(count=1) {
  const s=qState;
  for(let j=0;j<count;j++){
    const x=s.path[s.path.length-1],g=add(mul(s.A,x),s.b,-1);
    if(norm(g)<=1e-9){s.status="Gradient tolerance reached.";break;}
    if(s.steps.length>=200){s.status="200-update display limit reached; this is not a convergence certificate.";break;}
    let step=s.alpha,p=g.map(v=>-v);
    if(s.method==="exact"){const denom=dot(g,mul(s.A,g));if(!(denom>0)){s.status="Stopped: nonpositive curvature denominator.";break;}step=dot(g,g)/denom;}
    if(s.method==="newton"){p=solve2(s.A,p);step=1;}
    const next=add(x,p,step);
    if(!next.every(Number.isFinite)||norm(next)>1e6){s.status="Stopped by divergence safeguard (iterate too large).";break;}
    s.path.push(next);s.steps.push(step);
    const nextg=add(mul(s.A,next),s.b,-1);
    s.status=norm(nextg)<=1e-9?"Gradient tolerance reached.":"Updates completed; the stopping tolerance has not yet been reached.";
  }
  qRender();
}
function qRender() {
  const s=qState,A=s.A,b=s.b,opt=solve2(A,b),start=s.path[0],last=s.path[s.path.length-1],ev=eigen(A),limit=2/ev[1];
  const pad=0.6,xmin=Math.min(start[0],opt[0])-pad,xmax=Math.max(start[0],opt[0])+pad,ymin=Math.min(start[1],opt[1])-pad,ymax=Math.max(start[1],opt[1])+pad;
  const p=makePlot("l9-q-plot",xmin,xmax,ymin,ymax,"x₁","x₂",true),l11=Math.sqrt(A[0][0]),l21=A[1][0]/l11,l22=Math.sqrt(A[1][1]-l21*l21);
  for(const level of [.01,.025,.06,.15,.35,.75,1.5,3,6,12,24,48,96]) {
    const r=Math.sqrt(2*level),pts=[];
    for(let j=0;j<=200;j++){const t=2*Math.PI*j/200,z2=r*Math.sin(t)/l22,z1=(r*Math.cos(t)-l21*z2)/l11;pts.push([opt[0]+z1,opt[1]+z2]);}
    p.line(pts,"#cbd5e2",[],1);
  }
  p.line(s.path,"#205d9a",[],2.2);s.path.forEach((v,i)=>p.point(v[0],v[1],"#205d9a",i===0?5:3));p.point(...opt,"#087f52",9,"star");
  $("l9-q-metrics").innerHTML=metric("Exact minimizer","("+fmt(opt[0])+", "+fmt(opt[1])+")")+metric("Gradient norm",fmt(norm(add(mul(A,last),b,-1))))+metric("Stable fixed steps","0 &lt; α &lt; "+fmt(limit))+metric("Condition number",fmt(ev[1]/ev[0],2));
  let notice=s.status;
  if(s.method==="fixed"&&s.alpha>=limit) notice+=" The chosen fixed step is outside the all-starts convergence interval.";
  if(s.path.some(v=>!p.inside(v))) notice+=" Some iterates leave this fixed plotting window; inspect the table.";
  $("l9-q-status").textContent=notice;
  const begin=Math.max(0,s.path.length-10);
  $("l9-q-table").innerHTML=s.path.slice(begin).map((x,j)=>{const k=begin+j;return "<tr><td>"+k+"</td><td>"+fmt(x[0])+"</td><td>"+fmt(x[1])+"</td><td>"+fmt(qValue(x,A,b))+"</td><td>"+(k?fmt(s.steps[k-1]):"—")+"</td></tr>";}).join("");
}
function curvatureRender() {
  const a=Number($("l9-curv-a").value),b=Number($("l9-curv-b").value),grad=t=>t*t*t+t;
  $("l9-curv-av").textContent=fmt(a,2);$("l9-curv-bv").textContent=fmt(b,2);
  const p=makePlot("l9-curv-plot",-1.7,1.7,-6.8,6.8,"t","q′(t)");
  p.line(sample(grad,-1.7,1.7),"#205d9a");
  p.point(a,grad(a),"#b84d24",5);p.point(b,grad(b),"#087f75",5);
  if(Math.abs(b-a)<1e-12) {
    $("l9-curv-result").innerHTML="<strong>The two points coincide.</strong><p>The difference quotient is 0/0 and cannot be computed from two identical evaluations. Move one point. The derivative limit, if available analytically, is q″(a) = "+fmt(3*a*a+1)+".</p>";
  } else {
    const B=(grad(b)-grad(a))/(b-a);
    p.line(sample(t=>grad(a)+B*(t-a),-1.7,1.7),"#b84d24",[7,4]);
    $("l9-curv-result").innerHTML="<strong>Secant curvature estimate</strong><p>B = [q′(b) − q′(a)] / (b − a) = "+fmt(B)+".</p><p>Exact curvature at b: q″(b) = "+fmt(3*b*b+1)+".</p><p>The secant summarizes curvature over an interval. It need not equal curvature at either endpoint. Here B = a² + ab + b² + 1, which is positive.</p>";
  }
}
function boundResult(c) {
  const x=Math.min(2,c),lambda=Math.max(0,2*(2-c));
  return {c,x,lambda,stationarity:2*(x-2)+lambda,violation:Math.max(x-c,0),complementarity:lambda*(x-c),active:Math.abs(x-c)<1e-10};
}
function boundRender() {
  const r=boundResult(Number($("l9-bound").value));
  $("l9-bound-val").textContent=fmt(r.c,1);
  const p=makePlot("l9-kkt-plot",-1,4,-.6,9.5,"x","f(x)");
  p.shade(-1,r.c);p.line(sample(x=>(x-2)**2,-1,4),"#205d9a");p.line([[r.c,-.6],[r.c,9.5]],"#788698",[6,4],1.5);
  p.point(r.x,(r.x-2)**2,"#087f52",6);p.point(2,0,"#b84d24",4,"cross");
  $("l9-kkt-result").innerHTML="<strong>"+(r.active?"Active constraint":"Inactive constraint")+"</strong><p>Constrained optimum: x* = "+fmt(r.x,2)+".<br>Multiplier: λ* = "+fmt(r.lambda,2)+".</p><p>Stationarity residual: "+fmt(r.stationarity)+".<br>Primal violation max(x*−c, 0): "+fmt(r.violation)+".<br>Complementarity residual λ*(x*−c): "+fmt(r.complementarity)+".</p><p>"+(Math.abs(r.c-2)<1e-9?"At c = 2 the bound is active, even though its multiplier is zero.":r.active?"The bound prevents movement toward the unconstrained minimum at 2.":"The unconstrained minimum is feasible; the bound does not restrict it.")+"</p>";
}
const f=x=>x**4/4-x*x/2+.15*x,g=x=>x**3-x+.15,h=x=>3*x*x-1;
const stationary=(()=>{const a=Math.acos(-.15*3*Math.sqrt(3)/2)/3;return [0,1,2].map(k=>2/Math.sqrt(3)*Math.cos(a-2*Math.PI*k/3)).sort((x,y)=>x-y);})();
function ncSolve(start) {
  let x=start,path=[x],steps=[],status="Maximum iterations reached";
  for(let k=0;k<1000;k++){
    const grad=g(x);
    if(Math.abs(grad)<=1e-8){status="Gradient tolerance reached";break;}
    let step=.25,accepted=false,trial=x;
    for(let j=0;j<60;j++){trial=x-step*grad;if(Number.isFinite(trial)&&f(trial)<=f(x)-1e-4*step*grad*grad){accepted=true;break;}step*=.5;}
    if(!accepted){status="Line search failed";break;}
    x=trial;path.push(x);steps.push(step);
  }
  if(Math.abs(g(x))<=1e-8) status="Gradient tolerance reached";
  const classification=Math.abs(g(x))>1e-6?"Not yet stationary":h(x)>1e-7?"Strict local minimum":h(x)<-1e-7?"Strict local maximum":"Inconclusive second derivative";
  return {start,x,objective:f(x),path,steps,status,classification};
}
let ncRuns=[];
function ncRender() {
  const p=makePlot("l9-nc-plot",-1.85,1.85,-.55,1.65,"x","f(x)");
  p.line(sample(f,-1.85,1.85,400),"#263c55",[],2);
  ncRuns.forEach((run,i)=>{const pts=run.path.map(x=>[x,f(x)]),col=colours[i%colours.length];p.line(pts,col,[],1.4);pts.forEach((point,j)=>{if(j<30||j===pts.length-1)p.point(...point,col,j===0?5:2.8);});});
  stationary.forEach(x=>p.point(x,f(x),"#222",5,"cross"));
  $("l9-nc-table").innerHTML=ncRuns.map(run=>"<tr><td>"+fmt(run.start,3)+"</td><td>"+fmt(run.x,6)+"</td><td>"+fmt(run.objective,6)+"</td><td>"+run.steps.length+"</td><td>"+run.classification+"</td><td>"+run.status+"</td></tr>").join("");
  const minima=ncRuns.filter(run=>run.classification==="Strict local minimum");
  if(minima.length){const best=minima.reduce((a,b)=>a.objective<b.objective?a:b);$("l9-nc-status").textContent="Best local-minimum candidate in these runs: x = "+fmt(best.x,6)+", f(x) = "+fmt(best.objective,6)+". Multistart alone does not certify global optimality.";}
  else $("l9-nc-status").textContent="No local minimum was identified in this run. At the exact middle stationary point, the gradient is zero but the curvature is negative: GD stops at a local maximum.";
}
function ncRun(multi=false,maximum=false) {
  const start=maximum?stationary[1]:Number($("l9-nc-start").value);
  ncRuns=(multi?[-1.5,-.5,0,.5,1.5]:[start]).map(ncSolve);ncRender();
}
["l9-q-case","l9-q-method","l9-q-alpha","l9-q-x","l9-q-y"].forEach(id=>$(id).addEventListener("input",()=>{if(id==="l9-q-case"){const el=$("l9-q-case").value==="elongated";$("l9-q-x").value=el?-1:0;$("l9-q-y").value=el?-1:0;}qReset();}));
$("l9-q-step").addEventListener("click",()=>qAdvance(1));$("l9-q-run").addEventListener("click",()=>qAdvance(12));$("l9-q-reset").addEventListener("click",qReset);
["l9-curv-a","l9-curv-b"].forEach(id=>$(id).addEventListener("input",curvatureRender));
$("l9-bound").addEventListener("input",boundRender);$("l9-bound-reset").addEventListener("click",()=>{$("l9-bound").value=1;boundRender();});
$("l9-nc-start").addEventListener("input",()=>{$("l9-nc-start-val").textContent=fmt(Number($("l9-nc-start").value),2);ncRun();});
$("l9-nc-run").addEventListener("click",()=>ncRun());$("l9-nc-multi").addEventListener("click",()=>ncRun(true));$("l9-nc-maximum").addEventListener("click",()=>ncRun(false,true));
window.addEventListener("resize",()=>{qRender();curvatureRender();boundRender();ncRender();});
window.lecture9QA={ncSolve,boundResult,stationary,qValue,eigen,solve2,getQuadraticState:()=>qState,qReset,qAdvance};
qReset();curvatureRender();boundRender();ncRun();
})();
