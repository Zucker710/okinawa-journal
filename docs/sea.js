// Ink-dot sea. Every mark is a WebGL point.
// One canvas moves into whichever block is on screen (home cover, shisa stage or a page heading),
// so it scrolls with the page and costs nothing when none of them is visible.
let W=0,H=0,DPR=1,gl,canvas;
const TAU=Math.PI*2, clamp=(v,a,b)=>v<a?a:v>b?b:v;
function rng(s){return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const R=rng(20261215);

/* ---- drawings: grey level = how many dots land there ---- */
function board(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{willReadFrequently:true});g.fillStyle="#fff";g.fillRect(0,0,w,h);return g}
const grey=d=>{const v=Math.round(255*(1-d));return`rgb(${v},${v},${v})`};
/* jittered grid, dots in proportion to darkness */
function sample(g,count){
  const {width:w,height:h}=g.canvas, data=g.getImageData(0,0,w,h).data, step=3, cells=[];let sum=0;
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){const d=Math.pow(1-data[(y*w+x)*4]/255,1.5);if(d>.02){cells.push([x,y,d]);sum+=d}}
  const out=[];
  for(const [x,y,d] of cells){let n=d*count/sum;let m=n|0;if(R()<n-m)m++;while(m--)out.push({x:x+R()*step,y:y+R()*step,d})}
  return out;
}
/* whale shark built as a 3D body: s runs snout(0) to tail(1), y is sideways, z is up.
   Pattern and shading decide how many dots land on each patch of skin. */
const PROFILE=[[0,.070,.022],[.015,.092,.036],[.05,.108,.054],[.12,.118,.076],[.22,.114,.094],[.34,.100,.100],[.48,.076,.086],[.62,.050,.062],[.76,.029,.040],[.9,.015,.022],[1,.010,.017]];
function girth(s){
  let i=1;while(i<PROFILE.length-1&&PROFILE[i][0]<s)i++;
  const a=PROFILE[i-1],b=PROFILE[i],f=clamp((s-a[0])/(b[0]-a[0]),0,1);
  return[a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
}
function skin(s,a){
  const [w,h]=girth(s), flat=.62+.38*clamp(s/.3,0,1), c=Math.cos(a), q=Math.sin(a);
  return[s-.5, w*Math.sign(c)*Math.pow(Math.abs(c),flat), h*Math.sign(q)*Math.pow(Math.abs(q),flat)*(q<0?.78:1)];
}
function normal(f,u,v){
  const e=.004,a=f(u-e,v),b=f(u+e,v),c=f(u,v-e),d=f(u,v+e);
  const x=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],y=[d[0]-c[0],d[1]-c[1],d[2]-c[2]];
  const n=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],l=Math.hypot(...n)||1;
  return n.map(k=>k/l);
}
const near=(v,at,width)=>Math.abs(v-at)<width;
const hash=(a,b)=>{const k=Math.sin(a*127.1+b*311.7)*43758.5453;return k-Math.floor(k)};
function bodyTone(s,a){
  const q=Math.sin(a), side=Math.cos(a)<0?-1:1;
  const [w,h]=girth(s), arc=Math.asin(clamp(q,-1,1))*(w+h)*.62;           /* distance up the flank */
  let d=q>.05?.8:q>-.28?.8-(.05-q)/.33*.68:.1;                           /* dark back, pale belly */
  if(q>-.18){
    if(s<.15){                                                           /* fine freckles on the head */
      const gx=.024,gy=.022,i=Math.round(s/gx),j=Math.round(arc/gy+(i%2)*.5);
      if(Math.hypot(s-i*gx,arc-(j-(i%2)*.5)*gy)<.0075)d=0;
    }else{                                                               /* checkerboard: bars and spot rows */
      const gx=.058,i=Math.round(s/gx), local=s-i*gx;
      const gy=.036,off=(i%2)*.5,j=Math.round(arc/gy+off), jx=(hash(i,j+side)-.5)*.008;
      if(Math.hypot(local-jx,(arc-(j-off)*gy)*1.05)<.0135*(1-s*.42))d=0;
      if(near(Math.abs(local),gx/2,.0045)&&s<.82)d*=.16;
    }
  }
  for(const r of [1.571,1.02,.52]){                                      /* three keels along each side */
    const gap=Math.abs(Math.asin(clamp(q,-1,1))-r);
    if(s>.16&&s<.74){if(gap<.03)d=Math.max(d,.9);else if(gap<.1)d*=.3}
  }
  for(let k=0;k<5;k++)if(near(s,.165+k*.019+q*.012,.0034)&&q>-.5&&q<.5)d=1;   /* gill slits */
  if(s<.07&&near(q,-.1-s*1.6,.07))d=1;                                   /* wide mouth */
  const eye=Math.hypot((s-.058)*1.1,(q-.16)*.07);
  if(eye<.015)d=eye<.0085?1:.02;
  return d;
}
function whaleShark(){
  const out=[];
  const add=(s,pos,n,tone,part)=>out.push({x:pos[0],y:pos[1],z:pos[2],nx:n[0],ny:n[1],nz:n[2],s,d:tone,part});
  /* body: candidates are even over the skin, then kept according to tone */
  let kept=0;
  while(kept<12500){
    const s=R(),a=R()*TAU,[w,h]=girth(s);
    if(R()>(w+h)/.222)continue;
    const d=bodyTone(s,a);
    if(R()>(d?.05+Math.pow(d,1.35)*.95:0))continue;
    let n=normal(skin,clamp(s,.005,.995),a);
    const pos=skin(s,a);
    if(n[1]*pos[1]+n[2]*pos[2]<0)n=n.map(k=>-k);
    add(s,pos,n,d,0);kept++;
  }
  /* blunt front of the head */
  for(let i=0;i<500;i++){
    const r=Math.sqrt(R()),a=R()*TAU,[w,h]=girth(0),y=Math.cos(a)*w*r,z=Math.sin(a)*h*r*(Math.sin(a)<0?.78:1);
    const lip=near(z,-.003,.0035), tone=lip?1:z>0?.7:.14;
    if(R()<.15+tone*.85)add(0,[-.5-.012*(1-r*r),y,z],[-1,0,0],tone,0);
  }
  /* fins: a leading and a trailing curve from root to tip */
  const bez=(a,b,c,u)=>a.map((_,i)=>a[i]*(1-u)*(1-u)+2*b[i]*u*(1-u)+c[i]*u*u);
  const fin=(lead,trail,count,part)=>{
    const f=(u,v)=>{const a=bez(...lead,u),b=bez(...trail,u);return a.map((k,i)=>k+(b[i]-k)*v)};
    let m=0;
    while(m<count){
      const u=R(),v=R();
      if(R()>1-u*.72)continue;                                           /* narrower toward the tip */
      let d=v<.09?1:v>.93?.78:.8-v*.34-u*.12;
      const i=Math.round(u*9),j=Math.round(v*5+(i%2)*.5);
      if(Math.hypot((u*9-i)*.6,v*5-(j-(i%2)*.5))<.3&&v>.12&&v<.88)d=0;
      if(R()>(d?.1+d*.9:0))continue;
      const pos=f(u,v);
      add(clamp(pos[0]+.5,0,1.25),pos,normal(f,clamp(u,.01,.97),v),d,part);m++;
    }
  };
  for(const k of [-1,1]){
    fin([[-.285,k*.095,-.045],[-.22,k*.24,-.085],[-.045,k*.315,-.125]],[[-.14,k*.085,-.05],[-.12,k*.17,-.085],[-.045,k*.315,-.125]],1500,k);
    fin([[.09,k*.038,-.04],[.12,k*.07,-.07],[.175,k*.085,-.085]],[[.155,k*.027,-.035],[.15,k*.045,-.055],[.175,k*.085,-.085]],150,0);
  }
  fin([[-.09,0,.093],[-.01,0,.185],[.085,0,.222]],[[.075,0,.06],[.045,0,.11],[.085,0,.222]],1300,0);
  fin([[.235,0,.04],[.28,0,.082],[.322,0,.09]],[[.3,0,.028],[.29,0,.05],[.322,0,.09]],200,0);
  fin([[.255,0,-.026],[.29,0,-.056],[.325,0,-.064]],[[.31,0,-.018],[.3,0,-.034],[.325,0,-.064]],120,0);
  fin([[.45,0,.012],[.55,0,.13],[.68,0,.235]],[[.525,0,.004],[.57,0,.085],[.68,0,.235]],1200,0);
  fin([[.45,0,-.012],[.53,0,-.07],[.6,0,-.13]],[[.525,0,.004],[.545,0,-.05],[.6,0,-.13]],600,0);
  for(const p of out){p.j=R()*TAU;p.sz=.7+R()*.75}
  return out;
}
/* turtle seen from above, head to the left; parts are separate so flippers can stroke */
function turtle(){
  const part=(paint,n,pivot,swing,phase)=>{const g=board(600,520);paint(g);return sample(g,n).map(p=>({...p,pivot,swing,phase}))};
  const flipper=(d,scales)=>g=>{const p=new Path2D(d);g.fillStyle=grey(.55);g.fill(p);g.save();g.clip(p);g.strokeStyle="#fff";g.lineWidth=3.5;
    for(const [x,y] of scales){g.beginPath();g.arc(x,y,15,0,TAU);g.stroke()}g.restore();g.strokeStyle=grey(1);g.lineWidth=3;g.stroke(p)};
  const row=(x,y,dx,dy)=>Array.from({length:12},(_,i)=>[x+dx*i+(i%2)*11,y+dy*i+(i%3)*9]);
  const shell=g=>{
    const p=new Path2D();p.ellipse(325,260,150,118,0,0,TAU);
    const s=g.createRadialGradient(295,225,10,325,260,160);s.addColorStop(0,grey(.35));s.addColorStop(.7,grey(.7));s.addColorStop(1,grey(1));g.fillStyle=s;g.fill(p);
    g.save();g.clip(p);
    const plate=(cx,cy,r)=>{const q=new Path2D();for(let i=0;i<6;i++){const a=i*TAU/6;q[i?"lineTo":"moveTo"](cx+Math.cos(a)*r,cy+Math.sin(a)*r)}q.closePath();
      const f=g.createLinearGradient(cx-r,cy-r,cx+r,cy+r);f.addColorStop(0,grey(.12));f.addColorStop(1,grey(.78));g.fillStyle=f;g.fill(q);
      g.save();g.clip(q);g.strokeStyle=grey(.95);g.lineWidth=3;for(let a=0;a<TAU;a+=TAU/11){g.beginPath();g.moveTo(cx-r*.25,cy-r*.2);g.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);g.stroke()}g.restore();
      g.strokeStyle="#fff";g.lineWidth=8;g.stroke(q)};
    for(let i=0;i<4;i++)plate(224+i*68,260,40);
    for(let i=0;i<3;i++){plate(258+i*68,198,36);plate(258+i*68,322,36)}
    g.restore();g.strokeStyle=grey(1);g.lineWidth=4;g.stroke(p);
  };
  const head=g=>{const p=new Path2D("M182 232C150 214 108 212 84 238C72 252 72 268 84 282C108 308 150 306 182 288Z");g.fillStyle=grey(.6);g.fill(p);g.save();g.clip(p);g.strokeStyle="#fff";g.lineWidth=3;
    for(const [x,y] of [[120,240],[148,262],[118,280],[158,232],[158,290]]){g.beginPath();g.arc(x,y,14,0,TAU);g.stroke()}g.restore();g.strokeStyle=grey(1);g.stroke(p);
    g.fillStyle=grey(1);for(const y of [236,284]){g.beginPath();g.arc(104,y,5,0,TAU);g.fill()}};
  return [
    ...part(shell,3800,null,0,0), ...part(head,600,[182,260],.07,1),
    ...part(flipper("M222 178C190 120 190 60 250 18C262 66 290 112 300 150Z",row(215,40,6,12)),900,[255,165],.42,0),
    ...part(flipper("M222 342C190 400 190 460 250 502C262 454 290 408 300 370Z",row(215,380,6,11)),900,[255,355],-.42,0),
    ...part(flipper("M438 184C470 150 516 134 560 142C534 170 500 202 458 214Z",row(455,150,9,3)),350,[445,200],.2,2),
    ...part(flipper("M438 336C470 370 516 386 560 378C534 350 500 318 458 306Z",row(455,345,9,3)),350,[445,320],-.2,2)
  ];
}
function coral(){
  const g=board(900,300);g.lineCap="round";
  const branch=(x,y,a,len,w,d,tone)=>{if(d<0)return;const x2=x+Math.cos(a)*len,y2=y+Math.sin(a)*len;
    g.strokeStyle=grey(tone);g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a-.2)*len*.5,y+Math.sin(a-.2)*len*.5,x2,y2);g.stroke();
    g.fillStyle=grey(tone*.6);g.beginPath();g.arc(x2,y2,w*.7,0,TAU);g.fill();
    for(const k of [-1,1])branch(x2,y2,a+k*(.3+R()*.35),len*(.68+R()*.12),w*.68,d-1,tone*.88)};
  for(const [x,len,t] of [[60,70,.9],[190,46,.45],[300,34,.3],[640,40,.35],[760,76,1],[860,52,.55]])branch(x,300,-Math.PI/2+(R()-.5)*.3,len,15,4,t);
  /* a fan coral: ribs radiating from one point */
  for(let i=0;i<19;i++){const a=-Math.PI*(.14+.72*i/18);g.strokeStyle=grey(.4);g.lineWidth=3;g.beginPath();g.moveTo(450,300);g.quadraticCurveTo(450+Math.cos(a)*60,300+Math.sin(a)*80,450+Math.cos(a)*(118+R()*26),300+Math.sin(a)*(118+R()*26));g.stroke()}
  /* rounded brain coral, lit from the upper left */
  for(const [x,r] of [[140,40],[560,52],[700,30]]){const f=g.createRadialGradient(x-r*.4,300-r*.7,3,x,300,r);f.addColorStop(0,grey(.08));f.addColorStop(1,grey(.85));g.fillStyle=f;g.beginPath();g.arc(x,300,r,Math.PI,0);g.fill()}
  return sample(g,5200);
}
const ICON={plane:"M21 3L10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z",bowl:"M3 11h18a9 9 0 0 1-18 0zM8 21h8M9 7c0-1.500 1.500-1.500 1.500-3M13.500 7c0-1.500 1.500-1.500 1.500-3",check:"M8 11l4 4 9-10M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"};
const MORPH=4200, SHISA=17000;
/* shisa: our own chibi roof guardian, laughing and waving from a red-tile ridge; darker where dots should crowd */
function shisa(g){
  const ink=(d,w=6)=>{g.strokeStyle=grey(d);g.lineWidth=w;g.lineCap=g.lineJoin="round"};
  const ball=(x,y,rx,ry,hi,lo,line=1,rot=0)=>{const f=g.createRadialGradient(x-rx*.3,y-ry*.4,2,x,y,Math.max(rx,ry)*1.08);f.addColorStop(0,grey(hi));f.addColorStop(1,grey(lo));g.fillStyle=f;g.beginPath();g.ellipse(x,y,rx,ry,rot,0,TAU);g.fill();if(line){ink(1,5);g.stroke()}};
  const curl=(x,y,r,turn,dir=1,w=6)=>{ink(1,w);g.beginPath();for(let k=0;k<=40;k++){const u=k/40,a=turn+dir*u*TAU*1.35,q=r*(1-u*.8);g[k?"lineTo":"moveTo"](x+Math.cos(a)*q,y+Math.sin(a)*q)}g.stroke()};
  const lock=(x,y,r,turn,dir)=>{ball(x,y,r,r,.3,.92);curl(x,y,r*.72,turn,dir)};
  const shape=(d,fill,line=5)=>{const p=new Path2D(d);g.fillStyle=grey(fill);g.fill(p);ink(1,line);g.stroke(p)};
  /* roof ridge: rounded tiles with pale mortar between them */
  g.fillStyle=grey(.75);g.fillRect(70,566,460,22);ink(1,5);g.strokeRect(70,566,460,22);
  for(let i=0;i<6;i++){const x=78+i*76;shape(`M${x} 650L${x} 612Q${x+32} 574 ${x+64} 612L${x+64} 650Z`,.55);ball(x+32,632,17,17,.2,.8)}
  /* puffball tail */
  for(const [x,y,r,a] of [[456,500,44,2.6],[490,446,50,1.6],[462,396,34,.4]])lock(x,y,r,a,-1);
  /* small round body, pale belly */
  ball(300,468,112,100,.2,.82);ball(300,490,64,66,.03,.2,0);
  /* hind feet and one planted forepaw */
  const paw=(x,y,rx,ry)=>{ball(x,y,rx,ry,.08,.55);ink(1,5);for(const dx of [-.34,.34]){g.beginPath();g.moveTo(x+dx*rx,y+ry*.28);g.lineTo(x+dx*rx,y+ry*.92);g.stroke()}};
  paw(212,546,54,31);paw(388,546,54,31);
  ball(252,482,31,66,.2,.7,1,.12);paw(246,540,37,27);
  /* mane: soft swirls framing the head */
  for(let i=0;i<13;i++){const a=Math.PI*.8+i/12*Math.PI*1.4;lock(300+Math.cos(a)*172,238+Math.sin(a)*152,i%2?43:50,a+1,Math.cos(a)<0?-1:1)}
  /* floppy ears */
  for(const k of [-1,1]){ball(300+k*158,128,36,58,.4,.9,1,k*.8);ball(300+k*155,132,16,33,.8,1,0,k*.8)}
  /* wide, squat face */
  ball(300,250,166,142,0,.5);
  curl(300,142,30,1.57,1,8);
  /* round dot brows */
  for(const k of [-1,1])ball(300+k*72,170,27,17,.8,1,0,k*.2);
  /* eyes closed in a laugh */
  ink(1,13);for(const k of [-1,1]){g.beginPath();g.moveTo(300+k*104,226);g.quadraticCurveTo(300+k*72,182,300+k*40,226);g.stroke()}
  /* button nose */
  ball(300,248,35,25,.55,1);g.fillStyle="#fff";g.beginPath();g.ellipse(288,239,10,6,-.4,0,TAU);g.fill();
  /* big open laugh with two small fangs */
  shape("M214 288Q300 306 386 288Q374 372 300 372Q226 372 214 288Z",.94,7);
  ball(300,350,45,19,.25,.55,0);
  g.fillStyle="#fff";for(const x of [246,354]){g.beginPath();g.moveTo(x-15,294);g.lineTo(x,326);g.lineTo(x+15,296);g.closePath();g.fill()}
  ink(1,6);g.beginPath();g.moveTo(300,272);g.lineTo(300,295);g.stroke();
  /* cheek swirls */
  for(const k of [-1,1])curl(300+k*126,282,23,k<0?0:Math.PI,k,5);
  /* collar and bell */
  ink(.9,18);g.beginPath();g.moveTo(222,378);g.quadraticCurveTo(300,420,378,378);g.stroke();
  ball(300,426,27,27,.05,.7);ink(1,5);g.beginPath();g.moveTo(276,428);g.lineTo(324,428);g.moveTo(300,430);g.lineTo(300,449);g.stroke();
  /* raised paw, waving hello */
  shape("M370 440C420 444 458 420 482 366L432 340C420 376 400 396 364 400Z",.4);
  ball(466,340,46,44,.05,.45);
  ball(466,352,19,15,.6,.85,0);for(const [x,y] of [[438,326],[466,314],[494,326]])ball(x,y,10,10,.6,.85,0);
}
/* ---- words that drift as a current: here the dots are the words ---- */
const WORDS="那霸首里古宇利萬座毛泡茶";
function atlas(){
  const c=document.createElement("canvas");c.width=c.height=512;const g=c.getContext("2d");
  g.font='48px "Huninn","Noto Sans TC",sans-serif';g.textAlign="center";g.textBaseline="middle";g.fillStyle="#000";
  [...WORDS].forEach((ch,i)=>g.fillText(ch,(i%8)*64+32,((i/8)|0)*64+34));return c;
}

/* ---- WebGL: every mark is one point ---- */
const VS=`attribute vec2 p;attribute vec4 s;uniform vec2 res;varying vec4 v;
void main(){gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0,1);gl_PointSize=s.x;v=s;}`;
const FS=`precision mediump float;uniform sampler2D tex;uniform float night;varying vec4 v;
void main(){float a=v.y;
 if(v.z>=0.){float i=v.z;vec2 cell=vec2(mod(i,8.),floor(i/8.));a*=texture2D(tex,(cell+gl_PointCoord)/8.).a;}
 else a*=1.-smoothstep(.32,.5,length(gl_PointCoord-.5));
 vec3 ink=mix(vec3(.078,.145,.227),vec3(.141,.396,.451),v.w);if(v.w>1.5)ink=vec3(.78,.27,.17);
 if(night>.5){ink=mix(vec3(.80,.90,.93),vec3(.45,.76,.82),v.w);if(v.w>1.5)ink=vec3(.94,.55,.46);}
 gl_FragColor=vec4(ink*a,a);}`;
const MAX=44000, buf=new Float32Array(MAX*6);let n=0;
function dot(x,y,size,alpha,tint=0,glyph=-1){
  if(n>=MAX||x<-30||y<-30||x>W+30||y>H+30)return;
  const o=n*6;buf[o]=x;buf[o+1]=y;buf[o+2]=size*DPR;buf[o+3]=alpha;buf[o+4]=glyph;buf[o+5]=tint;n++;
}
/* the same turn, wave and lighting for every dot of the shark, done by the GPU */
const SHARK_VS=`attribute vec3 pos;attribute vec3 nor;attribute vec4 info;attribute float sz;
uniform vec2 res,center;uniform float scale,t,dpr;uniform vec3 finger;varying vec4 v;
vec3 turn(vec3 q){
  float yaw=-.46+sin(t*.21)*.16, pitch=.4+sin(t*.17)*.05, roll=sin(t*.27)*.05;
  float y1=q.y*cos(roll)-q.z*sin(roll), z1=q.y*sin(roll)+q.z*cos(roll);
  float x2=q.x*cos(yaw)-y1*sin(yaw), y2=q.x*sin(yaw)+y1*cos(yaw);
  return vec3(x2, z1*cos(pitch)-y2*sin(pitch), y2*cos(pitch)+z1*sin(pitch));
}
void main(){
  float s=info.x,d=info.y,part=info.z,j=info.w,ph=t*1.55;
  vec3 q=pos; q.y+=sin(ph-s*4.4)*(.004+.062*s*s);
  if(part!=0.) q.z+=sin(ph*.62)*clamp((abs(pos.y)-.09)/.22,0.,1.)*.035;
  vec3 a=turn(q), n=turn(nor);
  float persp=1./(1.-a.z*.55);
  bool flat_=part!=0.||s>1.;
  float facing=flat_?abs(n.z):n.z, rim=1.-min(1.,abs(facing)*2.6);
  float light=clamp(dot(n,vec3(-.35,.75,.4)),0.,1.);
  float alpha=(.16+d*.84)*(1.-light*.2*(1.-d*.5));
  if(rim>0.) alpha=min(1.,alpha+rim*.35);
  if(facing<-.06&&!flat_) alpha*=rim>.55?.35:.05;
  if(part!=0.&&turn(vec3(0.,part,0.)).z<0.) alpha*=.16;
  vec2 p=vec2(center.x+a.x*scale*persp+sin(j+t)*.35, center.y-a.y*scale*persp);
  vec2 away=p-finger.xy; float dist=length(away);
  if(finger.z>0.&&dist<90.&&dist>0.) p+=away/dist*(1.-dist/90.)*34.*finger.z;
  float size=sz*persp*(.85+d*.8)*min(1.25,scale/330.)*dpr;
  gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0,1); gl_PointSize=size;
  v=vec4(size,alpha,-1.,d<.32?1.:0.);
}`;
function program(vs,attributes,uniforms){
  const prog=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,FS]]){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);gl.attachShader(prog,sh)}
  gl.linkProgram(prog);
  return{prog,at:attributes.map(k=>gl.getAttribLocation(prog,k)),u:Object.fromEntries(uniforms.map(k=>[k,gl.getUniformLocation(prog,k)]))};
}
let ink,whale,words_texture;
function use(p,buffer,sizes){
  gl.useProgram(p.prog);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(let i=0;i<8;i++)gl.disableVertexAttribArray(i);
  const stride=sizes.reduce((a,b)=>a+b,0)*4;let offset=0;
  sizes.forEach((size,i)=>{if(p.at[i]>=0){gl.enableVertexAttribArray(p.at[i]);gl.vertexAttribPointer(p.at[i],size,gl.FLOAT,false,stride,offset)}offset+=size*4});
}
function setup(shark){
  ink=program(VS,["p","s"],["res","night"]);
  ink.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ink.buffer);gl.bufferData(gl.ARRAY_BUFFER,buf.byteLength,gl.DYNAMIC_DRAW);
  whale=program(SHARK_VS,["pos","nor","info","sz"],["res","center","scale","t","dpr","finger","night"]);
  const data=new Float32Array(shark.length*11);
  shark.forEach((p,i)=>data.set([p.x,p.y,p.z,p.nx,p.ny,p.nz,p.s,p.d,p.part,p.j,p.sz],i*11));
  whale.count=shark.length;whale.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,whale.buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  words_texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,words_texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas());
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
}

/* ---- shapes the dots can gather into ---- */
const COVER=["沖繩四日","美ら海","蝦蝦飯","icon:plane"];
const PAGE_ICON={itinerary:"icon:plane",transport:"icon:plane",food:"icon:bowl",tickets:"icon:check",budget:"icon:check",preparation:"icon:check"};
const made=new Map();
function targets(spec){
  if(made.has(spec))return made.get(spec);
  let out;
  if(spec==="shisa"){const g=board(600,660);shisa(g);out=sample(g,SHISA);out.h=660}
  else{
    const icon=spec.startsWith("icon:"), h=icon?520:200, g=board(600,h);
    if(icon){g.save();g.translate(90,50);g.scale(17.5,17.5);g.lineWidth=2;g.lineCap=g.lineJoin="round";g.strokeStyle=grey(.95);g.stroke(new Path2D(ICON[spec.slice(5)]));g.restore()}
    else{g.font=`${Math.min(170,560/spec.length)}px "Huninn","Noto Sans TC",sans-serif`;g.textAlign="center";g.textBaseline="middle";
      const f=g.createLinearGradient(80,180,520,20);f.addColorStop(0,grey(.78));f.addColorStop(1,grey(.56));g.fillStyle=f;g.fillText(spec,300,h/2)}
    out=sample(g,MORPH);out.h=h;
  }
  out.sort(()=>R()-.5);made.set(spec,out);return out;
}

/* ---- scene ---- */
let turt,reef,tide,bubbles,fish,words,morph,PX=0,PY=0,swim=null;
const finger={x:-999,y:-999,power:0};
function build(){
  const shark=whaleShark();turt=turtle();reef=coral();
  for(const a of [turt,reef])for(const p of a){p.j=R()*TAU;p.s=.7+R()*.9}
  tide=Array.from({length:2200},()=>({u:R(),band:(R()*5)|0,off:(R()-.5)*(R()<.8?10:46),s:.8+R()*1.8,a:.15+R()*.55}));
  bubbles=Array.from({length:56},()=>({x:R(),y:R(),r:2+R()*R()*9,v:.012+R()*.03,j:R()*TAU}));
  fish=Array.from({length:30},(_,i)=>({g:i%2,dx:(R()-.5)*130,dy:(R()-.5)*50,s:.6+R()*.7,j:R()*TAU}));
  words=["古宇利","首里","那霸","萬座毛","泡泡茶"].map((text,i)=>({text,u:i/5+R()*.05}));
  morph=Array.from({length:SHISA},()=>({a:0,x:R()*W,y:R()*H,vx:0,vy:0,s:.8+R()*1.1,j:R()*TAU,k:.5+R()*.8,q:null}));
  setup(shark);
}
function push(x,y){
  PX=x;PY=y;
  if(!finger.power)return;
  const dx=x-finger.x,dy=y-finger.y,d2=dx*dx+dy*dy;
  if(d2>8100)return;
  const d=Math.sqrt(d2)||1,f=(1-d/90)*34*finger.power;PX+=dx/d*f;PY+=dy/d*f;
}
function nudge(x,y,size,alpha,tint,glyph){push(x,y);dot(PX,PY,size,alpha,tint,glyph)}
/* the block that should hold the canvas: the stage with most of itself on screen, or the page heading */
function pickHost(page){
  const list=page==="home"?document.querySelectorAll("#page-home [data-sea]"):document.querySelectorAll(`#page-${page} .page-heading`);
  let best=null,most=0;
  for(const el of list){
    const r=el.getBoundingClientRect();if(!r.height)continue;
    const seen=(Math.min(r.bottom,innerHeight)-Math.max(r.top,0))/Math.min(r.height,innerHeight);
    if(seen>most){most=seen;best=el}
  }
  return best&&{el:best,seen:most,kind:best.dataset.sea||"heading"};
}
function ambient(t,level,count,step){
  for(let i=0;i<tide.length;i+=step){
    const p=tide[i], depth=p.band/4, x=((p.u+t*(.006+.004*p.band))%1)*(W+40)-20;
    const y=H*(.18+.17*p.band)+Math.sin(x*.012+t*.7+p.band*1.7)*(10+14*depth)+Math.sin(x*.031-t*1.1)*5+p.off;
    nudge(x,y,p.s,p.a*(.35+.4*depth)*level,p.band%2);
  }
  for(let j=0;j<count;j++){
    const b=bubbles[j], y=H-((b.y+t*b.v)%1)*(H+40)+20, x=b.x*W+Math.sin(t+b.j)*10, m=Math.round(6+b.r*2.2);
    for(let i=0;i<m;i++){const a=i/m*TAU;nudge(x+Math.cos(a)*b.r,y+Math.sin(a)*b.r,1.6,(.14+.34*(.5+.5*Math.cos(a-.8)))*level,1)}
  }
}
function coverScene(t){
  const r={left:0,top:0,width:W,height:H,bottom:H}, unit=Math.min(W,720);
  const rk=unit/760, left=r.left+(r.width-900*rk)/2;
  for(const p of reef){
    const lift=(300-p.y)/300, x=left+p.x*rk+Math.sin(t*.9+p.x*.02)*9*lift*lift, y=r.bottom-(300-p.y)*rk*.72;
    nudge(x,y,p.s*1.6,.18+p.d*.4,p.x>380&&p.x<530?2:p.x%300<150?1:0);
  }
  const tk=unit/600*.28, span=r.width+700*tk, tx=r.left+((t*15+r.width*.1)%span)-600*tk, ty=r.top+r.height*.84+Math.sin(t*.4)*8;
  for(const p of turt){
    let x=p.x,y=p.y;
    if(p.pivot){const a=Math.sin(t*1.5+p.phase)*p.swing,dx=x-p.pivot[0],dy=y-p.pivot[1];x=p.pivot[0]+dx*Math.cos(a)-dy*Math.sin(a);y=p.pivot[1]+dx*Math.sin(a)+dy*Math.cos(a)}
    nudge(tx+(600-x)*tk,ty+(y-260)*tk,   /* mirrored: head leads to the right */
      p.s*(.7+p.d*.7),.15+p.d*.55,p.d<.5?1:0);
  }
  const ws=Math.min(r.width*.9,380), run=r.width+ws*1.5, wx=r.left+r.width+ws*.75-((t*17+ws*.75+r.width*.46)%run);
  swim={x:wx,y:r.top+r.height*.27+Math.sin(t*.23)*10,scale:ws,t};
  for(const f of fish){
    const dir=f.g?1:-1, base=((t*(30+f.g*9)+f.g*260)%(r.width+360))-180, cx=r.left+(dir>0?base:r.width-base)+f.dx+Math.sin(t*1.3+f.j)*8;
    const cy=r.top+r.height*(f.g?.5:.72)+f.dy+Math.sin(t*2+f.j)*5;
    for(let i=0;i<18;i++){
      const u=i/17, wag=Math.sin(t*9+f.j-u*3)*u*u*3, half=u<.75?Math.sin(u/.75*Math.PI)*4:(u-.75)*18;
      for(let k=-1;k<=1;k+=2)nudge(cx-dir*(u-.4)*26*f.s,cy+(k*half*(.35+(i%3)*.32)+wag)*f.s,1.7,.55,1);
    }
  }
  for(const w of words){
    const lane=r.width+200, x0=r.left+((w.u*lane-t*12)%lane+lane)%lane-100;
    for(let i=0;i<w.text.length;i++){const x=x0+i*19;nudge(x,r.top+14+Math.sin(x*.014+t*.8)*8,17,.36,0,WORDS.indexOf(w.text[i]))}
  }
}
let gatheredKey="";
function gather(t,calm,key,shape,box,stride,strength){
  const small=key.startsWith("page:");
  if(key!==gatheredKey){gatheredKey=key;
    /* a page icon starts close to where it forms, so it reads at once */
    if(small)for(const m of morph){m.x=box.left+R()*box.width;m.y=box.top+R()*box.height;m.vx=m.vy=0;m.a=0}
    else if(key&&!calm)for(let j=0;j<morph.length;j+=3){const m=morph[j],a=R()*TAU,v=2+R()*8;m.vx+=Math.cos(a)*v;m.vy+=Math.sin(a)*v}}
  const big=shape&&shape.h>520;
  const k=shape?Math.min(box.width/(big?520:600),box.height/(big?shape.h:shape.h*.92),big?1.1:1.2)*.98:0;
  const ox=shape?box.left+(box.width-600*k)/2:0, oy=shape?box.top+(box.height-shape.h*k)/2:0;
  for(let j=0;j<morph.length;j++){
    const m=morph[j], q=shape&&j%stride===0?shape[j/stride]:null;
    if(q&&m.q===null){m.x=ox+R()*600*k;m.y=oy+R()*shape.h*k}
    if(q){m.q=q;m.key=key;m.big=big}
    const mine=q&&m.key===key;
    m.a+=((mine?1:0)-m.a)*(calm?1:.1);
    if(m.a<.02||!m.q)continue;
    const to=m.q;
    if(mine){
      const gx=ox+to.x*k+Math.sin(t*1.4+m.j)*(big?.45:.9), gy=oy+to.y*k+Math.cos(t*1.1+m.j)*(big?.45:.9);
      if(calm){m.x=gx;m.y=gy}
      else{
        const pull=(big?.026:small?.06:.018)*m.k, drag=big?.8:small?.7:.84;m.vx=(m.vx+(gx-m.x)*pull)*drag;m.vy=(m.vy+(gy-m.y)*pull)*drag;
        if(finger.power){const dx=m.x-finger.x,dy=m.y-finger.y,d2=dx*dx+dy*dy;if(d2<6400){const d=Math.sqrt(d2)||1,f=(1-d/80)*2.6*finger.power;m.vx+=dx/d*f;m.vy+=dy/d*f}}
        m.x+=m.vx;m.y+=m.vy;
      }
    }else{m.x+=m.vx;m.y+=m.vy;m.vx*=.94;m.vy*=.94}
    if(m.key&&m.key.startsWith("page:"))dot(m.x,m.y,1+to.d*.7,(.3+to.d*.6)*m.a*strength);
    else if(m.big)dot(m.x,m.y,m.s*(.8+to.d*.75),(.25+to.d*.75)*m.a,to.d<.35?1:0);
    else dot(m.x,m.y,m.s*(1.1+to.d),(.25+to.d*.72)*m.a*strength);
  }
}

/** Starts the sea. Returns null when WebGL is not available. */
export function createSea({paused=false}={}){
  canvas=document.createElement("canvas");canvas.id="sea";canvas.setAttribute("aria-hidden","true");
  gl=canvas.getContext("webgl",{alpha:true,antialias:false,premultipliedAlpha:true});
  if(!gl)return null;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const dark=matchMedia("(prefers-color-scheme: dark)");let night=dark.matches?1:0;
  let running=!paused&&!reduced.matches, clock=6, last=0, frameId=0, queued=false, dead=false;
  let page="home", host=null, shapeIndex=0, iconUntil=0, cost=0;

  function forget(){gatheredKey="";for(const m of morph){m.a=0;m.q=null;m.key="";m.vx=m.vy=0}}
  function attach(next){
    if(next.el!==host||canvas.parentNode!==next.el){
      if(host)host.classList.remove("sea-host");
      host=next.el;host.classList.add("sea-host");host.prepend(canvas);forget();
    }
    DPR=Math.min(devicePixelRatio||1,1.5);
    W=canvas.clientWidth;H=canvas.clientHeight;
    const w=Math.round(W*DPR),h=Math.round(H*DPR);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  }
  function draw(found){
    n=0;swim=null;
    const t=clock, still=!running, origin=canvas.getBoundingClientRect();
    const local=r=>({left:r.left-origin.left,top:r.top-origin.top,width:r.width,height:r.height});
    const pointer={x:finger.x,y:finger.y};finger.x-=origin.left;finger.y-=origin.top;
    let key="",shape=null,box=null,stride=1,strength=1;
    if(found.kind==="cover"){
      ambient(t,.7,28,2);coverScene(t);
      key=COVER[shapeIndex%COVER.length];shape=targets(key);box=local(host.querySelector(".sea-slot").getBoundingClientRect());
    }else if(found.kind==="shisa"){
      ambient(t,.32,14,3);
      if(found.seen>.35){key="shisa";shape=targets(key);box=local(host.querySelector(".sea-slot").getBoundingClientRect())}
    }else{
      ambient(t,.28,5,7);
      if(!still&&t<iconUntil&&PAGE_ICON[page]){key="page:"+page;shape=targets(PAGE_ICON[page]);box={left:W-114,top:0,width:96,height:Math.min(84,H)};stride=11;strength=.8}
    }
    gather(t,still,key,shape,box,stride,strength);
    gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D,words_texture);
    if(swim){
      use(whale,whale.buffer,[3,3,4,1]);
      gl.uniform2f(whale.u.res,W,H);gl.uniform2f(whale.u.center,swim.x,swim.y);gl.uniform1f(whale.u.scale,swim.scale);
      gl.uniform1f(whale.u.t,swim.t);gl.uniform1f(whale.u.dpr,DPR);gl.uniform3f(whale.u.finger,finger.x,finger.y,finger.power);gl.uniform1f(whale.u.night,night);
      gl.drawArrays(gl.POINTS,0,whale.count);
    }
    use(ink,ink.buffer,[2,4]);gl.uniform2f(ink.u.res,W,H);gl.uniform1f(ink.u.night,night);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,buf.subarray(0,n*6));gl.drawArrays(gl.POINTS,0,n);
    finger.x=pointer.x;finger.y=pointer.y;
  }
  function frame(){const found=pickHost(page);if(found){attach(found);draw(found)}return found}
  /* a steady 30 fps on slower phones looks smoother than an uneven higher rate */
  function loop(now){
    frameId=0;if(dead||!running||document.hidden)return;
    const gap=cost>7||host?.classList.contains("page-heading")?30:0;
    if(!last||now-last>=gap){
      const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;
      clock+=dt;finger.power=Math.max(0,finger.power-dt*1.4);
      const started=performance.now();
      if(!frame())return;                       /* nothing on screen: sleep until the next scroll */
      cost+=(performance.now()-started-cost)*.1;
    }
    frameId=requestAnimationFrame(loop);
  }
  const wake=()=>{if(running&&!frameId&&!dead){last=0;frameId=requestAnimationFrame(loop)}};
  const redraw=()=>{if(running){wake();return}if(queued||dead)return;queued=true;requestAnimationFrame(()=>{queued=false;frame()})};

  build();frame();wake();
  setTimeout(()=>targets("shisa"),2500);       /* prepared early so scrolling to it does not hitch */
  document.fonts.load('100px "Huninn"',COVER.join("")+WORDS).then(()=>{made.clear();forget();gl.bindTexture(gl.TEXTURE_2D,words_texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas());redraw()}).catch(()=>{});
  dark.addEventListener("change",()=>{night=dark.matches?1:0;redraw()});
  addEventListener("resize",redraw);
  /* the canvas scrolls with the page, so a paused picture only needs redrawing when it changes block */
  addEventListener("scroll",()=>{if(running)wake();else{const f=pickHost(page);if(f&&f.el!==host)redraw()}},{passive:true});
  const touch=e=>{const p=e.touches?e.touches[0]:e;finger.x=p.clientX;finger.y=p.clientY;finger.power=1};
  addEventListener("pointermove",touch,{passive:true});addEventListener("touchmove",touch,{passive:true});
  addEventListener("pointerdown",e=>{if(!running||!host)return;touch(e);const r=canvas.getBoundingClientRect();for(let i=0;i<5;i++){const b=bubbles[i];b.x=(e.clientX-r.left+(R()-.5)*46)/W;b.y=(((H+20-(e.clientY-r.top)-(R()-.5)*40)/(H+40)-clock*b.v)%1+1)%1}},{passive:true});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)wake()});
  canvas.addEventListener("webglcontextlost",()=>{dead=true;canvas.remove();document.documentElement.classList.add("no-sea")});
  return{
    get running(){return running},
    page(name){if(name!==page){page=name;iconUntil=clock+2.8}redraw()},
    next(){shapeIndex++;redraw()},
    toggle(){running=!running;redraw();return running},
    redraw
  };
}
