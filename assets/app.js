// De Olho Colatina — dados reais via Supabase quando assets/config.js
// está preenchido; sem config, modo demonstração local (localStorage).
// Só a chave publicável/anon vai aqui; nenhuma chave secreta.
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

// Coordenadas dos exemplos: pontos reais em terra firme (ruas/bairros de
// Colatina conferidos em 14/12/2026) — nada de pino dentro do rio Doce.
const EXAMPLES = [
  ["Buraco na via","Buraco grande perto da ponte","Centro","Av. Getúlio Vargas",31,14,"lote","",-19.53633,-40.63001],
  ["Iluminação pública","Lâmpada queimada há semanas","São Silvano","Av. Sílvio Ávidos",18,9,"protocolada","2026/1842",-19.51957,-40.63972],
  ["Limpeza / lixo","Entulho acumulado na esquina","Vila Nova","Rua principal",12,7,"deolho","",-19.54023,-40.63471],
  ["Mato alto / poda","Mato tomando a calçada","Maria das Graças","Av. Brasil, perto da escola",45,21,"respondida","2026/1507",-19.51897,-40.62228],
  ["Esgoto / água","Vazamento de esgoto na rua","Honório Fraga","Av. Nossa Senhora da Penha",8,5,"deolho","",-19.52917,-40.66717],
  ["Calçada","Calçada quebrada, risco de queda","Centro","Praça Frei José",60,3,"protocolada","2026/1201",-19.53717,-40.63069]
].map((e,i)=>({id:"ex"+i,example:true,category:e[0],title:e[1],description:"Registro de exemplo para demonstrar o contador de dias.",
  neighborhood:e[2],address:e[3],photo:null,createdAt:now-e[4]*DAY,supports:e[5],supportedBy:[],
  cityStatus:e[6],protocol:e[7],forwardedAt:e[6]==="lote"?now-2*DAY:null,
  respondedAt:e[6]==="respondida"?now-3*DAY:null,
  status:i===5?"resolved":"open",resolvedAt:i===5?now-5*DAY:null,
  author:"Equipe De Olho (exemplo)",authorEmail:"",lastConfirmedAt:now-DAY,
  lat:e[8],lng:e[9],locExact:true}));

const IDEA_EXAMPLES = [
  ["Praça com iluminação e bancos no bairro","Transformar o terreno vazio em praça com iluminação, bancos e lixeiras.","Vila Nova",42,"votacao",20],
  ["Ciclovia ligando o Centro a São Silvano","Faixa segura para bicicleta no trajeto mais usado por quem vai ao trabalho.","São Silvano",67,"encaminhada",35],
  ["Mutirão mensal de limpeza do rio","Calendário fixo de limpeza das margens com voluntários e apoio da prefeitura.","Centro",28,"votacao",12],
  ["Ponto de ônibus coberto na avenida","Cobertura e banco no ponto mais usado pelos estudantes.","Maria das Graças",15,"analise",50]
].map((e,i)=>({id:"idea-ex"+i,example:true,title:e[0],description:e[1],neighborhood:e[2],
  photo:null,votes:e[3],votedBy:[],status:e[4],createdAt:now-e[5]*DAY,
  author:"Equipe De Olho (exemplo)",authorEmail:""}));

const CFG = window.DE_OLHO_CONFIG || {};
const REMOTE = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY &&
  !CFG.SUPABASE_URL.includes("SEU-PROJETO") && window.supabase);
const sb = REMOTE ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;

let showingExamples=false;
let occurrences = REMOTE ? EXAMPLES : load(LS_OCC, null);
if(REMOTE) showingExamples=true;
if (!REMOTE && !occurrences) { occurrences = EXAMPLES; save(); }
occurrences.forEach(migrateOccurrence);
let ideas = REMOTE ? [] : load(LS_IDEAS, null);
if (!REMOTE && !ideas) { ideas = IDEA_EXAMPLES; saveIdeas(); }
let user = REMOTE ? null : load(LS_USER, null);

// ---------- Supabase (dados reais) ----------
function photoUrl(path){
  return path ? sb.storage.from("occurrence-photos").getPublicUrl(path).data.publicUrl : null;
}
async function fetchRemote(){
  const [occ, sup, photos, id, votes] = await Promise.all([
    sb.from("occurrences").select("*, profiles!occurrences_author_id_fkey(display_name)").order("created_at",{ascending:false}),
    sb.from("supports").select("occurrence_id,user_id,still_there"),
    sb.from("occurrence_photos").select("occurrence_id,storage_path,is_after_photo"),
    sb.from("ideas").select("*, profiles!ideas_author_id_fkey(display_name)").order("created_at",{ascending:false}),
    sb.from("idea_votes").select("idea_id,user_id")
  ]);
  const err = occ.error || sup.error || photos.error || id.error || votes.error;
  if(err){ console.error("Supabase:", err.message);
    alert("Não consegui carregar os dados do banco agora ("+err.message+"). Tente recarregar a página."); return; }
  occurrences = occ.data.map(o=>{
    const mySup = sup.data.filter(x=>x.occurrence_id===o.id);
    const ph = photos.data.find(x=>x.occurrence_id===o.id && !x.is_after_photo);
    return { id:o.id, example:false, category:o.category, title:o.title,
      description:o.description||"", neighborhood:o.neighborhood, address:o.address||"",
      photo:ph?photoUrl(ph.storage_path):null, createdAt:Date.parse(o.created_at),
      supports:mySup.length, supportedBy:mySup.map(x=>x.user_id),
      cityStatus:o.city_status||"deolho", protocol:o.protocol||"",
      forwardedAt:o.forwarded_at?Date.parse(o.forwarded_at):null,
      respondedAt:o.responded_at?Date.parse(o.responded_at):null,
      status:o.status, resolvedAt:o.resolved_at?Date.parse(o.resolved_at):null,
      author:o.profiles?.display_name||"Morador", authorEmail:"", authorId:o.author_id,
      lastConfirmedAt:o.last_confirmed_at?Date.parse(o.last_confirmed_at):Date.parse(o.created_at),
      lat:o.latitude, lng:o.longitude,
      locExact:o.latitude!=null&&o.longitude!=null };
  });
  showingExamples = occurrences.length===0;
  if(showingExamples) occurrences = EXAMPLES;
  ideas = id.data.map(i=>{
    const myVotes = votes.data.filter(x=>x.idea_id===i.id);
    return { id:i.id, example:false, title:i.title, description:i.description,
      neighborhood:i.neighborhood, photo:i.photo_path?photoUrl(i.photo_path):null,
      votes:myVotes.length, votedBy:myVotes.map(x=>x.user_id), status:i.status,
      createdAt:Date.parse(i.created_at),
      author:i.profiles?.display_name||"Morador", authorEmail:"", authorId:i.author_id };
  });
  renderAll();
}
async function ensureProfile(u, name){
  const display = name || u.user_metadata?.full_name || u.user_metadata?.name ||
    (u.email||"Morador").split("@")[0];
  await sb.from("profiles").upsert({id:u.id, display_name:display});
  return display;
}
async function setRemoteUser(session, name){
  if(!session?.user){ user=null; renderAll(); return; }
  const display = await ensureProfile(session.user, name);
  user = {id:session.user.id, name:display, email:session.user.email||""};
  renderAll();
}
async function uploadPhoto(file, folder){
  if(!file || !file.size) return null;
  const ext = (file.name.split(".").pop()||"jpg").toLowerCase();
  const path = `${folder}/${user.id}/${Date.now()}.${ext}`;
  const {error} = await sb.storage.from("occurrence-photos").upload(path, file);
  if(error){ alert("A foto não subiu ("+error.message+"), mas o registro continua sem foto."); return null; }
  return path;
}
function remoteError(error, what){
  if(error){ alert(what+": "+error.message); return true; } return false;
}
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
  return new Set(occurrences.filter(o=>!o.example&&o.status==="open")
    .sort((a,b)=>priorityScore(b)-priorityScore(a)).slice(0,5).map(o=>o.id));
}

function renderAuth(){
  const area=$("#auth-area");
  if(user){ area.innerHTML=`<p>Olá, <strong>${esc(user.name)}</strong>! <button id="logout">Sair</button></p>`;
    $("#logout").onclick=async()=>{ if(REMOTE) await sb.auth.signOut();
      user=null;localStorage.removeItem(LS_USER);renderAll(); };
    $("#register-hint").textContent="Você está logado: pode registrar, apoiar e confirmar demandas.";
  } else {
    area.innerHTML=`<button class="primary" id="open-login">Fazer login</button>`;
    $("#open-login").onclick=()=>$("#login-dialog").showModal();
    $("#register-hint").textContent="Para registrar, faça seu login — é rapidinho e ajuda a saber quem registrou cada demanda.";
  }
}
function requireLogin(){ if(user) return true; $("#login-dialog").showModal(); return false; }
function renderStats(){
  const box=$("#city-stats"); if(!box) return;
  const open=occurrences.filter(o=>o.status==="open").length;
  const resolved=occurrences.filter(o=>o.status==="resolved").length;
  const supports=occurrences.reduce((a,o)=>a+(o.supports||0),0);
  box.innerHTML=`
    <div class="stat"><strong>${open}</strong><span>em aberto</span></div>
    <div class="stat"><strong>${resolved}</strong><span>resolvidas</span></div>
    <div class="stat"><strong>${supports}</strong><span>apoios</span></div>
    ${showingExamples?`<p class="stats-note">👀 Números dos exemplos fictícios — ainda não são demandas reais.</p>`:""}`;
  ["pending-badge","pending-badge-mobile"].forEach(id=>{
    const b=document.getElementById(id); if(!b) return;
    b.hidden=open===0; b.textContent=open;
  });
}
function activateTab(name){
  document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));
  ["demandas","ideias","resumo"].forEach(t=>{ $("#tab-"+t).hidden = t!==name; });
}
// Telas separadas estilo aplicativo (Início, Demandas, Registrar, Mapa, Mais)
let currentScreen="inicio";
function showScreen(name){
  currentScreen=name;
  const mapPanel=document.getElementById("mapa");
  const slot=document.getElementById("map-slot");
  const home=document.getElementById("map-home");
  if(mapPanel&&slot&&home){
    if(name==="mapa") slot.appendChild(mapPanel); else home.appendChild(mapPanel);
  }
  document.querySelectorAll("[data-screen]").forEach(el=>{
    el.hidden=!el.dataset.screen.split(" ").includes(name);
  });
  const eb=document.getElementById("examples-banner"); if(eb&&!showingExamples) eb.hidden=true;
  document.querySelectorAll("[data-screen-nav]").forEach(b=>
    b.classList.toggle("active",b.dataset.screenNav===name));
  window.scrollTo({top:0,behavior:"smooth"});
  if(map) setTimeout(()=>map.invalidateSize(),80);
}
document.querySelectorAll("[data-screen-nav]").forEach(btn=>{
  btn.onclick=()=>showScreen(btn.dataset.screenNav);
});

$("#google-login").onclick=async()=>{
  if(!REMOTE){ $("#google-note").hidden=false; return; }
  const {error}=await sb.auth.signInWithOAuth({provider:"google",
    options:{redirectTo:location.href.split("#")[0]}});
  if(error){ $("#google-note").hidden=false;
    $("#google-note").textContent="Login Google ainda não ativado no Supabase ("+error.message+"). Use e-mail e senha abaixo."; }
};
$("#login-cancel").onclick=()=>$("#login-dialog").close();
$("#login-form").addEventListener("submit",async(ev)=>{
  ev.preventDefault();
  const f=new FormData(ev.target);
  const name=String(f.get("name")).trim();
  const email=String(f.get("email")).trim().toLowerCase();
  const password=String(f.get("password"));
  if(!REMOTE){
    user={name,email}; localStorage.setItem(LS_USER,JSON.stringify(user));
    $("#login-dialog").close(); renderAll(); return;
  }
  let {data,error}=await sb.auth.signInWithPassword({email,password});
  if(error){ // conta nova: cria e entra
    ({data,error}=await sb.auth.signUp({email,password,
      options:{data:{full_name:name},emailRedirectTo:location.href.split("#")[0]}}));
    if(error){ alert("Não consegui entrar/criar a conta: "+error.message); return; }
    if(!data.session){ alert("Conta criada! Confirme pelo e-mail que enviamos e depois faça login."); return; }
  }
  await setRemoteUser(data.session, name);
  $("#login-dialog").close();
});

// ---------- Abas ----------
document.querySelectorAll("[data-tab]").forEach(btn=>{
  btn.onclick=()=>{
    activateTab(btn.dataset.tab);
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


// ---------- Localização do problema (GPS ou pino no mapa) ----------
// A localização é pedida SÓ quando a pessoa toca no botão, é a do problema
// (não rastreia ninguém) e fica salva como latitude/longitude exatas, para
// o pino do mapa cair no local certo — não sorteado, não no rio.
let pickedLocation=null; // {lat,lng,source:"gps"|"mapa",accuracy}
let pickMap=null, pickMarker=null;
function setLocationStatus(msg){ const el=$("#location-status"); if(el) el.textContent=msg; }
function clearPickedLocation(){
  pickedLocation=null;
  if(pickMarker&&pickMap){ pickMap.removeLayer(pickMarker); pickMarker=null; }
  const box=$("#pick-map"); if(box) box.hidden=true;
  const clear=$("#clear-location"); if(clear) clear.hidden=true;
  setLocationStatus("");
}
function ensurePickMap(center){
  const box=$("#pick-map"); if(!box||typeof L==="undefined") return false;
  box.hidden=false;
  if(!pickMap){
    pickMap=L.map("pick-map").setView(center,16);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(pickMap);
    pickMap.on("click",e=>setPickedLocation(e.latlng.lat,e.latlng.lng,"mapa",null,false));
  } else pickMap.setView(center,Math.max(pickMap.getZoom(),16));
  setTimeout(()=>pickMap.invalidateSize(),60);
  return true;
}
async function fillAddressFromCoords(lat,lng){
  // Reverse geocoding gratuito (OpenStreetMap/Nominatim). Se falhar, a
  // pessoa preenche bairro/endereço na mão — o pino exato já está salvo.
  try{
    const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      {headers:{"Accept-Language":"pt-BR"}});
    if(!r.ok) return;
    const a=(await r.json()).address||{};
    const form=$("#occurrence-form");
    const bairro=a.suburb||a.neighbourhood||a.city_district||"";
    const rua=[a.road,a.house_number].filter(Boolean).join(", ");
    if(bairro&&!form.elements.neighborhood.value.trim()){ form.elements.neighborhood.value=bairro; checkDuplicates(); }
    if(rua&&!form.elements.address.value.trim()) form.elements.address.value=rua;
    if(bairro||rua) setLocationStatus(`📍 Local marcado${pickedLocation&&pickedLocation.accuracy?` (precisão ~${Math.round(pickedLocation.accuracy)} m)`:""}: ${[rua,bairro].filter(Boolean).join(" — ")}. Arraste o pino se precisar corrigir.`);
  }catch{ /* sem internet p/ geocodificar: segue manual */ }
}
function setPickedLocation(lat,lng,source,accuracy,fillAddress=true){
  pickedLocation={lat,lng,source,accuracy};
  if(ensurePickMap([lat,lng])){
    if(!pickMarker){
      pickMarker=L.marker([lat,lng],{draggable:true}).addTo(pickMap)
        .bindPopup("Local do problema — arraste para corrigir");
      pickMarker.on("dragend",()=>{ const p=pickMarker.getLatLng();
        setPickedLocation(p.lat,p.lng,"mapa",null,false); });
    } else pickMarker.setLatLng([lat,lng]);
  }
  const clear=$("#clear-location"); if(clear) clear.hidden=false;
  setLocationStatus(source==="gps"
    ? `📍 Localização capturada pelo GPS${accuracy?` (precisão ~${Math.round(accuracy)} m)`:""}. Confira o pino e arraste se precisar corrigir.`
    : "📍 Local marcado no mapa. Arraste o pino para ajustar no ponto exato.");
  if(fillAddress) fillAddressFromCoords(lat,lng);
}
$("#use-gps").onclick=()=>{
  if(!("geolocation" in navigator)){
    setLocationStatus("Este aparelho/navegador não tem GPS disponível. Toque em “Escolher no mapa” ou preencha bairro e endereço.");
    return;
  }
  setLocationStatus("📡 Procurando sua localização… autorize o GPS se o celular perguntar.");
  navigator.geolocation.getCurrentPosition(
    pos=>setPickedLocation(pos.coords.latitude,pos.coords.longitude,"gps",pos.coords.accuracy),
    err=>{
      setLocationStatus(err.code===err.PERMISSION_DENIED
        ? "GPS não autorizado — sem problema: toque em “Escolher no mapa” e marque o local, ou preencha bairro e endereço (o pino fica aproximado)."
        : "Não consegui pegar o GPS agora. Toque em “Escolher no mapa” e marque o local, ou preencha bairro e endereço.");
    },
    {enableHighAccuracy:true,timeout:15000,maximumAge:0});
};
$("#pick-on-map").onclick=()=>{
  const center=pickedLocation?[pickedLocation.lat,pickedLocation.lng]:[-19.529,-40.636];
  if(ensurePickMap(center))
    setLocationStatus("🗺️ Toque no mapa bem no local do problema para marcar o pino. Depois dá para arrastar e corrigir.");
  else setLocationStatus("Mapa não carregou agora. Preencha bairro e endereço — o pino fica aproximado no centro do bairro.");
};
$("#clear-location").onclick=clearPickedLocation;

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
  if(REMOTE){
    (async()=>{
      const {data,error}=await sb.from("occurrences").insert({
        author_id:user.id, category:f.get("category"), title:f.get("title"),
        description:f.get("description"), neighborhood:f.get("neighborhood"),
        address:f.get("address"),
        city_status:reported?"protocolada":"deolho",
        reported_to_city_hall:reported, protocol:f.get("protocol")||null,
        latitude:pickedLocation?pickedLocation.lat:null, longitude:pickedLocation?pickedLocation.lng:null
      }).select().single();
      if(remoteError(error,"Não consegui registrar")) return;
      const path=await uploadPhoto(file,"occurrences");
      if(path) await sb.from("occurrence_photos").insert({occurrence_id:data.id,storage_path:path});
      ev.target.reset(); duplicateAcknowledged=false; $("#duplicate-warning").hidden=true;
      clearPickedLocation();
      await fetchRemote();
      alert(reported?"Demanda registrada e marcada como protocolada na prefeitura."
        :"Demanda registrada no De Olho. Atenção: postar aqui não é protocolar na prefeitura — ela entra no resumo semanal ou você pode comunicar pelo canal oficial.");
    })();
    return;
  }
  const create=(photo)=>{
    occurrences.unshift({id:"o"+Date.now(),example:false,category:f.get("category"),title:f.get("title"),
      description:f.get("description"),neighborhood:f.get("neighborhood"),address:f.get("address"),
      photo,createdAt:Date.now(),supports:0,supportedBy:[],
      cityStatus:reported?"protocolada":"deolho",protocol:f.get("protocol")||"",
      forwardedAt:null,respondedAt:null,status:"open",resolvedAt:null,
      author:user.name,authorEmail:user.email,
      lastConfirmedAt:Date.now(),lat:pickedLocation?pickedLocation.lat:null,lng:pickedLocation?pickedLocation.lng:null,locExact:!!pickedLocation});
    save(); ev.target.reset(); duplicateAcknowledged=false;
    $("#duplicate-warning").hidden=true; clearPickedLocation(); renderAll();
    alert(reported
      ? "Demanda registrada e marcada como protocolada na prefeitura."
      : "Demanda registrada no De Olho. Atenção: postar aqui não é protocolar na prefeitura — ela entra no resumo semanal ou você pode comunicar pelo canal oficial.");
  };
  if(file&&file.size){ const r=new FileReader(); r.onload=()=>create(r.result); r.readAsDataURL(file); }
  else create(null);
});

async function support(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  if(o.example){ alert("Este é um exemplo fictício para mostrar como funciona. Registre uma demanda real para participar!"); return; }
  if(REMOTE){
    let still=false;
    if(o.status==="open"&&daysOpen(o)>=7)
      still=confirm("Você passou por lá — ainda está assim?\n\nOK = sim, continua igual.\nCancelar = só apoiar, sem confirmar o estado atual.");
    const {error}=await sb.from("supports").upsert(
      {occurrence_id:id,user_id:user.id,still_there:still});
    if(remoteError(error,"Não consegui registrar o apoio")) return;
    if(still) await sb.from("occurrences").update({last_confirmed_at:new Date().toISOString()}).eq("id",id);
    await fetchRemote(); return;
  }
  const already=o.supportedBy.includes(user.email);
  if(o.status==="open"&&daysOpen(o)>=7){
    const still=confirm("Você passou por lá — ainda está assim?\n\nOK = sim, continua igual.\nCancelar = só apoiar, sem confirmar o estado atual.");
    if(still) o.lastConfirmedAt=Date.now();
  }
  if(!already){ o.supportedBy.push(user.email); o.supports++; }
  save(); renderAll();
}
async function resolveOcc(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  if(o.example){ alert("Este é um exemplo fictício para mostrar como funciona. Registre uma demanda real para participar!"); return; }
  if(!confirm("Marcar esta demanda como resolvida?")) return;
  if(REMOTE){
    const {error}=await sb.from("occurrences")
      .update({status:"resolved",resolved_at:new Date().toISOString()}).eq("id",id);
    if(remoteError(error,"Não consegui marcar resolvida (só o autor pode)")) return;
    await fetchRemote(); return;
  }
  o.status="resolved"; o.resolvedAt=Date.now(); save(); renderAll();
}
async function advanceCityStatus(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  if(o.example){ alert("Este é um exemplo fictício para mostrar como funciona. Registre uma demanda real para participar!"); return; }
  const order=["deolho","lote","protocolada","respondida"];
  const next=order[order.indexOf(o.cityStatus)+1];
  if(!next) return;
  if(next==="protocolada"){
    o.protocol=prompt("Número do protocolo na prefeitura (opcional):",o.protocol||"")||o.protocol;
  }
  if(REMOTE){
    const patch={city_status:next,protocol:o.protocol||null,
      reported_to_city_hall:next==="protocolada"||next==="respondida"};
    if(next==="lote") patch.forwarded_at=new Date().toISOString();
    if(next==="respondida") patch.responded_at=new Date().toISOString();
    const {error}=await sb.from("occurrences").update(patch).eq("id",id);
    if(remoteError(error,"Não consegui atualizar a situação (só o autor pode)")) return;
    await fetchRemote(); return;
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
  if(REMOTE){
    (async()=>{
      const path=await uploadPhoto(file,"ideas");
      const {error}=await sb.from("ideas").insert({
        author_id:user.id,title:f.get("title"),description:f.get("description"),
        neighborhood:f.get("neighborhood"),photo_path:path});
      if(remoteError(error,"Não consegui propor a ideia")) return;
      ev.target.reset(); await fetchRemote();
    })();
    return;
  }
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
async function voteIdea(id){
  if(!requireLogin()) return;
  const idea=ideas.find(x=>x.id===id); if(!idea) return;
  if(REMOTE){
    const voted=idea.votedBy.includes(user.id);
    const {error}=voted
      ? await sb.from("idea_votes").delete().eq("idea_id",id).eq("user_id",user.id)
      : await sb.from("idea_votes").insert({idea_id:id,user_id:user.id});
    if(remoteError(error,"Não consegui registrar o voto")) return;
    await fetchRemote(); return;
  }
  const i=idea.votedBy.indexOf(user.email);
  if(i>=0){ idea.votedBy.splice(i,1); idea.votes--; }
  else { idea.votedBy.push(user.email); idea.votes++; }
  saveIdeas(); renderAll();
}
async function setIdeaStatus(id,status){
  if(!requireLogin()) return;
  const idea=ideas.find(x=>x.id===id); if(!idea) return;
  if(REMOTE){
    const patch={status};
    if(status==="encaminhada") patch.forwarded_at=new Date().toISOString();
    const {error}=await sb.from("ideas").update(patch).eq("id",id);
    if(remoteError(error,"Não consegui mudar o status (só o autor pode)")) return;
    await fetchRemote(); return;
  }
  idea.status=status; saveIdeas(); renderAll();
}
function renderIdeas(){
  const source=ideas.length?ideas:IDEA_EXAMPLES;
  const list=[...source].sort((a,b)=>b.votes-a.votes||a.createdAt-b.createdAt);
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
      <button type="button" disabled title="Votação em breve">💡 Votar — em breve (${idea.votes})</button>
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
  return occurrences.filter(o=>!o.example&&o.status==="open"&&o.cityStatus!=="respondida")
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
$("#mark-forwarded").onclick=async()=>{
  if(!requireLogin()) return;
  const list=weeklyPriorities().filter(o=>o.cityStatus==="deolho");
  if(!list.length){ alert("Nenhuma demanda nova para marcar: as prioritárias já foram encaminhadas ou protocoladas."); return; }
  if(!confirm(`Marcar ${list.length} demanda(s) como “Encaminhada no lote semanal”?`)) return;
  if(REMOTE){
    const {error}=await sb.from("occurrences")
      .update({city_status:"lote",forwarded_at:new Date().toISOString()})
      .in("id",list.map(o=>o.id));
    if(remoteError(error,"Não consegui marcar o lote (só o autor de cada demanda pode)")) return;
    await fetchRemote();
  } else {
    list.forEach(o=>{ o.cityStatus="lote"; o.forwardedAt=Date.now(); });
    save(); renderAll();
  }
  alert("Pronto: demandas marcadas como encaminhadas no lote semanal.");
};

// ---------- Mapa (pinos / agrupado / calor) e gráfico por bairro ----------
// Centros aproximados de bairros conhecidos, usados só quando a
// ocorrência não tem coordenada própria.
const NEIGHBORHOOD_CENTERS = {
  "centro":[-19.53633,-40.63001], "sao silvano":[-19.51957,-40.63972],
  "maria das gracas":[-19.51897,-40.62228], "honorio fraga":[-19.52917,-40.66717],
  "vila nova":[-19.54023,-40.63471], "sao vicente":[-19.541,-40.636],
  "operario":[-19.533,-40.638], "columbia":[-19.518,-40.626],
  "bela vista":[-19.543,-40.618], "santa helena":[-19.527,-40.633],
  "luiz iglesias":[-19.551,-40.633], "ayrton senna":[-19.557,-40.645]
};
function occurrenceCoords(o){
  const lat=Number(o.lat), lng=Number(o.lng);
  if(Number.isFinite(lat)&&Number.isFinite(lng)&&lat&&lng) return [lat,lng];
  const center=NEIGHBORHOOD_CENTERS[norm(o.neighborhood)];
  if(!center) return null;
  // Pequeno espalhamento determinístico p/ não empilhar tudo no mesmo ponto.
  const seed=[...String(o.id)].reduce((a,c)=>a+c.charCodeAt(0),0);
  return [center[0]+((seed%17)-8)*0.00035, center[1]+((seed%13)-6)*0.00035];
}
let map, pinLayer, clusterLayer, heatLayer, mapMode="cluster", lastMapList=[];
document.querySelectorAll("[data-map-mode]").forEach(btn=>{
  btn.onclick=()=>{
    mapMode=btn.dataset.mapMode;
    document.querySelectorAll("[data-map-mode]").forEach(b=>b.classList.toggle("active",b===btn));
    renderMap(lastMapList);
  };
});
function renderMap(list){
  lastMapList=list;
  const empty=$("#map-empty");
  if(typeof L==="undefined"){ if(empty) empty.hidden=false; return; }
  if(!map){
    map=L.map("map").setView([-19.529,-40.636],12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(map);
    pinLayer=L.layerGroup();
    clusterLayer=(typeof L.markerClusterGroup==="function")?L.markerClusterGroup():L.layerGroup();
    heatLayer=null;
  }
  pinLayer.clearLayers(); clusterLayer.clearLayers();
  if(heatLayer){ map.removeLayer(heatLayer); heatLayer=null; }
  [pinLayer,clusterLayer].forEach(l=>{ if(map.hasLayer(l)) map.removeLayer(l); });
  const points=[];
  list.forEach(o=>{
    const coords=occurrenceCoords(o); if(!coords) return;
    points.push({o,coords});
    const popup=`${o.example?"<strong>EXEMPLO</strong><br>":""}<strong>${esc(o.title)}</strong><br>${o.locExact?"📍 Local exato do problema":"📍 Local aproximado (centro do bairro)"}<br>${esc(o.neighborhood)} — ${o.status==="resolved"?"resolvida":daysOpen(o)+" dia(s) em aberto"}<br>${o.status==="resolved"?"✅ Resolvida":CITY_STATUS[o.cityStatus].label}<br>${o.supports} morador(es) confirmaram`;
    L.marker(coords).addTo(pinLayer).bindPopup(popup);
    L.marker(coords).addTo(clusterLayer).bindPopup(popup);
  });
  if(empty) empty.hidden=points.length>0;
  if(mapMode==="heat"){
    const heatPoints=points.filter(p=>p.o.status==="open")
      .map(p=>[p.coords[0],p.coords[1],Math.min(1,0.35+p.o.supports*0.08)]);
    if(typeof L.heatLayer==="function"&&heatPoints.length){
      heatLayer=L.heatLayer(heatPoints,{radius:32,blur:22,maxZoom:16,
        gradient:{0.2:"#7ec3e8",0.45:"#ffd166",0.7:"#ff8c42",1:"#e75480"}}).addTo(map);
    } else if(empty){ empty.hidden=false;
      empty.textContent="Nenhuma demanda em aberto para acender o mapa de calor ainda. Conforme os moradores registrarem, as áreas que mais precisam vão aparecer aqui."; }
  } else if(mapMode==="pins"){ pinLayer.addTo(map); }
  else { clusterLayer.addTo(map); }
  if(points.length){
    const bounds=L.latLngBounds(points.map(p=>p.coords));
    map.fitBounds(bounds.pad(0.15),{maxZoom:15});
  }
  setTimeout(()=>map.invalidateSize(),50);
}
function renderNeighborhoodChart(){
  const category=$("#filter-category").value;
  const by={};
  occurrences.filter(o=>!category||o.category===category).forEach(o=>{
    by[o.neighborhood]=by[o.neighborhood]||{open:0,resolved:0,total:0};
    by[o.neighborhood].total++;
    by[o.neighborhood][o.status==="resolved"?"resolved":"open"]++;
  });
  const rows=Object.entries(by).sort((a,b)=>b[1].total-a[1].total||b[1].open-a[1].open);
  const box=$("#ranking");
  if(!rows.length){
    box.innerHTML=`<p class="hint">Ainda não há demandas registradas${category?" nesta categoria":""}. Conforme a cidade for registrando, o gráfico mostra de relance quais bairros mais precisam de atenção — e quais já estão sendo resolvidos.</p>`;
    return;
  }
  const max=Math.max(...rows.map(([,v])=>v.total));
  box.innerHTML=rows.map(([name,v])=>`
    <div class="chart-row">
      <div class="chart-label">${esc(name)}</div>
      <div class="chart-bar" role="img" aria-label="${esc(name)}: ${v.open} em aberto, ${v.resolved} resolvidas, ${v.total} no total">
        <div class="seg-open" style="width:${(v.open/max)*100}%"></div>
        <div class="seg-resolved" style="width:${(v.resolved/max)*100}%"></div>
      </div>
      <div class="chart-total">${v.open} aberta(s) · ${v.resolved} resolvida(s) · <strong>${v.total}</strong></div>
    </div>`).join("");
}

function renderAll(){
  const eb=$("#examples-banner"); if(eb) eb.hidden=!(showingExamples && ["inicio","demandas","mapa"].includes(currentScreen));
  renderAuth();
  renderStats();
  const cats=[...new Set(occurrences.map(o=>o.category))];
  const sel=$("#filter-category"); const cur=sel.value;
  sel.innerHTML=`<option value="">Todas as categorias</option>`+cats.map(c=>`<option ${c===cur?"selected":""}>${esc(c)}</option>`).join("");
  let list=occurrences.filter(o=>
    (!$("#filter-status").value||o.status===$("#filter-status").value)&&
    (!sel.value||o.category===sel.value)&&
    (!$("#filter-mine").checked||(user&&(o.authorEmail===user.email||o.authorId===user.id))));
  const sort=$("#filter-sort").value;
  list.sort((a,b)=>sort==="supports"?b.supports-a.supports
    :sort==="new"?b.createdAt-a.createdAt
    :sort==="days"?daysOpen(b)-daysOpen(a)
    :priorityScore(b)-priorityScore(a));
  const prio=priorityIds();
  $("#occurrences").innerHTML=list.length?list.map(o=>`
    <article class="card">
      ${o.photo?`<img src="${o.photo}" alt="Foto da demanda">`:`<div class="card-art" aria-hidden="true">${{"Buraco na via":"🕳️","Iluminação pública":"💡","Limpeza / lixo":"🧹","Esgoto / água":"🚰","Mato alto / poda":"🌿","Calçada":"🚶"}[o.category]||"📍"}</div>`}
      <p><span class="badge">${esc(o.category)}</span>
      ${o.example?`<span class="badge example">EXEMPLO</span>`:""}
      ${o.status==="open"&&prio.has(o.id)?`<span class="badge priority">⭐ Prioritária p/ lote</span>`:""}
      ${o.status==="resolved"?`<span class="badge resolved">Resolvida</span>`:""}</p>
      <h3>${esc(o.title)}</h3>
      <p><strong>${esc(o.neighborhood)}</strong>${o.address?" — "+esc(o.address):""}</p>
      <p class="days">${o.status==="resolved"?`Resolvida após ${daysOpen(o)} dia(s)`:`${daysOpen(o)} dia(s) em aberto`}</p>
      <button data-support="${o.id}">Eu também vi (${o.supports})</button>
      <details><summary>Ver detalhes</summary>
      <p>${esc(o.description)}</p>
      <p class="hint">Registrado por ${esc(o.author)} · ${ago(o.createdAt)}</p>
      ${cityStatusHtml(o)}
      ${o.status==="open"&&o.lastConfirmedAt?`<p class="hint">Morador confirmou que ainda está assim: ${ago(o.lastConfirmedAt)}</p>`:""}
      </details>
      ${o.status==="open"?`<button data-resolve="${o.id}">Marcar resolvida</button>`:""}
      ${o.status==="open"&&o.cityStatus!=="respondida"?`<button data-advance="${o.id}">Avançar situação na prefeitura</button>`:""}
    </article>`).join(""):`<p class="hint">Nenhuma demanda neste filtro.</p>`;
  document.querySelectorAll("#occurrences [data-support]").forEach(b=>b.onclick=()=>support(b.dataset.support));
  document.querySelectorAll("[data-resolve]").forEach(b=>b.onclick=()=>resolveOcc(b.dataset.resolve));
  document.querySelectorAll("[data-advance]").forEach(b=>b.onclick=()=>advanceCityStatus(b.dataset.advance));
  renderMap(list);
  renderNeighborhoodChart();
  renderIdeas();
  renderSummary();
}
["filter-status","filter-category","filter-sort","filter-mine"].forEach(id=>$("#"+id).addEventListener("change",renderAll));
renderAll();
if(REMOTE){
  sb.auth.getSession().then(({data})=>setRemoteUser(data.session));
  sb.auth.onAuthStateChange((_event,session)=>setRemoteUser(session));
  fetchRemote();
}

/* Mascote: voz só ao tocar; animação leve carregada depois da tela abrir. */
(function(){
  var mascot=document.getElementById("mascot");
  if(!mascot) return;
  function falar(){
    try{
      if(!("speechSynthesis" in window)) return;
      speechSynthesis.cancel();
      var u=new SpeechSynthesisUtterance("Vou fazer a minha parte!");
      u.lang="pt-BR"; u.rate=1.02; u.pitch=1.1;
      var voz=speechSynthesis.getVoices().find(function(v){return v.lang&&v.lang.toLowerCase().indexOf("pt")===0;});
      if(voz) u.voice=voz;
      speechSynthesis.speak(u);
    }catch(e){}
  }
  mascot.addEventListener("click",falar);
  mascot.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();falar();}});
  var reduzir=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  var conn=navigator.connection||{};
  var fraco=conn.saveData||/^(slow-)?2g$/.test(conn.effectiveType||"");
  if(reduzir||fraco) return;
  var carregado=false;
  function tocar(v){
    v.muted=true; v.setAttribute("muted",""); v.setAttribute("playsinline","");
    v.hidden=false;
    var p=v.play();
    if(p&&p.catch) p.catch(function(){
      /* Se o autoplay for barrado, tenta de novo no primeiro toque na tela. */
      var retomar=function(){ v.hidden=false; var q=v.play(); if(q&&q.catch) q.catch(function(){}); };
      document.addEventListener("touchstart",retomar,{once:true,passive:true});
      document.addEventListener("click",retomar,{once:true});
    });
  }
  function carregar(){
    if(carregado) return; carregado=true;
    var s=document.createElement("script");
    s.src="assets/mascote-animado.js?v=20261214-selo2";
    s.onload=function(){
      var v=document.getElementById("mascot-video");
      if(!v||!window.MASCOTE_VIDEO_B64) return;
      try{
        /* Safari/iOS não toca vídeo em data URI grande: converte para Blob URL. */
        var bin=atob(window.MASCOTE_VIDEO_B64);
        var bytes=new Uint8Array(bin.length);
        for(var i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
        v.src=URL.createObjectURL(new Blob([bytes],{type:"video/mp4"}));
      }catch(e){
        v.src="data:video/mp4;base64,"+window.MASCOTE_VIDEO_B64;
      }
      v.addEventListener("canplay",function(){ tocar(v); },{once:true});
      v.addEventListener("loadeddata",function(){ tocar(v); },{once:true});
      v.addEventListener("error",function(){ v.hidden=true; });
      v.load();
      /* Rede de segurança: se canplay não disparar, tenta tocar mesmo assim. */
      setTimeout(function(){ if(v.paused) tocar(v); },2500);
    };
    s.onerror=function(){ carregado=false; };
    document.body.appendChild(s);
  }
  /* Carrega logo após a tela abrir, sem depender de requestIdleCallback
     (que o Safari antigo não tem). */
  if(document.readyState==="complete") setTimeout(carregar,500);
  else window.addEventListener("load",function(){ setTimeout(carregar,500); });
  setTimeout(carregar,3000);
})();
