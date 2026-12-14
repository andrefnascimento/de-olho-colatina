// De Olho Colatina — modo demonstração local (localStorage).
// Na versão pública, troque a camada de dados pelo Supabase
// (ver supabase/schema.sql e o README). Nenhuma chave secreta aqui.
"use strict";
const $ = (s) => document.querySelector(s);
const LS_OCC = "deolho.occurrences.v1";
const LS_USER = "deolho.user.v1";
const DAY = 86400000;
const now = Date.now();

const EXAMPLES = [
  ["Buraco na via","Buraco grande perto da ponte","Centro","Av. Getúlio Vargas",31,14,false],
  ["Iluminação pública","Lâmpada queimada há semanas","São Silvano","Av. Silvio Avidos",18,9,true],
  ["Limpeza / lixo","Entulho acumulado na esquina","Vila Nova","Rua principal",12,7,false],
  ["Mato alto / poda","Mato tomando a calçada","Maria das Graças","Perto da escola",45,21,true],
  ["Esgoto / água","Vazamento de esgoto na rua","Honório Fraga","Rua de baixo",8,5,false],
  ["Calçada","Calçada quebrada, risco de queda","Centro","Perto do mercado",60,3,true]
].map((e,i)=>({id:"ex"+i,example:true,category:e[0],title:e[1],description:"Registro de exemplo para demonstrar o contador de dias.",
  neighborhood:e[2],address:e[3],photo:null,createdAt:now-e[4]*DAY,supports:e[5],supportedBy:[],
  reported:e[6],protocol:"",status:e[7]?"resolved":"open",resolvedAt:e[7]?now-2*DAY:null,
  author:"Equipe De Olho (exemplo)",authorEmail:"",lastConfirmedAt:now-DAY,
  lat:-19.538+(i-2.5)*0.006,lng:-40.630+(i%3-1)*0.008}));

let occurrences = load(LS_OCC, null);
if (!occurrences) { occurrences = EXAMPLES; save(); }
let user = load(LS_USER, null);

function load(k,f){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):f; }catch{ return f; } }
function save(){ localStorage.setItem(LS_OCC, JSON.stringify(occurrences)); }
function esc(s){ return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function daysOpen(o){ const end=o.status==="resolved"&&o.resolvedAt?o.resolvedAt:Date.now(); return Math.max(0,Math.floor((end-o.createdAt)/DAY)); }
function ago(ts){ const d=Math.floor((Date.now()-ts)/DAY); return d<=0?"hoje":d===1?"ontem":`há ${d} dias`; }

function renderAuth(){
  const area=$("#auth-area");
  if(user){ area.innerHTML=`<p>Olá, <strong>${esc(user.name)}</strong>! <button id="logout">Sair</button></p>`;
    $("#logout").onclick=()=>{user=null;localStorage.removeItem(LS_USER);renderAll();};
    $("#register-hint").textContent="Você está logado: pode registrar, apoiar e confirmar demandas.";
  } else {
    area.innerHTML=`<button class="primary" id="open-login">Fazer login</button>`;
    $("#open-login").onclick=()=>$("#login-dialog").showModal();
    $("#register-hint").textContent="Para registrar, faça seu login — é rapidinho e ajuda a saber quem registrou cada demanda.";
  }
}
function requireLogin(){ if(user) return true; $("#login-dialog").showModal(); return false; }

$("#google-login").onclick=()=>{ $("#google-note").hidden=false; };
$("#login-cancel").onclick=()=>$("#login-dialog").close();
$("#login-form").addEventListener("submit",(ev)=>{
  const f=new FormData(ev.target);
  user={name:String(f.get("name")).trim(),email:String(f.get("email")).trim().toLowerCase()};
  localStorage.setItem(LS_USER,JSON.stringify(user)); renderAll();
});

$("#occurrence-form").addEventListener("submit",(ev)=>{
  ev.preventDefault(); if(!requireLogin()) return;
  const f=new FormData(ev.target); const file=f.get("photo");
  const create=(photo)=>{
    occurrences.unshift({id:"o"+Date.now(),example:false,category:f.get("category"),title:f.get("title"),
      description:f.get("description"),neighborhood:f.get("neighborhood"),address:f.get("address"),
      photo,createdAt:Date.now(),supports:0,supportedBy:[],reported:f.get("reported")==="on",
      protocol:f.get("protocol")||"",status:"open",resolvedAt:null,author:user.name,authorEmail:user.email,
      lastConfirmedAt:Date.now(),lat:-19.538+(Math.random()-.5)*.02,lng:-40.630+(Math.random()-.5)*.02});
    save(); ev.target.reset(); renderAll();
  };
  if(file&&file.size){ const r=new FileReader(); r.onload=()=>create(r.result); r.readAsDataURL(file); }
  else create(null);
});

function support(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  const already=o.supportedBy.includes(user.email);
  if(o.status==="open"&&daysOpen(o)>=7){
    const still=confirm("Você passou por lá — ainda está assim?\n\nOK = sim, continua igual.\nCancelar = só apoiar, sem confirmar o estado atual.");
    if(still) o.lastConfirmedAt=Date.now();
  }
  if(!already){ o.supportedBy.push(user.email); o.supports++; }
  save(); renderAll();
}
function resolveOcc(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  if(!confirm("Marcar esta demanda como resolvida?")) return;
  o.status="resolved"; o.resolvedAt=Date.now(); save(); renderAll();
}
function reportCity(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  o.reported=true; o.protocol=prompt("Número do protocolo (opcional):",o.protocol||"")||o.protocol;
  save(); renderAll();
}

let map,markers;
function renderMap(list){
  if(typeof L==="undefined") return;
  if(!map){ map=L.map("map").setView([-19.538,-40.630],13);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(map);
    markers=L.layerGroup().addTo(map); }
  markers.clearLayers();
  list.forEach(o=>{ if(o.lat&&o.lng) L.marker([o.lat,o.lng]).addTo(markers)
    .bindPopup(`<strong>${esc(o.title)}</strong><br>${esc(o.neighborhood)} — ${daysOpen(o)} dia(s) em aberto`); });
}

function renderAll(){
  renderAuth();
  const cats=[...new Set(occurrences.map(o=>o.category))];
  const sel=$("#filter-category"); const cur=sel.value;
  sel.innerHTML=`<option value="">Todas as categorias</option>`+cats.map(c=>`<option ${c===cur?"selected":""}>${esc(c)}</option>`).join("");
  let list=occurrences.filter(o=>
    (!$("#filter-status").value||o.status===$("#filter-status").value)&&
    (!sel.value||o.category===sel.value)&&
    (!$("#filter-mine").checked||(user&&o.authorEmail===user.email)));
  const sort=$("#filter-sort").value;
  list.sort((a,b)=>sort==="supports"?b.supports-a.supports:sort==="new"?b.createdAt-a.createdAt:daysOpen(b)-daysOpen(a));
  $("#occurrences").innerHTML=list.length?list.map(o=>`
    <article class="card">
      ${o.photo?`<img src="${o.photo}" alt="Foto da demanda">`:""}
      <p><span class="badge">${esc(o.category)}</span>
      ${o.example?`<span class="badge example">EXEMPLO</span>`:""}
      ${o.status==="resolved"?`<span class="badge resolved">Resolvida</span>`:""}</p>
      <h3>${esc(o.title)}</h3>
      <p>${esc(o.description)}</p>
      <p><strong>${esc(o.neighborhood)}</strong>${o.address?" — "+esc(o.address):""}</p>
      <p class="days">${o.status==="resolved"?`Resolvida após ${daysOpen(o)} dia(s)`:`${daysOpen(o)} dia(s) em aberto`}</p>
      <p class="hint">Registrado por ${esc(o.author)} · ${ago(o.createdAt)}</p>
      <p class="hint">${o.reported?`Prefeitura comunicada${o.protocol?" · protocolo "+esc(o.protocol):""}`:"Prefeitura ainda não comunicada"}</p>
      ${o.status==="open"&&o.lastConfirmedAt?`<p class="hint">Morador confirmou que ainda está assim: ${ago(o.lastConfirmedAt)}</p>`:""}
      <button data-support="${o.id}">Eu também vi (${o.supports})</button>
      ${o.status==="open"?`<button data-resolve="${o.id}">Marcar resolvida</button>`:""}
      ${!o.reported?`<button data-report="${o.id}">Já comuniquei a prefeitura</button>`:""}
    </article>`).join(""):`<p class="hint">Nenhuma demanda neste filtro.</p>`;
  document.querySelectorAll("[data-support]").forEach(b=>b.onclick=()=>support(b.dataset.support));
  document.querySelectorAll("[data-resolve]").forEach(b=>b.onclick=()=>resolveOcc(b.dataset.resolve));
  document.querySelectorAll("[data-report]").forEach(b=>b.onclick=()=>reportCity(b.dataset.report));
  renderMap(list);
  const by={};
  occurrences.forEach(o=>{ by[o.neighborhood]=by[o.neighborhood]||{open:0,resolved:0,total:0};
    by[o.neighborhood].total++; by[o.neighborhood][o.status==="resolved"?"resolved":"open"]++; });
  $("#ranking").innerHTML=`<table><tr><th>Bairro</th><th>Em aberto</th><th>Resolvidas</th><th>Total</th></tr>`+
    Object.entries(by).sort((a,b)=>b[1].open-a[1].open)
      .map(([n,v])=>`<tr><td>${esc(n)}</td><td>${v.open}</td><td>${v.resolved}</td><td>${v.total}</td></tr>`).join("")+"</table>";
}
["filter-status","filter-category","filter-sort","filter-mine"].forEach(id=>$("#"+id).addEventListener("change",renderAll));
renderAll();
