// De Olho Colatina — modo demonstração local (localStorage).
// Na versão pública, troque a camada de dados pelo Supabase
// (ver supabase/schema.sql e o README). Nenhuma chave secreta aqui.
"use strict";
const $ = (s) => document.querySelector(s);
const LS_OCC = "deolho.occurrences.v1";
const LS_IDEAS = "deolho.ideas.v1";
const LS_USER = "deolho.user.v1";
const DAY = 86400000;
const now = Date.now();

// Status honesto da comunicação com a prefeitura.
// Postar no De Olho NÃO é protocolar na prefeitura.
const CITY_STATUS = {
  deolho:      { label: "Só no De Olho", hint: "Ainda não foi encaminhada à prefeitura." },
  lote:        { label: "Encaminhada no lote semanal", hint: "Incluída no resumo semanal enviado à Ouvidoria." },
  protocolada: { label: "Protocolada na prefeitura", hint: "Registrada oficialmente na prefeitura." },
  respondida:  { label: "Respondida pela prefeitura", hint: "A prefeitura respondeu; aguardando a solução." }
};
const IDEA_STATUS = {
  votacao:     "Em votação",
  encaminhada: "Encaminhada à prefeitura",
  analise:     "Em análise",
  aprovada:    "Aprovada",
  inviavel:    "Não viável"
};

const EXAMPLES = [
  ["Buraco na via","Buraco grande perto da ponte","Centro","Av. Getúlio Vargas",31,14,"lote",""],
  ["Iluminação pública","Lâmpada queimada há semanas","São Silvano","Av. Silvio Avidos",18,9,"protocolada","2026/1842"],
  ["Limpeza / lixo","Entulho acumulado na esquina","Vila Nova","Rua principal",12,7,"deolho",""],
  ["Mato alto / poda","Mato tomando a calçada","Maria das Graças","Perto da escola",45,21,"respondida","2026/1507"],
  ["Esgoto / água","Vazamento de esgoto na rua","Honório Fraga","Rua de baixo",8,5,"deolho",""],
  ["Calçada","Calçada quebrada, risco de queda","Centro","Perto do mercado",60,3,"protocolada","2026/1201"]
].map((e,i)=>({id:"ex"+i,example:true,category:e[0],title:e[1],description:"Registro de exemplo para demonstrar o contador de dias.",
  neighborhood:e[2],address:e[3],photo:null,createdAt:now-e[4]*DAY,supports:e[5],supportedBy:[],
  cityStatus:e[6],protocol:e[7],forwardedAt:e[6]==="lote"?now-2*DAY:null,
  respondedAt:e[6]==="respondida"?now-3*DAY:null,
  status:"open",resolvedAt:null,
  author:"Equipe De Olho (exemplo)",authorEmail:"",lastConfirmedAt:now-DAY,
  lat:-19.538+(i-2.5)*0.006,lng:-40.630+(i%3-1)*0.008}));

const IDEA_EXAMPLES = [
  ["Praça com iluminação e bancos no bairro","Transformar o terreno vazio em praça com iluminação, bancos e lixeiras.","Vila Nova",42,"votacao",20],
  ["Ciclovia ligando o Centro a São Silvano","Faixa segura para bicicleta no trajeto mais usado por quem vai ao trabalho.","São Silvano",67,"encaminhada",35],
  ["Mutirão mensal de limpeza do rio","Calendário fixo de limpeza das margens com voluntários e apoio da prefeitura.","Centro",28,"votacao",12],
  ["Ponto de ônibus coberto na avenida","Cobertura e banco no ponto mais usado pelos estudantes.","Maria das Graças",15,"analise",50]
].map((e,i)=>({id:"idea-ex"+i,example:true,title:e[0],description:e[1],neighborhood:e[2],
  photo:null,votes:e[3],votedBy:[],status:e[4],createdAt:now-e[5]*DAY,
  author:"Equipe De Olho (exemplo)",authorEmail:""}));

let occurrences = load(LS_OCC, null);
if (!occurrences) { occurrences = EXAMPLES; save(); }
occurrences.forEach(migrateOccurrence);
let ideas = load(LS_IDEAS, null);
if (!ideas) { ideas = IDEA_EXAMPLES; saveIdeas(); }
let user = load(LS_USER, null);
let duplicateAcknowledged = false;

function migrateOccurrence(o){
  if (!o.cityStatus) o.cityStatus = o.reported ? "protocolada" : "deolho";
  if (o.forwardedAt === undefined) o.forwardedAt = null;
  if (o.respondedAt === undefined) o.respondedAt = null;
  return o;
}
function load(k,f){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):f; }catch{ return f; } }
function save(){ localStorage.setItem(LS_OCC, JSON.stringify(occurrences)); }
function saveIdeas(){ localStorage.setItem(LS_IDEAS, JSON.stringify(ideas)); }
function esc(s){ return String(s??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function norm(s){ return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim(); }
function daysOpen(o){ const end=o.status==="resolved"&&o.resolvedAt?o.resolvedAt:Date.now(); return Math.max(0,Math.floor((end-o.createdAt)/DAY)); }
function ago(ts){ const d=Math.floor((Date.now()-ts)/DAY); return d<=0?"hoje":d===1?"ontem":`há ${d} dias`; }
// Peso da demanda: apoio da comunidade + tempo esperando.
function priorityScore(o){ return o.supports*2 + daysOpen(o); }
function priorityIds(){
  return new Set(occurrences.filter(o=>o.status==="open")
    .sort((a,b)=>priorityScore(b)-priorityScore(a)).slice(0,5).map(o=>o.id));
}

function renderAuth(){
  const area=$("#auth-area");
  if(user){ area.innerHTML=`<p>Olá, <strong>${esc(user.name)}</strong>! <button id="logout">Sair</button></p>`;
    $("#logout").onclick=()=>{user=null;localStorage.removeItem(LS_USER);renderAll();};
    $("#register-hint").textContent="Você está logado: pode registrar, apoiar, confirmar demandas e propor ideias.";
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

// ---------- Abas ----------
document.querySelectorAll("[data-tab]").forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b===btn));
    ["demandas","ideias","resumo"].forEach(t=>{ $("#tab-"+t).hidden = t!==btn.dataset.tab; });
    if(btn.dataset.tab==="demandas") renderAll();
  };
});

// ---------- Aviso de ocorrência parecida ----------
function similarOccurrences(category, neighborhood, address){
  const nb=norm(neighborhood), ad=norm(address);
  if(!category || (!nb && !ad)) return [];
  const adTokens=new Set(ad.split(/\W+/).filter(w=>w.length>3));
  return occurrences.filter(o=>{
    if(o.status!=="open" || o.category!==category) return false;
    if(nb && norm(o.neighborhood)===nb) return true;
    if(adTokens.size && norm(o.address).split(/\W+/).some(w=>adTokens.has(w))) return true;
    return false;
  }).sort((a,b)=>priorityScore(b)-priorityScore(a)).slice(0,3);
}
function checkDuplicates(){
  const form=$("#occurrence-form"); const f=new FormData(form);
  const sim=similarOccurrences(f.get("category"), f.get("neighborhood"), f.get("address"));
  const box=$("#duplicate-warning");
  duplicateAcknowledged=false;
  $("#occurrence-submit").textContent="Registrar demanda";
  if(!sim.length){ box.hidden=true; box.innerHTML=""; return sim; }
  box.hidden=false;
  box.innerHTML=`<strong>Já existe demanda parecida em aberto.</strong>
    Se for o mesmo problema, apoie com “Eu também vi” em vez de duplicar —
    uma demanda com peso vale mais que várias repetidas.
    ${sim.map(o=>`<p>• <strong>${esc(o.title)}</strong> — ${esc(o.neighborhood)}${o.address?", "+esc(o.address):""}
      · ${daysOpen(o)} dia(s) · ${o.supports} apoio(s)
      <button type="button" data-support="${o.id}">Eu também vi (${o.supports})</button></p>`).join("")}
    <p class="hint">Se for outro problema, é só enviar de novo para confirmar o registro.</p>`;
  box.querySelectorAll("[data-support]").forEach(b=>b.onclick=()=>support(b.dataset.support));
  return sim;
}
["category","neighborhood","address"].forEach(name=>{
  const el=$("#occurrence-form").elements[name];
  el.addEventListener("input",checkDuplicates);
  el.addEventListener("change",checkDuplicates);
});

$("#occurrence-form").addEventListener("submit",(ev)=>{
  ev.preventDefault(); if(!requireLogin()) return;
  const f=new FormData(ev.target);
  const sim=similarOccurrences(f.get("category"), f.get("neighborhood"), f.get("address"));
  if(sim.length && !duplicateAcknowledged){
    checkDuplicates(); duplicateAcknowledged=true;
    $("#occurrence-submit").textContent="É outro problema — registrar mesmo assim";
    $("#duplicate-warning").scrollIntoView({behavior:"smooth",block:"center"});
    return;
  }
  const file=f.get("photo");
  const reported=f.get("reported")==="on";
  const create=(photo)=>{
    occurrences.unshift({id:"o"+Date.now(),example:false,category:f.get("category"),title:f.get("title"),
      description:f.get("description"),neighborhood:f.get("neighborhood"),address:f.get("address"),
      photo,createdAt:Date.now(),supports:0,supportedBy:[],
      cityStatus:reported?"protocolada":"deolho",protocol:f.get("protocol")||"",
      forwardedAt:null,respondedAt:null,status:"open",resolvedAt:null,
      author:user.name,authorEmail:user.email,
      lastConfirmedAt:Date.now(),lat:-19.538+(Math.random()-.5)*.02,lng:-40.630+(Math.random()-.5)*.02});
    save(); ev.target.reset(); duplicateAcknowledged=false;
    $("#duplicate-warning").hidden=true; renderAll();
    alert(reported
      ? "Demanda registrada e marcada como protocolada na prefeitura."
      : "Demanda registrada no De Olho. Atenção: postar aqui não é protocolar na prefeitura — ela entra no resumo semanal ou você pode comunicar pelo canal oficial.");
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
function advanceCityStatus(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  const order=["deolho","lote","protocolada","respondida"];
  const next=order[order.indexOf(o.cityStatus)+1];
  if(!next) return;
  if(next==="protocolada"){
    o.protocol=prompt("Número do protocolo na prefeitura (opcional):",o.protocol||"")||o.protocol;
  }
  if(next==="lote") o.forwardedAt=Date.now();
  if(next==="respondida") o.respondedAt=Date.now();
  o.cityStatus=next; save(); renderAll();
}
function cityStatusHtml(o){
  if(o.status==="resolved") return `<p class="hint">✅ Resolvida${o.protocol?" · protocolo "+esc(o.protocol):""}</p>`;
  const st=CITY_STATUS[o.cityStatus]||CITY_STATUS.deolho;
  const extra=[
    o.cityStatus==="lote"&&o.forwardedAt?`encaminhada ${ago(o.forwardedAt)}`:"",
    o.protocol?`protocolo ${esc(o.protocol)}`:"",
    o.cityStatus==="respondida"&&o.respondedAt?`respondida ${ago(o.respondedAt)}`:""
  ].filter(Boolean).join(" · ");
  return `<p class="city-status"><span class="badge city-${o.cityStatus}">${st.label}</span>
    <span class="hint">${st.hint}${extra?" ("+extra+")":""}</span></p>`;
}

// ---------- Ideias pra cidade ----------
$("#idea-form").addEventListener("submit",(ev)=>{
  ev.preventDefault(); if(!requireLogin()) return;
  const f=new FormData(ev.target); const file=f.get("photo");
  const create=(photo)=>{
    ideas.unshift({id:"idea"+Date.now(),example:false,title:f.get("title"),
      description:f.get("description"),neighborhood:f.get("neighborhood"),photo,
      votes:0,votedBy:[],status:"votacao",createdAt:Date.now(),
      author:user.name,authorEmail:user.email});
    saveIdeas(); ev.target.reset(); renderAll();
  };
  if(file&&file.size){ const r=new FileReader(); r.onload=()=>create(r.result); r.readAsDataURL(file); }
  else create(null);
});
function voteIdea(id){
  if(!requireLogin()) return;
  const idea=ideas.find(x=>x.id===id); if(!idea) return;
  const i=idea.votedBy.indexOf(user.email);
  if(i>=0){ idea.votedBy.splice(i,1); idea.votes--; }
  else { idea.votedBy.push(user.email); idea.votes++; }
  saveIdeas(); renderAll();
}
function setIdeaStatus(id,status){
  if(!requireLogin()) return;
  const idea=ideas.find(x=>x.id===id); if(!idea) return;
  idea.status=status; saveIdeas(); renderAll();
}
function renderIdeas(){
  const list=[...ideas].sort((a,b)=>b.votes-a.votes||a.createdAt-b.createdAt);
  $("#ideas").innerHTML=list.length?list.map((idea,i)=>`
    <article class="card">
      ${idea.photo?`<img src="${idea.photo}" alt="Foto da ideia">`:""}
      <p><span class="badge">#${i+1} mais votada</span>
      <span class="badge idea-${idea.status}">${IDEA_STATUS[idea.status]}</span>
      ${idea.example?`<span class="badge example">EXEMPLO</span>`:""}</p>
      <h3>${esc(idea.title)}</h3>
      <p>${esc(idea.description)}</p>
      <p><strong>${esc(idea.neighborhood)}</strong></p>
      <p class="hint">Proposta por ${esc(idea.author)} · ${ago(idea.createdAt)}</p>
      <button data-vote="${idea.id}">${user&&idea.votedBy.includes(user.email)?"✓ Você votou":"Votar nesta ideia"} (${idea.votes})</button>
      <label class="hint">Status (curadoria)
        <select data-idea-status="${idea.id}">
          ${Object.entries(IDEA_STATUS).map(([v,l])=>`<option value="${v}" ${v===idea.status?"selected":""}>${l}</option>`).join("")}
        </select>
      </label>
    </article>`).join(""):`<p class="hint">Nenhuma ideia ainda. Proponha a primeira!</p>`;
  document.querySelectorAll("[data-vote]").forEach(b=>b.onclick=()=>voteIdea(b.dataset.vote));
  document.querySelectorAll("[data-idea-status]").forEach(s=>s.onchange=()=>setIdeaStatus(s.dataset.ideaStatus,s.value));
}

// ---------- Resumo semanal para a prefeitura ----------
function weeklyPriorities(){
  return occurrences.filter(o=>o.status==="open"&&o.cityStatus!=="respondida")
    .sort((a,b)=>priorityScore(b)-priorityScore(a)).slice(0,10);
}
function weeklySummaryText(){
  const list=weeklyPriorities();
  const today=new Date().toLocaleDateString("pt-BR");
  const lines=[`DE OLHO COLATINA — Resumo semanal de demandas (${today})`,
    "A cidade cuidando da cidade. Demandas prioritárias da comunidade, agrupadas para a Ouvidoria.",
    "Postar no De Olho não substitui o protocolo oficial; este resumo organiza a demanda para encaminhamento em lote.",""];
  const byNeighborhood={};
  list.forEach(o=>{ (byNeighborhood[o.neighborhood]??=[]).push(o); });
  Object.entries(byNeighborhood).forEach(([nb,items])=>{
    lines.push(`BAIRRO: ${nb}`);
    items.forEach(o=>{
      lines.push(`- [${o.category}] ${o.title}${o.address?" — "+o.address:""} | ${daysOpen(o)} dia(s) em aberto | ${o.supports} morador(es) confirmaram (“eu também vi”) | situação: ${CITY_STATUS[o.cityStatus].label}${o.protocol?" | protocolo "+o.protocol:""}`);
    });
    lines.push("");
  });
  if(!list.length) lines.push("Nenhuma demanda prioritária em aberto nesta semana.");
  lines.push(`Total: ${list.length} demanda(s) prioritária(s). Gerado pelo De Olho Colatina.`);
  return lines.join("\n");
}
function renderSummary(){
  $("#weekly-summary").value=weeklySummaryText();
  const list=weeklyPriorities();
  $("#summary-list").innerHTML=list.length?list.map(o=>`
    <p>• <strong>${esc(o.title)}</strong> — ${esc(o.neighborhood)} · ${esc(o.category)}
    · ${daysOpen(o)} dia(s) · ${o.supports} apoio(s)
    · <span class="badge city-${o.cityStatus}">${CITY_STATUS[o.cityStatus].label}</span></p>`).join("")
    :`<p class="hint">Nenhuma demanda prioritária em aberto.</p>`;
}
$("#copy-summary").onclick=async()=>{
  const text=$("#weekly-summary").value;
  try{ await navigator.clipboard.writeText(text); alert("Resumo copiado! É só colar no WhatsApp/e-mail da Ouvidoria."); }
  catch{ $("#weekly-summary").select(); document.execCommand("copy"); alert("Resumo copiado!"); }
};
$("#print-summary").onclick=()=>window.print();
$("#mark-forwarded").onclick=()=>{
  if(!requireLogin()) return;
  const list=weeklyPriorities().filter(o=>o.cityStatus==="deolho");
  if(!list.length){ alert("Nenhuma demanda nova para marcar: as prioritárias já foram encaminhadas ou protocoladas."); return; }
  if(!confirm(`Marcar ${list.length} demanda(s) como “Encaminhada no lote semanal”?`)) return;
  list.forEach(o=>{ o.cityStatus="lote"; o.forwardedAt=Date.now(); });
  save(); renderAll();
  alert("Pronto: demandas marcadas como encaminhadas no lote semanal.");
};

// ---------- Mapa e lista principal ----------
let map,markers;
function renderMap(list){
  if(typeof L==="undefined") return;
  if(!map){ map=L.map("map").setView([-19.538,-40.630],13);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(map);
    markers=L.layerGroup().addTo(map); }
  markers.clearLayers();
  list.forEach(o=>{ if(o.lat&&o.lng) L.marker([o.lat,o.lng]).addTo(markers)
    .bindPopup(`<strong>${esc(o.title)}</strong><br>${esc(o.neighborhood)} — ${daysOpen(o)} dia(s) em aberto<br>${CITY_STATUS[o.cityStatus].label}`); });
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
  list.sort((a,b)=>sort==="supports"?b.supports-a.supports
    :sort==="new"?b.createdAt-a.createdAt
    :sort==="days"?daysOpen(b)-daysOpen(a)
    :priorityScore(b)-priorityScore(a));
  const prio=priorityIds();
  $("#occurrences").innerHTML=list.length?list.map(o=>`
    <article class="card">
      ${o.photo?`<img src="${o.photo}" alt="Foto da demanda">`:""}
      <p><span class="badge">${esc(o.category)}</span>
      ${o.example?`<span class="badge example">EXEMPLO</span>`:""}
      ${o.status==="open"&&prio.has(o.id)?`<span class="badge priority">⭐ Prioritária p/ lote</span>`:""}
      ${o.status==="resolved"?`<span class="badge resolved">Resolvida</span>`:""}</p>
      <h3>${esc(o.title)}</h3>
      <p>${esc(o.description)}</p>
      <p><strong>${esc(o.neighborhood)}</strong>${o.address?" — "+esc(o.address):""}</p>
      <p class="days">${o.status==="resolved"?`Resolvida após ${daysOpen(o)} dia(s)`:`${daysOpen(o)} dia(s) em aberto`}</p>
      <p class="hint">Registrado por ${esc(o.author)} · ${ago(o.createdAt)}</p>
      ${cityStatusHtml(o)}
      ${o.status==="open"&&o.lastConfirmedAt?`<p class="hint">Morador confirmou que ainda está assim: ${ago(o.lastConfirmedAt)}</p>`:""}
      <button data-support="${o.id}">Eu também vi (${o.supports})</button>
      ${o.status==="open"?`<button data-resolve="${o.id}">Marcar resolvida</button>`:""}
      ${o.status==="open"&&o.cityStatus!=="respondida"?`<button data-advance="${o.id}">Avançar situação na prefeitura</button>`:""}
    </article>`).join(""):`<p class="hint">Nenhuma demanda neste filtro.</p>`;
  document.querySelectorAll("#occurrences [data-support]").forEach(b=>b.onclick=()=>support(b.dataset.support));
  document.querySelectorAll("[data-resolve]").forEach(b=>b.onclick=()=>resolveOcc(b.dataset.resolve));
  document.querySelectorAll("[data-advance]").forEach(b=>b.onclick=()=>advanceCityStatus(b.dataset.advance));
  renderMap(list);
  const by={};
  occurrences.forEach(o=>{ by[o.neighborhood]=by[o.neighborhood]||{open:0,resolved:0,total:0};
    by[o.neighborhood].total++; by[o.neighborhood][o.status==="resolved"?"resolved":"open"]++; });
  $("#ranking").innerHTML=`<table><tr><th>Bairro</th><th>Em aberto</th><th>Resolvidas</th><th>Total</th></tr>`+
    Object.entries(by).sort((a,b)=>b[1].open-a[1].open)
      .map(([n,v])=>`<tr><td>${esc(n)}</td><td>${v.open}</td><td>${v.resolved}</td><td>${v.total}</td></tr>`).join("")+"</table>";
  renderIdeas();
  renderSummary();
}
["filter-status","filter-category","filter-sort","filter-mine"].forEach(id=>$("#"+id).addEventListener("change",renderAll));
renderAll();
