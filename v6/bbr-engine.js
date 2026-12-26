(function () {
'use strict';
var DADOS = window.__BBR_DADOS__ || { casa: [], elenco: [], festa: [] };
var selo = document.getElementById('selo');

function b64(b) { var s = atob(b), n = s.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = s.charCodeAt(i); return u; }
function fl(b) { var u = b64(b); return new Float32Array(u.buffer, 0, u.length / 4); }
function ui(b) { var u = b64(b); return new Uint32Array(u.buffer, 0, u.length / 4); }

var canvas = document.getElementById('gl');
var gl = canvas.getContext('webgl', { antialias: true }) || canvas.getContext('experimental-webgl');
if (!gl) { selo.textContent = 'Este navegador nao liberou o WebGL.'; return; }

var VS = 'attribute vec3 aPos;attribute vec3 aNrm;uniform mat4 uVP;uniform mat4 uM;uniform mat3 uN;varying vec3 vN;varying vec3 vE;void main(){vec4 w=uM*vec4(aPos,1.0);vE=w.xyz;vN=normalize(uN*aNrm);gl_Position=uVP*w;}';
var FS = 'precision mediump float;uniform vec3 uCol;uniform float uMetal;uniform vec3 uCam;uniform float uNoite;varying vec3 vN;varying vec3 vE;void main(){vec3 n=normalize(vN);vec3 L=normalize(vec3(0.42,0.86,0.30));float d=max(dot(n,L),0.0);vec3 v=normalize(uCam-vE);vec3 h=normalize(v+L);float sp=pow(max(dot(n,h),0.0),mix(14.0,60.0,uMetal))*mix(0.10,0.55,uMetal);vec3 sky=mix(vec3(0.26,0.33,0.46),vec3(0.95),clamp(n.y*0.5+0.5,0.0,1.0));float amb=mix(0.44,0.20,uNoite);vec3 c=uCol*(amb+0.58*d)+uCol*sky*0.20+vec3(sp);c*=mix(1.0,0.42,uNoite);gl_FragColor=vec4(c,1.0);}';
function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
var pr = gl.createProgram();
gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(pr); gl.useProgram(pr);
var L = { aPos: gl.getAttribLocation(pr, 'aPos'), aNrm: gl.getAttribLocation(pr, 'aNrm'),
  uVP: gl.getUniformLocation(pr, 'uVP'), uM: gl.getUniformLocation(pr, 'uM'), uN: gl.getUniformLocation(pr, 'uN'),
  uCol: gl.getUniformLocation(pr, 'uCol'), uMetal: gl.getUniformLocation(pr, 'uMetal'),
  uCam: gl.getUniformLocation(pr, 'uCam'), uNoite: gl.getUniformLocation(pr, 'uNoite') };
gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);

function subir(lista) {
  return lista.map(function (m) {
    var pos = fl(m.p), idx = ui(m.i), nrm = m.nn ? fl(m.nn) : null;
    if (!nrm) { nrm = new Float32Array(pos.length); for (var k = 1; k < nrm.length; k += 3) nrm[k] = 1; }
    var b = { n: m.n, cor: m.c, metal: m.me, ex: m.ex || {}, mx: m.mx,
      pb: gl.createBuffer(), nb: gl.createBuffer(), ib: gl.createBuffer(), ct: idx.length };
    gl.bindBuffer(gl.ARRAY_BUFFER, b.pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.nb); gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    return b;
  });
}
var CASA = subir(DADOS.casa), ELENCO = subir(DADOS.elenco), FESTA = subir(DADOS.festa);
var PESSOAS = {}, IDS = [];
ELENCO.forEach(function (b) { var id = b.ex.personagem; if (!id) return;
  if (!PESSOAS[id]) { PESSOAS[id] = []; IDS.push(id); } PESSOAS[id].push(b); });

function ident() { return [1,0,0,0, 0,1,0,0, 0,0,1,0]; }
function mul(A,B){ var M=new Array(12),i,j,k,s; for(i=0;i<3;i++) for(j=0;j<3;j++){ s=0; for(k=0;k<3;k++) s+=A[i*4+k]*B[k*4+j]; M[i*4+j]=s; } for(i=0;i<3;i++) M[i*4+3]=A[i*4+3]+A[i*4]*B[3]+A[i*4+1]*B[7]+A[i*4+2]*B[11]; return M; }
function trs(x,y,z,ry){ var c=Math.cos(ry),n=Math.sin(ry); return [c,0,n,x, 0,1,0,y, -n,0,c,z]; }
function rotX(d){ var c=Math.cos(d),s=Math.sin(d); return [1,0,0,0, 0,c,-s,0, 0,s,c,0]; }
function rotZ(d){ var c=Math.cos(d),s=Math.sin(d); return [c,-s,0,0, s,c,0,0, 0,0,1,0]; }
function tr(v){ return [1,0,0,v[0], 0,1,0,v[1], 0,0,1,v[2]]; }
function m4(A,B){ var C=new Array(16),i,j,k,s; for(j=0;j<4;j++) for(i=0;i<4;i++){ s=0; for(k=0;k<4;k++) s+=A[k*4+i]*B[j*4+k]; C[j*4+i]=s; } return C; }
function persp(f,a,n,fa){ var t=1/Math.tan(f/2); return [t/a,0,0,0, 0,t,0,0, 0,0,(fa+n)/(n-fa),-1, 0,0,2*fa*n/(n-fa),0]; }
function look(e,c){ var z=[e[0]-c[0],e[1]-c[1],e[2]-c[2]], l=Math.hypot(z[0],z[1],z[2])||1;
  z=[z[0]/l,z[1]/l,z[2]/l]; var x=[z[2],0,-z[0]], xl=Math.hypot(x[0],x[1],x[2])||1; x=[x[0]/xl,0,x[2]/xl];
  var y=[z[1]*x[2]-z[2]*x[1], z[2]*x[0]-z[0]*x[2], z[0]*x[1]-z[1]*x[0]];
  return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
    -(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]), -(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]), -(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]), 1]; }
function norm(M){ var a=M[0],b=M[1],c=M[2],d=M[4],e=M[5],f=M[6],g=M[8],h=M[9],i=M[10];
  var A=e*i-f*h, B=f*g-d*i, C=d*h-e*g, det=a*A+b*B+c*C||1;
  return new Float32Array([A/det,B/det,C/det, (c*h-b*i)/det,(a*i-c*g)/det,(b*g-a*h)/det, (b*f-c*e)/det,(c*d-a*f)/det,(a*e-b*d)/det]); }

var cam = { dist: 46, yaw: 0.72, pitch: 0.78, tx: 17, ty: 3, tz: 13 };
var NOMES = { rafa:'Rafa', bia:'Bia', kaio:'Kaio', duda:'Duda', tico:'Tico', luan:'Luan', nina:'Nina', zeca:'Zeca' };
var PERFIS = { rafa:'Atleta', bia:'Influencer', kaio:'Estrategista', duda:'Maezona', tico:'Palhaco', luan:'Vilao', nina:'Misteriosa', zeca:'Ze Povao' };
var AREAS = [ {x:9,z:9},{x:19,z:9},{x:27,z:9},{x:11,z:20},{x:11,z:25},{x:20,z:21},
  {x:8,z:8,and:1},{x:18,z:8,and:1},{x:27,z:17,and:1},{x:20,z:15,and:1},{x:17,z:8,and:2} ];
var FALAS = [
  ['{a}: e ai, {b}, ta com fome?','{b}: morrendo. Vamos ver a geladeira.'],
  ['{a}: voce viu quem foi pro paredao?','{b}: vi, e nao estou nem ai.'],
  ['{a}: precisamos limpar essa casa.','{b}: depois, {a}. Agora nao.'],
  ['{a}: to com saudade de casa.','{b}: todos estamos, {a}.'],
  ['{a}: nao conta, mas vou votar no {c}.','{b}: fechado.'],
  ['{a}: vamos treinar pra prova?','{b}: bora, me acorda cedo.']
];
function sorteia(a){ return a[Math.floor(Math.random()*a.length)]; }
function ri(a,b){ return a+Math.floor(Math.random()*(b-a+1)); }

var J = { dia:1, hora:8, min:0, tick:0, vel:3, pausa:false, estalecas:800, sel:null, falas:[], pessoas:{} };
IDS.forEach(function (id) {
  J.pessoas[id] = { id:id, nome:NOMES[id]||id, perfil:PERFIS[id]||'Morador',
    x:8+Math.random()*16, z:8+Math.random()*16, y:0, alvo:null, ry:Math.random()*6.28,
    andando:false, passo:0, humor:65, acao:null, tAcao:0, dAcao:0, fala:0,
    n:{ fome:ri(30,70), sede:ri(30,70), sono:ri(30,70), higiene:ri(50,90), social:ri(40,80) } };
});
J.sel = J.pessoas.rafa || J.pessoas[IDS[0]];
function logar(t){ J.falas.unshift({h:J.hora,m:J.min,t:t}); if (J.falas.length>14) J.falas.pop(); }
function falaDe(a,b,c){ var p=sorteia(FALAS);
  logar(p[0].replace('{a}',a.nome).replace('{b}',b.nome).replace('{c}',c));
  logar(p[1].replace('{a}',a.nome).replace('{b}',b.nome).replace('{c}',c)); }
function escolher(p){ var n=p.n, o=[];
  if(n.fome<35)o.push('comer'); if(n.sono<30)o.push('dormir');
  if(n.higiene<35)o.push('banho'); if(n.social<35)o.push('conversar');
  if(!o.length)o.push(sorteia(['vagar','conversar','treinar','dormir','comer'])); return sorteia(o); }
function destino(p){
  var a=escolher(p), t;
  if(a==='comer')t=sorteia(AREAS.slice(0,3));
  else if(a==='dormir')t=sorteia([AREAS[6],AREAS[7]]);
  else if(a==='banho'||a==='treinar')t=AREAS[8];
  else if(a==='conversar'){ var o=J.pessoas[sorteia(IDS.filter(function(i){return i!==p.id;}))]; t={x:o.x,z:o.z}; }
  else t=sorteia(AREAS);
  p.acao=a; p.alvo={x:t.x+(Math.random()-.5)*2, z:t.z+(Math.random()-.5)*2};
  p.tAcao=0; p.dAcao=6+Math.random()*10;
}
function passo(dt){
  J.tick++; var h=dt*0.35; J.min+=h*60;
  while(J.min>=60){J.min-=60;J.hora++;}
  if(J.hora>=24){J.hora=0;J.dia++;J.estalecas+=40;logar('Dia '+J.dia+' comecou.');}
  IDS.forEach(function(id){
    var p=J.pessoas[id], f=(p.acao==='dormir')?0.3:1;
    p.n.fome=Math.max(0,p.n.fome-h*5.5*f); p.n.sede=Math.max(0,p.n.sede-h*6.2*f);
    p.n.sono=p.acao==='dormir'?Math.min(100,p.n.sono+h*40):Math.max(0,p.n.sono-h*4.2);
    p.n.higiene=Math.max(0,p.n.higiene-h*2.8*f);
    p.n.social=p.acao==='conversar'?Math.min(100,p.n.social+h*25):Math.max(0,p.n.social-h*3.6);
    if(p.acao==='comer')p.n.fome=Math.min(100,p.n.fome+h*35);
    var m=(p.n.fome+p.n.sede+p.n.sono+p.n.higiene+p.n.social)/5;
    p.humor+=(m-p.humor)*0.06;
    if(p.alvo){
      var dx=p.alvo.x-p.x, dz=p.alvo.z-p.z, d=Math.hypot(dx,dz);
      if(d<0.4){ p.andando=false; p.tAcao+=dt; if(p.tAcao>p.dAcao){p.alvo=null;p.acao=null;destino(p);} }
      else { var sp=dt*1.5; p.x+=dx/d*sp; p.z+=dz/d*sp; p.ry=Math.atan2(dx,dz); p.andando=true; p.passo+=sp*4.2; }
    } else destino(p);
    p.fala-=dt;
    if(p.fala<=0 && Math.random()<0.10){ p.fala=8+Math.random()*20;
      var o=J.pessoas[sorteia(IDS.filter(function(i){return i!==p.id;}))];
      falaDe(p,o,NOMES[sorteia(IDS)]); }
  });
}
function matriz(p,b){
  var o=b.ex.osso||'x', t=performance.now()/1000, sw=p.andando?Math.sin(p.passo)*0.55:0;
  var ar=p.andando?-Math.sin(p.passo)*0.55:Math.sin(t*1.2+p.x)*0.04;
  var bob=p.andando?Math.abs(Math.sin(p.passo))*0.04:Math.sin(t*1.4+p.z)*0.006;
  var rx=0, rz=0;
  if(o==='pernaE')rx=sw; else if(o==='pernaD')rx=-sw;
  else if(o==='canelaE')rx=sw*0.5; else if(o==='canelaD')rx=-sw*0.5;
  else if(o==='bracoE')rx=ar; else if(o==='bracoD')rx=-ar;
  else if(o==='anteE')rx=ar*0.7+0.1; else if(o==='anteD')rx=-ar*0.7+0.1;
  else if(o==='cabeca')rx=Math.sin(t*0.8+p.x)*0.05;
  if(p.acao==='comer')rx=-0.9+Math.sin(t*7)*0.3;
  if(p.acao==='conversar')rz=Math.sin(t*2.2)*0.10;
  var T=trs(p.x,p.y+bob,p.z,p.ry), piv=[b.mx?b.mx[12]:0,b.mx?b.mx[13]:0,b.mx?b.mx[14]:0];
  var R=(rx||rz)?mul(rotX(rx),rotZ(rz)):ident();
  return mul(T, mul(tr(piv), mul(R, tr([-piv[0],-piv[1],-piv[2]]))));
}
function desenhar(){
  var w=canvas.clientWidth, h=canvas.clientHeight, d=Math.min(devicePixelRatio||1,1.6);
  var W=Math.round(w*d), H=Math.round(h*d);
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
  gl.viewport(0,0,W,H);
  var noite=(J.hora>=19||J.hora<6)?1:0;
  gl.clearColor(noite?0.05:0.52, noite?0.07:0.68, noite?0.13:0.86, 1);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  var e=[cam.tx+Math.sin(cam.yaw)*cam.dist*Math.cos(cam.pitch), cam.ty+Math.sin(cam.pitch)*cam.dist, cam.tz+Math.cos(cam.yaw)*cam.dist*Math.cos(cam.pitch)];
  var VP=m4(persp(Math.PI/4.4,W/H,0.5,300), look(e,[cam.tx,cam.ty,cam.tz]));
  gl.useProgram(pr);
  gl.uniformMatrix4fv(L.uVP,false,new Float32Array(VP));
  gl.uniform3fv(L.uCam,new Float32Array(e));
  gl.uniform1f(L.uNoite,noite);
  gl.enableVertexAttribArray(L.aPos); gl.enableVertexAttribArray(L.aNrm);
  function dm(b,M){
    gl.bindBuffer(gl.ARRAY_BUFFER,b.pb); gl.vertexAttribPointer(L.aPos,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,b.nb); gl.vertexAttribPointer(L.aNrm,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.ib);
    gl.uniformMatrix4fv(L.uM,false,new Float32Array(M));
    gl.uniformMatrix3fv(L.uN,false,norm(M));
    gl.uniform3fv(L.uCol,new Float32Array(b.cor));
    gl.uniform1f(L.uMetal,b.metal||0);
    gl.drawElements(gl.TRIANGLES,b.ct,gl.UNSIGNED_INT,0);
  }
  var i; for(i=0;i<CASA.length;i++) dm(CASA[i],ident());
  for(i=0;i<FESTA.length;i++) dm(FESTA[i],ident());
  IDS.forEach(function(id){ var p=J.pessoas[id], os=PESSOAS[id]||[];
    for(var k=0;k<os.length;k++) dm(os[k], matriz(p,os[k])); });
}
function trk(v){ return '<div class="trk"><i style="width:'+Math.max(0,Math.min(100,v))+'%;background:'+(v<25?'#e8523f':v<55?'#e8a33f':'#4fc46a')+'"></i></div>'; }
function painel(){
  document.getElementById('k-dia').textContent=J.dia;
  document.getElementById('k-hora').textContent=String(Math.floor(J.hora)).padStart(2,'0')+':'+String(Math.floor(J.min)).padStart(2,'0');
  document.getElementById('k-din').textContent=J.estalecas;
  var p=J.sel; if(!p)return;
  document.getElementById('n-nome').textContent=p.nome;
  document.getElementById('n-perfil').textContent=p.perfil+' - humor '+Math.round(p.humor)+'%'+(p.acao?' - '+p.acao:'');
  var nomes=[['fome','Fome'],['sede','Sede'],['sono','Sono'],['higiene','Higiene'],['social','Social']], h='';
  nomes.forEach(function(nv){ h+='<div class="need"><div class="lbl"><span>'+nv[1]+'</span><span>'+Math.round(p.n[nv[0]])+'%</span></div>'+trk(p.n[nv[0]])+'</div>'; });
  document.getElementById('n-necessidades').innerHTML=h;
  var box=document.getElementById('n-acoes');
  if(box.dataset.p!==p.id){ box.dataset.p=p.id; box.innerHTML='';
    [['comer','Comer'],['dormir','Dormir'],['banho','Banho'],['conversar','Conversar'],['treinar','Treinar'],['limpar','Limpar casa'],['confessar','Confessionario'],['raiox','Raio-X']].forEach(function(a){
      var b=document.createElement('button'); b.textContent=a[1];
      b.onclick=function(){ agir(p,a[0]); }; box.appendChild(b); }); }
  document.getElementById('chat').innerHTML=J.falas.slice(0,6).map(function(f){
    return '<div class="ln"><span class="hr">'+String(f.h).padStart(2,'0')+':'+String(Math.floor(f.m)).padStart(2,'0')+'</span> '+f.t+'</div>'; }).join('');
}
function agir(p,o){
  if(o==='comer'){p.n.fome=Math.min(100,p.n.fome+45);logar(p.nome+' foi comer.');}
  else if(o==='dormir'){p.n.sono=Math.min(100,p.n.sono+50);logar(p.nome+' foi dormir.');}
  else if(o==='banho'){p.n.higiene=Math.min(100,p.n.higiene+55);logar(p.nome+' tomou banho.');}
  else if(o==='conversar'){p.n.social=Math.min(100,p.n.social+35);logar(p.nome+' puxou conversa.');}
  else if(o==='treinar'){p.humor=Math.min(100,p.humor+6);logar(p.nome+' treinou.');}
  else if(o==='limpar'){J.estalecas+=30;logar(p.nome+' limpou a casa. +30 estalecas.');}
  else if(o==='confessar'){p.humor=Math.min(100,p.humor+8);logar(p.nome+' falou no confessionario.');}
  else if(o==='raiox'){J.estalecas+=20;logar(p.nome+' gravou o raio-X.');}
  destino(p); painel();
}
var arr=false, lx=0, ly=0, mv=0;
canvas.addEventListener('pointerdown',function(e){arr=true;lx=e.clientX;ly=e.clientY;mv=0;});
window.addEventListener('pointerup',function(e){ if(arr&&mv<6)clicar(e); arr=false; });
window.addEventListener('pointermove',function(e){ if(!arr)return;
  var dx=e.clientX-lx, dy=e.clientY-ly; mv+=Math.abs(dx)+Math.abs(dy);
  cam.yaw-=dx*0.008; cam.pitch=Math.max(0.20,Math.min(1.35,cam.pitch+dy*0.004));
  lx=e.clientX; ly=e.clientY; });
canvas.addEventListener('wheel',function(e){ e.preventDefault(); cam.dist=Math.max(12,Math.min(90,cam.dist+e.deltaY*0.03)); },{passive:false});
function clicar(e){
  var r=canvas.getBoundingClientRect();
  var mx=(e.clientX-r.left)/r.width*2-1, my=-((e.clientY-r.top)/r.height*2-1);
  var ey=[cam.tx+Math.sin(cam.yaw)*cam.dist*Math.cos(cam.pitch), cam.ty+Math.sin(cam.pitch)*cam.dist, cam.tz+Math.cos(cam.yaw)*cam.dist*Math.cos(cam.pitch)];
  var VP=m4(persp(Math.PI/4.4,canvas.width/canvas.height,0.5,300), look(ey,[cam.tx,cam.ty,cam.tz]));
  var melhor=null, md=1e9;
  IDS.forEach(function(id){ var p=J.pessoas[id], w=[p.x,0.9,p.z,1], q=[0,0,0,0], i, k;
    for(i=0;i<4;i++){ var s=0; for(k=0;k<4;k++) s+=VP[i+k*4]*w[k]; q[i]=s; }
    if(q[3]<=0.01)return;
    var d=Math.hypot(q[0]/q[3]-mx, q[1]/q[3]-my);
    if(d<md){md=d;melhor=id;} });
  if(melhor&&md<0.20){ J.sel=J.pessoas[melhor]; logar(J.sel.nome+' selecionado.'); painel(); }
}
[['v1',1],['v3',3],['v10',10]].forEach(function(par){
  document.getElementById(par[0]).onclick=function(){
    J.vel=par[1];
    [['v1',1],['v3',3],['v10',10]].forEach(function(o){ document.getElementById(o[0]).setAttribute('aria-pressed', o[1]===J.vel?'true':'false'); });
  };
});
document.getElementById('pausa').onclick=function(){ J.pausa=!J.pausa; this.textContent=J.pausa?'Continuar':'Pausar'; };
var ult=0;
function laco(ts){
  if(!ult)ult=ts; var dt=Math.min(0.1,(ts-ult)/1000); ult=ts;
  if(!J.pausa){ var n=Math.max(1,Math.round(J.vel*dt*6)); for(var i=0;i<n;i++) passo(dt/n); }
  desenhar();
  if(J.tick%6===0) painel();
  requestAnimationFrame(laco);
}
if(!CASA.length||!ELENCO.length){ selo.textContent='A casa nao carregou: falta o arquivo bbr-dados.js nesta pasta.'; }
else { selo.textContent='Casa e elenco carregados: '+CASA.length+' pecas, '+IDS.length+' moradores.'; setTimeout(function(){selo.style.display='none';},2200); }
painel();
requestAnimationFrame(laco);
})();
