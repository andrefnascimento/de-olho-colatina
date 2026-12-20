// De Olho Colatina — dados reais via Supabase quando assets/config.js
// está preenchido; sem config, modo demonstração local (localStorage).
// Só a chave publicável/anon vai aqui; nenhuma chave secreta.
"use strict";
// Recarregar abre no topo da Início (CQ Andre 15/12/2026): a página
// "ia pulando" e às vezes caía no mapa/fim da aba porque o navegador
// restaurava a rolagem antiga e o conteúdo assíncrono (dados, prévia,
// login) deslocava tudo. Restauração manual + topo instantâneo na
// abertura; link direto intencional (?registrar, retorno de login)
// continua caindo onde deve.
const INTENTIONAL_ENTRY=window.__deOlhoIntentionalEntry===true;
if("scrollRestoration" in history) history.scrollRestoration="manual";
function scrollTopInstant(){
  const el=document.documentElement, prev=el.style.scrollBehavior;
  el.style.scrollBehavior="auto"; window.scrollTo(0,0);
  el.style.scrollBehavior=prev;
}
if(!INTENTIONAL_ENTRY) scrollTopInstant();
const $ = (s) => document.querySelector(s);
const LS_OCC = "deolho.occurrences.v1";
const LS_IDEAS = "deolho.ideas.v1";
const LS_USER = "deolho.user.v1";
const DAY = 86400000;
const now = Date.now();

// Status honesto da comunicação com a prefeitura.
// Postar no De Olho NÃO é protocolar na prefeitura.
const CITY_STATUS = {
  deolho:      { label: "Só no De Olho", hint: "Ainda não encaminhada à prefeitura." },
  lote:        { label: "No lote · Ouvidoria", hint: "Incluída em lote enviado à Ouvidoria, aguardando protocolo no Fala.BR." },
  protocolada: { label: "Protocolada · Fala.BR", hint: "Protocolada na Ouvidoria pelo canal oficial Fala.BR." },
  respondida:  { label: "Respondida pela Ouvidoria", hint: "Aguardando a solução." }
};
// Ícone de cada tipo de demanda: pino do mapa, card e legenda (lote CQ 14/12/2026).
const CATEGORY_ICONS = {"Buraco na via":"🕳️","Iluminação pública":"💡","Limpeza / lixo":"🧹",
  "Esgoto / água":"🚰","Mato alto / poda":"🌿","Calçada":"🚶",
  "Manutenção / reparo":"🛠️","Outro":"📍"};
const categoryIcon = c => CATEGORY_ICONS[c] || "📍";
// Contador honesto (Andre 14/12/2026): o relógio mede desde o
// registro e até a confirmação — nunca inventa quando o problema
// nasceu nem o dia exato em que a prefeitura resolveu.
const EXISTING_FOR = {
  recent:"começou há pouco",
  weeks:"há algumas semanas",
  months:"há alguns meses",
  long:"há mais de 6 meses"
};
// Bairros conhecidos para o autopreenchimento (a pessoa pode escrever livre).
const KNOWN_NEIGHBORHOODS = ["Centro","São Silvano","Maria das Graças","Honório Fraga",
  "Vila Nova","São Vicente","Operário","Colúmbia","Bela Vista","Santa Helena",
  "Luiz Iglesias","Ayrton Senna","Vila Lenira","Santos Dumont","São Marcos",
  "Carlos Germano Naumann","Fioravante Marino","Mário Giurizatto","Nossa Senhora Aparecida",
  "Aeroporto","Barbados","Córrego do Ouro","Gordiano Guimarães","Itapina","Lacê","Moacir Brotas",
  "Vista do Sol","Recanto","Vista da Serra","Morada do Sol","15 de Outubro"];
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
  existingFor:i===3?"months":"",afterPhoto:null,afterPhotoPath:null,
  resolvedSignals:0,resolvedSignalBy:[],
  lat:e[8],lng:e[9],locExact:true}));

const IDEA_EXAMPLES = [
  ["Abrigo no ponto de ônibus do Vista do Sol","Cobertura com sombra e banco para quem espera o ônibus no sol e na chuva.","Vista do Sol",72,"votacao",12],
  ["Praça com iluminação e bancos no bairro","Transformar o terreno vazio em praça com iluminação, bancos e lixeiras.","Vila Nova",42,"votacao",20],
  ["Mutirão mensal de limpeza do rio","Calendário fixo de limpeza das margens com voluntários e apoio da prefeitura.","Centro",28,"votacao",12],
  ["Ciclovia ligando o Centro a São Silvano","Faixa segura para bicicleta no trajeto mais usado por quem vai ao trabalho.","São Silvano",18,"analise",35]
].map((e,i)=>({id:"idea-ex"+i,example:true,title:e[0],description:e[1],neighborhood:e[2],
  photo:null,votes:e[3],votedBy:[],status:e[4],createdAt:now-e[5]*DAY,
  author:"Equipe De Olho (exemplo)",authorEmail:""}));

const CFG = window.DE_OLHO_CONFIG || {};
const REMOTE = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY &&
  !CFG.SUPABASE_URL.includes("SEU-PROJETO") && window.supabase);
const sb = REMOTE ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
  auth:{ persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, flowType:"implicit" }
}) : null;

// Sem piscar exemplos (Andre 14/12/2026): no modo real a página nasce
// neutra, carregando, e os exemplos só entram se o banco responder
// vazio de verdade — nunca antes da primeira resposta do Supabase.
let showingExamples=false;
let dataLoading=REMOTE; // só até a primeira resposta do banco
let pendingDemandId=new URLSearchParams(location.search).get("demanda"); // link direto ?demanda=id (texto do lote)
// Link direto (CQ Andre 17/12/2026): abrir o card uma vez só não basta.
// Login (getSession/onAuthStateChange) e a chegada dos dados re-renderizam
// a lista DEPOIS da abertura e fechavam os detalhes, apagavam o destaque e
// deslocavam a rolagem — a pessoa caía "no card e ficava assim apenas".
// Por isso o alvo fica ativo por alguns segundos e é reaplicado a cada
// render, até a pessoa navegar/rolar por conta própria.
let directDemandId=pendingDemandId;
// Visao exclusiva (Andre 17/12/2026, testando no PC como a Ouvidoria):
// link ?demanda=id mostra SOMENTE aquela demanda na tela, tipo aba
// exclusiva — sem cair no meio da lista com marcacao que some ao rolar.
// Botao "Ver todas as demandas" volta pra lista normal.
let exclusiveDemandId=pendingDemandId;
if(!exclusiveDemandId){ try{ exclusiveDemandId=sessionStorage.getItem("deolho.exclusiveAfterLogin");
  sessionStorage.removeItem("deolho.exclusiveAfterLogin");
  if(exclusiveDemandId) pendingDemandId=exclusiveDemandId; }catch(e){} }
function exitExclusiveDemand(){
  exclusiveDemandId=null; pendingDemandId=null; directDemandId=null;
  highlightedDemandId=null;
  try{ const u=new URL(location.href); u.searchParams.delete("demanda");
    history.replaceState(null,"",u.pathname+u.search+u.hash); }catch(e){}
}
let directDemandUserMoved=false;
let directDemandTimersFor=null;
let applyingDirectDemand=false;
let highlightedDemandId=null;
// Detalhes abertos sobrevivem a re-render (login, dados, apoio etc.).
const openDetailsIds=new Set();
document.addEventListener("toggle",ev=>{
  const d=ev.target;
  if(!d||d.tagName!=="DETAILS") return;
  const card=d.closest&&d.closest("[data-occurrence-card]");
  if(!card) return;
  const id=card.dataset.occurrenceCard;
  if(d.open) openDetailsIds.add(id);
  else{ openDetailsIds.delete(id);
    if(id===directDemandId&&id!==exclusiveDemandId) directDemandUserMoved=true; }
},true);
["wheel","touchmove"].forEach(evt=>window.addEventListener(evt,()=>{
  if(directDemandId) directDemandUserMoved=true;
},{passive:true}));
window.addEventListener("keydown",ev=>{
  if(directDemandId&&["ArrowDown","ArrowUp","PageDown","PageUp","Home","End"," "].includes(ev.key))
    directDemandUserMoved=true;
});
let dataLoadError=false;
let supportedOnly=false; // filtro "👀 apoios" vindo dos números da home
let occurrences = REMOTE ? [] : load(LS_OCC, null);
if (!REMOTE && !occurrences) { occurrences = EXAMPLES; save(); }
occurrences.forEach(migrateOccurrence);
let ideas = REMOTE ? [] : load(LS_IDEAS, null);
if (!REMOTE && !ideas) { ideas = IDEA_EXAMPLES; saveIdeas(); }
let user = REMOTE ? null : load(LS_USER, null);
let userRole = null; // "master" | "moderador" | null (morador)
const isModerator = () => userRole==="master" || userRole==="moderador";
// Autonomia do autor (14/12/2026): quem registrou não apoia a própria
// demanda e pode excluir a própria. No modo local, o autor é o e-mail.
const isOwnOccurrence = o => !!user && !o.example &&
  (o.authorId===user.id || (!!o.authorEmail && o.authorEmail===user.email));
// Excluir pelo autor só no começo (14/12/2026): menos de 24h E zero
// apoios. Depois a demanda é patrimônio da comunidade: corrigir é
// editar (livre); sair do ar é pela moderação, com motivo registrado.
const canDeleteOwn = o => isOwnOccurrence(o) &&
  (Date.now()-o.createdAt) < DAY && (o.supports||0)===0;
function editedLabel(o){
  if(!o.editedAt || o.editedAt<=o.createdAt+60000) return "";
  const d=new Date(o.editedAt);
  const dd=String(d.getDate()).padStart(2,"0"), mm=String(d.getMonth()+1).padStart(2,"0");
  return `✏️ editada em ${dd}/${mm}`;
}
// Selo de presença GPS (CQ Andre 15/12/2026): valida que a pessoa
// ESTEVE no local (GPS capturado no registro), não só pino intocado.
// O ponto capturado NÃO fica guardado no banco (LGPD): ele só é
// comparado no aparelho durante o registro. Se o pino final foi
// corrigido perto dele (até GPS_PRESENCE_RADIUS_M), o
// selo continua com texto honesto de "ponto ajustado"; arrastado pra
// longe, sem selo — presença falsa não se valida. Pino só de mapa e
// demanda antiga sem origem gravada NÃO ganham selo.
const GPS_PRESENCE_RADIUS_M=150;
function distanceMeters(lat1,lng1,lat2,lng2){
  if([lat1,lng1,lat2,lng2].some(v=>v==null||!isFinite(v))) return null;
  const rad=Math.PI/180, dLat=(lat2-lat1)*rad, dLng=(lng2-lng1)*rad;
  const a=Math.sin(dLat/2)**2+
    Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin(dLng/2)**2;
  return 6371000*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
// Distância entre o pino final e o ponto GPS capturado (null = sem
// ponto GPS gravado; demanda antiga "gps" nasceu com pino = GPS).
function gpsAdjustMeters(o){
  if(!o||o.gpsLat==null||o.gpsLng==null) return null;
  return distanceMeters(o.lat,o.lng,o.gpsLat,o.gpsLng);
}
const hasGpsSeal = o => {
  if(!o||o.example||o.locationSource!=="gps"||o.lat==null||o.lng==null)
    return false;
  const d=gpsAdjustMeters(o);
  return d==null||d<=GPS_PRESENCE_RADIUS_M;
};
const gpsPinAdjusted = o => {
  const d=gpsAdjustMeters(o);
  return d!=null&&d>10&&d<=GPS_PRESENCE_RADIUS_M;
};
function gpsSealShort(o){
  if(!hasGpsSeal(o)) return "";
  return gpsPinAdjusted(o)?"📍 No local (GPS) · ponto ajustado":"📍 GPS no local";
}
function gpsBadgeHtml(o){
  if(!hasGpsSeal(o)) return "";
  const acc=o.gpsAccuracy!=null&&isFinite(o.gpsAccuracy)
    ? `~${Math.max(1,Math.round(o.gpsAccuracy))} m` : "";
  if(gpsPinAdjusted(o)){
    const d=Math.round(gpsAdjustMeters(o));
    return `<span class="badge gps" title="Pessoa esteve no local (GPS${acc?` com precisão de ${acc}`:""}); o pino foi corrigido no mapa, a ~${d} m do ponto capturado">📍 Registrado no local (GPS) · ponto ajustado</span>`;
  }
  return `<span class="badge gps" title="Registrada no local, com a localização do aparelho">📍 Local confirmado por GPS${acc?` · ${acc}`:""}</span>`;
}
// Demanda oculta pela moderação não aparece em lista, mapa, gráfico
// nem estatística — só no painel de moderação.
function visibleOccurrences(){ return occurrences.filter(o=>!o.hidden); }

// ---------- Supabase (dados reais) ----------
function photoUrl(path){
  return path ? sb.storage.from("occurrence-photos").getPublicUrl(path).data.publicUrl : null;
}
// LGPD/segurança (20/12/2026): nunca select("*") em demanda. O ponto
// público do problema (latitude/longitude) continua; o GPS bruto da
// pessoa (gps_latitude/gps_longitude) NÃO é lido pelo cliente.
const OCCURRENCE_PUBLIC_COLUMNS="id,author_id,category,title,description,neighborhood,address,latitude,longitude,city_status,protocol,forwarded_at,responded_at,status,resolved_at,last_confirmed_at,created_at,existing_for,edited_at,location_source,gps_accuracy,is_hidden,hidden_reason,profiles!occurrences_author_id_fkey(display_name)";
const PHOTO_PUBLIC_COLUMNS="id,occurrence_id,storage_path,is_after_photo,sort_order,created_at";
const IDEA_PUBLIC_COLUMNS="id,author_id,title,description,neighborhood,photo_path,status,forwarded_at,created_at,profiles!ideas_author_id_fkey(display_name)";
function mapRemoteOccurrence(o,supData,photosData,signalsData){
    const mySup = supData.filter(x=>x.occurrence_id===o.id);
    const mine = photosData.filter(x=>x.occurrence_id===o.id)
      .sort((a,b)=>((a.sort_order??999)-(b.sort_order??999))
        || String(a.created_at).localeCompare(String(b.created_at))
        || a.storage_path.localeCompare(b.storage_path));
    const gallery = mine.filter(x=>!x.is_after_photo).map(x=>photoUrl(x.storage_path));
    const photoItems = mine.filter(x=>!x.is_after_photo)
      .map(x=>({path:x.storage_path,url:photoUrl(x.storage_path)}));
    const ph = gallery[0]||null;
    const after = mine.filter(x=>x.is_after_photo)
      .sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0]||null;
    const mySignals = signalsData.filter(x=>x.occurrence_id===o.id);
    const photoPaths = mine.map(x=>x.storage_path);
    return { id:o.id, example:false, category:o.category, title:o.title,
      description:o.description||"", neighborhood:o.neighborhood, address:o.address||"",
      photo:ph, photos:gallery, photoItems,
      afterPhoto:after?photoUrl(after.storage_path):null,
      afterPhotoPath:after?after.storage_path:null,
      existingFor:o.existing_for||"",
      resolvedSignals:mySignals.length,
      resolvedSignalBy:mySignals.map(x=>x.user_id),
      createdAt:Date.parse(o.created_at),
      editedAt:o.edited_at?Date.parse(o.edited_at):null,
      supports:mySup.length, supportedBy:mySup.map(x=>x.user_id),
      cityStatus:o.city_status||"deolho", protocol:o.protocol||"",
      forwardedAt:o.forwarded_at?Date.parse(o.forwarded_at):null,
      respondedAt:o.responded_at?Date.parse(o.responded_at):null,
      status:o.status, resolvedAt:o.resolved_at?Date.parse(o.resolved_at):null,
      author:o.profiles?.display_name||"Morador", authorEmail:"", authorId:o.author_id,
      lastConfirmedAt:o.last_confirmed_at?Date.parse(o.last_confirmed_at):Date.parse(o.created_at),
      lat:o.latitude, lng:o.longitude,
      locationSource:o.location_source||"",
      gpsAccuracy:o.gps_accuracy!=null?Number(o.gps_accuracy):null,
      gpsLat:null,gpsLng:null, // GPS bruto não vem do banco (LGPD)
      locExact:o.latitude!=null&&o.longitude!=null,
      hidden:!!o.is_hidden, hiddenReason:o.hidden_reason||"", photoPaths };
}
// Link direto rapido (Andre 17/12/2026, atraso apos o clique): busca
// SO a demanda do link primeiro e renderiza o card exclusivo, sem
// esperar lista/mapa/ideias. A carga completa vem logo depois, em
// segundo plano, e substitui os dados sem sair da visao exclusiva.
async function fetchExclusiveDemandFirst(){
  if(!REMOTE||!exclusiveDemandId) return;
  const id=exclusiveDemandId;
  try{
    const [occ,sup,photos,signals]=await Promise.all([
      sb.from("occurrences").select(OCCURRENCE_PUBLIC_COLUMNS).eq("id",id).maybeSingle(),
      sb.from("supports").select("occurrence_id,user_id,still_there").eq("occurrence_id",id),
      sb.from("occurrence_photos").select(PHOTO_PUBLIC_COLUMNS).eq("occurrence_id",id).order("created_at",{ascending:true}),
      sb.from("resolved_signals").select("occurrence_id,user_id,created_at").eq("occurrence_id",id)
    ]);
    if(exclusiveDemandId!==id) return; // pessoa ja saiu da visao exclusiva
    if(occ.error||!occ.data||occ.data.is_hidden) return; // carga completa decide
    occurrences=[mapRemoteOccurrence(occ.data,sup.data||[],photos.data||[],
      signals&&!signals.error&&signals.data?signals.data:[])];
    showingExamples=false;
    renderAll(); // card ja na tela; dataLoading segue ate a carga completa
  }catch(e){ /* carga completa logo abaixo resolve */ }
}
async function fetchRemote(){
  let occ, sup, photos, id, votes, signals;
  try{ [occ, sup, photos, id, votes, signals] = await Promise.all([
    sb.from("occurrences").select(OCCURRENCE_PUBLIC_COLUMNS).order("created_at",{ascending:false}),
    sb.from("supports").select("occurrence_id,user_id,still_there"),
    sb.from("occurrence_photos").select(PHOTO_PUBLIC_COLUMNS)
      .order("created_at",{ascending:true}),
    sb.from("ideas").select(IDEA_PUBLIC_COLUMNS).order("created_at",{ascending:false}),
    sb.from("idea_votes").select("idea_id,user_id"),
    // Opcional até rodar supabase/contador-honesto.sql: erro aqui
    // não derruba o carregamento, só esconde as sinalizações.
    sb.from("resolved_signals").select("occurrence_id,user_id,created_at")
  ]); }catch(e){
    console.error("Supabase:", e);
    if(dataLoading){ dataLoading=false; dataLoadError=true; renderAll(); }
    alert("Não consegui carregar os dados do banco agora. Tente recarregar a página.");
    return;
  }
  const err = occ.error || sup.error || photos.error || id.error || votes.error;
  if(err){ console.error("Supabase:", err.message);
    if(dataLoading){ dataLoading=false; dataLoadError=true; renderAll(); }
    alert("Não consegui carregar os dados do banco agora ("+err.message+"). Tente recarregar a página."); return; }
  dataLoading=false; dataLoadError=false;
  occurrences = occ.data.map(o=>mapRemoteOccurrence(o,sup.data,photos.data,
    signals&&!signals.error&&signals.data?signals.data:[]));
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
  // LGPD: nome público nunca nasce do e-mail e não é sobrescrito a
  // cada login. Perfil existente manda; novo usa nome informado ou
  // nome da conta Google, senão um rótulo genérico.
  const fallback = String(name || u.user_metadata?.full_name ||
    u.user_metadata?.name || "Morador").trim().slice(0,60) || "Morador";
  try{
    const {data:existing} = await sb.from("profiles")
      .select("display_name").eq("id",u.id).maybeSingle();
    if(existing?.display_name) return existing.display_name;
    const {error} = await sb.from("profiles")
      .insert({id:u.id, display_name:fallback});
    if(error){
      const {data:again} = await sb.from("profiles")
        .select("display_name").eq("id",u.id).maybeSingle();
      if(again?.display_name) return again.display_name;
    }
  }catch(e){ /* perfil é cosmético: nunca derrubar o login por ele */ }
  return fallback;
}
// Retorno do OAuth no iPhone: getSession e onAuthStateChange disparam
// quase juntos e um "sem sessão" atrasado não pode apagar um login que
// acabou de entrar (era o "volta pra inicial deslogado"). Cada chamada
// ganha um número; só a mais recente vale.
let authSeq = 0;
function canonicalSiteUrl(){
  // URL canônica exatamente como liberada no Supabase (sem ?v= de cache,
  // sem index.html): redirect fora da lista faz o Supabase descartar o
  // retorno e cair na inicial sem sessão.
  let p = location.pathname.replace(/index\.html$/,"");
  if(!p.endsWith("/")) p += "/";
  return location.origin + p;
}
async function setRemoteUser(session, name){
  const seq = ++authSeq;
  if(!session?.user){
    // "Sem sessão" só vale se ninguém logou entretanto.
    setTimeout(async()=>{
      if(seq!==authSeq) return;
      try{ const {data}=await sb.auth.getSession();
        if(data.session?.user){ setRemoteUser(data.session); return; } }catch(e){}
      if(seq===authSeq){ user=null; userRole=null; renderAll(); }
    }, 600);
    return;
  }
  const display = await ensureProfile(session.user, name);
  if(seq!==authSeq) return; // chamada mais nova já assumiu
  user = {id:session.user.id, name:display, email:session.user.email||""};
  userRole = null;
  renderAll(); // já aparece logado; papel (master/moderador) entra em seguida
  try{ // sem a tabela de papéis (SQL não rodado), segue como morador
    const {data,error} = await sb.from("user_roles").select("role")
      .eq("user_id",session.user.id).maybeSingle();
    if(seq!==authSeq) return;
    if(!error && data) userRole = data.role;
  }catch(e){ /* painel simplesmente não aparece */ }
  renderAll();
  if(isModerator()) fetchModerationData();
  restoreAfterLogin();
}
async function uploadPhoto(file, folder, quiet){
  if(!file || !file.size) return null;
  // Só sobe imagem já preparada/recomprimida (sem EXIF): tipo e
  // tamanho validados aqui e também no SQL do bucket.
  const type=(file.type||"").toLowerCase();
  const extByType={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
  if(!extByType[type] || file.size>2*1024*1024){
    if(!quiet) alert("Essa foto não foi enviada: formato ou tamanho fora do permitido.");
    return null;
  }
  const ext = extByType[type];
  // Sufixo aleatório: até 3 fotos no mesmo milissegundo não colidem.
  const path = `${folder}/${user.id}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
  const {error} = await sb.storage.from("occurrence-photos").upload(path, file, {contentType:type, upsert:false});
  if(error){ if(!quiet) alert("A foto não subiu ("+error.message+"), mas o registro continua sem foto."); return null; }
  return path;
}
function remoteError(error, what){
  if(error){ alert(what+": "+error.message); return true; } return false;
}
let duplicateAcknowledged = false;

function migrateOccurrence(o){
  if (!Array.isArray(o.photos)) o.photos = o.photo ? [o.photo] : [];
  if (o.existingFor === undefined) o.existingFor = "";
  if (o.afterPhoto === undefined) o.afterPhoto = null;
  if (o.afterPhotoPath === undefined) o.afterPhotoPath = null;
  if (!Array.isArray(o.resolvedSignalBy)) o.resolvedSignalBy = [];
  if (o.resolvedSignals === undefined) o.resolvedSignals = o.resolvedSignalBy.length;
  if (!o.cityStatus) o.cityStatus = o.reported ? "protocolada" : "deolho";
  if (o.forwardedAt === undefined) o.forwardedAt = null;
  if (o.respondedAt === undefined) o.respondedAt = null;
  if (o.locationSource === undefined) o.locationSource = "";
  if (o.gpsAccuracy === undefined) o.gpsAccuracy = null;
  if (o.gpsLat === undefined) o.gpsLat = null;
  if (o.gpsLng === undefined) o.gpsLng = null;
  return o;
}
function load(k,f){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):f; }catch{ return f; } }
function save(){ localStorage.setItem(LS_OCC, JSON.stringify(occurrences)); }
function saveIdeas(){ localStorage.setItem(LS_IDEAS, JSON.stringify(ideas)); }
function esc(s){ return String(s??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function norm(s){ return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim(); }
// Dias de calendário, não horas decorridas: registrado ontem às 17h50
// é "ontem", nunca "hoje" (CQ Andre 15/12/2026).
function calendarDays(fromTs,toTs){
  const a=new Date(fromTs), b=new Date(toTs);
  const d=Math.round((new Date(b.getFullYear(),b.getMonth(),b.getDate())-
    new Date(a.getFullYear(),a.getMonth(),a.getDate()))/DAY);
  return Math.max(0,d);
}
function fmtDate(ts){
  const d=new Date(ts);
  return String(d.getDate()).padStart(2,"0")+"/"+String(d.getMonth()+1).padStart(2,"0")+"/"+d.getFullYear();
}
function daysOpen(o){ const end=o.status==="resolved"&&o.resolvedAt?o.resolvedAt:Date.now(); return calendarDays(o.createdAt,end); }
function fmtDayMonth(ts){
  const d=new Date(ts);
  return String(d.getDate()).padStart(2,"0")+"/"+String(d.getMonth()+1).padStart(2,"0");
}
function counterLabel(o){
  const d=daysOpen(o);
  if(o.status==="resolved"){
    if(!o.resolvedAt) return "✅ Resolvida";
    return `✅ Resolvida até ${fmtDayMonth(o.resolvedAt)} · levou no máximo ${d} dia(s) desde o registro`;
  }
  return d===0?`Registrado no De Olho hoje (${fmtDayMonth(o.createdAt)})`
    :d===1?`Registrado no De Olho ontem (${fmtDayMonth(o.createdAt)}) · contador: 1 dia`
    :`Registrado no De Olho em ${fmtDayMonth(o.createdAt)} · há ${d} dias`;
}
function existingForLabel(o){
  return o.existingFor&&EXISTING_FOR[o.existingFor]
    ?`Quem registrou contou: já estava assim ${EXISTING_FOR[o.existingFor]}.`:"";
}
function ago(ts){ const d=calendarDays(ts,Date.now()); return d<=0?"hoje":d===1?"ontem":`há ${d} dias`; }
// Peso da demanda: apoio da comunidade + tempo esperando.
function priorityScore(o){ return o.supports*2 + daysOpen(o); }
function priorityIds(){
  return new Set(visibleOccurrences().filter(o=>!o.example&&o.status==="open")
    .sort((a,b)=>priorityScore(b)-priorityScore(a)).slice(0,5).map(o=>o.id));
}

const GOOGLE_G_SVG = `<svg class="g-logo" width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/></svg>`;
const LS_AFTER_LOGIN="deolho.afterLoginScreen";
function restoreAfterLogin(){
  // Quem tocou em login na tela Registrar volta para ela já logado,
  // em vez de cair na inicial sem saber se entrou.
  let dest=null;
  try{ dest=sessionStorage.getItem(LS_AFTER_LOGIN); sessionStorage.removeItem(LS_AFTER_LOGIN); }catch(e){}
  const dlg=$("#login-dialog"); if(dlg && dlg.open) dlg.close();
  let publish=false;
  try{ publish=sessionStorage.getItem("deolho.publishAfterLogin")==="1";
    sessionStorage.removeItem("deolho.publishAfterLogin"); }catch(e){}
  if(publish && user){
    restoreDraft(true); showScreen("registrar",{scroll:"instant"}); goToStep(3);
    showFormError("Pronto, você entrou! Seu rascunho está intacto — toque em “Registrar demanda” para publicar.","ok");
    return;
  }
  // Link direto de demanda tem prioridade sobre a tela de retorno do login.
  if(dest && dest!=="inicio" && user && !directDemandId && !exclusiveDemandId) showScreen(dest,{scroll:"instant"});
  let pendingReport=null;
  try{ pendingReport=sessionStorage.getItem("deolho.pendingReport");
    sessionStorage.removeItem("deolho.pendingReport"); }catch(e){}
  if(pendingReport && user) setTimeout(()=>openReport(pendingReport),350);
  let pendingSupport=null;
  try{ pendingSupport=sessionStorage.getItem("deolho.pendingSupport");
    sessionStorage.removeItem("deolho.pendingSupport"); }catch(e){}
  if(pendingSupport && user) setTimeout(()=>support(pendingSupport),350);
}
function showAuthErrorFromUrl(){
  const q=new URLSearchParams(location.search);
  const h=new URLSearchParams(location.hash.replace(/^#/,""));
  const msg=q.get("error_description")||h.get("error_description")||q.get("error")||h.get("error");
  if(!msg) return;
  history.replaceState(null,"",canonicalSiteUrl());
  alert("O login com Google não completou: "+decodeURIComponent(msg.replace(/\+/g," "))+
    ". Tente de novo; se continuar, entre com e-mail e senha.");
}
async function googleLogin(){
  if(!REMOTE){ const n=$("#google-note"); if(n) n.hidden=false; $("#login-dialog").showModal(); return; }
  try{ sessionStorage.setItem(LS_AFTER_LOGIN, currentScreen||"inicio");
    if(exclusiveDemandId) sessionStorage.setItem("deolho.exclusiveAfterLogin",exclusiveDemandId); }catch(e){}
  const {error}=await sb.auth.signInWithOAuth({provider:"google",
    options:{redirectTo:canonicalSiteUrl()}});
  if(error){ const n=$("#google-note"); $("#login-dialog").showModal();
    if(n){ n.hidden=false;
      n.textContent="Não consegui abrir o login do Google ("+error.message+"). Tente de novo ou use e-mail e senha abaixo."; } }
}
function renderRegisterLogin(){
  // Fluidez (14/12/2026): preencher é livre, login só na hora de publicar
  // (rascunho salvo no aparelho, nada se perde). O Google continua visível
  // no topo para quem preferir entrar antes. Logado não vê convite.
  const box=$("#register-login"); if(!box) return;
  if(user){ box.innerHTML=""; return; }
  box.innerHTML=`<div class="register-login compact">
    <p>Pode preencher sem login — pedimos só na hora de publicar, e seu rascunho fica salvo aqui.</p>
    <button type="button" id="register-google" class="google-btn">${GOOGLE_G_SVG}<span>Continuar com o Google</span></button>
    <button type="button" id="register-email" class="login-alt">Entrar com e-mail e senha</button>
  </div>`;
  $("#register-google").onclick=googleLogin;
  $("#register-email").onclick=()=>$("#login-dialog").showModal();
}
function renderAuth(){
  renderRegisterLogin();
  const area=$("#auth-area");
  if(user){ area.innerHTML=`<p>Olá, <strong>${esc(user.name)}</strong>!${userRole?` <span class="badge role-${userRole}">${userRole==="master"?"Master":"Moderador"}</span>`:""} <button id="logout">Sair</button></p>
      ${isModerator()?`<button type="button" class="primary" id="open-moderation">🛡️ Painel de moderação</button>`:""}`;
    const modBtn=$("#open-moderation");
    if(modBtn) modBtn.onclick=()=>showScreen("moderacao");
    $("#logout").onclick=async()=>{ if(REMOTE) await sb.auth.signOut();
      user=null;userRole=null;modUsers=[];modLog=[];modReports=[];localStorage.removeItem(LS_USER);
      if(currentScreen==="moderacao") showScreen("inicio"); renderAll(); };
    $("#register-hint").textContent="Você está logado: pode registrar, apoiar e confirmar demandas.";
  } else {
    area.innerHTML=`<button class="primary" id="open-login">Fazer login</button>`;
    $("#open-login").onclick=()=>$("#login-dialog").showModal();
    $("#register-hint").textContent="Registrar leva menos de 1 minuto: foto, categoria e local. Só isso é obrigatório.";
  }
}
function requireLogin(){ if(user) return true; $("#login-dialog").showModal(); return false; }

// Aviso de 20 dias no perfil (Andre 14/12/2026): sem e-mail por
// enquanto — o lembrete espera a pessoa dentro do site e pede uma
// confirmação leve. "Ainda está assim" registra a confirmação e
// adia o aviso por 7 dias neste aparelho.
const LS_REMINDER_SNOOZE="deolho.reminderSnooze.v1";
function reminderSnoozes(){ return load(LS_REMINDER_SNOOZE,{}); }
function renderStaleReminder(){
  const box=$("#stale-reminder"); if(!box) return;
  if(!user || dataLoading){ box.hidden=true; box.innerHTML=""; return; }
  const snoozes=reminderSnoozes();
  const stale=visibleOccurrences()
    .filter(o=>!o.example&&o.status==="open"&&isOwnOccurrence(o)
      &&daysOpen(o)>=20&&!(snoozes[o.id]>Date.now()))
    .sort((a,b)=>a.createdAt-b.createdAt);
  if(!stale.length){ box.hidden=true; box.innerHTML=""; return; }
  const o=stale[0];
  box.hidden=false;
  box.innerHTML=`<p>⏳ Sua demanda <strong>${esc(o.title)}</strong> está registrada há ${daysOpen(o)} dias — já foi resolvida?${stale.length>1?` <span class="hint">(+${stale.length-1} outra(s) esperando confirmação)</span>`:""}</p>
    <div class="stale-actions">
      <button type="button" class="primary" data-reminder-resolved="${esc(o.id)}">✅ Já foi resolvida</button>
      <button type="button" data-reminder-still="${esc(o.id)}">Ainda está assim</button>
      <button type="button" class="link-btn" data-reminder-view="${esc(o.id)}">Ver demanda</button>
    </div>`;
  box.querySelector("[data-reminder-resolved]").onclick=()=>resolveOcc(o.id);
  box.querySelector("[data-reminder-still]").onclick=()=>confirmStillOpen(o.id);
  box.querySelector("[data-reminder-view]").onclick=()=>openOccurrenceFromMap(o.id);
}
async function confirmStillOpen(id){
  const o=occurrences.find(x=>x.id===id); if(!o||!isOwnOccurrence(o)) return;
  const snoozes=reminderSnoozes();
  snoozes[id]=Date.now()+7*DAY;
  try{ localStorage.setItem(LS_REMINDER_SNOOZE,JSON.stringify(snoozes)); }catch(e){}
  if(REMOTE){
    const {error}=await sb.from("occurrences")
      .update({last_confirmed_at:new Date().toISOString()}).eq("id",id);
    if(remoteError(error,"Não consegui registrar a confirmação")) return;
    await fetchRemote();
  }else{
    o.lastConfirmedAt=Date.now(); save(); renderAll();
  }
  alert("Obrigado por confirmar ✓ O contador continua rodando e eu te lembro de novo em uma semana se ainda estiver aberta.");
}
function renderStats(){
  const box=$("#city-stats"); if(!box) return;
  if(dataLoading){
    box.setAttribute("aria-busy","true");
    box.innerHTML=`
    <button type="button" class="stat" disabled><strong>…</strong><span>em aberto</span></button>
    <button type="button" class="stat" disabled><strong>…</strong><span>resolvidas</span></button>
    <button type="button" class="stat" disabled><strong>…</strong><span>👀 apoios</span></button>
    <p class="stats-note" role="status">Carregando demandas da cidade…</p>`;
    ["pending-badge","pending-badge-mobile"].forEach(id=>{
      const b=document.getElementById(id); if(b) b.hidden=true;
    });
    return;
  }
  box.removeAttribute("aria-busy");
  const vis=visibleOccurrences();
  const open=vis.filter(o=>o.status==="open").length;
  const resolved=vis.filter(o=>o.status==="resolved").length;
  const supports=vis.reduce((a,o)=>a+(o.supports||0),0);
  // Home enxuta (print do Andre 14/12/2026): rótulos curtos que cabem
  // sem cortar no celular e sem frase explicativa sobrecarregando a tela.
  // Números tocáveis (Andre 14/12/2026): número que parece botão é botão —
  // cai na aba Demandas já filtrada, sem encher a home de explicação.
  box.innerHTML=`
    <button type="button" class="stat" data-stat-filter="open" aria-label="Ver demandas em aberto"><strong>${open}</strong><span>em aberto</span></button>
    <button type="button" class="stat" data-stat-filter="resolved" aria-label="Ver demandas resolvidas"><strong>${resolved}</strong><span>resolvidas</span></button>
    <button type="button" class="stat" data-stat-filter="supports" aria-label="Ver demandas com apoio, mais apoiadas primeiro"><strong>${supports}</strong><span>👀 apoios</span></button>
    ${showingExamples?`<p class="stats-note">👀 Números de exemplos fictícios</p>`
      :dataLoadError&&!vis.length?`<p class="stats-note">⚠️ Não consegui carregar os números agora — tente recarregar.</p>`:""}`;
  box.querySelectorAll("[data-stat-filter]").forEach(b=>b.onclick=()=>openDemandsFiltered(b.dataset.statFilter));
  ["pending-badge","pending-badge-mobile"].forEach(id=>{
    const b=document.getElementById(id); if(!b) return;
    b.hidden=open===0; b.textContent=open;
  });
}
function openDemandsFiltered(kind){
  if(exclusiveDemandId) exitExclusiveDemand();
  $("#filter-category").value="";
  $("#filter-mine").checked=false;
  if(kind==="supports"){
    supportedOnly=true;
    $("#filter-status").value="";
    $("#filter-sort").value="supports";
  }else{
    supportedOnly=false;
    $("#filter-status").value=kind; // "open" | "resolved"
  }
  renderAll();
  showScreen("demandas");
}
function clearDemandFilters(){
  if(exclusiveDemandId) exitExclusiveDemand();
  supportedOnly=false;
  $("#filter-status").value="";
  $("#filter-category").value="";
  $("#filter-mine").checked=false;
  $("#filter-sort").value="priority";
  renderAll();
}
function activateTab(name){
  document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));
  ["demandas","ideias","resumo"].forEach(t=>{ $("#tab-"+t).hidden = t!==name; });
}
// Telas separadas estilo aplicativo (Início, Demandas, Registrar, Mapa, Mais)
let currentScreen="inicio";
// Tela de sucesso é celebração de um momento, não moradia (14/12/2026):
// ao sair do Registrar (ou tocar em Registrar de novo estando nela),
// ela se despede e o fluxo volta limpo no passo 1, sem rascunho fantasma.
let successPending=false;
function showScreen(name,options={}){
  if(successPending&&(name!=="registrar"||currentScreen==="registrar")) resetRegisterForm();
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
  if(typeof updateHomePreviewVisibility==="function") updateHomePreviewVisibility();
  if(options.scroll==="instant") scrollTopInstant();
  else if(options.scroll!==false) window.scrollTo({top:0,behavior:"smooth"});
  if(map) setTimeout(()=>{
    map.invalidateSize();
    // Se os dados chegaram com o mapa oculto, o enquadramento inicial
    // ficou pendente: aplica agora, com a tela do mapa visível.
    if(name==="inicio"||name==="mapa") renderMap(lastMapList);
  },80);
  if(name==="moderacao"&&isModerator()) fetchModerationData();
}
document.querySelectorAll("[data-screen-nav]").forEach(btn=>{
  btn.onclick=()=>{
    // Navegou por conta própria: sai da visao exclusiva; tocar em
    // Demandas no menu mostra a lista toda, como o rotulo promete.
    const wasExclusive=!!exclusiveDemandId;
    if(wasExclusive) exitExclusiveDemand();
    else { directDemandId=null; pendingDemandId=null; }
    showScreen(btn.dataset.screenNav);
    if(wasExclusive) renderAll();
  };
});

$("#google-login").onclick=googleLogin;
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
      options:{data:{full_name:name},emailRedirectTo:canonicalSiteUrl()}}));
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
  return visibleOccurrences().filter(o=>{
    if(o.status!=="open" || o.category!==category) return false;
    if(nb && norm(o.neighborhood)===nb) return true;
    if(adTokens.size && norm(o.address).split(/\W+/).some(w=>adTokens.has(w))) return true;
    return false;
  }).sort((a,b)=>priorityScore(b)-priorityScore(a)).slice(0,3);
}
function checkDuplicates(){
  const form=$("#occurrence-form"); if(!form) return [];
  const f=new FormData(form);
  const sim=similarOccurrences(f.get("category"), f.get("neighborhood"), f.get("address"));
  const box=$("#duplicate-warning"); if(!box) return sim;
  if(!sim.length || duplicateAcknowledged){ box.hidden=true; box.innerHTML=""; return sim; }
  box.hidden=false;
  box.innerHTML=`<strong>Já existe esse registro aqui perto — é o mesmo?</strong>
    ${sim.map(o=>`<p>• <strong>${esc(o.title)}</strong> — ${esc(o.neighborhood)}${o.address?", "+esc(o.address):""}
      · ${counterLabel(o)} · ${o.supports} apoio(s)
      ${isOwnOccurrence(o)?`<span class="own-demand">📌 Sua demanda</span>`
        :`<button type="button" class="support-btn support-btn-inline" data-support="${o.id}">👁️ Eu também vi</button>`}</p>`).join("")}
    <button type="button" id="duplicate-other">É outro problema</button>
    <p class="hint">Apoiar dá peso à demanda que já existe e evita registro duplicado.</p>`;
  box.querySelectorAll("[data-support]").forEach(b=>b.onclick=async()=>{
    const ficou=await support(b.dataset.support);
    if(ficou){ box.innerHTML="<strong>👁️ Apoio registrado!</strong> Obrigado por confirmar — a demanda ganhou peso.";
      clearDraft(); }
  });
  const other=$("#duplicate-other");
  if(other) other.onclick=()=>{ duplicateAcknowledged=true; box.hidden=true; box.innerHTML=""; };
  return sim;
}
let autoFilledAddress={neighborhood:"",address:""}; // último valor vindo do mapa
["neighborhood","address"].forEach(name=>{
  const el=$("#occurrence-form").elements[name];
  el.addEventListener("input",()=>{
    if(el.value!==autoFilledAddress[name]) autoFilledAddress[name]="";
    duplicateAcknowledged=false; checkDuplicates(); saveDraft(); });
  el.addEventListener("change",checkDuplicates);
});

// ---------- Autopreenchimento de bairro/endereço (CQ Andre 15/12/2026) ----------
// Sem lista gigante: tocar no campo NÃO abre nada. A pessoa digita um
// pedaço e só aparecem poucas sugestões parecidas. Bairro filtra na lista
// conhecida + bairros já registrados; rua busca no OpenStreetMap/Nominatim
// (gratuito, sem chave) só em Colatina e, com bairro escolhido, só rua
// daquele bairro. Escrever livre continua valendo sempre: sugestão é
// ajuda, nunca trava o registro.
function bairroNames(){
  const seen=new Map();
  [...KNOWN_NEIGHBORHOODS,
   ...visibleOccurrences().map(o=>o.neighborhood).filter(Boolean)]
   .forEach(n=>{ const k=norm(n); if(k&&n!=="Bairro a confirmar"&&!seen.has(k)) seen.set(k,n); });
  return [...seen.values()];
}
function attachBairroAutocomplete(input,onPick){
  if(!input||input.dataset.bairroAutocomplete) return;
  input.dataset.bairroAutocomplete="1";
  const wrap=document.createElement("span"); wrap.className="autocomplete-wrap";
  input.parentNode.insertBefore(wrap,input); wrap.appendChild(input);
  const box=document.createElement("span");
  box.className="address-suggestions"; box.hidden=true; wrap.appendChild(box);
  const hide=()=>{ box.hidden=true; box.innerHTML=""; };
  input.addEventListener("input",()=>{
    const q=norm(input.value);
    if(q.length<2){ hide(); return; }
    const items=bairroNames()
      .filter(n=>norm(n).includes(q))
      .sort((a,b)=>{
        const sa=norm(a).startsWith(q)?0:1, sb=norm(b).startsWith(q)?0:1;
        return sa-sb||a.localeCompare(b,"pt-BR");
      }).slice(0,6);
    if(!items.length){ hide(); return; }
    box.innerHTML=items.map(n=>
      `<button type="button" class="address-suggestion">📍 ${esc(n)}</button>`).join("");
    box.hidden=false;
    box.querySelectorAll(".address-suggestion").forEach((btn,i)=>{
      btn.onclick=()=>{ input.value=items[i]; if(input.name in autoFilledAddress) autoFilledAddress[input.name]=""; hide(); if(onPick) onPick(items[i]); };
    });
  });
  input.addEventListener("blur",()=>setTimeout(hide,250));
  input.addEventListener("keydown",e=>{ if(e.key==="Escape") hide(); });
}
(function initAddressAutocomplete(){
  const form=$("#occurrence-form"); if(!form) return;
  const bairroInput=form.elements.neighborhood;
  const addressInput=form.elements.address;
  const box=$("#address-suggestions");
  attachBairroAutocomplete(bairroInput,()=>{ checkDuplicates(); saveDraft(); });
  // Mesmo campo leve na edição da demanda (sem lista gigante lá também).
  const editForm=$("#edit-form");
  if(editForm) attachBairroAutocomplete(editForm.elements.neighborhood,null);
  if(!box||!addressInput) return;
  let timer=null, cache={}, seq=0;
  function hide(){ box.hidden=true; box.innerHTML=""; }
  function show(items){
    if(!items.length){ hide(); return; }
    box.innerHTML=items.map((it,i)=>
      `<button type="button" class="address-suggestion" data-i="${i}">📍 ${esc(it.label)}</button>`).join("");
    box.hidden=false;
    box.querySelectorAll(".address-suggestion").forEach(btn=>{
      btn.onclick=()=>{
        const it=items[Number(btn.dataset.i)];
        addressInput.value=it.street||it.label; autoFilledAddress.address="";
        if(it.neighborhood){ bairroInput.value=it.neighborhood; autoFilledAddress.neighborhood=""; }
        hide(); checkDuplicates(); saveDraft();
        // Só marca o pino pela sugestão se ainda não há local: quem já
        // capturou GPS não perde o ponto exato nem o selo GPS.
        if(it.lat&&it.lng&&!pickedLocation) setPickedLocation(it.lat,it.lng,"mapa",null,false);
      };
    });
  }
  bairroInput.addEventListener("input",hide);
  addressInput.addEventListener("input",()=>{
    const q=addressInput.value.trim();
    const bairro=bairroInput.value.trim();
    clearTimeout(timer);
    if(q.length<3){ hide(); return; }
    const key=norm(bairro)+"|"+norm(q);
    timer=setTimeout(async()=>{
      if(cache[key]){ show(cache[key]); return; }
      const mySeq=++seq;
      try{
        const term=`${q}${bairro?", "+bairro:""}, Colatina, ES, Brasil`;
        const url="https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&countrycodes=br&q="
          +encodeURIComponent(term);
        const r=await fetch(url,{headers:{"Accept-Language":"pt-BR"}});
        if(!r.ok||mySeq!==seq){ if(mySeq===seq) hide(); return; }
        const data=await r.json();
        if(mySeq!==seq) return;
        const qTokens=norm(q).split(/\W+/).filter(w=>w.length>2);
        const seen=new Set();
        const items=(Array.isArray(data)?data:[]).map(d=>{
          const a=d.address||{};
          const street=[a.road||a.residential||a.pedestrian||a.footway||a.path||"",a.house_number]
            .filter(Boolean).join(", ")||d.name||"";
          const nb=a.suburb||a.neighbourhood||a.quarter||a.city_district||"";
          return {label:[street,nb].filter(Boolean).join(" — "),
            street,neighborhood:nb,city:a.city||a.municipality||"",
            lat:Number(d.lat)||null,lng:Number(d.lon)||null};
        }).filter(it=>{
          if(!it.street) return false;
          if(it.city&&norm(it.city)!=="colatina") return false;
          // Com bairro escolhido, só rua dentro dele (pedido do Andre).
          if(bairro){
            const nb=norm(it.neighborhood), bb=norm(bairro);
            if(!nb||(nb!==bb&&!nb.includes(bb)&&!bb.includes(nb))) return false;
          }
          // A rua tem que conter um pedaço do que foi digitado.
          if(qTokens.length&&!qTokens.some(w=>norm(it.street).includes(w))) return false;
          const k=norm(it.street)+"|"+norm(it.neighborhood);
          if(seen.has(k)) return false; seen.add(k);
          return true;
        }).slice(0,5);
        cache[key]=items; show(items);
      }catch{ if(mySeq===seq) hide(); /* sem internet: escreve livre, registro segue */ }
    },550);
  });
  addressInput.addEventListener("blur",()=>setTimeout(hide,250));
  addressInput.addEventListener("keydown",e=>{ if(e.key==="Escape") hide(); });
})();


// ---------- Localização do problema (GPS ou pino no mapa) ----------
// A localização é pedida SÓ quando a pessoa toca no botão, é a do problema
// (não rastreia ninguém) e fica salva como latitude/longitude exatas, para
// o pino do mapa cair no local certo — não sorteado, não no rio.
let pickedLocation=null; // {lat,lng,source:"gps"|"mapa",accuracy,gpsLat,gpsLng} — gpsLat/gpsLng = ponto capturado (presença)
let pickMap=null, pickMarker=null, gpsBusy=false;
// kind: "loading" | "success" | "error" | "info" — cor/ícone legíveis na rua.
function setLocationStatus(msg,kind="info"){
  const el=$("#location-status"); if(!el) return;
  el.textContent=msg||""; el.hidden=!msg;
  el.className="location-status is-"+kind;
}
function setLocationSummary(txt){ const el=$("#location-summary"); if(!el) return; el.textContent=txt||""; el.hidden=!txt; }
function setLocationHelp(html){
  const el=$("#location-help"); if(!el) return;
  el.innerHTML=html||""; el.hidden=!html;
}
function gpsPermissionHelp(){
  // "Não autorizado" SEM janela de permissão = o aparelho já guardou um
  // "não" para este site (ou a localização do navegador está desligada no
  // sistema). Nenhum site consegue reabrir essa janela sozinho: só a pessoa
  // libera nos ajustes. Por isso a instrução curta, por aparelho.
  const ua=navigator.userAgent||"";
  const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  const android=/Android/.test(ua);
  if(ios) return "<strong>Como liberar no iPhone:</strong> toque em <strong>aA</strong> (ou <strong>•••</strong>) na barra de endereço → <strong>Ajustes do Site / Configurações do site</strong> → <strong>Localização → Permitir</strong>. Se não aparecer: <strong>Ajustes → Privacidade e Segurança → Serviços de Localização</strong> (ligado) → <strong>Safari</strong> → <strong>Ao usar o app</strong>, com <strong>Localização Precisa</strong> ligada. Depois volte aqui e toque no botão de novo. <em>Se você abriu pelo ícone salvo na tela inicial, a permissão é separada da do Safari — libere também ou abra pelo navegador.</em>";
  if(android) return "<strong>Como liberar no Android:</strong> toque no <strong>cadeado</strong> na barra de endereço → <strong>Permissões → Localização → Permitir</strong>. Se não aparecer: <strong>Ajustes → Apps → Chrome → Permissões → Localização → Permitir</strong>. Depois volte aqui e toque no botão de novo.";
  return "<strong>Como liberar:</strong> clique no ícone de <strong>cadeado/localização</strong> na barra de endereço do navegador e permita a <strong>Localização</strong> para este site. Depois toque no botão de novo.";
}
function clearPickedLocation(){
  pickedLocation=null; autoFilledAddress={neighborhood:"",address:""};
  if(pickMarker&&pickMap){ pickMap.removeLayer(pickMarker); pickMarker=null; }
  const box=$("#pick-map"); if(box) box.hidden=true;
  const clear=$("#clear-location"); if(clear) clear.hidden=true;
  const cont=$("#location-continue"); if(cont) cont.hidden=true;
  const gps=$("#use-gps"); if(gps&&!gpsBusy) gps.textContent="📡 Estou no local — usar GPS";
  setLocationStatus(""); setLocationHelp(""); setLocationSummary("");
  saveDraft();
}
function ensurePickMap(center){
  const box=$("#pick-map"); if(!box||typeof L==="undefined") return false;
  box.hidden=false;
  if(!pickMap){
    pickMap=L.map("pick-map").setView(center,16);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(pickMap);
    pickMap.on("click",e=>setPickedLocation(e.latlng.lat,e.latlng.lng,"mapa",null,true));
  } else pickMap.setView(center,Math.max(pickMap.getZoom(),16));
  setTimeout(()=>pickMap.invalidateSize(),60);
  return true;
}
let fillAddressSeq=0;
// Rua nomeada mais próxima (raio curto), só como REFERÊNCIA editável:
// no Vista do Sol as vias do ponto vêm sem nome no OpenStreetMap (achado
// do Andre em casa, 15/12/2026 — só o bairro preenchia). Consulta leve e
// filtrada (Overpass, só vias com nome), em segundo plano, com prazo:
// se demorar ou falhar, nada trava e o aviso continua honesto. Nunca
// apresenta rua próxima como se fosse a rua exata do ponto.
async function nearestNamedStreet(lat,lng){
  const query=`[out:json][timeout:12];way(around:350,${lat},${lng})[highway~"^(residential|unclassified|tertiary|secondary|primary|trunk|living_street|pedestrian)$"][name];out tags geom;`;
  // Um servidor pode estar fora do ar: tenta o espelho antes de desistir.
  // Tudo em segundo plano, com prazo por tentativa — nunca trava o cadastro.
  let data=null;
  for(const endpoint of ["https://overpass-api.de/api/interpreter"]){
    const ctrl=typeof AbortController!=="undefined"?new AbortController():null;
    const timer=ctrl?setTimeout(()=>ctrl.abort(),12000):null;
    try{
      const r=await fetch(endpoint,{
        method:"POST",
        headers:{"Content-Type":"application/x-www-form-urlencoded"},
        body:new URLSearchParams({data:query}),
        signal:ctrl?ctrl.signal:undefined});
      if(r.ok){ data=await r.json(); break; }
    }catch{ /* tenta o próximo */ }
    finally{ if(timer) clearTimeout(timer); }
  }
  try{
    if(!data) return {error:true};
    const kx=111320*Math.cos(lat*Math.PI/180), ky=110540;
    const segDist=(p,q)=>{
      const ax=(p.lon-lng)*kx, ay=(p.lat-lat)*ky;
      const dx=(q.lon-p.lon)*kx, dy=(q.lat-p.lat)*ky;
      const len2=dx*dx+dy*dy;
      const t=len2?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/len2)):0;
      return Math.hypot(ax+t*dx,ay+t*dy);
    };
    let best=null;
    (data.elements||[]).forEach(el=>{
      const name=el.tags&&el.tags.name, geom=el.geometry||[];
      if(!name||geom.length<2) return;
      let d=Infinity;
      for(let i=0;i<geom.length-1;i++) d=Math.min(d,segDist(geom[i],geom[i+1]));
      if(d<=350&&(!best||d<best.distance)) best={name,distance:d};
    });
    return best; // null = nenhuma rua nomeada no raio
  }catch{ return {error:true}; }
}
async function fillAddressFromCoords(lat,lng,overwrite=false){
  // Reverse geocoding (OpenStreetMap/Nominatim) é SUGESTÃO, não verdade:
  // ele devolve a via mais próxima do ponto, que pode ser a rua vizinha
  // (relato usuário 17/12/2026: "parece outra rua"). Honestidade:
  // - sem número de casa (é do prédio mais próximo, falsa precisão);
  // - trilha/caminho não vira "rua";
  // - texto diz que pode ser vizinha e que o pino manda;
  // - arrastar o pino atualiza o que o mapa preencheu (antes ficava o
  //   endereço velho, de outro ponto); o que a pessoa escreveu na mão,
  //   nunca é sobrescrito.
  const mySeq=++fillAddressSeq;
  const form=$("#occurrence-form"); if(!form) return;
  const canReplace=name=>{
    const v=form.elements[name].value.trim();
    return !v||v===autoFilledAddress[name];
  };
  const setAuto=(name,value)=>{
    form.elements[name].value=value; autoFilledAddress[name]=value;
  };
  try{
    const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&namedetails=1`,
      {headers:{"Accept-Language":"pt-BR"}});
    if(!r.ok||mySeq!==fillAddressSeq) return;
    const data=await r.json();
    if(mySeq!==fillAddressSeq) return;
    const a=data.address||{};
    const bairro=a.suburb||a.neighbourhood||a.quarter||a.city_district||a.borough||a.hamlet||"";
    const road=a.road||a.residential||a.pedestrian||
      (data.category==="highway"&&!/^(path|footway|cycleway|steps|track)$/.test(data.type||"")
        ?(data.namedetails&&data.namedetails.name)||data.name||"":"");
    const rua=road||"";
    let changed=false;
    if(canReplace("neighborhood")){
      const novo=bairro||"";
      if(form.elements.neighborhood.value!==novo){ setAuto("neighborhood",novo); changed=true; }
    }
    if(rua&&canReplace("address")){
      if(form.elements.address.value!==rua){ setAuto("address",rua); changed=true; }
    }else if(!rua&&autoFilledAddress.address&&canReplace("address")){
      setAuto("address",""); changed=true; // endereço do ponto antigo sai
    }
    if(changed){ duplicateAcknowledged=false; checkDuplicates(); saveDraft(); }
    const acc=pickedLocation&&pickedLocation.accuracy;
    const precisao=acc?` (precisão ~${Math.round(acc)} m)`:"";
    const accWarn=acc&&acc>50?" A precisão está baixa, então a rua sugerida pode estar deslocada.":"";
    if(rua){ setLocationSummary(`📍 ${rua}${bairro?" — "+bairro:""}`);
      setLocationStatus(`✅ Pino marcado${precisao}. O mapa sugere: ${[rua,bairro].filter(Boolean).join(" — ")} — pode ser a rua vizinha, confira.${accWarn} Arraste o pino para corrigir (o endereço acompanha) ou edite os campos se souber o nome certo. O pino guarda o ponto exato.`,"success");
      return;
    }
    if(!canReplace("address")){
      if(bairro){ setLocationSummary(`📍 ${bairro}`); setLocationStatus(`✅ Pino marcado${precisao}: ${bairro}. Confira o bairro e arraste o pino se precisar corrigir — o pino guarda o ponto exato.`,"success"); }
      return;
    }
    setLocationStatus(`✅ Pino marcado${precisao}${bairro?`: ${bairro}`:""}. A rua do ponto está sem nome no mapa — procurando uma rua nomeada próxima como referência aproximada…`,"success");
    const perto=await nearestNamedStreet(lat,lng);
    if(mySeq!==fillAddressSeq) return;
    if(!pickedLocation||Math.abs(pickedLocation.lat-lat)>0.00005
       ||Math.abs(pickedLocation.lng-lng)>0.00005) return;
    if(!canReplace("address")) return;
    if(perto&&perto.name){
      const dist=Math.max(10,Math.round(perto.distance/10)*10);
      setAuto("address",`Perto de ${perto.name} (referência aproximada)`); setLocationSummary(`📍 Perto de ${perto.name}${bairro?" — "+bairro:""}`);
      duplicateAcknowledged=false; checkDuplicates(); saveDraft();
      setLocationStatus(`✅ Pino marcado${precisao}${bairro?`: ${bairro}`:""}. A rua do ponto está sem nome no mapa; referência aproximada: perto de ${perto.name} (~${dist} m) — não é a rua exata. Confira, arraste o pino se precisar e edite o endereço se souber o nome certo.`,"success");
    }else{
      setLocationStatus(`✅ Pino marcado${precisao}${bairro?`: ${bairro}`:""}. Rua sem nome no mapa${perto&&perto.error?" e não consegui buscar rua próxima agora":" e nenhuma rua nomeada por perto"} — escreva uma referência se quiser. O pino já guarda o ponto exato.`,"success");
    }
  }catch{ /* sem internet p/ geocodificar: segue manual, pino já salvo */ }
}
function setPickedLocation(lat,lng,source,accuracy,fillAddress=true,gpsPoint=null){
  // Presença GPS (CQ Andre 15/12/2026): capturou GPS, a pessoa esteve
  // no local. Corrigir o pino perto do ponto capturado (até
  // GPS_PRESENCE_RADIUS_M) mantém o selo como "ponto ajustado";
  // arrastar pra longe tira o selo (source vira "mapa" no envio),
  // mas o ponto capturado fica guardado aqui: arrastar de volta pra
  // perto restaura. Limpar o local apaga a presença junto.
  const prev=pickedLocation;
  let gpsLat=null,gpsLng=null,gpsAcc=null;
  if(source==="gps"){
    gpsLat=gpsPoint?gpsPoint.lat:lat;
    gpsLng=gpsPoint?gpsPoint.lng:lng;
    gpsAcc=accuracy;
  }else if(gpsPoint){
    gpsLat=gpsPoint.lat; gpsLng=gpsPoint.lng; gpsAcc=accuracy;
  }else if(prev&&prev.gpsLat!=null){
    gpsLat=prev.gpsLat; gpsLng=prev.gpsLng; gpsAcc=prev.accuracy;
  }
  const adjust=gpsLat!=null?distanceMeters(lat,lng,gpsLat,gpsLng):null;
  const presence=gpsLat!=null&&adjust!=null&&adjust<=GPS_PRESENCE_RADIUS_M;
  pickedLocation={lat,lng,
    source:presence?"gps":"mapa",
    accuracy:gpsAcc,gpsLat,gpsLng};
  const mapOk=ensurePickMap([lat,lng]);
  if(mapOk){
    if(!pickMarker){
      pickMarker=L.marker([lat,lng],{draggable:true}).addTo(pickMap)
        .bindPopup("Local do problema — arraste para corrigir");
      pickMarker.on("dragend",()=>{ const p=pickMarker.getLatLng();
        setPickedLocation(p.lat,p.lng,"mapa",null,true); });
    } else pickMarker.setLatLng([lat,lng]);
  }
  const clear=$("#clear-location"); if(clear) clear.hidden=false;
  const cont=$("#location-continue"); if(cont){ cont.hidden=false; setTimeout(()=>cont.scrollIntoView({behavior:"smooth",block:"center"}),350); }
  setLocationHelp("");
  if(presence&&adjust>10){
    setLocationStatus(`✅ Você esteve no local (GPS${gpsAcc?`, precisão ~${Math.round(gpsAcc)} m`:""}); pino ajustado a ~${Math.round(adjust)} m do ponto capturado — o selo de presença continua valendo.`,"success");
  }else if(presence){
    setLocationStatus(`✅ Localização capturada pelo GPS${gpsAcc?` (precisão ~${Math.round(gpsAcc)} m)`:""}.${mapOk?" Confira o pino e arraste se precisar corrigir — perto daqui, o selo de presença continua.":""}`,"success");
  }else if(gpsLat!=null){
    setLocationStatus(`✅ Local marcado no mapa, a ~${Math.round(adjust)} m do ponto onde o GPS foi capturado — longe demais pro selo de presença, então esta demanda fica sem selo.`,"success");
  }else{
    setLocationStatus("✅ Local marcado no mapa. Arraste o pino para ajustar no ponto exato.","success");
  }
  if(fillAddress) fillAddressFromCoords(lat,lng,source==="gps");
  duplicateAcknowledged=false; checkDuplicates(); saveDraft();
}
// Telinha de explicação ANTES do GPS (pedido do Andre, 14/12/2026):
// quem mostra o pop-up "Permitir" é o aparelho, não o site — e se o "não"
// já está guardado, nenhuma janela abre. A telinha prepara a pessoa para
// tocar em Permitir quando o sistema perguntar; se der negado, ela mesma
// mostra o caminho curto para liberar. Após um sucesso neste aparelho,
// a telinha não enche mais (escolha lembrada).
const GPS_OK_KEY="deolho-gps-autorizado";
function gpsJaAutorizado(){
  try{ return localStorage.getItem(GPS_OK_KEY)==="1"; }catch{ return false; }
}
function openGpsSheet(denied=false){
  const dlg=$("#gps-dialog"); if(!dlg) return false;
  $("#gps-dialog-intro").hidden=denied;
  $("#gps-dialog-denied").hidden=!denied;
  $("#gps-dialog-title").textContent=denied?"GPS não autorizado":"Marcar o local exato";
  if(denied) $("#gps-dialog-help").innerHTML=gpsPermissionHelp();
  $("#gps-activate").textContent=denied?"Liberou? Tentar de novo":"Entendi, ativar GPS";
  $("#gps-later").textContent=denied?"Registrar sem GPS":"Agora não";
  if(typeof dlg.showModal==="function"){ if(!dlg.open) dlg.showModal(); }
  else dlg.setAttribute("open","");
  return true;
}
function closeGpsSheet(){
  const dlg=$("#gps-dialog"); if(!dlg) return;
  if(typeof dlg.close==="function"&&dlg.open) dlg.close();
  else dlg.removeAttribute("open");
}
function requestGps(){
  // IMPORTANTE (Safari/iOS): getCurrentPosition é chamado DIRETO neste toque,
  // sem await/permissions.query antes — é o gesto da pessoa que autoriza o
  // navegador a mostrar a janela de permissão. Se mesmo assim vier
  // PERMISSION_DENIED sem janela, o "não" já estava guardado no aparelho.
  const btn=$("#use-gps");
  if(gpsBusy) return;
  if(!("geolocation" in navigator)){
    setLocationStatus("⚠️ Este aparelho/navegador não tem GPS disponível. Sem problema: toque em “Escolher no mapa” ou preencha bairro e endereço — dá para registrar do mesmo jeito.","error");
    return;
  }
  gpsBusy=true; btn.disabled=true; btn.textContent="📡 Buscando GPS…";
  setLocationHelp("");
  setLocationStatus("📡 Procurando sua localização… se o celular perguntar, toque em Permitir.","loading");
  const done=()=>{ gpsBusy=false; btn.disabled=false;
    btn.textContent=pickedLocation&&pickedLocation.gpsLat!=null
      ? "📡 Atualizar minha localização (GPS)" : "📡 Estou no local — usar GPS"; };
  const onOk=pos=>{ done();
    try{ localStorage.setItem(GPS_OK_KEY,"1"); }catch{}
    setPickedLocation(pos.coords.latitude,pos.coords.longitude,"gps",pos.coords.accuracy); };
  const onErr=(err,retried)=>{
    // Timeout/indisponível (rua, sinal fraco): tenta 1 vez com precisão menor
    // e posição recente em cache antes de desistir. Negado não se repete.
    if(!retried&&err.code!==err.PERMISSION_DENIED){
      setLocationStatus("📡 O GPS demorou — tentando de novo com precisão menor…","loading");
      navigator.geolocation.getCurrentPosition(onOk,e=>onErr(e,true),
        {enableHighAccuracy:false,timeout:12000,maximumAge:300000});
      return;
    }
    done();
    if(err.code===err.PERMISSION_DENIED){
      try{ localStorage.removeItem(GPS_OK_KEY); }catch{}
      setLocationStatus("⚠️ GPS não autorizado neste aparelho — por isso nenhuma janela abriu. Você pode liberar ou registrar sem GPS: toque em “Escolher no mapa”, ou preencha bairro e endereço.","error");
      setLocationHelp(gpsPermissionHelp());
      openGpsSheet(true);
    } else if(err.code===err.TIMEOUT){
      setLocationStatus("⚠️ O GPS demorou demais para responder. Tente de novo a céu aberto, toque em “Escolher no mapa” ou preencha bairro e endereço — dá para registrar sem GPS.","error");
    } else {
      setLocationStatus("⚠️ Não consegui pegar o GPS agora (localização indisponível). Tente de novo, toque em “Escolher no mapa” ou preencha bairro e endereço — dá para registrar sem GPS.","error");
    }
  };
  navigator.geolocation.getCurrentPosition(onOk,err=>onErr(err,false),
    {enableHighAccuracy:true,timeout:20000,maximumAge:30000});
}
$("#use-gps").onclick=()=>{
  if(gpsBusy) return;
  if(!("geolocation" in navigator)){ requestGps(); return; }
  // Já autorizou antes neste aparelho (ou já capturou): direto ao GPS,
  // sem telinha. Primeira vez: explica antes de o sistema perguntar.
  if(gpsJaAutorizado()||(pickedLocation&&pickedLocation.gpsLat!=null)) requestGps();
  else if(!openGpsSheet(false)) requestGps();
};
$("#gps-activate").onclick=()=>{ closeGpsSheet(); requestGps(); };
$("#gps-later").onclick=()=>{
  closeGpsSheet();
  setLocationStatus("Sem problema — o GPS é opcional. Toque em “Escolher no mapa” ou preencha bairro e endereço para registrar.","info");
};
$("#pick-on-map").onclick=()=>{
  const center=pickedLocation?[pickedLocation.lat,pickedLocation.lng]:[-19.529,-40.636];
  setLocationHelp("");
  if(ensurePickMap(center))
    setLocationStatus("🗺️ Toque no mapa bem no local do problema para marcar o pino. Depois dá para arrastar e corrigir.","info");
  else setLocationStatus("⚠️ O mapa não carregou agora. Preencha bairro e endereço — o pino fica aproximado no centro do bairro, e o registro funciona do mesmo jeito.","error");
};
$("#clear-location").onclick=clearPickedLocation;

// ---------- Cadastro fluido em 3 passinhos (14/12/2026) ----------
// Foto primeiro, categoria em um toque, local em um gesto, título
// automático: só categoria e local são obrigatórios. Rascunho salvo no
// aparelho a cada toque; login só na hora de publicar, sem perder nada.
const LS_DRAFT="deolho.draft.v1";
let currentStep=1, titleEdited=false, draftRestored=false;
// Até 3 fotos (14/12/2026): a 1ª é a capa; foto segue opcional e o
// fluxo rápido não muda — "+ adicionar outra foto" é discreto.
const MAX_PHOTOS=3;
let regPhotos=[]; // [{blob,dataUrl}] na ordem escolhida
let photoActionsOpen=true;
function showFormError(msg,kind){
  const el=$("#form-error"); if(!el) return;
  el.textContent=msg||""; el.hidden=!msg;
  el.className="form-error"+(kind==="ok"?" is-ok":"");
  if(msg) el.scrollIntoView({behavior:"smooth",block:"center"});
}
function goToStep(n){
  currentStep=n;
  document.querySelectorAll(".form-step").forEach(fs=>{ fs.hidden=Number(fs.dataset.step)!==n; });
  document.querySelectorAll("[data-progress]").forEach(li=>{
    li.classList.toggle("active",Number(li.dataset.progress)===n);
    li.classList.toggle("done",Number(li.dataset.progress)<n);
  });
  if(n===3) refreshReview();
  showFormError("");
  const sec=$("#registrar"); if(sec) sec.scrollIntoView({behavior:"smooth",block:"start"});
  saveDraft();
}
function autoTitle(){
  const form=$("#occurrence-form"); const f=new FormData(form);
  const cat=f.get("category")||"Demanda";
  const where=(f.get("address")||"").trim()||(f.get("neighborhood")||"").trim();
  return (where?`${cat} — ${where}`:cat).slice(0,90);
}
function refreshReview(){
  const form=$("#occurrence-form"); const f=new FormData(form);
  if(!titleEdited) form.elements.title.value=autoTitle();
  const sum=$("#review-summary"); if(!sum) return;
  const where=[(f.get("address")||"").trim(),(f.get("neighborhood")||"").trim()].filter(Boolean).join(" — ")
    || (pickedLocation?"local marcado no mapa":"");
  sum.innerHTML=`${categoryIcon(f.get("category"))} <strong>${esc(f.get("category")||"")}</strong>`
    +(where?` · 📍 ${esc(where)}`:"")
    +(regPhotos.length?` · 📸 ${regPhotos.length} foto(s) pronta(s)`:` · sem foto (tudo bem)`);
}
function validateStep(n){
  const form=$("#occurrence-form"); const f=new FormData(form);
  if(n>=1 && !f.get("category")){
    goToStep(1);
    showFormError("Falta só escolher o que é: toque em uma categoria aqui embaixo. 👇");
    $("#category-grid").classList.add("needs-attention");
    return false;
  }
  if(n>=2 && !pickedLocation && !(f.get("neighborhood")||"").trim()){
    goToStep(2);
    showFormError("Falta só o local: toque em “Estou no local”, marque no mapa ou escreva o bairro.");
    form.elements.neighborhood.focus();
    return false;
  }
  return true;
}
function saveDraft(){
  const form=$("#occurrence-form"); if(!form) return;
  const f=new FormData(form);
  const draft={category:f.get("category")||"",title:f.get("title")||"",titleEdited,
    description:f.get("description")||"",existingFor:f.get("existingFor")||"",
    neighborhood:f.get("neighborhood")||"",
    address:f.get("address")||"",reported:f.get("reported")==="on",
    protocol:f.get("protocol")||"",step:currentStep,
    lat:pickedLocation?pickedLocation.lat:null,lng:pickedLocation?pickedLocation.lng:null,
    locationSource:pickedLocation?pickedLocation.source:null,
    gpsAccuracy:pickedLocation?pickedLocation.accuracy:null,
    gpsLat:pickedLocation?pickedLocation.gpsLat:null,
    gpsLng:pickedLocation?pickedLocation.gpsLng:null,
    photoDataUrls:regPhotos.map(p=>p.dataUrl),ts:Date.now()};
  const hasContent=draft.category||draft.title||draft.neighborhood||draft.address||draft.photoDataUrls.length||draft.lat!=null;
  if(!hasContent){ try{ localStorage.removeItem(LS_DRAFT); }catch(e){} return; }
  // Sem espaço: solta as fotos extras primeiro, depois a capa —
  // o resto do rascunho nunca se perde.
  for(let keep=draft.photoDataUrls.length; keep>=0; keep--){
    try{ draft.photoDataUrls=draft.photoDataUrls.slice(0,keep);
      localStorage.setItem(LS_DRAFT,JSON.stringify(draft)); return; }catch(e){}
  }
}
function clearDraft(){
  try{ localStorage.removeItem(LS_DRAFT); }catch(e){}
  const b=$("#draft-banner"); if(b){ b.hidden=true; b.innerHTML=""; }
}
function setCategory(cat){
  const form=$("#occurrence-form"); form.elements.category.value=cat||"";
  document.querySelectorAll(".category-btn").forEach(b=>{
    const on=b.dataset.category===cat;
    b.classList.toggle("selected",on); b.setAttribute("aria-pressed",on?"true":"false");
  });
  $("#category-grid").classList.remove("needs-attention");
  duplicateAcknowledged=false; checkDuplicates(); saveDraft();
}
function renderPhotoPreview(info){
  const box=$("#photo-preview"); if(!box) return;
  const n=regPhotos.length;
  box.hidden=n===0&&!info;
  $("#photo-thumbs").innerHTML=regPhotos.map((p,i)=>`
    <figure class="photo-thumb">
      <img src="${p.dataUrl}" alt="Foto ${i+1} do problema">
      ${i===0?`<span class="photo-cover-badge">capa</span>`:""}
      <button type="button" class="photo-thumb-remove" data-remove-photo="${i}"
        aria-label="Remover foto ${i+1}">✕</button>
    </figure>`).join("");
  box.querySelectorAll("[data-remove-photo]").forEach(b=>b.onclick=()=>{
    regPhotos.splice(Number(b.dataset.removePhoto),1);
    if(regPhotos.length===0) photoActionsOpen=true;
    renderPhotoPreview(); saveDraft();
  });
  const totalKb=regPhotos.reduce((s,p)=>s+(p.blob?p.blob.size:0),0);
  $("#photo-info").textContent=info||(n
    ?`${n} de ${MAX_PHOTOS} foto(s) pronta(s) ✓${totalKb?` (${Math.max(1,Math.round(totalKb/1024))} KB no total, leve para enviar)`:""}${n>=MAX_PHOTOS?" — limite atingido":""}`
    :"");
  // Fluxo rápido: sem foto, botões grandes; com foto, "+ adicionar
  // outra foto" abre a câmera direto no toque (pedido do Andre
  // 14/12/2026), com a galeria discreta ao lado — sem voltar às
  // opções lá em cima. Some no limite de 3.
  $("#photo-actions").hidden=n>0;
  $("#photo-add-row").hidden=!(n>0&&n<MAX_PHOTOS);
  $("#photo-camera").textContent=n?"📸 Tirar outra foto":"📸 Tirar foto do problema";
}
// Canvas saiu vazio? Amostra uma grade de pixels: foto de verdade tem
// variação; canvas não desenhado é branco (fundo) ou preto uniformes.
// Relato real 17/12/2026 (Android, foto da galeria): createImageBitmap
// devolveu dimensões mas drawImage não pintou nada — subiram 3 JPEGs
// 720x1600 branco puro, idênticos. Nunca subir foto vazia sem conferir.
function canvasLooksBlank(canvas){
  try{
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    const cols=24, rows=24;
    let min=255, max=0;
    for(let y=0;y<rows;y++) for(let x=0;x<cols;x++){
      const px=Math.min(canvas.width-1,Math.floor((x+0.5)*canvas.width/cols));
      const py=Math.min(canvas.height-1,Math.floor((y+0.5)*canvas.height/rows));
      const d=ctx.getImageData(px,py,1,1).data;
      const lum=(d[0]+d[1]+d[2])/3;
      if(lum<min) min=lum;
      if(lum>max) max=lum;
    }
    return max-min<8; // praticamente uma cor só: não desenhou
  }catch(e){ return false; } // sem leitura, não bloqueia o fluxo normal
}
async function compressPhoto(file){
  // Comprime no aparelho: máx. ~1600px, JPEG mirando ~300KB — menos dados
  // de quem registra na rua, envio rápido em 4G fraco.
  // Foto da galeria (relato 17/12/2026: "fica tudo preto", depois branco):
  // respeitar a orientação EXIF, pintar fundo branco antes e CONFERIR os
  // pixels depois. Se um caminho de decodificação entregar canvas vazio,
  // tenta o próximo; se todos falharem, preparePhoto recusa a foto (nunca sobe o original com EXIF).
  const attempts=[
    async()=>createImageBitmap(file,{imageOrientation:"from-image"}),
    async()=>createImageBitmap(file),
    async()=>{ // <img> + decode(): caminho diferente do ImageBitmap
      const url=URL.createObjectURL(file);
      try{
        const img=new Image();
        img.src=url;
        if(img.decode) await img.decode();
        else await new Promise((res,rej)=>{ img.onload=res; img.onerror=rej; });
        return {img,url};
      }catch(e){ URL.revokeObjectURL(url); throw e; }
    }
  ];
  let canvas=null, lastError=null;
  for(const attempt of attempts){
    let src=null, objectUrl=null;
    try{
      const got=await attempt();
      if(got&&got.img){ src=got.img; objectUrl=got.url; } else src=got;
      const w0=src.naturalWidth||src.width,h0=src.naturalHeight||src.height;
      if(!w0||!h0) throw new Error("foto sem dimensões legíveis");
      const scale=Math.min(1,1600/Math.max(w0,h0));
      const c=document.createElement("canvas");
      c.width=Math.max(1,Math.round(w0*scale));
      c.height=Math.max(1,Math.round(h0*scale));
      const ctx=c.getContext("2d",{willReadFrequently:true});
      ctx.fillStyle="#ffffff"; ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(src,0,0,c.width,c.height);
      if(canvasLooksBlank(c)) throw new Error("foto saiu vazia na compressão");
      canvas=c;
    }catch(e){ lastError=e; canvas=null; }
    if(src&&src.close) src.close();
    if(objectUrl) URL.revokeObjectURL(objectUrl);
    if(canvas) break;
  }
  if(!canvas) throw lastError||new Error("compressão falhou");
  let quality=0.82, blob=null;
  for(let i=0;i<4;i++){
    blob=await new Promise(r=>canvas.toBlob(r,"image/jpeg",quality));
    if(!blob||blob.size<=350*1024) break;
    quality-=0.15;
  }
  if(!blob) throw new Error("compressão falhou");
  const dataUrl=await new Promise(r=>{ const fr=new FileReader();
    fr.onload=()=>r(fr.result); fr.onerror=()=>r(null); fr.readAsDataURL(blob); });
  if(!dataUrl) throw new Error("leitura da foto falhou");
  return {blob,dataUrl};
}
// Prepara foto de câmera OU galeria. Se o aparelho entregar formato que
// o navegador não decodifica (ex.: HEIC fora do Safari), NÃO empurra
// preview quebrado/preto: avisa em linguagem simples pra tentar outra.
async function preparePhoto(file){
  // LGPD: nunca subir o arquivo original (pode ter EXIF com GPS,
  // aparelho e horário). Só vale a versão recomprimida no canvas,
  // que nasce sem metadados. Se não der para recomprimir, a pessoa
  // tenta outra foto/captura — sem fallback para o original.
  if(!file || !/^image\//i.test(file.type||"") || file.size>15*1024*1024)
    throw new Error("formato ou tamanho não permitido");
  return compressPhoto(file);
}
const PHOTO_FAIL_MSG="Não consegui abrir essa foto aqui (formato do aparelho). Tente outra da galeria — ou abra a foto, tire uma captura de tela dela e escolha a captura.";
async function handlePhotoFiles(files){
  const list=[...(files||[])].filter(f=>f&&f.size)
    .slice(0,Math.max(0,MAX_PHOTOS-regPhotos.length));
  if(!list.length) return;
  renderPhotoPreview("Preparando a foto…");
  let failed=0;
  for(const file of list){
    try{
      const {blob,dataUrl}=await preparePhoto(file);
      regPhotos.push({blob,dataUrl});
    }catch(e){ failed++; }
  }
  if(regPhotos.length) photoActionsOpen=false;
  renderPhotoPreview(failed?PHOTO_FAIL_MSG:"");
  if(!regPhotos.length&&failed) $("#photo-actions").hidden=false;
  saveDraft();
}
async function handlePhotoFile(file){ return handlePhotoFiles(file?[file]:[]); }
function resetRegisterForm(){
  const form=$("#occurrence-form"); form.reset();
  regPhotos=[]; photoActionsOpen=true;
  titleEdited=false; duplicateAcknowledged=false;
  renderPhotoPreview(); setCategory("");
  $("#duplicate-warning").hidden=true;
  clearPickedLocation(); clearDraft();
  successPending=false;
  $("#register-success").hidden=true; form.hidden=false;
  goToStep(1);
}
// Cancelar o registro (14/12/2026): apaga o rascunho inteiro e volta
// limpo. Quem só sair da tela mantém o rascunho salvo normalmente.
function cancelRegister(){
  if(!confirm("Cancelar este registro?\n\nO rascunho (foto, categoria e local) será apagado.")) return;
  resetRegisterForm();
  showFormError("Registro cancelado e rascunho apagado. Quando quiser, é só começar de novo.","ok");
}
function showRegisterSuccess(o){
  successPending=true;
  const form=$("#occurrence-form"); form.hidden=true;
  const box=$("#register-success"); box.hidden=false;
  const shareText=demandShareText(o,{justRegistered:true});
  box.innerHTML=`
    <p class="success-emoji" aria-hidden="true">🎉</p>
    <h3>Pronto! Sua demanda está no mapa</h3>
    ${regPhotos[0]?`<img class="success-photo" src="${regPhotos[0].dataUrl}" alt="Foto da sua demanda">`:""}
    <p><strong>${esc(o.title)}</strong><br>📍 ${esc(o.neighborhood)}${o.address?" — "+esc(o.address):""}</p>
    <p class="hint">Registrado hoje — o contador mede desde o registro. Postar aqui não é protocolar na prefeitura; sua demanda entra na organização em lotes da comunidade, sem prazo garantido de encaminhamento.</p>
    <div id="success-map" aria-label="Sua demanda no mapa"></div>
    <div class="success-actions">
      <button type="button" id="success-again" class="primary big success-again">＋ Registrar outro</button>
      <a class="big whatsapp-btn" target="_blank" rel="noopener"
        href="https://wa.me/?text=${encodeURIComponent(shareText)}">💬 Compartilhar no WhatsApp</a>
      ${navigator.share?`<button type="button" id="success-share-native">↗ Compartilhar…</button>`:""}
      <button type="button" id="success-map-btn">🗺️ Ver no mapa</button>
      <button type="button" id="success-details">Adicionar detalhes</button>
    </div>`;
  box.scrollIntoView({behavior:"smooth",block:"start"});
  const center=(o.lat!=null&&o.lng!=null)?[o.lat,o.lng]
    :(NEIGHBORHOOD_CENTERS[norm(o.neighborhood)]||[-19.529,-40.636]);
  if(typeof L!=="undefined"){
    const sm=L.map("success-map",{scrollWheelZoom:false}).setView(center,15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(sm);
    L.marker(center).addTo(sm).bindPopup(esc(o.title)).openPopup();
    setTimeout(()=>sm.invalidateSize(),80);
  }
  const nativeBtn=$("#success-share-native");
  if(nativeBtn) nativeBtn.onclick=()=>shareDemandNative(o);
  $("#success-map-btn").onclick=()=>showScreen("mapa");
  $("#success-details").onclick=()=>showScreen("demandas");
  $("#success-again").onclick=resetRegisterForm;
}
function restoreDraft(silent){
  if(draftRestored && !silent) return false;
  let draft=null;
  try{ draft=JSON.parse(localStorage.getItem(LS_DRAFT)||"null"); }catch(e){}
  if(!draft) return false;
  const form=$("#occurrence-form");
  const apply=()=>{
    draftRestored=true;
    if(draft.category) setCategory(draft.category);
    form.elements.title.value=draft.title||"";
    titleEdited=!!draft.titleEdited;
    form.elements.description.value=draft.description||"";
    if(form.elements.existingFor) form.elements.existingFor.value=draft.existingFor||"";
    form.elements.neighborhood.value=draft.neighborhood||"";
    form.elements.address.value=draft.address||"";
    form.elements.reported.checked=!!draft.reported;
    form.elements.protocol.value=draft.protocol||"";
    const savedPhotos=(Array.isArray(draft.photoDataUrls)?draft.photoDataUrls
      :(draft.photoDataUrl?[draft.photoDataUrl]:[])).slice(0,MAX_PHOTOS);
    if(savedPhotos.length){
      regPhotos=savedPhotos.map(dataUrl=>({blob:null,dataUrl}));
      photoActionsOpen=false;
      renderPhotoPreview("Foto(s) do rascunho ✓");
      regPhotos.forEach(p=>fetch(p.dataUrl).then(r=>r.blob())
        .then(b=>{ p.blob=b; }).catch(()=>{}));
    }
    if(draft.lat!=null&&draft.lng!=null){
      // Rascunho antigo com source "gps": o pino salvo era o próprio
      // ponto GPS. Novo: gpsLat/gpsLng guardam a presença mesmo com
      // o pino ajustado (ou longe, sem selo até voltar pra perto).
      const gp=draft.gpsLat!=null&&draft.gpsLng!=null
        ?{lat:draft.gpsLat,lng:draft.gpsLng}
        :(draft.locationSource==="gps"?{lat:draft.lat,lng:draft.lng}:null);
      setPickedLocation(draft.lat,draft.lng,
        gp?"gps":"mapa",gp?draft.gpsAccuracy:null,false,gp);
    }
    checkDuplicates();
    goToStep(Math.min(3,Math.max(1,draft.step||1)));
  };
  if(silent){ apply(); return true; }
  const banner=$("#draft-banner"); if(!banner) return false;
  banner.hidden=false;
  banner.innerHTML=`<p>👋 Você tinha um registro começado — quer continuar de onde parou?</p>
    <button type="button" id="draft-continue" class="primary">Continuar registro</button>
    <button type="button" id="draft-discard">Começar do zero</button>`;
  $("#draft-continue").onclick=()=>{ banner.hidden=true; apply(); showScreen("registrar"); };
  $("#draft-discard").onclick=()=>{ banner.hidden=true; draftRestored=true; clearDraft(); };
  return true;
}
(function initRegisterFlow(){
  const form=$("#occurrence-form"); if(!form) return;
  const grid=$("#category-grid");
  grid.innerHTML=Object.entries(CATEGORY_ICONS).map(([c,i])=>
    `<button type="button" class="category-btn" data-category="${esc(c)}" aria-pressed="false">
       <span class="category-icon" aria-hidden="true">${i}</span>${esc(c)}</button>`).join("");
  grid.querySelectorAll(".category-btn").forEach(b=>b.onclick=()=>setCategory(b.dataset.category));
  $("#photo-camera").onclick=()=>$("#photo-input-camera").click();
  $("#photo-gallery").onclick=()=>$("#photo-input-gallery").click();
  ["photo-input-camera","photo-input-gallery"].forEach(id=>{
    document.getElementById(id).addEventListener("change",ev=>{
      handlePhotoFiles(ev.target.files); ev.target.value="";
    });
  });
  $("#photo-add").onclick=()=>$("#photo-input-camera").click();
  $("#photo-add-gallery").onclick=()=>$("#photo-input-gallery").click();
  renderPhotoPreview();
  document.querySelectorAll("[data-next-step]").forEach(b=>b.onclick=()=>{
    const target=Number(b.dataset.nextStep);
    if(validateStep(target-1)) goToStep(target);
  });
  document.querySelectorAll("[data-prev-step]").forEach(b=>b.onclick=()=>goToStep(Number(b.dataset.prevStep)));
  document.querySelectorAll("[data-cancel-register]").forEach(b=>b.onclick=cancelRegister);
  form.elements.title.addEventListener("input",ev=>{
    titleEdited=ev.target.value.trim()!==""&&ev.target.value!==autoTitle();
    saveDraft();
  });
  ["description","protocol"].forEach(name=>
    form.elements[name].addEventListener("input",saveDraft));
  if(form.elements.existingFor)
    form.elements.existingFor.addEventListener("change",saveDraft);
  form.elements.reported.addEventListener("change",saveDraft);
})();

$("#occurrence-form").addEventListener("submit",(ev)=>{
  ev.preventDefault();
  const form=ev.target; const f=new FormData(form);
  if(!validateStep(2)) return;
  if(!titleEdited||!(f.get("title")||"").trim()) form.elements.title.value=autoTitle();
  const title=form.elements.title.value.trim();
  let neighborhood=(f.get("neighborhood")||"").trim();
  if(!neighborhood&&pickedLocation) neighborhood="Bairro a confirmar";
  const sim=similarOccurrences(f.get("category"), neighborhood, f.get("address"));
  if(sim.length && !duplicateAcknowledged){
    goToStep(2); checkDuplicates();
    showFormError("Antes de registrar: já existe demanda parecida aqui perto. É o mesmo problema?");
    return;
  }
  // Login só na hora de publicar: rascunho salvo, volta ao Registrar intacto.
  if(!user){
    saveDraft();
    try{ sessionStorage.setItem("deolho.publishAfterLogin","1");
      sessionStorage.setItem(LS_AFTER_LOGIN,"registrar"); }catch(e){}
    showFormError("Falta só o login para publicar — seu registro está salvo aqui e não se perde.","ok");
    $("#login-dialog").showModal();
    return;
  }
  const reported=f.get("reported")==="on";
  const informedProtocol=String(f.get("protocol")||"").trim().slice(0,40);
  // Situação oficial é só da moderação: "já comuniquei" entra como
  // autodeclaração no texto, aguardando conferência — nunca nasce
  // protocolada nem grava protocolo oficial pelo morador.
  const selfDeclared=reported||informedProtocol
    ? `\n[Autodeclaração do morador: ${reported?"já comunicou a prefeitura":""}${reported&&informedProtocol?"; ":""}${informedProtocol?"protocolo informado: "+informedProtocol:""} — aguardando conferência da moderação.]`
    : "";
  const base={category:f.get("category"),title,
    description:(String(f.get("description")||"").slice(0,600-selfDeclared.length)+selfDeclared).trim(),
    existingFor:f.get("existingFor")||"",
    neighborhood,address:f.get("address")||"",reported,
    protocol:"",
    lat:pickedLocation?pickedLocation.lat:null,lng:pickedLocation?pickedLocation.lng:null,
    locationSource:pickedLocation?pickedLocation.source:null,
    gpsAccuracy:pickedLocation&&pickedLocation.source==="gps"&&pickedLocation.accuracy!=null
      ?Math.round(pickedLocation.accuracy*10)/10:null,
    // Presença só vai pro banco quando o pino final está perto do
    // ponto capturado; longe, nada de selo (nem coordenadas GPS).
    gpsLat:pickedLocation&&pickedLocation.source==="gps"?pickedLocation.gpsLat:null,
    gpsLng:pickedLocation&&pickedLocation.source==="gps"?pickedLocation.gpsLng:null};
  const submitBtn=$("#occurrence-submit");
  submitBtn.disabled=true; submitBtn.textContent="Registrando…";
  const done=()=>{ submitBtn.disabled=false; submitBtn.textContent="Registrar demanda"; };
  if(REMOTE){
    (async()=>{
      const insertRow={
        author_id:user.id, category:base.category, title:base.title,
        description:base.description, neighborhood:base.neighborhood,
        address:base.address,
        city_status:"deolho",
        reported_to_city_hall:false, protocol:null,
        latitude:base.lat, longitude:base.lng,
        existing_for:base.existingFor||null,
        location_source:base.locationSource,
        gps_accuracy:base.gpsAccuracy,
        gps_latitude:null, // GPS bruto da pessoa não é guardado
        gps_longitude:null
      };
      let {data,error}=await sb.from("occurrences").insert(insertRow).select("id,created_at").single();
      // SQL pendente (contador honesto / selo GPS): tira só a coluna
      // que falta e registra mesmo assim — sem selo, nunca travado.
      // Sem as colunas do ponto GPS, pino ajustado NÃO pode ir como
      // "gps" puro (pareceria ponto intocado): degrada pra "mapa".
      for(const col of ["existing_for","gps_latitude","gps_longitude","location_source","gps_accuracy"]){
        if(error && new RegExp(col,"i").test(error.message||"")){
          delete insertRow[col];
          if((col==="gps_latitude"||col==="gps_longitude")&&
             base.gpsLat!=null&&
             distanceMeters(base.lat,base.lng,base.gpsLat,base.gpsLng)>10){
            insertRow.location_source="mapa"; insertRow.gps_accuracy=null;
            delete insertRow.gps_latitude; delete insertRow.gps_longitude;
          }
          ({data,error}=await sb.from("occurrences").insert(insertRow).select("id,created_at").single());
        }
      }
      if(error){ done();
        showFormError("Não consegui registrar agora ("+error.message+"). Seu rascunho continua salvo — tente de novo.");
        saveDraft(); return; }
      let photosFailed=0;
      for(let i=0;i<regPhotos.length;i++){
        const p=regPhotos[i];
        if(!p.blob){ photosFailed++; continue; }
        const path=await uploadPhoto(p.blob,"occurrences",true);
        if(!path){ photosFailed++; continue; }
        let {error:phErr}=await sb.from("occurrence_photos")
          .insert({occurrence_id:data.id,storage_path:path,sort_order:i});
        if(phErr) ({error:phErr}=await sb.from("occurrence_photos")
          .insert({occurrence_id:data.id,storage_path:path}));
        if(phErr) photosFailed++;
      }
      if(photosFailed) alert(photosFailed+" foto(s) não subiram, mas a demanda foi registrada. Dá para excluir e registrar de novo se a foto for essencial.");
      clearDraft(); duplicateAcknowledged=false;
      await fetchRemote(); done();
      // O compartilhar do sucesso precisa do id real pra mandar o
      // link direto desta demanda, não o link geral do site.
      base.id=data.id;
      base.createdAt=Date.parse(data.created_at)||Date.now();
      base.status="open";
      showRegisterSuccess(base);
    })();
    return;
  }
  base.id="o"+Date.now(); base.createdAt=Date.now(); base.status="open";
  occurrences.unshift({id:base.id,example:false,category:base.category,title:base.title,
    description:base.description,neighborhood:base.neighborhood,address:base.address,
    photo:regPhotos[0]?regPhotos[0].dataUrl:null,
    photos:regPhotos.map(p=>p.dataUrl),
    existingFor:base.existingFor,afterPhoto:null,afterPhotoPath:null,
    resolvedSignals:0,resolvedSignalBy:[],
    createdAt:Date.now(),supports:0,supportedBy:[],
    cityStatus:"deolho",protocol:"",
    forwardedAt:null,respondedAt:null,status:"open",resolvedAt:null,
    author:user.name,authorEmail:user.email,
    lastConfirmedAt:Date.now(),lat:base.lat,lng:base.lng,locExact:base.lat!=null,
    locationSource:base.locationSource||"",gpsAccuracy:base.gpsAccuracy,
    gpsLat:null,gpsLng:null});
  save(); clearDraft(); duplicateAcknowledged=false; renderAll(); done();
  showRegisterSuccess(base);
});

let pendingStillId=null;
// Apoio leve (CQ Andre 15/12/2026): tocar em "Eu também vi" esperava
// gravar + recarregar tudo do banco + re-renderizar lista/mapa/gráfico,
// e o card subia na fila pela reordenação por prioridade. Agora a
// resposta é otimista e local: botão e contador mudam na hora, só o
// card afetado é atualizado (posição e rolagem intactas; a ordem nova
// só vale ao trocar filtro ou recarregar), a gravação vai em segundo
// plano e, se falhar, desfaz com aviso claro.
const supportInFlight=new Set();
function bindSupportButtons(scope){
  if(!scope) return;
  scope.querySelectorAll("[data-support]").forEach(b=>b.onclick=()=>support(b.dataset.support,undefined,true));
  scope.querySelectorAll("[data-still-yes]").forEach(b=>b.onclick=()=>support(b.dataset.stillYes,true,true));
  scope.querySelectorAll("[data-still-no]").forEach(b=>b.onclick=()=>support(b.dataset.stillNo,false,true));
}
function updateSupportCard(o){
  document.querySelectorAll("#occurrences [data-support-wrap]").forEach(w=>{
    if(w.dataset.supportWrap!==o.id) return;
    w.innerHTML=supportBlockHtml(o);
    bindSupportButtons(w);
  });
  renderStats();      // número de apoios da home, sem re-render pesado
  renderHomePreview(); // prévia da home (3 cards), longe da tela atual
}
async function support(id,stillChoice,fromCard){
  // Deslogado: guarda a intenção e completa o apoio depois do login
  // (mesmo caminho da denúncia pendente), sem a pessoa caçar o card.
  if(!user){
    try{ sessionStorage.setItem("deolho.pendingSupport",id); }catch(e){}
    requireLogin();
    return false;
  }
  let o=occurrences.find(x=>x.id===id);
  if(!o&&REMOTE){ await fetchRemote(); o=occurrences.find(x=>x.id===id); }
  if(!o) return false;
  if(o.example){ alert("Este é um exemplo fictício para mostrar como funciona. Registre uma demanda real para participar!"); return false; }
  // Autor não apoia a própria demanda: o peso vem da comunidade.
  if(isOwnOccurrence(o)){ alert("Esta é a sua demanda — o apoio vem dos outros moradores. Compartilhe para ela ganhar peso!"); return false; }
  const mine=hasSupported(o);
  if(supportInFlight.has(id)) return mine; // toque duplo enquanto grava: ignora
  // 7+ dias: pergunta no proprio card, com dois botoes claros
  // (antes era confirm OK/Cancelar, confuso no celular). Troca só o
  // bloco do card, sem re-renderizar a lista nem mexer na rolagem.
  if(fromCard&&stillChoice===undefined&&!mine&&o.status==="open"&&daysOpen(o)>=7){
    pendingStillId=id; updateSupportCard(o); return false;
  }
  if(pendingStillId===id) pendingStillId=null;
  // Estado otimista: muda na tela antes de qualquer rede.
  const prev={supports:o.supports||0,supportedBy:[...o.supportedBy],
    lastConfirmedAt:o.lastConfirmedAt};
  if(mine){ // tocar de novo desfaz (política "remove o proprio apoio")
    o.supportedBy=o.supportedBy.filter(x=>x!==user.email&&x!==user.id);
    o.supports=Math.max(0,prev.supports-1);
  }else{
    o.supportedBy.push(user.id||user.email); o.supports=prev.supports+1;
    if(stillChoice===true) o.lastConfirmedAt=Date.now();
  }
  updateSupportCard(o);
  if(!REMOTE){ save(); return !mine; }
  supportInFlight.add(id);
  try{
    const still=stillChoice===true;
    const {error}=mine
      ? await sb.from("supports").delete()
          .eq("occurrence_id",id).eq("user_id",user.id)
      : await sb.from("supports").upsert(
          {occurrence_id:id,user_id:user.id,still_there:still});
    if(error) throw error;
    if(!mine&&still)
      await sb.from("occurrences").update({last_confirmed_at:new Date().toISOString()}).eq("id",id);
    return !mine;
  }catch(error){
    // Gravação falhou: volta exatamente como estava, com aviso claro.
    o.supports=prev.supports; o.supportedBy=prev.supportedBy;
    o.lastConfirmedAt=prev.lastConfirmedAt;
    updateSupportCard(o);
    alert((mine?"Não consegui desfazer o apoio":"Não consegui registrar o apoio")+
      " — voltou como estava. Confira a conexão e toque de novo."+
      (error&&error.message?" ("+error.message+")":""));
    return mine;
  }finally{
    supportInFlight.delete(id);
  }
}
async function resolveOcc(id){
  if(!requireLogin()) return;
  if(!isModerator()){ alert("Marcar como resolvida é confirmação da moderação. Viu resolvido? Use a sinalização no card."); return; }
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  if(o.example){ alert("Este é um exemplo fictício para mostrar como funciona. Registre uma demanda real para participar!"); return; }
  if(!confirm("Marcar esta demanda como resolvida?")) return;
  if(REMOTE){
    const {error}=await sb.from("occurrences")
      .update({status:"resolved",resolved_at:new Date().toISOString()}).eq("id",id);
    if(remoteError(error,"Não consegui marcar resolvida")) return;
    await fetchRemote(); return;
  }
  o.status="resolved"; o.resolvedAt=Date.now(); save(); renderAll();
}
// Avançar situação (CQ Andre 15/12/2026): em vez da janelinha só de
// protocolo, abre painel com os canais oficiais ali mesmo — clonados
// da tela Transparência, sem duplicar números/links para manter.
// A situação só muda ao confirmar, e só se já aconteceu de verdade.
let advanceTarget=null; // {id,next}
const ADVANCE_CHANNEL_HINT={
  "Iluminação pública":"Pelo tipo da demanda, comece pelo WhatsApp de iluminação pública na tabela abaixo.",
  "Esgoto / água":"Pelo tipo da demanda, comece pelo SANEAR na tabela abaixo."
};
function fillAdvanceChannels(){
  const box=$("#advance-channels"), cards=$("#advance-online-cards");
  if(!box||box.childElementCount) return; // clona uma vez só
  const table=document.querySelector(".official table");
  if(table) box.appendChild(table.cloneNode(true));
  document.querySelectorAll(".official-grid .official-card").forEach((card,i)=>{
    if(i<2) cards.appendChild(card.cloneNode(true)); // Colatina Digital + Ouvidoria/Fala.BR
  });
}
function advanceCityStatus(id){
  if(!requireLogin()) return;
  if(!isModerator()){ alert("A situação oficial só é atualizada pela moderação, depois de conferir."); return; }
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  if(o.example){ alert("Este é um exemplo fictício para mostrar como funciona. Registre uma demanda real para participar!"); return; }
  const order=["deolho","lote","protocolada","respondida"];
  const next=order[order.indexOf(o.cityStatus)+1];
  if(!next) return;
  advanceTarget={id,next};
  fillAdvanceChannels();
  $("#advance-target").textContent=o.title+" · "+o.neighborhood;
  $("#advance-step").innerHTML="De <strong>"+esc(CITY_STATUS[o.cityStatus].label)+"</strong> para <strong>"+
    esc(CITY_STATUS[next].label)+"</strong> — "+esc(CITY_STATUS[next].hint);
  $("#advance-honest").textContent="Registrar no De Olho não protocola na prefeitura. "+
    (next==="lote"?"Só confirme se a demanda já entrou num lote enviado à Ouvidoria/órgão competente."
    :next==="protocolada"?"Só confirme se o protocolo já foi feito num canal oficial abaixo (ou se saiu do lote). Sem protocolo ainda? Fale com um canal e volte aqui depois."
    :"Só confirme se a prefeitura/órgão já respondeu de verdade.");
  $("#advance-channel-hint").textContent=ADVANCE_CHANNEL_HINT[o.category]||
    "Para protocolar ou cobrar, comece pela Ouvidoria (WhatsApp, telefone ou Fala.BR abaixo).";
  const wrap=$("#advance-protocol-wrap");
  wrap.hidden=next!=="protocolada";
  $("#advance-protocol").value=o.protocol||"";
  $("#advance-confirm").textContent="Confirmar: marcar como \u201c"+CITY_STATUS[next].label+"\u201d";
  const dlg=$("#advance-dialog");
  if(typeof dlg.showModal==="function") dlg.showModal(); else dlg.setAttribute("open","");
}
async function confirmAdvanceCityStatus(){
  if(!advanceTarget) return;
  const {id,next}=advanceTarget;
  const o=occurrences.find(x=>x.id===id); if(!o) return;
  if(next==="protocolada") o.protocol=$("#advance-protocol").value.trim()||o.protocol;
  advanceTarget=null;
  $("#advance-dialog").close();
  if(REMOTE){
    const patch={city_status:next,protocol:o.protocol||null,
      reported_to_city_hall:next==="protocolada"||next==="respondida"};
    if(next==="lote") patch.forwarded_at=new Date().toISOString();
    if(next==="respondida") patch.responded_at=new Date().toISOString();
    const {error}=await sb.from("occurrences").update(patch).eq("id",id);
    if(!error&&isModerator()&&o.authorId!==user.id)
      await logModeration("avancar_status",o,null,{de:o.cityStatus,para:next});
    if(remoteError(error,"Não consegui atualizar a situação")) return;
    await fetchRemote(); return;
  }
  if(next==="lote") o.forwardedAt=Date.now();
  if(next==="respondida") o.respondedAt=Date.now();
  o.cityStatus=next; save(); renderAll();
}

// Corrigir situação marcada por engano/teste (CQ Andre 15/12/2026):
// volta UMA etapa e limpa as marcas da etapa desfeita — inclusive
// forwarded_at, para o histórico público de lotes não inventar lote.
async function revertCityStatus(id){
  if(!requireLogin()) return;
  if(!isModerator()){ alert("A situação oficial só é corrigida pela moderação."); return; }
  const o=occurrences.find(x=>x.id===id); if(!o||o.example) return;
  const order=["deolho","lote","protocolada","respondida"];
  const prev=order[order.indexOf(o.cityStatus)-1]; if(!prev) return;
  if(!confirm("Corrigir a situação na prefeitura?\n\nDe: "+CITY_STATUS[o.cityStatus].label+
    "\nPara: "+CITY_STATUS[prev].label+
    "\n\nUse só se a marcação foi engano ou teste. As marcas da etapa desfeita (data de lote/resposta e número de protocolo, se voltar ao início) são apagadas.")) return;
  const patch={city_status:prev,
    reported_to_city_hall:prev==="protocolada"||prev==="respondida"};
  if(prev==="deolho"){ patch.forwarded_at=null; patch.responded_at=null; patch.protocol=null; }
  if(prev==="lote"){ patch.responded_at=null; patch.protocol=null; }
  if(prev==="protocolada"){ patch.responded_at=null; }
  if(REMOTE){
    const {error}=await sb.from("occurrences").update(patch).eq("id",id);
    if(remoteError(error,"Não consegui corrigir a situação")) return;
    if(isModerator()&&o.authorId!==user.id)
      await logModeration("editar",o,null,{de:o.cityStatus,para:prev});
    await fetchRemote(); return;
  }
  o.cityStatus=prev;
  if(prev==="deolho"){ o.forwardedAt=null; o.respondedAt=null; o.protocol=""; }
  if(prev==="lote"){ o.respondedAt=null; o.protocol=""; }
  if(prev==="protocolada"){ o.respondedAt=null; }
  save(); renderAll();
}

(function initAdvanceDialog(){
  const confirmBtn=$("#advance-confirm"), cancelBtn=$("#advance-cancel"), dlg=$("#advance-dialog");
  if(confirmBtn) confirmBtn.onclick=()=>confirmAdvanceCityStatus();
  // "Agora não" só fecha: NÃO grava status, forwarded_at, protocolo
  // nem histórico (CQ Andre 15/12/2026). Fechar por qualquer caminho
  // (botão, Esc, toque fora) limpa o alvo, para nenhum confirmar
  // atrasado gravar depois.
  if(cancelBtn) cancelBtn.onclick=()=>{ advanceTarget=null; dlg.close(); };
  if(dlg) dlg.addEventListener("close",()=>{ advanceTarget=null; });
})();
// Autor exclui a própria demanda (14/12/2026): cadastrou errado, apaga
// e cadastra de novo. O RLS já permite ("autor apaga a sua" em
// occurrences; apoios e fotos caem junto por on delete cascade; o
// arquivo da foto sai pela policy "dono apaga foto" do Storage).
// Master/moderador continuam removendo qualquer uma pelo painel.
async function deleteOwnOccurrence(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id); if(!o||!isOwnOccurrence(o)) return;
  if(!canDeleteOwn(o)){
    alert("Esta demanda já passou do começo (24h ou já tem apoios), então não pode ser excluída direto. Para corrigir, use “Editar minha demanda”; para tirar do ar, peça ocultação à moderação no card.");
    return;
  }
  if(!confirm(`Excluir a sua demanda "${o.title}"?\n\nEla sai do mapa e da lista, junto com os apoios e as fotos. Não tem desfazer — mas você pode registrar de novo.`)) return;
  if(REMOTE){
    if(o.photoPaths&&o.photoPaths.length){
      const {error:photoErr}=await sb.storage.from("occurrence-photos").remove(o.photoPaths);
      if(photoErr) console.error("Foto não removida:",photoErr.message);
    }
    const {data,error}=await sb.from("occurrences").delete().eq("id",id).select("id");
    if(remoteError(error,"Não consegui excluir")) return;
    if(!data||!data.length){
      alert("Não consegui excluir: o banco não confirmou a remoção. Recarregue a página e tente de novo.");
      return;
    }
    await fetchRemote(); // lista, mapa e estatísticas atualizam
    return;
  }
  occurrences=occurrences.filter(x=>x.id!==id);
  save(); renderAll();
}
// ---------- Editar a própria demanda (14/12/2026) ----------
// Corrigir é livre e não perde contador, apoios nem status. O selo
// "editada em DD/MM" deixa a correção visível para a comunidade.
let editState=null; // {id, photos:[{path,url,blob,dataUrl}], originalPaths, lat, lng, map, marker}
function editError(msg){
  const el=$("#edit-error"); if(!el) return;
  el.textContent=msg||""; el.hidden=!msg;
}
function renderEditPhotos(){
  const box=$("#edit-photo-thumbs"); if(!box||!editState) return;
  box.innerHTML=editState.photos.map((p,i)=>`
    <figure class="photo-thumb">
      <img src="${esc(p.url||p.dataUrl)}" alt="Foto ${i+1} da demanda">
      ${i===0?`<span class="photo-cover-badge">capa</span>`:""}
      <button type="button" class="photo-thumb-remove" data-edit-remove-photo="${i}"
        aria-label="Remover foto ${i+1}">✕</button>
      ${i>0?`<button type="button" class="photo-cover-btn" data-edit-cover-photo="${i}">Tornar capa</button>`:""}
    </figure>`).join("");
  box.querySelectorAll("[data-edit-remove-photo]").forEach(b=>b.onclick=()=>{
    editState.photos.splice(Number(b.dataset.editRemovePhoto),1); renderEditPhotos(); });
  box.querySelectorAll("[data-edit-cover-photo]").forEach(b=>b.onclick=()=>{
    const [ph]=editState.photos.splice(Number(b.dataset.editCoverPhoto),1);
    editState.photos.unshift(ph); renderEditPhotos(); });
  const n=editState.photos.length;
  $("#edit-photo-info").textContent=n
    ?`${n} de ${MAX_PHOTOS} foto(s) — a primeira é a capa do card e do mapa.${n>=MAX_PHOTOS?" Limite atingido.":""}`
    :"Sem foto por enquanto — dá para adicionar até 3.";
  $("#edit-photo-add-row").hidden=n>=MAX_PHOTOS;
}
function setEditLocation(lat,lng,manual=false){
  if(!editState) return;
  editState.lat=lat; editState.lng=lng;
  // Mexeu no pino na mão: perto do ponto GPS capturado (até
  // GPS_PRESENCE_RADIUS_M) o selo de presença continua como "ponto
  // ajustado"; longe, sai ao salvar. Abrir o diálogo não é mexer.
  if(manual) editState.locationTouched=true;
  const note=$("#edit-location-note");
  if(lat==null||lng==null){
    if(editState.marker&&editState.map){ editState.map.removeLayer(editState.marker); editState.marker=null; }
    if(note) note.textContent="Sem pino exato: o mapa usa o centro aproximado do bairro. Toque no mapa para marcar o ponto certo.";
    return;
  }
  if(note) note.textContent="✅ Pino exato marcado. Arraste ou toque em outro ponto para corrigir.";
  if(editState.map){
    if(!editState.marker){
      editState.marker=L.marker([lat,lng],{draggable:true}).addTo(editState.map)
        .bindPopup("Local do problema — arraste para corrigir");
      editState.marker.on("dragend",()=>{ const p=editState.marker.getLatLng();
        setEditLocation(p.lat,p.lng,true); });
    } else editState.marker.setLatLng([lat,lng]);
  }
}
function openEditOccurrence(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id);
  if(!o||!isOwnOccurrence(o)) return;
  const form=$("#edit-form"); if(!form) return;
  const catSel=$("#edit-category");
  const cats=[...new Set([...Object.keys(CATEGORY_ICONS),o.category])];
  catSel.innerHTML=cats.map(c=>`<option ${c===o.category?"selected":""}>${esc(c)}</option>`).join("");
  form.elements.title.value=o.title||"";
  form.elements.description.value=o.description||"";
  if(form.elements.existingFor) form.elements.existingFor.value=o.existingFor||"";
  form.elements.neighborhood.value=o.neighborhood||"";
  form.elements.address.value=o.address||"";
  const items=(o.photoItems&&o.photoItems.length?o.photoItems
    :(o.photos||[]).map(url=>({path:null,url}))).slice(0,MAX_PHOTOS);
  editState={id:o.id,
    photos:items.map(p=>({path:p.path||null,url:p.url,blob:null,dataUrl:null})),
    originalPaths:(o.photoPaths||[]).slice(),
    lat:(o.lat!=null?o.lat:null), lng:(o.lng!=null?o.lng:null),
    // Presença GPS: ponto capturado no registro (demanda antiga
    // "gps" sem coordenadas: o pino original era o próprio GPS).
    gpsLat:o.gpsLat!=null?o.gpsLat:(o.locationSource==="gps"?o.lat:null),
    gpsLng:o.gpsLng!=null?o.gpsLng:(o.locationSource==="gps"?o.lng:null),
    gpsAccuracy:o.gpsAccuracy!=null?o.gpsAccuracy:null,
    locationTouched:false,
    map:null, marker:null};
  editError("");
  renderEditPhotos();
  const dlg=$("#edit-dialog");
  if(typeof dlg.showModal==="function"){ if(!dlg.open) dlg.showModal(); }
  else dlg.setAttribute("open","");
  // Mapa dentro do diálogo: inicializa depois de abrir e corrige o tamanho.
  setTimeout(()=>{
    if(typeof L==="undefined"){ setEditLocation(editState.lat,editState.lng); return; }
    const center=(editState.lat!=null&&editState.lng!=null)
      ?[editState.lat,editState.lng]
      :(occurrenceCoords(o)||[-19.529,-40.636]);
    if(!editState.map){
      editState.map=L.map("edit-map").setView(center,16);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap"}).addTo(editState.map);
      editState.map.on("click",e=>setEditLocation(e.latlng.lat,e.latlng.lng,true));
    } else editState.map.setView(center,Math.max(editState.map.getZoom(),16));
    editState.map.invalidateSize();
    setEditLocation(editState.lat,editState.lng);
  },80);
}
function closeEditDialog(){
  const dlg=$("#edit-dialog"); if(!dlg) return;
  if(typeof dlg.close==="function"&&dlg.open) dlg.close();
  else dlg.removeAttribute("open");
}
async function handleEditPhotoFiles(files){
  const list=[...(files||[])].filter(f=>f&&f.size)
    .slice(0,Math.max(0,MAX_PHOTOS-(editState?editState.photos.length:0)));
  if(!list.length||!editState) return;
  $("#edit-photo-info").textContent="Preparando a foto…";
  let failed=0;
  for(const file of list){
    try{
      const {blob,dataUrl}=await preparePhoto(file);
      editState.photos.push({path:null,url:null,blob,dataUrl});
    }catch(e){ failed++; }
  }
  renderEditPhotos();
  if(failed) $("#edit-photo-info").textContent=PHOTO_FAIL_MSG;
}
async function handleEditPhotoFile(file){ return handleEditPhotoFiles(file?[file]:[]); }
async function saveEditOccurrence(ev){
  ev.preventDefault();
  if(!editState) return;
  const o=occurrences.find(x=>x.id===editState.id);
  if(!o||!isOwnOccurrence(o)){ closeEditDialog(); return; }
  const form=ev.target; const f=new FormData(form);
  const title=String(f.get("title")||"").trim();
  const category=String(f.get("category")||"").trim();
  const neighborhood=String(f.get("neighborhood")||"").trim();
  if(!title){ editError("O título não pode ficar vazio — é como o vizinho reconhece a demanda."); form.elements.title.focus(); return; }
  if(!category){ editError("Escolha a categoria da demanda."); return; }
  if(!neighborhood){ editError("O bairro não pode ficar vazio."); form.elements.neighborhood.focus(); return; }
  // Selo de presença na edição: corrigir o pino perto do ponto GPS
  // capturado mantém o selo (ajustado); longe ou sem pino, sai.
  const editAdjust=editState.gpsLat!=null&&editState.lat!=null
    ?distanceMeters(editState.lat,editState.lng,editState.gpsLat,editState.gpsLng)
    :null;
  const keepPresence=editState.locationTouched&&editAdjust!=null&&
    editAdjust<=GPS_PRESENCE_RADIUS_M;
  const patch={title,category,
    description:String(f.get("description")||"").trim(),
    existing_for:String(f.get("existingFor")||"")||null,
    neighborhood,address:String(f.get("address")||"").trim(),
    latitude:editState.lat,longitude:editState.lng,
    ...(editState.locationTouched
      ?(keepPresence
        ?{location_source:"gps",gps_accuracy:editState.gpsAccuracy,
          gps_latitude:null,gps_longitude:null}
        :{location_source:editState.lat!=null?"mapa":null,gps_accuracy:null,
          gps_latitude:null,gps_longitude:null})
      :{})};
  const btn=$("#edit-save");
  btn.disabled=true; btn.textContent="Salvando…";
  const done=()=>{ btn.disabled=false; btn.textContent="Salvar alterações"; };
  try{
    if(REMOTE){
      // Sobe as fotos novas primeiro: se falhar, nada muda na demanda.
      for(const p of editState.photos){
        if(p.path||!p.blob) continue;
        const path=await uploadPhoto(p.blob,"occurrences",true);
        if(!path) throw new Error("uma foto nova não subiu. Tente de novo — nada foi alterado ainda.");
        p.path=path; p.url=photoUrl(path);
      }
      // edited_at marca o selo; sem a coluna (SQL pendente), salva sem ela.
      const updatePatch={...patch,edited_at:new Date().toISOString()};
      let res=await sb.from("occurrences").update(updatePatch)
        .eq("id",o.id).select("id");
      // Coluna ainda não criada (SQL pendente): tira só ela e tenta de novo.
      for(const col of ["existing_for","edited_at","gps_latitude","gps_longitude","location_source","gps_accuracy"]){
        if(res.error && new RegExp(col,"i").test(res.error.message||"")){
          delete updatePatch[col];
          // Sem coluna do ponto GPS, pino ajustado não vai como "gps"
          // puro (pareceria intocado): degrada pra "mapa", sem selo.
          if((col==="gps_latitude"||col==="gps_longitude")&&keepPresence&&editAdjust>10){
            updatePatch.location_source="mapa"; updatePatch.gps_accuracy=null;
            delete updatePatch.gps_latitude; delete updatePatch.gps_longitude;
          }
          res=await sb.from("occurrences").update(updatePatch)
            .eq("id",o.id).select("id");
        }
      }
      if(res.error) throw new Error(res.error.message);
      if(!res.data||!res.data.length)
        throw new Error("o banco não confirmou a edição. Recarregue a página e tente de novo.");
      // Fotos: apaga as removidas, grava as novas e a ordem (capa = 1ª).
      const finalPaths=editState.photos.map(p=>p.path).filter(Boolean);
      const removedPaths=editState.originalPaths.filter(path=>
        finalPaths.indexOf(path)===-1 &&
        (o.photoItems||[]).some(p=>p.path===path));
      let photoWarning="";
      if(removedPaths.length){
        await sb.from("occurrence_photos").delete()
          .eq("occurrence_id",o.id).in("storage_path",removedPaths);
        const {error:stErr}=await sb.storage.from("occurrence-photos").remove(removedPaths);
        if(stErr) console.error("Foto removida não apagou do Storage:",stErr.message);
      }
      for(let i=0;i<editState.photos.length;i++){
        const p=editState.photos[i]; if(!p.path) continue;
        const isNew=editState.originalPaths.indexOf(p.path)===-1;
        if(isNew){
          let {error}=await sb.from("occurrence_photos")
            .insert({occurrence_id:o.id,storage_path:p.path,sort_order:i});
          if(error) ({error}=await sb.from("occurrence_photos")
            .insert({occurrence_id:o.id,storage_path:p.path}));
          if(error) photoWarning="A demanda foi salva, mas uma foto não entrou na galeria ("+error.message+").";
        }else{
          // Sem sort_order/policy (SQL pendente), a ordem antiga fica —
          // degrada sem quebrar a edição.
          const {error}=await sb.from("occurrence_photos")
            .update({sort_order:i})
            .eq("occurrence_id",o.id).eq("storage_path",p.path);
          if(error) console.warn("Ordem da foto não gravou (SQL pendente?):",error.message);
        }
      }
      closeEditDialog(); editState=null; done();
      await fetchRemote();
      alert(photoWarning||"Demanda atualizada ✓ Contador, apoios e situação continuam os mesmos.");
      return;
    }
    // Modo local (demonstração): atualiza no aparelho.
    Object.assign(o,patch,{existingFor:patch.existing_for||"",
      ...(editState.locationTouched
        ?{locationSource:patch.location_source||"",
          gpsAccuracy:patch.gps_accuracy!=null?patch.gps_accuracy:null,
          gpsLat:patch.gps_latitude!=null?patch.gps_latitude:null,
          gpsLng:patch.gps_longitude!=null?patch.gps_longitude:null}:{}),
      lat:patch.latitude,lng:patch.longitude,
      locExact:patch.latitude!=null,editedAt:Date.now(),
      photos:editState.photos.map(p=>p.dataUrl||p.url),
      photo:editState.photos.length?(editState.photos[0].dataUrl||editState.photos[0].url):null});
    save(); closeEditDialog(); editState=null; done(); renderAll();
    alert("Demanda atualizada ✓");
  }catch(e){
    done();
    editError("Não consegui salvar: "+(e.message||e));
  }
}
(function initEditDialog(){
  const form=$("#edit-form"); if(!form) return;
  form.addEventListener("submit",saveEditOccurrence);
  $("#edit-cancel").onclick=()=>{ closeEditDialog(); editState=null; };
  $("#edit-photo-add").onclick=()=>$("#edit-photo-input-camera").click();
  $("#edit-photo-gallery").onclick=()=>$("#edit-photo-input-gallery").click();
  ["edit-photo-input-camera","edit-photo-input-gallery"].forEach(id=>{
    document.getElementById(id).addEventListener("change",ev=>{
      handleEditPhotoFiles(ev.target.files); ev.target.value="";
    });
  });
  $("#edit-clear-location").onclick=()=>setEditLocation(null,null,true);
})();

// ---------- Denunciar demanda (14/12/2026) ----------
// Filtro em camadas: termos de uso na entrada, denúncia de qualquer
// morador no meio, moderação oculta com motivo registrado.
let reportState=null; // {id}
function reportError(msg){
  const el=$("#report-error"); if(!el) return;
  el.textContent=msg||""; el.hidden=!msg;
}
function openReport(id,presetReason){
  const o=occurrences.find(x=>x.id===id);
  if(!o||o.example) return;
  if(!user){
    try{ sessionStorage.setItem("deolho.pendingReport",id); }catch(e){}
    requireLogin();
    return;
  }
  reportState={id};
  const form=$("#report-form"); form.reset();
  if(presetReason) form.elements.reason.value=presetReason;
  $("#report-target").textContent=`Demanda: “${o.title}” — ${o.neighborhood}`;
  reportError("");
  const dlg=$("#report-dialog");
  if(typeof dlg.showModal==="function"){ if(!dlg.open) dlg.showModal(); }
  else dlg.setAttribute("open","");
}
function closeReportDialog(){
  const dlg=$("#report-dialog"); if(!dlg) return;
  if(typeof dlg.close==="function"&&dlg.open) dlg.close();
  else dlg.removeAttribute("open");
}
async function submitReport(ev){
  ev.preventDefault();
  if(!reportState||!user) return;
  const f=new FormData(ev.target);
  const reason=String(f.get("reason")||"").trim();
  const details=String(f.get("details")||"").trim();
  if(!reason){ reportError("Escolha o motivo da denúncia."); return; }
  const btn=$("#report-submit");
  btn.disabled=true; btn.textContent="Enviando…";
  const done=()=>{ btn.disabled=false; btn.textContent="Enviar denúncia"; };
  if(REMOTE){
    const {error}=await sb.from("reports").insert({
      occurrence_id:reportState.id,reporter_id:user.id,
      reason,details:details||null});
    done();
    if(error){
      const msg=error.message||"";
      if(/reports|relation|does not exist|schema cache/i.test(msg))
        reportError("A denúncia ainda não foi ativada no banco (falta rodar o script supabase/editar-denuncias.sql). Avise a equipe pelo Instagram @deolhocolatina, por favor.");
      else if(/duplicate|unique/i.test(msg))
        reportError("Você já denunciou esta demanda e ela está na fila da moderação. Obrigado por avisar!");
      else reportError("Não consegui enviar a denúncia: "+msg);
      return;
    }
    closeReportDialog(); reportState=null;
    alert("Denúncia enviada para a moderação ✓ Obrigado por cuidar da cidade.");
    if(isModerator()) fetchModerationData();
    return;
  }
  // Modo local: guarda no aparelho.
  const reports=load("deolho.reports.v1",[]);
  reports.push({occurrence_id:reportState.id,reason,details,
    status:"pendente",created_at:new Date().toISOString()});
  localStorage.setItem("deolho.reports.v1",JSON.stringify(reports));
  done(); closeReportDialog(); reportState=null;
  alert("Denúncia registrada ✓ Obrigado por cuidar da cidade.");
}
(function initReportDialog(){
  const form=$("#report-form"); if(!form) return;
  form.addEventListener("submit",submitReport);
  $("#report-cancel").onclick=()=>{ closeReportDialog(); reportState=null; };
})();


// ---------- Comunidade sinaliza que viu resolvido ----------
// Quem passa pelo local aperta a verdade sem fechar sozinho: a
// sinalização fica visível e autor/moderação confirmam o fechamento.
async function signalResolved(id){
  if(!requireLogin()) return;
  const o=occurrences.find(x=>x.id===id); if(!o||o.example||o.status!=="open") return;
  if(isOwnOccurrence(o)){
    alert("Esta é a sua demanda — para fechar, use “Marcar resolvida” no card.");
    return;
  }
  const mine=o.resolvedSignalBy.includes(user.id)||o.resolvedSignalBy.includes(user.email);
  if(REMOTE){
    const res=mine
      ? await sb.from("resolved_signals").delete()
          .eq("occurrence_id",id).eq("user_id",user.id)
      : await sb.from("resolved_signals")
          .insert({occurrence_id:id,user_id:user.id});
    if(res.error){
      if(/resolved_signals|relation|does not exist|schema cache/i.test(res.error.message||""))
        alert("A sinalização ainda não foi ativada no banco (falta rodar o script supabase/contador-honesto.sql).");
      else if(/duplicate|unique/i.test(res.error.message||""))
        alert("Você já sinalizou que viu esta demanda resolvida.");
      else alert("Não consegui registrar a sinalização: "+res.error.message);
      return;
    }
    await fetchRemote();
    if(!mine) alert("Obrigado por avisar. A sinalização ficou visível para o autor e a moderação confirmarem; a demanda continua em aberto até lá.");
    return;
  }
  if(mine){
    o.resolvedSignalBy=o.resolvedSignalBy.filter(x=>x!==user.email);
  }else o.resolvedSignalBy.push(user.email);
  o.resolvedSignals=o.resolvedSignalBy.length;
  save(); renderAll();
}

// ---------- Foto do depois (antes/depois) ----------
// Marcar concluída continua simples; a foto do depois entra quando a
// pessoa passar pelo local de novo — hoje, semana que vem, sem pressa.
let afterPhotoTarget=null;
function canAfterPhoto(o){
  return !!user && !o.example && o.status==="resolved" &&
    (isOwnOccurrence(o)||isModerator());
}
async function handleAfterPhotoFile(file){
  const id=afterPhotoTarget; afterPhotoTarget=null;
  if(!file||!file.size||!id) return;
  const o=occurrences.find(x=>x.id===id);
  if(!o||!canAfterPhoto(o)) return;
  let blob,dataUrl;
  try{ ({blob,dataUrl}=await preparePhoto(file)); }
  catch(e){ alert(PHOTO_FAIL_MSG); return; }
  if(REMOTE){
    const path=await uploadPhoto(blob,"occurrences",true);
    if(!path){ alert("A foto do depois não subiu. Tente de novo — a demanda continua resolvida do mesmo jeito."); return; }
    const {error}=await sb.from("occurrence_photos").insert({
      occurrence_id:id,storage_path:path,is_after_photo:true,sort_order:99});
    if(error){
      await sb.storage.from("occurrence-photos").remove([path]).catch(()=>{});
      if(/policy|permission|row-level/i.test(error.message||""))
        alert("Não consegui salvar a foto do depois: falta rodar o script supabase/contador-honesto.sql para liberar a moderação/autor no banco.");
      else alert("Não consegui salvar a foto do depois: "+error.message);
      return;
    }
    // Troca: a foto nova já entrou; as antigas do depois saem.
    const oldPaths=(o.photoPaths||[]).filter(x=>x!==path&&x===o.afterPhotoPath);
    if(oldPaths.length){
      await sb.from("occurrence_photos").delete()
        .eq("occurrence_id",id).eq("is_after_photo",true).in("storage_path",oldPaths);
      const {error:stErr}=await sb.storage.from("occurrence-photos").remove(oldPaths);
      if(stErr) console.error("Foto do depois antiga não apagou do Storage:",stErr.message);
    }
    await fetchRemote();
    alert("Foto do depois registrada ✓ O antes e depois já aparece no card.");
    return;
  }
  o.afterPhoto=dataUrl; o.afterPhotoPath=null;
  save(); renderAll();
  alert("Foto do depois registrada ✓ O antes e depois já aparece no card.");
}
async function removeAfterPhoto(id){
  const o=occurrences.find(x=>x.id===id);
  if(!o||!canAfterPhoto(o)||!o.afterPhoto) return;
  if(!confirm("Remover a foto do depois desta demanda?")) return;
  if(REMOTE){
    const {error}=await sb.from("occurrence_photos").delete()
      .eq("occurrence_id",id).eq("is_after_photo",true);
    if(remoteError(error,"Não consegui remover a foto do depois")) return;
    if(o.afterPhotoPath){
      const {error:stErr}=await sb.storage.from("occurrence-photos")
        .remove([o.afterPhotoPath]);
      if(stErr) console.error("Foto do depois não apagou do Storage:",stErr.message);
    }
    await fetchRemote(); return;
  }
  o.afterPhoto=null; o.afterPhotoPath=null; save(); renderAll();
}
(function initAfterPhotoInputs(){
  [["after-photo-input-camera"],["after-photo-input-gallery"]].forEach(([id])=>{
    const el=document.getElementById(id); if(!el) return;
    el.addEventListener("change",ev=>{
      handleAfterPhotoFile(ev.target.files&&ev.target.files[0]);
      ev.target.value="";
    });
  });
})();

// Selo curto de status (Andre 17/12/2026): só aparece com status real
// além de "Só no De Olho" — sem envio, silêncio honesto, sem selo vazio.
// Resolvida já tem o selo verde próprio; exemplo fictício não ganha selo.
const CITY_STATUS_BADGE = {
  lote:"📦 No lote · Ouvidoria",
  protocolada:"🏛️ Protocolada · Fala.BR",
  respondida:"💬 Ouvidoria respondeu"
};
function cityStatusBadgeHtml(o){
  if(!o||o.example||o.status==="resolved") return "";
  const label=CITY_STATUS_BADGE[o.cityStatus];
  return label?` <span class="badge city-${o.cityStatus}">${label}</span>`:"";
}

function cityStatusHtml(o){
  if(o.status==="resolved")
    return o.protocol?`<p class="hint">Protocolo ${esc(o.protocol)}</p>`:"";
  const st=CITY_STATUS[o.cityStatus]||CITY_STATUS.deolho;
  const detail=
    o.cityStatus==="lote"&&o.forwardedAt?`Lote enviado em ${fmtDate(o.forwardedAt)}.`
    :o.cityStatus==="protocolada"?(o.protocol?`Protocolo nº ${esc(o.protocol)}.`
      :"Sem número de protocolo informado.")
    :o.cityStatus==="respondida"&&o.respondedAt?`Resposta em ${fmtDate(o.respondedAt)}; aguardando a solução.`
    :st.hint;
  return `<p class="city-status"><span class="hint">Situação oficial:</span>
    <span class="badge city-${o.cityStatus}">${st.label}</span>
    <span class="hint">${detail}</span></p>`;
}

// ---------- Ideias pra cidade ----------
$("#idea-form").addEventListener("submit",(ev)=>{
  ev.preventDefault(); if(!requireLogin()) return;
  const f=new FormData(ev.target); const file=f.get("photo");
  if(REMOTE){
    (async()=>{
      let path=null;
      if(file&&file.size){
        try{ const prepared=await preparePhoto(file);
          path=await uploadPhoto(prepared.blob,"ideas");
        }catch(e){ alert(PHOTO_FAIL_MSG); return; }
      }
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
  if(!isModerator()){ alert("O status da ideia é definido pela curadoria/moderação."); return; }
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
      ${isModerator()?`<label class="hint">Status (curadoria)
        <select data-idea-status="${idea.id}">
          ${Object.entries(IDEA_STATUS).map(([v,l])=>`<option value="${v}" ${v===idea.status?"selected":""}>${l}</option>`).join("")}
        </select>
      </label>`:""}
    </article>`).join(""):`<p class="hint">Nenhuma ideia ainda. Proponha a primeira!</p>`;
  document.querySelectorAll("[data-vote]").forEach(b=>b.onclick=()=>voteIdea(b.dataset.vote));
  document.querySelectorAll("[data-idea-status]").forEach(s=>s.onchange=()=>setIdeaStatus(s.dataset.ideaStatus,s.value));
}

// ---------- Lote para a prefeitura (mini-lote do moderador) ----------
// Só master/moderador vê (Andre 16/12/2026): selecionar as demandas
// abertas ainda não encaminhadas, copiar o texto pronto pra Ouvidoria
// e marcar as incluídas de uma vez. Público não muda.
let batchDeselected = new Set(); // desmarcadas na mão; resto entra
let batchNeighborhood = ""; // "" = todos; filtro por bairro (Andre 17/12/2026)
function batchEligibleAll(){
  return visibleOccurrences()
    .filter(o=>!o.example&&o.status==="open"&&o.cityStatus==="deolho")
    .sort((a,b)=>priorityScore(b)-priorityScore(a));
}
function batchEligible(){
  const all=batchEligibleAll();
  return batchNeighborhood?all.filter(o=>((o.neighborhood||"").trim()||"Sem bairro")===batchNeighborhood):all;
}
function batchSelected(){
  return batchEligible().filter(o=>!batchDeselected.has(String(o.id)));
}
function demandLink(o){ return canonicalSiteUrl()+"?demanda="+encodeURIComponent(o.id); }
// Compartilhar demanda específica (Andre 16/12/2026, passeando com o
// Heitor): o link cai no card certo (?demanda=id), com frase curta —
// título, bairro e contador — pra quem vê o problema todo dia no
// bairro reforçar com "Eu também vi". Sem promessa de prazo.
function demandShareText(o,opts={}){
  const {includeLink=true,justRegistered=false}=opts;
  const d=daysOpen(o);
  const counter=d===0?"registrado hoje"
    :d===1?"registrado há 1 dia":`registrado há ${d} dias`;
  // Título automático já traz o bairro ("Limpeza / lixo — Vista do
  // Sol"): não repetir (CQ Andre 16/12/2026, screenshot no grupo).
  const nb=(o.neighborhood||"").trim();
  const place=nb&&!(o.title||"").toLowerCase().includes(nb.toLowerCase())
    ?` — ${nb}`:"";
  let text;
  if(o.status==="resolved"){
    text=`✅ Boa notícia: ${o.title}${place} foi resolvida${o.resolvedAt?`, levando no máximo ${d} dia(s) desde o registro`:""} no De Olho Colatina 👁️ A cidade cuidando da cidade. Veja aqui:`;
  }else if(justRegistered||isOwnOccurrence(o)){
    // Voz de quem registrou (refino do Andre 16/12/2026): quem recebe
    // entende onde foi registrado, há quanto tempo e por quê.
    text=`Eu já fiz meu registro pra monitoramento 👁️ ${o.title}${place}, ${counter} no De Olho Colatina. Se você também vê esse problema, reforça aqui:`;
  }else{
    text=`Registro pra monitoramento 👁️ ${o.title}${place}, ${counter} no De Olho Colatina. Se você também vê esse problema, reforça aqui:`;
  }
  return includeLink?text+" "+demandLink(o):text;
}
function shareDemandWhatsApp(o){
  window.open("https://wa.me/?text="+encodeURIComponent(demandShareText(o)),"_blank","noopener");
}
async function shareDemandNative(o){
  try{
    await navigator.share({title:"De Olho Colatina",
      text:demandShareText(o,{includeLink:false}),url:demandLink(o)});
  }catch(e){
    // Cancelar a folha de compartilhar não é erro; qualquer outra
    // falha cai no WhatsApp, que é o caminho principal do bairro.
    if(e&&e.name!=="AbortError") shareDemandWhatsApp(o);
  }
}
function shareRowHtml(o){
  if(o.example) return ""; // exemplo fictício não se compartilha
  return `<div class="share-row">
    <button type="button" class="share-btn share-whats" data-share-whats="${esc(o.id)}">💬 Compartilhar no WhatsApp</button>
    ${navigator.share?`<button type="button" class="share-btn" data-share-native="${esc(o.id)}">↗ Compartilhar…</button>`:""}
  </div>`;
}
function mapPointLink(o){
  const lat=Number(o.lat), lng=Number(o.lng);
  if(!o.locExact||!Number.isFinite(lat)||!Number.isFinite(lng)) return "";
  return "https://www.google.com/maps?q="+lat+","+lng;
}
function mapDirectionsLink(o){
  const lat=Number(o.lat), lng=Number(o.lng);
  if(!o.locExact||!Number.isFinite(lat)||!Number.isFinite(lng)) return "";
  return "https://www.google.com/maps/dir/?api=1&destination="+lat+","+lng;
}
// Localizacao visivel no card (CQ Andre 17/12/2026): sem endereco
// escrito, quem se guia pelo De Olho nao achava o local — so bairro.
// Agora o card mostra endereco/referencia quando ha e, sem endereco,
// diz isso com honestidade e oferece o ponto exato no mapa (link leve,
// mapa so abre ao clicar — fluidez). Sem ponto exato, nao inventa:
// local aproximado pelo bairro/endereco escrito.
function demandLocationHtml(o){
  const nb=(o.neighborhood||"").trim()||"Bairro a confirmar";
  const addr=(o.address||"").trim();
  const point=o.example?"":mapPointLink(o);
  const directions=o.example?"":mapDirectionsLink(o);
  let main, note="";
  if(addr){
    main=`<strong>${esc(nb)}</strong> — ${esc(addr)}`;
    if(!point&&!o.example) note="Local aproximado pelo endereço escrito.";
  }else if(point){
    main=`<strong>${esc(nb)}</strong> — sem endereço escrito`;
    note="Ponto exato marcado no mapa — é só abrir e seguir até lá.";
  }else{
    main=`<strong>${esc(nb)}</strong> — sem endereço escrito`;
    note=o.example?"":"Sem ponto exato marcado — localização aproximada pelo bairro.";
  }
  const searchLink=!point&&addr&&!o.example
    ?"https://www.google.com/maps/search/?api=1&query="+
      encodeURIComponent(addr+", "+nb+", Colatina - ES"):"";
  const actions=point
    ?`<span class="location-actions">
        <a class="map-point-btn" href="${esc(point)}" target="_blank" rel="noopener">🗺️ Ver ponto no mapa</a>
        <a class="map-point-btn secondary" href="${esc(directions)}" target="_blank" rel="noopener">🧭 Como chegar</a>
      </span>`
    :searchLink
    ?`<span class="location-actions">
        <a class="map-point-btn" href="${esc(searchLink)}" target="_blank" rel="noopener">🗺️ Buscar endereço no mapa</a>
      </span>`:"";
  return `<div class="demand-location">
    <p>📍 ${main}</p>
    ${note?`<p class="location-note">${esc(note)}</p>`:""}
    ${actions}
  </div>`;
}
function batchText(){
  const list=batchSelected();
  const today=new Date().toLocaleDateString("pt-BR");
  // Formato respirado pra e-mail (CQ Andre 17/12/2026, Gmail): demanda
  // numerada, detalhe curto numa linha, links rotulados e linha em
  // branco entre demandas — quem recebe lê sem caçar onde uma acaba.
  const lines=[`DE OLHO COLATINA — Lote de demandas (${today})`,
    "Demandas de moradores organizadas por bairro e categoria, para encaminhamento à Ouvidoria. Registrar no De Olho não substitui o protocolo oficial.",""];
  const byNeighborhood={};
  list.forEach(o=>{ (byNeighborhood[o.neighborhood]??={})[o.category]??=[];
    byNeighborhood[o.neighborhood][o.category].push(o); });
  let n=0;
  Object.entries(byNeighborhood).forEach(([nb,cats])=>{
    lines.push(`BAIRRO: ${nb}`,"");
    Object.entries(cats).forEach(([cat,items])=>{
      lines.push(`${cat}:`,"");
      items.forEach(o=>{
        n++;
        const d=daysOpen(o);
        const counter=d===0?"Registrado hoje":d===1?"Há 1 dia":`Há ${d} dias`;
        const supports=o.supports===1?"1 apoio":`${o.supports} apoios`;
        const ref=o.address&&o.address.trim()?o.address.trim():"ver ponto no mapa";
        lines.push(`${n}. ${o.title}`);
        lines.push(`${counter} (desde ${fmtDate(o.createdAt)}) · ${supports} · Referência: ${ref}`);
        lines.push(`Foto e localização: ${demandLink(o)}`);
        const mp=mapPointLink(o);
        if(mp) lines.push(`Ponto no mapa: ${mp}`);
        lines.push("");
      });
    });
  });
  if(!list.length) lines.push("Nenhuma demanda selecionada para este lote.","");
  lines.push(`Total: ${list.length} demanda(s). De Olho Colatina — projeto piloto da comunidade, sem prazo garantido de resposta ou solução.`);
  return lines.join("\n");
}

// Histórico público de lotes: derivado das demandas reais já marcadas
// como encaminhadas (forwarded_at). Sem lote enviado, mostra vazio —
// nunca inventa encaminhamento. Exemplos ficam fora.
function renderBatchHistory(){
  const el=$("#batch-history"); if(!el) return;
  if(dataLoading){ el.innerHTML=`<p class="hint">Carregando o histórico de lotes…</p>`; return; }
  const byDay={};
  visibleOccurrences().filter(o=>!o.example&&o.forwardedAt).forEach(o=>{
    const d=new Date(o.forwardedAt);
    const key=d.toLocaleDateString("pt-BR");
    (byDay[key]??={when:o.forwardedAt,count:0}).count++;
    byDay[key].when=Math.max(byDay[key].when,o.forwardedAt);
  });
  const lots=Object.entries(byDay).sort((a,b)=>b[1].when-a[1].when);
  el.innerHTML=lots.length
    ? `<ul class="official-list">${lots.map(([day,l])=>`<li><strong>📦 Lote de ${day}</strong><span>${l.count} demanda(s) encaminhada(s) à Ouvidoria/órgão competente.</span></li>`).join("")}</ul>`
    : `<p class="hint">Nenhum lote encaminhado ainda. Quando o primeiro lote for enviado, ele aparece aqui com data e quantidade de demandas.</p>`;
}
const isMaster = () => userRole==="master";
function batchFeedback(msg){
  const el=$("#batch-feedback"); if(el) el.textContent=msg;
}
function renderSummary(){
  // Lote de copiar/colar: só master/moderador vê. Morador e visitante
  // nem veem a seção; o público segue igual.
  const panel=$("#summary-panel");
  if(panel) panel.hidden=!isModerator();
  if(!isModerator()){
    const ta=$("#weekly-summary"); if(ta) ta.value="";
    const sl=$("#summary-list"); if(sl) sl.innerHTML="";
    return;
  }
  const all=batchEligibleAll();
  // Limpa desmarcações de demandas que saíram da fila (encaminhadas etc.)
  const ids=new Set(all.map(o=>String(o.id)));
  batchDeselected=new Set([...batchDeselected].filter(id=>ids.has(id)));
  // Seletor de bairro: só bairros com demanda elegível, com contagem.
  const counts={};
  all.forEach(o=>{ const nb=(o.neighborhood||"").trim()||"Sem bairro"; counts[nb]=(counts[nb]||0)+1; });
  if(batchNeighborhood&&!counts[batchNeighborhood]) batchNeighborhood="";
  const sel=$("#batch-neighborhood");
  if(sel){
    sel.innerHTML=`<option value="">Todos os bairros (${all.length})</option>`+
      Object.keys(counts).sort((x,y)=>x.localeCompare(y,"pt-BR"))
        .map(nb=>`<option value="${esc(nb)}"${nb===batchNeighborhood?" selected":""}>${esc(nb)} (${counts[nb]})</option>`).join("");
    sel.onchange=()=>{ batchNeighborhood=sel.value; renderSummary();
      batchFeedback(`${batchSelected().length} demanda(s) selecionada(s) para o lote${batchNeighborhood?` — ${batchNeighborhood}`:""}.`); };
  }
  const list=batchEligible();
  $("#weekly-summary").value=batchText();
  $("#summary-list").innerHTML=list.length?list.map(o=>`
    <label class="batch-row">
      <input type="checkbox" data-batch-pick="${esc(o.id)}" ${batchDeselected.has(String(o.id))?"":"checked"}>
      <span><strong>${esc(o.title)}</strong> — ${esc(o.neighborhood)} · ${esc(o.category)}
      · ${counterLabel(o)} · ${o.supports} apoio(s)${o.address&&o.address.trim()?"":" · 📍 sem endereço escrito"}</span>
    </label>`).join("")
    :`<p class="hint">${batchNeighborhood?`Nenhuma demanda aguardando encaminhamento em ${esc(batchNeighborhood)}.`:"Nenhuma demanda em aberto aguardando encaminhamento. 🎉"}</p>`;
  document.querySelectorAll("[data-batch-pick]").forEach(cb=>cb.onchange=()=>{
    if(cb.checked) batchDeselected.delete(cb.dataset.batchPick);
    else batchDeselected.add(cb.dataset.batchPick);
    $("#weekly-summary").value=batchText();
    batchFeedback(`${batchSelected().length} demanda(s) selecionada(s) para o lote.`);
  });
}
$("#copy-summary").onclick=async()=>{
  if(!isModerator()) return;
  const btn=$("#copy-summary"), label=btn.textContent;
  const text=$("#weekly-summary").value;
  try{ await navigator.clipboard.writeText(text); }
  catch{ $("#weekly-summary").select(); document.execCommand("copy"); }
  btn.textContent="✓ Lote copiado!";
  batchFeedback("✓ Lote copiado — é só colar no WhatsApp/e-mail da Ouvidoria. Depois de enviar, marque as selecionadas como encaminhadas.");
  setTimeout(()=>{ btn.textContent=label; },2600);
};
$("#print-summary").onclick=()=>{ if(isModerator()) window.print(); };
$("#mark-forwarded").onclick=async()=>{
  if(!isModerator()) return;
  const list=batchSelected();
  if(!list.length){ batchFeedback("Nenhuma demanda selecionada para marcar."); return; }
  if(!confirm(`Marcar ${list.length} demanda(s) selecionada(s) como “Encaminhada em lote”? Isso registra o lote no histórico público. Se marcar por engano, o botão “Corrigir situação” no card desfaz.`)) return;
  if(REMOTE){
    const {error}=await sb.from("occurrences")
      .update({city_status:"lote",forwarded_at:new Date().toISOString()})
      .in("id",list.map(o=>o.id));
    if(remoteError(error,"Não consegui marcar o lote")) return;
    batchDeselected.clear();
    await fetchRemote();
  } else {
    list.forEach(o=>{ o.cityStatus="lote"; o.forwardedAt=Date.now(); });
    batchDeselected.clear();
    save(); renderAll();
  }
  batchFeedback(`✓ ${list.length} demanda(s) marcada(s) como encaminhada(s) em lote e lote registrado no histórico público.`);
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
// Colatina é a casa do mapa: nasce na cidade, antes mesmo de os dados
// chegarem, logado ou não (CQ Andre 14/12/2026 — mapa abrindo longe,
// vendo o continente). Coordenada fora da região do município não pode
// arrastar o enquadramento inicial para longe; cai no centro do bairro.
const COLATINA_CENTER=[-19.529,-40.636];
const COLATINA_ZOOM=12;
const MAP_INITIAL_MIN_ZOOM=11;
const MAP_INITIAL_MAX_ZOOM=15;
function occurrenceCoords(o){
  const lat=Number(o.lat), lng=Number(o.lng);
  if(Number.isFinite(lat)&&Number.isFinite(lng)&&
     lat>=-19.85&&lat<=-19.20&&lng>=-40.95&&lng<=-40.05) return [lat,lng];
  const center=NEIGHBORHOOD_CENTERS[norm(o.neighborhood)];
  if(!center) return null;
  // Pequeno espalhamento determinístico p/ não empilhar tudo no mesmo ponto.
  const seed=[...String(o.id)].reduce((a,c)=>a+c.charCodeAt(0),0);
  return [center[0]+((seed%17)-8)*0.00035, center[1]+((seed%13)-6)*0.00035];
}
let map, pinLayer, clusterLayer, heatLayer, mapMode="cluster", lastMapList=[];
// Enquadramento do mapa (CQ Andre 14/12/2026, agrupado confuso no
// iPhone): depois do primeiro enquadramento, renderizar de novo NÃO
// pode puxar a câmera de volta — era isso que fazia o clique no
// agrupado "não ficar no local" e a pinça parecer reagrupar do nada.
let mapFitted=false, mapFittedExamples=null, mapUserMoved=false;
let mapProgrammaticMove=false, lastMapSignature="";
// Enquadramento inicial seguro: só calcula com o mapa visível e com
// tamanho real. Calcular fitBounds com o contêiner oculto (tamanho 0,
// ex.: dados chegando enquanto a pessoa está em outra aba) fazia o
// Leaflet baixar o zoom até nível continental — e a câmera preservada
// mantinha o erro. Oculto, fica pendente e aplica ao voltar ao mapa.
// Quem já arrastou/deu pinça é dono da câmera: nunca recentraliza.
function frameInitialMap(points,finalData){
  if(!map||mapUserMoved) return false;
  const el=map.getContainer();
  if(!el||!el.isConnected||el.clientWidth<200||el.clientHeight<200) return false;
  map.invalidateSize({pan:false,animate:false});
  const size=map.getSize();
  if(size.x<200||size.y<200) return false;
  mapProgrammaticMove=true;
  if(points.length){
    const bounds=L.latLngBounds(points.map(p=>p.coords));
    const fitZoom=map.getBoundsZoom(bounds.pad(0.15),false,[20,20]);
    const zoom=Math.max(MAP_INITIAL_MIN_ZOOM,
      Math.min(MAP_INITIAL_MAX_ZOOM,fitZoom));
    map.setView(bounds.getCenter(),zoom,{animate:false});
  } else {
    map.setView(COLATINA_CENTER,COLATINA_ZOOM,{animate:false});
  }
  mapProgrammaticMove=false;
  if(finalData){
    mapFitted=true;
    mapFittedExamples=showingExamples;
  }
  return true;
}
// Estilo do pino escolhido pela pessoa (pedido do Andre 14/12/2026):
// pin azul de localização é o PADRÃO (mais limpo e suave de entender,
// palavras dele); ícones por categoria ficam como opção abaixo do pin.
// Quem já escolheu mantém a preferência lembrada no aparelho.
const LS_PIN_STYLE="deolho-map-pin-style";
const LS_MAP_BASE="deolho-map-base";
let mapBase="street", streetLayer=null, satelliteLayer=null;
try{ if(localStorage.getItem(LS_MAP_BASE)==="satellite") mapBase="satellite"; }catch(e){}
let pinStyle="dots";
try{ if(localStorage.getItem(LS_PIN_STYLE)==="icons") pinStyle="icons"; }catch(e){}
// Cor do pin pela situação/idade da demanda (Andre 14/12/2026): o
// contador de dias é a alma do De Olho, então o pin mostra o problema
// envelhecendo sem precisar abrir a demanda. Resolvida: verde + ✓.
function pinAgeClass(o){
  if(o.status==="resolved") return "is-resolved";
  const d=daysOpen(o);
  return d>=30?"is-old":d>=15?"is-aging":"is-fresh";
}
function setPinStyle(style,rerender=true){
  pinStyle=style==="dots"?"dots":"icons";
  try{ localStorage.setItem(LS_PIN_STYLE,pinStyle); }catch(e){}
  document.querySelectorAll("[data-pin-style]").forEach(b=>{
    const active=b.dataset.pinStyle===pinStyle;
    b.classList.toggle("active",active);
    b.setAttribute("aria-pressed",active?"true":"false");
  });
  if(rerender) renderMap(lastMapList);
}
// Pin de localização igual ao que o mascote segura (pedido do Andre
// 14/12/2026): gota com furo, ponta no local exato da demanda. A cor
// muda com a idade: azul recente, laranja 15+ dias, vermelho 30+ dias,
// verde resolvida (com ✓ no furo). Exemplo fica mais clarinho.
function bluePinHtml(stateClass){
  const resolved=stateClass.includes("is-resolved");
  return `<span class="blue-pin${stateClass}" aria-hidden="true"><svg viewBox="0 0 30 38" width="30" height="38" focusable="false"><path class="blue-pin-body" d="M15 37C15 37 2.5 24.6 2.5 14.8A12.5 12.5 0 1 1 27.5 14.8C27.5 24.6 15 37 15 37Z"/><circle cx="15" cy="14.8" r="5.2" fill="#fff"/>${resolved?'<path d="M11.8 14.9l2.2 2.2 4.2-4.4" fill="none" stroke="#1d9e57" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>':""}</svg></span>`;
}
// Controle logo abaixo dos botões +/− do zoom (canto superior esquerdo):
// pin azul de localização em cima (padrão), ícones por categoria abaixo.
function addPinStyleControl(){
  const PinStyleControl=L.Control.extend({
    options:{position:"topleft"},
    onAdd(){
      const box=L.DomUtil.create("div","leaflet-bar pin-style-control");
      box.setAttribute("role","group");
      box.setAttribute("aria-label","Estilo dos pinos do mapa");
      box.innerHTML=
        `<button type="button" data-pin-style="dots" title="Pin de localização" aria-label="Pin de localização"><span class="pin-style-pin" aria-hidden="true"><svg viewBox="0 0 30 38" width="15" height="19" focusable="false"><path class="blue-pin-body" d="M15 37C15 37 2.5 24.6 2.5 14.8A12.5 12.5 0 1 1 27.5 14.8C27.5 24.6 15 37 15 37Z"/><circle cx="15" cy="14.8" r="5.2" fill="#fff"/></svg></span></button>`+
        `<button type="button" data-pin-style="icons" title="Ícones por tipo de demanda" aria-label="Ícones por tipo de demanda">💡</button>`;
      L.DomEvent.disableClickPropagation(box);
      L.DomEvent.disableScrollPropagation(box);
      box.querySelectorAll("[data-pin-style]").forEach(b=>{
        b.onclick=()=>setPinStyle(b.dataset.pinStyle);
      });
      return box;
    }
  });
  map.addControl(new PinStyleControl());
  setPinStyle(pinStyle,false);
}
// Mapa expansível (pedido do Andre 14/12/2026): botão no canto do mapa
// abre o painel em tela cheia pra focar no celular. Tenta a Fullscreen
// API e cai pro CSS fixo (Safari do iPhone não expande elemento).
// Expandido, os modos Pinos/Agrupado/Calor e os controles continuam.
let mapExpanded=false;
// Tremidinha curta e suave pra pessoa perceber a ação (expandir o mapa,
// tocar no agrupado). Respeita prefers-reduced-motion do aparelho.
function shakeMap(){
  try{ if(window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; }catch(e){}
  const el=$("#map"); if(!el) return;
  el.classList.remove("map-shake");
  void el.offsetWidth; // reinicia a animação se tocar de novo rápido
  el.classList.add("map-shake");
  setTimeout(()=>el.classList.remove("map-shake"),400);
}
function setMapExpanded(on){
  const panel=$("#mapa"); if(!panel) return;
  mapExpanded=on;
  panel.classList.toggle("map-expanded",on);
  document.body.classList.toggle("map-expanded-lock",on);
  const btn=$("#map-expand-btn");
  if(btn){
    btn.textContent=on?"✕":"⛶";
    btn.title=on?"Fechar mapa expandido":"Expandir mapa";
    btn.setAttribute("aria-label",btn.title);
    btn.setAttribute("aria-pressed",on?"true":"false");
  }
  if(on){
    if(panel.requestFullscreen&&!document.fullscreenElement){
      panel.requestFullscreen().catch(()=>{});
    }
  } else if(document.fullscreenElement&&document.exitFullscreen){
    document.exitFullscreen().catch(()=>{});
  }
  if(map){ setTimeout(()=>map.invalidateSize(),60);
    setTimeout(()=>{ map.invalidateSize();
      if(!mapUserMoved&&(!mapFitted||map.getZoom()<MAP_INITIAL_MIN_ZOOM))
        renderMap(lastMapList);
      // Balão aberto ao expandir/fechar: reajusta à nova altura pra
      // não ficar cortado nem sumir da vista.
      const popup=map._popup;
      if(popup&&map.hasLayer(popup)&&popup.options&&
         popup.options.className==="demand-popup") fitDemandPopup(popup);
    },350); }
  if(on) setTimeout(shakeMap,120);
}
// Mapa/Satélite (Andre 14/12/2026): botão ao lado do expandir alterna
// entre o mapa padrão (OpenStreetMap) e imagem de satélite gratuita
// (Esri World Imagery, com atribuição), sem custo e sem Google. O
// satélite só é criado/carregado quando escolhido, pra não pesar nos
// dados de quem não usa; a escolha fica lembrada no aparelho. Alternar
// troca só a camada de fundo: zoom, centro, pinos, agrupado, calor e
// balão ficam exatamente onde estavam.
function applyMapBase(){
  if(!map||!streetLayer) return;
  if(mapBase==="satellite"){
    if(!satelliteLayer){
      satelliteLayer=L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {attribution:"Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
         maxZoom:18,maxNativeZoom:18});
    }
    if(map.hasLayer(streetLayer)) map.removeLayer(streetLayer);
    if(!map.hasLayer(satelliteLayer)) satelliteLayer.addTo(map);
  } else {
    if(satelliteLayer&&map.hasLayer(satelliteLayer)) map.removeLayer(satelliteLayer);
    if(!map.hasLayer(streetLayer)) streetLayer.addTo(map);
  }
  const btn=$("#map-base-btn");
  if(btn){
    const sat=mapBase==="satellite";
    btn.textContent=sat?"🗺️ Mapa":"🛰️ Satélite";
    btn.title=sat?"Ver mapa padrão":"Ver imagem de satélite";
    btn.setAttribute("aria-label",btn.title);
    btn.setAttribute("aria-pressed",sat?"true":"false");
  }
}
function setMapBase(base){
  mapBase=base==="satellite"?"satellite":"street";
  try{ localStorage.setItem(LS_MAP_BASE,mapBase); }catch(e){}
  applyMapBase();
}
function addExpandControl(){
  const ExpandControl=L.Control.extend({
    options:{position:"topright"},
    onAdd(){
      const box=L.DomUtil.create("div","leaflet-bar map-expand-control");
      box.innerHTML=
        `<button type="button" id="map-base-btn" class="map-base-btn" title="Ver imagem de satélite" aria-label="Ver imagem de satélite" aria-pressed="false">🛰️ Satélite</button>`+
        `<button type="button" id="map-expand-btn" title="Expandir mapa" aria-label="Expandir mapa" aria-pressed="false">⛶</button>`;
      L.DomEvent.disableClickPropagation(box);
      L.DomEvent.disableScrollPropagation(box);
      box.querySelector("#map-expand-btn").onclick=()=>setMapExpanded(!mapExpanded);
      box.querySelector("#map-base-btn").onclick=()=>
        setMapBase(mapBase==="satellite"?"street":"satellite");
      return box;
    }
  });
  map.addControl(new ExpandControl());
  document.addEventListener("fullscreenchange",()=>{
    // Saiu do fullscreen pelo sistema (Esc/gesto): volta a página junto.
    if(!document.fullscreenElement&&mapExpanded) setMapExpanded(false);
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&mapExpanded&&!document.fullscreenElement) setMapExpanded(false);
  });
}
// Balão do mapa -> demanda completa (Andre 14/12/2026): um toque no
// "Ver demanda" fecha o mapa expandido, cai na aba Demandas com o card
// aberto nas especificações, rolado até ele e com destaque breve.
function findOccurrenceCard(id){
  return [...document.querySelectorAll("[data-occurrence-card]")]
    .find(card=>card.dataset.occurrenceCard===String(id))||null;
}
function openOccurrenceFromMap(id,opts={}){
  if(mapExpanded) setMapExpanded(false);
  if(map) map.closePopup();
  // Visao exclusiva: so esta demanda na tela, expandida, com botao
  // claro pra voltar a lista. Vale pro link direto (?demanda=id, o que
  // a Ouvidoria clica no computador), pro balao do mapa e pra previa.
  exclusiveDemandId=String(id);
  pendingDemandId=null; directDemandId=null; highlightedDemandId=null;
  openDetailsIds.add(String(id));
  showScreen("demandas",{scroll:"instant"});
  renderAll();
  const card=findOccurrenceCard(id);
  if(card) card.focus({preventScroll:true});
  return !!card;
}
document.addEventListener("click",ev=>{
  const btn=ev.target.closest("[data-open-occurrence]");
  if(!btn) return;
  ev.preventDefault();
  openOccurrenceFromMap(btn.dataset.openOccurrence);
});
// Compartilhar demanda específica do card: delegação, porque o card
// é re-renderizado e o bloco de apoio troca sozinho no apoio leve.
document.addEventListener("click",ev=>{
  const whats=ev.target.closest("[data-share-whats]");
  const nat=ev.target.closest("[data-share-native]");
  const btn=whats||nat;
  if(!btn) return;
  const id=btn.dataset.shareWhats||btn.dataset.shareNative;
  const o=occurrences.find(x=>String(x.id)===String(id));
  if(!o) return;
  if(whats) shareDemandWhatsApp(o); else shareDemandNative(o);
});
document.querySelectorAll("[data-map-mode]").forEach(btn=>{
  btn.onclick=()=>{
    mapMode=btn.dataset.mapMode;
    document.querySelectorAll("[data-map-mode]").forEach(b=>b.classList.toggle("active",b===btn));
    renderMap(lastMapList);
  };
});
// Balão enxuto do pin (CQ Andre 15/12/2026): foto pequena, título em
// até 2 linhas e UMA linha resumida — bairro, tempo e apoios. Nada de
// repetir a categoria que já está no título nem o contador longo com
// data (isso fica no card/detalhes). Segunda linha só quando importa:
// selo GPS, local aproximado ou situação na prefeitura além de "Só no
// De Olho". Assim o "Ver demanda" cabe sem rolagem no celular.
function mapPopupHtml(o){
  const d=daysOpen(o);
  const resolved=o.status==="resolved";
  const when=resolved
    ?`✅ Resolvida${o.resolvedAt?` · levou no máximo ${d} dia(s)`:""}`
    :d===0?"registrada hoje":d===1?"há 1 dia":`há ${d} dias`;
  // Categoria só aparece se o título ainda não a disser.
  const norm=s=>String(s||"").toLowerCase();
  const catInTitle=norm(o.title).includes(norm(o.category));
  const meta=[catInTitle?"":o.category,o.neighborhood,when,
    o.supports>0?`👀 ${o.supports} apoio${o.supports===1?"":"s"}`:""]
    .filter(Boolean).map(esc).join(" · ");
  const extra=[
    hasGpsSeal(o)?gpsSealShort(o):(!o.locExact?"📍 Local aproximado":""),
    !resolved&&o.cityStatus&&o.cityStatus!=="deolho"&&CITY_STATUS[o.cityStatus]
      ?CITY_STATUS[o.cityStatus].label:""
  ].filter(Boolean).map(esc).join(" · ");
  return `<div class="map-popup">
    ${o.photo?`<img class="map-popup-photo" src="${esc(o.photo)}" alt="Foto da demanda" loading="lazy" decoding="async" onerror="this.remove()">`:""}
    <div class="map-popup-body">
      ${o.example?`<span class="badge example">EXEMPLO</span>`:""}
      <strong class="map-popup-title">${categoryIcon(o.category)} ${esc(o.title)}</strong>
      <p class="map-popup-meta${resolved?" is-resolved":""}">${meta}</p>
      ${extra?`<p class="map-popup-meta">${extra}</p>`:""}
      <button type="button" class="map-popup-open" data-open-occurrence="${esc(o.id)}">Ver demanda</button>
    </div>
  </div>`;
}
// Ajusta o balão ao tamanho real do mapa na hora de abrir (mapa da
// página é bem mais baixo que o expandido em tela cheia): altura
// máxima com rolagem interna só se indispensável — o botão
// "Ver demanda" fica fixo no rodapé do balão — e, fora do expandido,
// rola a página o mínimo necessário se o balão abrir cortado pela
// tela do celular (mapa parcialmente fora da vista).
function fitDemandPopup(popup){
  if(!map||!popup||!popup.options) return;
  const size=map.getSize();
  popup.options.maxWidth=Math.min(250,Math.max(200,size.x-40));
  // Altura com folga pro pino continuar dentro do mapa depois do
  // autoPan (respiro de cima 48 + âncora do pin 34 + ponta/margem do
  // balão ~47): balão alto demais empurrava o pin pra fora da borda
  // de baixo — no agrupado isso fechava o balão (ver renderMap).
  popup.options.maxHeight=Math.max(170,size.y-132);
  popup.update();
  if(mapExpanded) return;
  setTimeout(()=>{
    if(!map.hasLayer(popup)) return;
    const el=popup.getElement(); if(!el) return;
    const rect=el.getBoundingClientRect();
    const bottomLimit=window.innerHeight-84; // menu inferior fixo
    let delta=0;
    if(rect.top<8) delta=rect.top-12;
    else if(rect.bottom>bottomLimit) delta=rect.bottom-bottomLimit;
    if(delta) window.scrollBy({top:delta,
      behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ?"auto":"smooth"});
  },380); // depois da animação do autoPan
}
function renderMap(list){
  lastMapList=list;
  const empty=$("#map-empty");
  if(typeof L==="undefined"){ if(empty){ empty.hidden=false;
    if(dataLoading) empty.textContent="Carregando demandas no mapa…"; } return; }
  if(!map){
    // maxZoom 18 = nível da rua, suficiente pra separar pinos vizinhos
    // sem aproximação infinita; sem "quicar" ao bater no limite.
    map=L.map("map",{maxZoom:18,bounceAtZoomLimits:false})
      .setView(COLATINA_CENTER,COLATINA_ZOOM);
    streetLayer=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {attribution:"© OpenStreetMap",maxZoom:19}).addTo(map);
    pinLayer=L.layerGroup();
    // Agrupado (CQ Andre 14/12/2026): o padrão da biblioteca (raio de
    // 80px, agrupando até o zoom máximo) fazia as 3 demandas reais do
    // Vista do Sol — duas a só 37 m uma da outra — exigirem clique
    // atrás de clique pra separar, e o zoom padrão do clique não
    // centralizava nos pinos. Raio menor (28px) + agrupamento desligado
    // a partir do zoom 17 (rua) + clique nosso, voando centralizado
    // nos pinos daquele agrupado até eles separarem.
    clusterLayer=(typeof L.markerClusterGroup==="function")
      ? L.markerClusterGroup({
          maxClusterRadius:28,
          disableClusteringAtZoom:17,
          zoomToBoundsOnClick:false,
          spiderfyOnMaxZoom:false,
          showCoverageOnHover:false,
          // CQ Andre 14/12/2026 (balão da manutenção sumia): no
          // celular a biblioteca usa os limites visíveis EXATOS, sem
          // folga, e remove do mapa o marcador que sai deles no fim
          // do movimento — remover o marcador fecha o balão dele. O
          // balão da manutenção é o mais alto dos três (a linha da
          // categoria quebra em duas), então o autoPan empurrava o
          // pin pra fora da borda de baixo e o balão sumia logo
          // depois de abrir. Com poucos pinos, manter todos no mapa
          // custa nada e nenhum balão fecha por sair da vista.
          removeOutsideVisibleBounds:false,
          animate:true,
          animateAddingMarkers:false
        })
      : L.layerGroup();
    if(clusterLayer.on) clusterLayer.on("clusterclick",ev=>{
      const cluster=ev.layer;
      const bounds=cluster.getBounds();
      if(!bounds||!bounds.isValid()) return;
      mapUserMoved=true;
      const current=map.getZoom();
      // Zoom que enquadra os pinos do agrupado com respiro, nunca
      // além do 17 (onde já estão separados) e sempre avançando:
      // se o enquadramento não avança (pinos colados), sobe 2 níveis
      // de uma vez, centralizado neles — sem caçar o lugar.
      const fitZoom=map.getBoundsZoom(bounds,false,[44,44]);
      const target=Math.min(17,Math.max(fitZoom,current+2));
      map.flyTo(bounds.getCenter(),Math.max(target,Math.min(17,current+1)),
        {duration:0.7});
    });
    heatLayer=null;
    // Quem mexeu no mapa (arrastar/pinça/botões) é dono da câmera:
    // nenhuma renderização posterior puxa o enquadramento de volta.
    map.on("popupopen",ev=>{
      if(ev.popup&&ev.popup.options&&
         ev.popup.options.className==="demand-popup")
        fitDemandPopup(ev.popup);
    });
    map.on("dragstart",()=>{ mapUserMoved=true; });
    map.on("zoomstart",()=>{ if(!mapProgrammaticMove) mapUserMoved=true; });
    map.on("moveend",()=>{ mapProgrammaticMove=false; });
    map.on("resize",()=>{
      if(!mapUserMoved&&(!mapFitted||map.getZoom()<MAP_INITIAL_MIN_ZOOM))
        setTimeout(()=>renderMap(lastMapList),0);
    });
    addPinStyleControl();
    addExpandControl();
    applyMapBase(); // respeita a escolha lembrada (satélite só carrega se foi escolhido)
  }
  const points=[];
  list.forEach(o=>{
    const coords=occurrenceCoords(o); if(!coords) return;
    points.push({o,coords});
  });
  // Nada mudou nas demandas/estilo? Não reconstrói as camadas: limpar
  // e recriar os pinos a cada renderização reagrupava tudo no meio
  // do uso (e fechava balão aberto). Só troca o modo visível.
  const signature=pinStyle+"|"+(dataLoading?"loading":"")+
    (dataLoadError?"error":"")+(showingExamples?"examples":"")+"|"+
    points.map(p=>[p.o.id,p.coords[0],p.coords[1],p.o.status,
      p.o.supports,p.o.photo?"f":"",p.o.title,p.o.category,
      p.o.neighborhood,p.o.cityStatus,p.o.locationSource||"",
      p.o.locExact?"e":"a"].join(":")).join("|");
  const unchanged=signature===lastMapSignature;
  if(!unchanged){
    lastMapSignature=signature;
    pinLayer.clearLayers(); clusterLayer.clearLayers();
    points.forEach(({o,coords})=>{
      const popup=mapPopupHtml(o);
      const stateClass=` ${pinAgeClass(o)}${o.example?" is-example":""}`;
      const icon=pinStyle==="dots"
        ? L.divIcon({className:"cat-pin-wrap",
            html:`<span title="${esc(o.category)}">${bluePinHtml(stateClass)}</span>`,
            iconSize:[30,38],iconAnchor:[15,36],popupAnchor:[0,-34]})
        : L.divIcon({className:"cat-pin-wrap",
            html:`<span class="cat-pin${stateClass}" title="${esc(o.category)}">${categoryIcon(o.category)}</span>`,
            iconSize:[40,40],iconAnchor:[20,20],popupAnchor:[0,-18]});
      // Balão no celular (CQ Andre 14/12/2026): o padrão do Leaflet
      // (autoPan com respiro de 5px, sem keepInView) deixava o balão
      // cortado perto das bordas e ele sumia da tela ao arrastar o
      // mapa pra procurar. Respiro generoso (topo livre dos controles
      // Satélite/expandir) + keepInView: arrastar/zoom leve não esconde
      // nem fecha o que a pessoa está lendo; fecha no X, tocando fora
      // do balão ou abrindo outro pino.
      // maxHeight inicial já limitado: o primeiro autoPan (antes do
      // ajuste fino do fitDemandPopup) não pode empurrar o pin pra
      // fora do mapa; no mapa expandido o ajuste libera a altura.
      const popupOptions={maxWidth:240,minWidth:190,maxHeight:220,
        className:"demand-popup",
        autoPan:true,autoPanPaddingTopLeft:[20,48],
        autoPanPaddingBottomRight:[20,16],keepInView:true};
      L.marker(coords,{icon}).addTo(pinLayer).bindPopup(popup,popupOptions);
      L.marker(coords,{icon}).addTo(clusterLayer).bindPopup(popup,popupOptions);
    });
  }
  if(empty){
    if(dataLoading){ empty.hidden=false;
      empty.textContent="Carregando demandas no mapa…"; }
    else if(dataLoadError&&!points.length){ empty.hidden=false;
      empty.textContent="Não consegui carregar as demandas do mapa agora. Tente recarregar a página."; }
    else { empty.hidden=points.length>0;
      if(!points.length) empty.textContent="Ainda não há demandas no mapa. Conforme os moradores registrarem, os pinos e o calor vão acender aqui — o bairro que mais precisa aparece de relance."; }
  }
  const note=$("#map-note");
  if(mapMode==="heat"&&!dataLoading){
    [pinLayer,clusterLayer].forEach(l=>{ if(map.hasLayer(l)) map.removeLayer(l); });
    // Calor acende também com os exemplos (marcados como exemplo no aviso):
    // botão que clica e nada muda parece defeito (lote CQ 14/12/2026).
    const heatPoints=points.filter(p=>p.o.status==="open")
      .map(p=>[p.coords[0],p.coords[1],Math.min(1,0.55+p.o.supports*0.05)]);
    if(typeof L.heatLayer==="function"&&heatPoints.length){
      if(heatLayer&&unchanged){ if(!map.hasLayer(heatLayer)) heatLayer.addTo(map); }
      else {
        if(heatLayer) map.removeLayer(heatLayer);
        heatLayer=L.heatLayer(heatPoints,{radius:44,blur:30,maxZoom:16,minOpacity:0.35,
          gradient:{0.2:"#7ec3e8",0.45:"#ffd166",0.7:"#ff8c42",1:"#e75480"}}).addTo(map);
      }
      if(note){ note.hidden=false;
        note.textContent=showingExamples
          ? "🔥 Mapa de calor dos EXEMPLOS fictícios — é assim que ele acende onde as demandas em aberto se concentram. Com demandas reais, o calor mostra os bairros que mais precisam."
          : "🔥 Mapa de calor: quanto mais quente a cor, mais demandas em aberto (e apoios) naquela área."; }
    } else {
      if(heatLayer){ map.removeLayer(heatLayer); heatLayer=null; }
      if(note){ note.hidden=false;
        note.textContent="🔥 Ainda não há demanda em aberto para acender o mapa de calor. Assim que os moradores registrarem, as áreas que mais precisam vão aparecer aqui."; }
      if(empty&&!points.length){ empty.hidden=false;
        empty.textContent="Nenhuma demanda em aberto para acender o mapa de calor ainda. Conforme os moradores registrarem, as áreas que mais precisam vão aparecer aqui."; }
    }
  } else { if(note) note.hidden=true;
    if(heatLayer&&map.hasLayer(heatLayer)) map.removeLayer(heatLayer);
    const wanted=mapMode==="pins"?pinLayer:clusterLayer;
    const other=mapMode==="pins"?clusterLayer:pinLayer;
    if(map.hasLayer(other)) map.removeLayer(other);
    if(!map.hasLayer(wanted)) wanted.addTo(map);
  }
  // Enquadra só na chegada dos dados (ou na troca exemplos->reais, se
  // a pessoa ainda não mexeu no mapa). Antes dos dados, Colatina no
  // zoom da cidade; sem demandas, continua Colatina. Depois do
  // enquadramento inicial a câmera é de quem está usando: clicar no
  // agrupado, dar pinça, trocar de modo ou de aba nunca volta atrás.
  // Zoom continental sem a pessoa ter mexido é erro de enquadramento
  // (mapa oculto/sem tamanho): recupera para Colatina/demandas.
  const examplesChanged=mapFitted&&mapFittedExamples!==showingExamples;
  if(!mapUserMoved&&(!mapFitted||examplesChanged||
     map.getZoom()<MAP_INITIAL_MIN_ZOOM)){
    frameInitialMap(points,!dataLoading);
  }
  setTimeout(()=>map.invalidateSize(),50);
}
let chartExpanded=false;
function renderCategoryLegend(){
  const box=$("#category-legend"); if(!box) return;
  const pin=(cls)=>`<span class="legend-color-pin" aria-hidden="true"><svg viewBox="0 0 30 38" width="16" height="20" focusable="false"><path class="blue-pin-body ${cls}" d="M15 37C15 37 2.5 24.6 2.5 14.8A12.5 12.5 0 1 1 27.5 14.8C27.5 24.6 15 37 15 37Z"/><circle cx="15" cy="14.8" r="5.2" fill="#fff"/></svg></span>`;
  box.innerHTML=`<p class="legend-title">Cores do pin — tempo em aberto:</p><div class="legend-items">`+
    `<span class="legend-item">${pin("pin-fresh")}recente</span>`+
    `<span class="legend-item">${pin("pin-aging")}15+ dias</span>`+
    `<span class="legend-item">${pin("pin-old")}30+ dias</span>`+
    `<span class="legend-item">${pin("pin-resolved")}resolvida ✓</span>`+
    `</div><p class="legend-title legend-title-icons">Ícones do mapa — tipo de demanda:</p><div class="legend-items">${
    Object.entries(CATEGORY_ICONS).map(([c,i])=>`<span class="legend-item"><span class="cat-pin legend-pin" aria-hidden="true">${i}</span>${esc(c)}</span>`).join("")
  }</div>`;
}
function renderNeighborhoodChart(){
  // Mesmo vazamento do mapa (CQ Andre 16/12/2026): o gráfico por
  // bairro é da cidade toda, não herda o filtro de categoria da
  // aba Demandas.
  const by={};
  visibleOccurrences().forEach(o=>{
    by[o.neighborhood]=by[o.neighborhood]||{open:0,resolved:0,total:0};
    by[o.neighborhood].total++;
    by[o.neighborhood][o.status==="resolved"?"resolved":"open"]++;
  });
  const rows=Object.entries(by).sort((a,b)=>b[1].total-a[1].total||b[1].open-a[1].open);
  const box=$("#ranking");
  renderCategoryLegend();
  if(dataLoading){
    box.innerHTML=`<p class="hint" role="status">Carregando demandas por bairro…</p>`;
    return;
  }
  if(!rows.length){
    box.innerHTML=`<p class="hint">Ainda não há demandas registradas. Conforme a cidade for registrando, o gráfico mostra de relance quais bairros mais precisam de atenção — e quais já estão sendo resolvidos.</p>`;
    return;
  }
  const max=Math.max(...rows.map(([,v])=>v.total));
  const shown=chartExpanded?rows:rows.slice(0,5);
  box.innerHTML=shown.map(([name,v])=>`
    <div class="chart-row">
      <div class="chart-label">${esc(name)}</div>
      <div class="chart-bar" role="img" aria-label="${esc(name)}: ${v.open} em aberto, ${v.resolved} resolvidas, ${v.total} no total">
        <div class="seg-open" style="width:${(v.open/max)*100}%"></div>
        <div class="seg-resolved" style="width:${(v.resolved/max)*100}%"></div>
      </div>
      <div class="chart-total">${v.open} aberta(s) · ${v.resolved} resolvida(s) · <strong>${v.total}</strong></div>
    </div>`).join("")+
    (rows.length>5?`<button type="button" id="chart-toggle" class="chart-toggle">${
      chartExpanded?"Mostrar só os 5 primeiros":`Mostrar todos os ${rows.length} bairros`}</button>`:"");
  const toggle=$("#chart-toggle");
  if(toggle) toggle.onclick=()=>{ chartExpanded=!chartExpanded; renderNeighborhoodChart(); };
}

// "Eu também vi" didático (Andre 15/12/2026): botão grande e óbvio no
// card, sem abrir detalhes. Estado apoiado em rosa (cor de ação), nunca
// verde — verde com check é só demanda resolvida de verdade. Na própria
// demanda o autor vê o mesmo bloco travado, para enxergar o desenho e
// acompanhar os reforços.
function supportCountLabel(o){
  const n=o.supports||0;
  return n===1?"1 pessoa também viu":`${n} pessoas também viram`;
}
function hasSupported(o){
  return !!(user&&(o.supportedBy.includes(user.id)||o.supportedBy.includes(user.email)));
}
function supportBlockHtml(o){
  if(isOwnOccurrence(o))
    return `<div class="support-box is-own" role="note" aria-label="Sua demanda: ${supportCountLabel(o)}">
      <span class="support-main">👁️ ${supportCountLabel(o)} — sua demanda</span>
      <span class="support-sub">É assim que o morador vê. O reforço vem dos outros — compartilhe para ela ganhar peso.</span>
    </div>`;
  const mine=hasSupported(o);
  if(pendingStillId===o.id&&!mine)
    return `<div class="still-prompt" role="group" aria-label="Você passou por lá, ainda está assim?">
      <p><strong>Você passou por lá — ainda está assim?</strong></p>
      <div class="still-actions">
        <button type="button" class="primary" data-still-yes="${o.id}">Ainda está assim</button>
        <button type="button" data-still-no="${o.id}">Só apoiar</button>
      </div>
    </div>`;
  return `<button type="button" class="support-btn${mine?" is-supported":""}" data-support="${o.id}" aria-pressed="${mine}">
      <span class="support-main">${mine?"✓ Você também viu — toque para desfazer":"👁️ Eu também vi — reforçar esta demanda"}</span>
    </button>
    <p class="hint support-hint">👁️ ${supportCountLabel(o)} · quanto mais gente reforça, mais peso a demanda ganha no encaminhamento em lote.${!user&&!mine?" Toque e faça login rapidinho pra reforçar.":""}</p>`;
}


// Previa de demandas reais na home (15/12/2026): prova antes do
// mapa/grafico. So demanda real — exemplo ficticio nunca aparece
// aqui como se fosse de verdade; sem real, a secao some.

// ---------- Foto grande / lightbox (Andre 17/12/2026) ----------
// Capa no topo e a galeria unica (selo com lupa); detalhes sem foto
// repetida, so texto/localizacao/historico. Clicar na capa
// abre visualizacao grande com carrossel (setas, teclado, toque),
// contador e fechar facil. A foto grande so carrega ao abrir.
let lightboxState=null, lightboxEl=null, lightboxLastFocus=null;
function ensureLightbox(){
  if(lightboxEl) return lightboxEl;
  lightboxEl=document.createElement("div");
  lightboxEl.className="photo-lightbox"; lightboxEl.hidden=true;
  lightboxEl.setAttribute("role","dialog");
  lightboxEl.setAttribute("aria-modal","true");
  lightboxEl.setAttribute("aria-label","Foto da demanda em tamanho grande");
  lightboxEl.innerHTML=`
    <div class="photo-lightbox-top">
      <span class="photo-lightbox-counter" aria-live="polite"></span>
      <button type="button" class="photo-lightbox-close" aria-label="Fechar foto grande">✕</button>
    </div>
    <figure class="photo-lightbox-figure">
      <img class="photo-lightbox-img" alt="">
      <figcaption class="photo-lightbox-caption"></figcaption>
    </figure>
    <button type="button" class="photo-lightbox-btn photo-lightbox-prev" aria-label="Foto anterior">‹</button>
    <button type="button" class="photo-lightbox-btn photo-lightbox-next" aria-label="Próxima foto">›</button>`;
  document.body.appendChild(lightboxEl);
  lightboxEl.querySelector(".photo-lightbox-close").onclick=closePhotoLightbox;
  lightboxEl.querySelector(".photo-lightbox-prev").onclick=e=>{e.stopPropagation();stepPhotoLightbox(-1);};
  lightboxEl.querySelector(".photo-lightbox-next").onclick=e=>{e.stopPropagation();stepPhotoLightbox(1);};
  // Fechar clicando fora da foto (fundo/top/legenda), nunca na foto/setas.
  lightboxEl.addEventListener("click",e=>{
    if(e.target===lightboxEl||e.target.classList.contains("photo-lightbox-figure")
      ||e.target.classList.contains("photo-lightbox-top")
      ||e.target.classList.contains("photo-lightbox-caption")) closePhotoLightbox();
  });
  // Toque: arrastar pro lado troca de foto (celular); clique simples nao.
  let touchX=null,touchY=null;
  lightboxEl.addEventListener("touchstart",e=>{
    const t=e.changedTouches[0]; touchX=t.clientX; touchY=t.clientY;
  },{passive:true});
  lightboxEl.addEventListener("touchend",e=>{
    if(touchX==null) return;
    const t=e.changedTouches[0], dx=t.clientX-touchX, dy=t.clientY-touchY;
    touchX=touchY=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.4) stepPhotoLightbox(dx<0?1:-1);
  },{passive:true});
  document.addEventListener("keydown",e=>{
    if(!lightboxState) return;
    if(e.key==="Escape") closePhotoLightbox();
    else if(e.key==="ArrowLeft") stepPhotoLightbox(-1);
    else if(e.key==="ArrowRight") stepPhotoLightbox(1);
    else if(e.key==="Home") showPhotoLightbox(0);
    else if(e.key==="End") showPhotoLightbox(lightboxState.items.length-1);
    else return;
    e.preventDefault();
  });
  return lightboxEl;
}
function showPhotoLightbox(i){
  if(!lightboxState) return;
  const items=lightboxState.items, n=items.length;
  lightboxState.idx=((i%n)+n)%n;
  const item=items[lightboxState.idx], el=ensureLightbox();
  const img=el.querySelector(".photo-lightbox-img");
  img.src=item.src; // grande so agora, ao abrir/navegar
  img.alt=item.label||("Foto "+(lightboxState.idx+1)+" de "+n+" da demanda");
  el.querySelector(".photo-lightbox-counter").textContent=(lightboxState.idx+1)+"/"+n;
  el.querySelector(".photo-lightbox-caption").textContent=
    [lightboxState.title,item.caption].filter(Boolean).join(" · ");
  const multi=n>1;
  el.querySelector(".photo-lightbox-prev").hidden=!multi;
  el.querySelector(".photo-lightbox-next").hidden=!multi;
}
function stepPhotoLightbox(d){ if(lightboxState) showPhotoLightbox(lightboxState.idx+d); }
function openPhotoLightbox(items,idx,title){
  const clean=(items||[]).filter(x=>x&&x.src);
  if(!clean.length) return;
  lightboxLastFocus=document.activeElement;
  lightboxState={items:clean,idx:0,title:title||""};
  const el=ensureLightbox();
  el.hidden=false;
  document.body.classList.add("photo-lightbox-open");
  showPhotoLightbox(idx||0);
  el.querySelector(".photo-lightbox-close").focus({preventScroll:true});
}
function closePhotoLightbox(){
  if(!lightboxState) return;
  lightboxState=null;
  if(lightboxEl){
    lightboxEl.hidden=true;
    lightboxEl.querySelector(".photo-lightbox-img").removeAttribute("src");
  }
  document.body.classList.remove("photo-lightbox-open");
  if(lightboxLastFocus&&lightboxLastFocus.focus) lightboxLastFocus.focus({preventScroll:true});
  lightboxLastFocus=null;
}
// Fotos de uma demanda no formato do lightbox (antes/depois rotulado).
function demandLightboxItems(o){
  const items=(o.photos&&o.photos.length?o.photos:(o.photo?[o.photo]:[]))
    .map(src=>({src,caption:o.afterPhoto?"Antes":""}));
  if(o.afterPhoto) items.push({src:o.afterPhoto,caption:"Depois ✓"});
  return items;
}
function bindPhotoLightbox(root){
  (root||document).querySelectorAll("[data-open-lightbox]").forEach(el=>{
    el.onclick=()=>{
      const o=occurrences.find(x=>String(x.id)===String(el.dataset.openLightbox));
      if(o) openPhotoLightbox(demandLightboxItems(o),
        Number(el.dataset.photoIndex||0),o.title);
    };
  });
}

function renderHomePreview(){
  const sec=$("#home-preview"), list=$("#home-preview-list");
  if(!sec||!list) return;
  const real=visibleOccurrences().filter(o=>!o.example)
    .sort((a,b)=>(a.status===b.status?priorityScore(b)-priorityScore(a)
      :a.status==="open"?-1:1)).slice(0,3);
  sec.dataset.hasReal=real.length?"1":"";
  list.innerHTML=real.map(o=>`
    <article class="preview-card">
      ${o.photo?`<img src="${esc(o.photo)}" alt="" loading="lazy" decoding="async" class="photo-zoomable" data-open-lightbox="${esc(o.id)}" data-photo-index="0" title="Clique para ampliar a foto">`
        :`<span class="preview-art" aria-hidden="true">${categoryIcon(o.category)}</span>`}
      <div class="preview-body">
        <p class="preview-meta"><span class="badge">${esc(o.category)}</span>${hasGpsSeal(o)?` <span class="badge gps">${gpsSealShort(o)}</span>`:""}${o.status==="resolved"?` <span class="badge resolved">Resolvida</span>`:""}${cityStatusBadgeHtml(o)}</p>
        <h3>${esc(o.title)}</h3>
        <p class="hint"><strong>${esc(o.neighborhood)}</strong> · ${counterLabel(o)} · 👁️ ${supportCountLabel(o)}</p>
        <button type="button" class="preview-open" data-open-occurrence="${esc(o.id)}">Ver demanda</button>
      </div>
    </article>`).join("");
  bindPhotoLightbox(list);
  updateHomePreviewVisibility();
}
function updateHomePreviewVisibility(){
  const sec=$("#home-preview"); if(!sec) return;
  sec.hidden=!(currentScreen==="inicio"&&sec.dataset.hasReal);
}

function renderAll(){
  const eb=$("#examples-banner"); if(eb) eb.hidden=!(showingExamples && ["inicio","demandas","mapa"].includes(currentScreen));
  renderAuth();
  renderStaleReminder();
  renderStats();
  renderBatchHistory();
  const cats=[...new Set([...Object.keys(CATEGORY_ICONS),...visibleOccurrences().map(o=>o.category)])];
  const sel=$("#filter-category"); const cur=sel.value;
  sel.innerHTML=`<option value="">Todas as categorias</option>`+cats.map(c=>`<option ${c===cur?"selected":""}>${esc(c)}</option>`).join("");
  const chip=$("#active-filter");
  if(chip){
    const st=$("#filter-status").value;
    const label=supportedOnly?"👀 Só demandas com apoio · mais apoiadas primeiro"
      :st==="open"?"Mostrando só as em aberto"
      :st==="resolved"?"Mostrando só as resolvidas":"";
    chip.hidden=!label;
    chip.innerHTML=label?`<span>${label}</span><button type="button" id="clear-filter">Limpar filtro ✕</button>`:"";
    const clearBtn=$("#clear-filter");
    if(clearBtn) clearBtn.onclick=clearDemandFilters;
  }
  // Visao exclusiva: esconde filtros, titulo vira singular e a lista
  // tem so a demanda do link. Carregando/missing tratados abaixo.
  const exclusiveBar=$("#exclusive-demand-bar");
  const filtersBox=$("#demand-filters");
  const demandasTitle=$("#demandas-title");
  if(exclusiveDemandId){
    openDetailsIds.add(String(exclusiveDemandId));
    if(exclusiveBar) exclusiveBar.hidden=false;
    if(filtersBox) filtersBox.hidden=true;
    if(chip) chip.hidden=true;
    if(demandasTitle) demandasTitle.textContent="Demanda";
  }else{
    if(exclusiveBar) exclusiveBar.hidden=true;
    if(filtersBox) filtersBox.hidden=false;
    if(demandasTitle) demandasTitle.textContent="Demandas da cidade";
  }
  let list=exclusiveDemandId
    ? visibleOccurrences().filter(o=>String(o.id)===String(exclusiveDemandId))
    : visibleOccurrences().filter(o=>
    (!supportedOnly||(o.supports||0)>=1)&&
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
    <article class="card${highlightedDemandId===String(o.id)?" is-highlighted":""}" data-occurrence-card="${esc(o.id)}" tabindex="-1">
      ${o.status==="resolved"&&o.afterPhoto
        ?`<div class="before-after">
            ${o.photo?`<figure><img src="${esc(o.photo)}" alt="Foto de antes, do problema" class="photo-zoomable" data-open-lightbox="${esc(o.id)}" data-photo-index="0" title="Clique para ampliar a foto"><figcaption>Antes</figcaption><span class="before-after-zoom" aria-hidden="true">🔍</span></figure>`
              :`<figure class="before-after-empty"><span aria-hidden="true">${categoryIcon(o.category)}</span><figcaption>Antes</figcaption></figure>`}
            <figure><img src="${esc(o.afterPhoto)}" alt="Foto do depois, já resolvido" class="photo-zoomable" data-open-lightbox="${esc(o.id)}" data-photo-index="${(o.photos||[]).length}" title="Clique para ampliar a foto"><figcaption>Depois ✓</figcaption><span class="before-after-zoom" aria-hidden="true">🔍</span></figure>
          </div>`
        :o.photo?`<div class="card-media"><button type="button" class="card-media-btn" data-open-lightbox="${esc(o.id)}" data-photo-index="0" aria-label="Ampliar foto da demanda" title="Clique para ampliar a foto"><img src="${esc(o.photo)}" alt="Foto da demanda" decoding="async"${exclusiveDemandId?' fetchpriority="high"':""}></button><button type="button" class="card-photo-count" data-open-lightbox="${esc(o.id)}" data-photo-index="0" aria-label="${(o.photos||[]).length>1?`Ver as ${o.photos.length} fotos desta demanda em tamanho grande`:"Ampliar foto da demanda"}" title="Clique para ampliar">${(o.photos||[]).length>1?`🔍 📸 ${o.photos.length} fotos`:"🔍 ampliar"}</button></div>`
        :`<div class="card-art" aria-hidden="true">${categoryIcon(o.category)}</div>`}
      <p><span class="badge">${esc(o.category)}</span>${gpsBadgeHtml(o)}
      ${o.example?`<span class="badge example">EXEMPLO</span>`:""}
      ${o.status==="open"&&prio.has(o.id)?`<span class="badge priority">⭐ Prioritária p/ lote</span>`:""}
      ${o.status==="resolved"?`<span class="badge resolved">Resolvida</span>`:""}${cityStatusBadgeHtml(o)}
      ${editedLabel(o)?`<span class="badge edited">${editedLabel(o)}</span>`:""}</p>
      <h3>${esc(o.title)}</h3>
      ${demandLocationHtml(o)}
      <p class="days">${counterLabel(o)}</p>
      ${o.status==="open"&&o.resolvedSignals?`<p class="signal-note">👀 ${o.resolvedSignals} morador(es) sinalizaram que viram resolvido — demanda ainda em aberto, aguardando confirmação do autor ou da moderação.</p>`:""}
      <div data-support-wrap="${esc(o.id)}">${supportBlockHtml(o)}</div>
      ${shareRowHtml(o)}
      <details${openDetailsIds.has(String(o.id))?" open":""}><summary>Ver detalhes</summary>
      <p>${esc(o.description)}</p>
      <p class="hint">Registrado no De Olho por ${esc(o.author)} em ${fmtDate(o.createdAt)}.</p>
      ${existingForLabel(o)?`<p class="hint">🕰️ ${existingForLabel(o)}</p>`:""}
      ${cityStatusHtml(o)}
      ${o.status==="open"&&o.lastConfirmedAt&&o.lastConfirmedAt>o.createdAt+60000?`<p class="hint">Última confirmação de que ainda está assim: ${fmtDate(o.lastConfirmedAt)} (${ago(o.lastConfirmedAt)}).</p>`:""}
      </details>
      ${isModerator()&&o.status==="open"?`<button data-resolve="${o.id}">Marcar resolvida</button>`:""}
      ${isModerator()&&o.status==="open"&&o.cityStatus!=="respondida"?`<button data-advance="${o.id}">Avançar situação: ${(CITY_STATUS[o.cityStatus]||CITY_STATUS.deolho).label} → ${CITY_STATUS[["deolho","lote","protocolada","respondida"][["deolho","lote","protocolada","respondida"].indexOf(o.cityStatus)+1]].label}</button>`:""}
      ${isModerator()&&o.status==="open"&&o.cityStatus!=="deolho"?`<button class="report-btn" data-revert-status="${o.id}">↩️ Corrigir situação: ${(CITY_STATUS[o.cityStatus]||CITY_STATUS.deolho).label} → ${CITY_STATUS[["deolho","lote","protocolada","respondida"][["deolho","lote","protocolada","respondida"].indexOf(o.cityStatus)-1]].label} (marquei por engano/teste)</button>`:""}
      ${isOwnOccurrence(o)?`<button data-edit-own="${o.id}">✏️ Editar minha demanda</button>`:""}
      ${canDeleteOwn(o)?`<button class="danger-btn" data-delete-own="${o.id}">🗑️ Excluir minha demanda</button>`:""}
      ${isOwnOccurrence(o)&&!canDeleteOwn(o)?`<p class="hint own-delete-note">Depois dos apoios e do contador andando, a demanda não some pela mão de uma pessoa só: para corrigir, use Editar; para tirar do ar, peça à moderação.</p>
      <button class="report-btn" data-report="${o.id}" data-report-reason="Sou o autor e peço ocultação/remoção">Pedir ocultação à moderação</button>`:""}
      ${!o.example&&o.status==="open"&&!isOwnOccurrence(o)
        ?`<button class="signal-btn" data-signal-resolved="${o.id}">${user&&(o.resolvedSignalBy.includes(user.id)||o.resolvedSignalBy.includes(user.email))?"Você sinalizou — toque para desfazer":"Viu resolvido? Sinalizar"}</button>`:""}
      ${canAfterPhoto(o)&&!o.afterPhoto?`<span class="after-photo-actions">
        <button class="primary" data-after-camera="${o.id}">📸 Adicionar foto do depois</button>
        <button class="link-btn" data-after-gallery="${o.id}">🖼️ da galeria</button></span>`:""}
      ${canAfterPhoto(o)&&o.afterPhoto?`<span class="after-photo-actions">
        <button data-after-camera="${o.id}">📸 Trocar foto do depois</button>
        <button class="link-btn" data-after-gallery="${o.id}">🖼️ da galeria</button>
        <button class="report-btn" data-after-remove="${o.id}">Remover foto do depois</button></span>`:""}
      ${!o.example&&!isOwnOccurrence(o)?`<button class="report-btn" data-report="${o.id}">🚩 Denunciar</button>`:""}
    </article>`).join("")
    :dataLoading?`<p class="hint" role="status">Carregando demandas da cidade…</p>`
    :dataLoadError&&!occurrences.length?`<p class="hint">Não consegui carregar as demandas agora. Tente recarregar a página.</p>`
    :exclusiveDemandId?`<p class="hint">Não encontrei esta demanda — ela pode ter sido removida ou ocultada pela moderação. Toque em “Ver todas as demandas” para ver as demais.</p>`
    :`<p class="hint">Nenhuma demanda neste filtro.</p>`;
  bindSupportButtons($("#occurrences"));
  const exitBtn=$("#exit-exclusive-demand");
  if(exitBtn) exitBtn.onclick=()=>{ exitExclusiveDemand(); renderAll(); showScreen("demandas",{scroll:"instant"}); };
  bindPhotoLightbox($("#occurrences"));
  document.querySelectorAll("[data-resolve]").forEach(b=>b.onclick=()=>resolveOcc(b.dataset.resolve));
  document.querySelectorAll("[data-advance]").forEach(b=>b.onclick=()=>advanceCityStatus(b.dataset.advance));
  document.querySelectorAll("[data-revert-status]").forEach(b=>b.onclick=()=>revertCityStatus(b.dataset.revertStatus));
  document.querySelectorAll("[data-delete-own]").forEach(b=>b.onclick=()=>deleteOwnOccurrence(b.dataset.deleteOwn));
  document.querySelectorAll("[data-edit-own]").forEach(b=>b.onclick=()=>openEditOccurrence(b.dataset.editOwn));
  document.querySelectorAll("[data-report]").forEach(b=>b.onclick=()=>openReport(b.dataset.report,b.dataset.reportReason));
  document.querySelectorAll("[data-signal-resolved]").forEach(b=>b.onclick=()=>signalResolved(b.dataset.signalResolved));
  document.querySelectorAll("[data-after-camera]").forEach(b=>b.onclick=()=>{
    afterPhotoTarget=b.dataset.afterCamera;
    document.getElementById("after-photo-input-camera").click();
  });
  document.querySelectorAll("[data-after-gallery]").forEach(b=>b.onclick=()=>{
    afterPhotoTarget=b.dataset.afterGallery;
    document.getElementById("after-photo-input-gallery").click();
  });
  document.querySelectorAll("[data-after-remove]").forEach(b=>b.onclick=()=>removeAfterPhoto(b.dataset.afterRemove));
  // Fluidez na visao exclusiva: mapa/grafico/ideias/lote/moderacao
  // nao seguram o card do link; renderizam ao voltar pra lista.
  if(exclusiveDemandId){
    if(pendingDemandId&&!dataLoading){
      pendingDemandId=null; directDemandId=null;
      if(currentScreen!=="demandas") showScreen("demandas",{scroll:"instant"});
    }
    return;
  }
  renderHomePreview();
  // CQ Andre 16/12/2026: filtro da aba Demandas (Minhas, status,
  // categoria, só com apoio) vale só na lista de Demandas. O mapa —
  // no Início e na aba Mapa — mostra sempre todas as demandas
  // visíveis; voltar pra Demandas respeita a escolha, sem vazar.
  renderMap(visibleOccurrences());
  renderNeighborhoodChart();
  renderIdeas();
  renderSummary();
  renderModeration();
  // Link direto por último, depois de tudo renderizado — e reaplicado a
  // cada render enquanto estiver ativo (login/dados chegando depois não
  // desfazem a abertura). Guarda evita recursão quando o filtro esconde
  // o card e openOccurrenceFromMap re-renderiza para limpar os filtros.
  if(pendingDemandId&&!dataLoading){
    // Dados chegaram: a visao exclusiva ja esta renderizada acima;
    // so garante a tela de Demandas e encerra o estado pendente.
    // Demanda inexistente/oculta mostra o aviso exclusivo, sem jogar
    // a pessoa na lista geral sem explicacao.
    pendingDemandId=null; directDemandId=null;
    if(currentScreen!=="demandas") showScreen("demandas",{scroll:"instant"});
  }
}

// ---------- Painel de moderação (master/moderador) ----------
// Segurança de verdade é o RLS no Supabase (supabase/moderacao.sql);
// aqui só mostramos a interface para quem tem papel. Sem o SQL
// rodado, userRole fica null e o painel nem aparece.
const CATEGORIES = ["Buraco na via","Iluminação pública","Limpeza / lixo",
  "Esgoto / água","Mato alto / poda","Calçada","Manutenção / reparo","Outro"];
let modUsers = [];   // só master: lista de usuários e papéis
let modLog = [];     // histórico de moderação
let modReports = []; // fila de denúncias (tabela reports)
let modReportsUnavailable = false; // SQL de denúncias ainda não rodado
let modLoading = false;

async function logModeration(action, o, reason, details, targetUserId){
  if(!REMOTE || !isModerator()) return;
  const {error} = await sb.from("moderation_log").insert({
    actor_id:user.id, action,
    occurrence_id:o?o.id:null, occurrence_title:o?o.title:null,
    target_user_id:targetUserId||null, reason:reason||null,
    details:details||null});
  if(error) alert("A ação foi feita, mas o registro no histórico falhou: "+error.message);
}

async function fetchModerationData(){
  if(!REMOTE || !isModerator() || modLoading) return;
  modLoading = true;
  try{
    const {data:log, error:logErr} = await sb.from("moderation_log")
      .select("id,actor_id,action,occurrence_id,occurrence_title,target_user_id,reason,details,created_at,profiles!moderation_log_actor_id_fkey(display_name)")
      .order("created_at",{ascending:false}).limit(50);
    if(!logErr && log) modLog = log;
    const {data:reports, error:repErr} = await sb.from("reports")
      .select("id,occurrence_id,reporter_id,reason,status,created_at,profiles!reports_reporter_id_fkey(display_name)")
      .order("created_at",{ascending:false}).limit(100);
    if(repErr){ modReportsUnavailable=true; modReports=[]; }
    else { modReportsUnavailable=false; modReports=reports||[]; }
    if(userRole==="master"){
      const {data:users, error:usersErr} = await sb.rpc("list_users_for_master");
      if(!usersErr && users) modUsers = users;
    }
  }catch(e){ /* painel mostra o que já tem */ }
  modLoading = false;
  renderModeration();
}

async function refreshAfterModeration(){
  await fetchRemote();       // lista pública, mapa e painel atualizam
  await fetchModerationData(); // histórico e papéis atualizam
}

async function toggleHidden(id){
  const o=occurrences.find(x=>x.id===id); if(!o||!isModerator()) return;
  if(o.hidden){
    if(!confirm(`Reexibir a demanda "${o.title}" para toda a cidade?`)) return;
    const {error}=await sb.from("occurrences")
      .update({is_hidden:false,hidden_reason:null,hidden_at:null,hidden_by:null})
      .eq("id",id);
    if(remoteError(error,"Não consegui reexibir")) return;
    await logModeration("reexibir",o,null,null);
  } else {
    const reason=prompt(`Ocultar "${o.title}" do público?\n\nMotivo (fica registrado no histórico):`,"");
    if(reason===null) return;
    if(!reason.trim()){ alert("Informe o motivo da ocultação — é o que garante a transparência."); return; }
    const {error}=await sb.from("occurrences")
      .update({is_hidden:true,hidden_reason:reason.trim(),
               hidden_at:new Date().toISOString(),hidden_by:user.id})
      .eq("id",id);
    if(remoteError(error,"Não consegui ocultar")) return;
    await logModeration("ocultar",o,reason.trim(),null);
  }
  await refreshAfterModeration();
}

async function removeOccurrence(id){
  const o=occurrences.find(x=>x.id===id); if(!o||!isModerator()) return;
  const reason=prompt(`REMOVER de vez a demanda "${o.title}"?\n\nIsso apaga o registro e as fotos. O histórico de moderação guarda quem removeu e o motivo.\n\nMotivo da remoção:`,"");
  if(reason===null) return;
  if(!reason.trim()){ alert("Informe o motivo da remoção — é o que garante a transparência."); return; }
  if(!confirm("Tem certeza? A remoção não tem desfazer. Para só tirar do público, use Ocultar.")) return;
  let photoRemoved=true;
  if(o.photoPaths&&o.photoPaths.length){
    const {error:photoErr}=await sb.storage.from("occurrence-photos").remove(o.photoPaths);
    if(photoErr){ photoRemoved=false; console.error("Foto não removida:",photoErr.message); }
  }
  const {error}=await sb.from("occurrences").delete().eq("id",id);
  if(remoteError(error,"Não consegui remover")) return;
  await logModeration("remover",o,reason.trim(),{foto_removida:photoRemoved});
  await refreshAfterModeration();
}

async function saveModerationEdit(id){
  const o=occurrences.find(x=>x.id===id); if(!o||!isModerator()) return;
  const category=document.getElementById("mod-cat-"+id).value;
  const neighborhood=document.getElementById("mod-bairro-"+id).value.trim();
  const cityStatus=document.getElementById("mod-city-"+id).value;
  if(!neighborhood){ alert("O bairro não pode ficar vazio."); return; }
  const patch={}; const changes={};
  if(category!==o.category){ patch.category=category; changes.categoria={de:o.category,para:category}; }
  if(neighborhood!==o.neighborhood){ patch.neighborhood=neighborhood; changes.bairro={de:o.neighborhood,para:neighborhood}; }
  if(cityStatus!==o.cityStatus){
    patch.city_status=cityStatus;
    patch.reported_to_city_hall=cityStatus==="protocolada"||cityStatus==="respondida";
    if(cityStatus==="lote"&&!o.forwardedAt) patch.forwarded_at=new Date().toISOString();
    if(cityStatus==="respondida"&&!o.respondedAt) patch.responded_at=new Date().toISOString();
    if(cityStatus==="deolho"){ patch.forwarded_at=null; patch.responded_at=null; patch.protocol=null; }
    if(cityStatus==="lote"){ patch.responded_at=null; patch.protocol=null; }
    if(cityStatus==="protocolada"){ patch.responded_at=null; }
    if(cityStatus==="protocolada"){
      const protocol=prompt("Número do protocolo no Fala.BR (opcional):",o.protocol||"");
      if(protocol!==null) patch.protocol=protocol.trim()||null;
    }
    changes.situacao_prefeitura={de:o.cityStatus,para:cityStatus};
  }
  if(!Object.keys(patch).length){ alert("Nada mudou nesta demanda."); return; }
  const {error}=await sb.from("occurrences").update(patch).eq("id",id);
  if(remoteError(error,"Não consegui salvar a correção")) return;
  const onlyStatus=Object.keys(changes).length===1&&changes.situacao_prefeitura;
  await logModeration(onlyStatus?"avancar_status":"editar",o,null,changes);
  await refreshAfterModeration();
}

async function setUserRole(targetId, makeModerator){
  if(userRole!=="master") return;
  const target=modUsers.find(u=>u.id===targetId); if(!target) return;
  if(makeModerator){
    if(!confirm(`Promover ${target.display_name} (${target.email}) a moderador?\n\nModerador pode ocultar, remover e corrigir demandas de outras pessoas. Toda ação fica registrada.`)) return;
    const {error}=await sb.from("user_roles")
      .upsert({user_id:targetId,role:"moderador",granted_by:user.id,
               updated_at:new Date().toISOString()});
    if(remoteError(error,"Não consegui promover")) return;
    await logModeration("promover_moderador",null,null,
      {nome:target.display_name},targetId);
  } else {
    if(!confirm(`Rebaixar ${target.display_name} (${target.email}) a morador comum?`)) return;
    const {error}=await sb.from("user_roles").delete().eq("user_id",targetId);
    if(remoteError(error,"Não consegui rebaixar")) return;
    await logModeration("rebaixar_moderador",null,null,
      {nome:target.display_name},targetId);
  }
  await fetchModerationData();
}

const MOD_ACTION_LABEL = {
  ocultar:"🙈 Ocultou", reexibir:"👀 Reexibiu", remover:"🗑️ Removeu",
  editar:"✏️ Corrigiu", avancar_status:"🏛️ Avançou situação",
  promover_moderador:"🛡️ Promoveu a moderador",
  rebaixar_moderador:"↩️ Rebaixou a morador"
};

async function resolveReport(reportId,status){
  if(!isModerator()) return;
  const r=modReports.find(x=>x.id===reportId); if(!r) return;
  const {error}=await sb.from("reports")
    .update({status,resolved_at:new Date().toISOString(),resolved_by:user.id})
    .eq("id",reportId);
  if(remoteError(error,"Não consegui atualizar a denúncia")) return;
  const o=occurrences.find(x=>x.id===r.occurrence_id);
  await logModeration("editar",o||null,
    status==="resolvida"?"Denúncia resolvida":"Denúncia ignorada",
    {denuncia:reportId,motivo_denuncia:r.reason,status_denuncia:status});
  await fetchModerationData();
}
async function hideFromReport(reportId){
  const r=modReports.find(x=>x.id===reportId); if(!r||!isModerator()) return;
  const o=occurrences.find(x=>x.id===r.occurrence_id);
  if(!o){ alert("Esta demanda não está mais na lista (pode já ter sido removida). Marque a denúncia como resolvida."); return; }
  if(o.hidden){ await resolveReport(reportId,"resolvida"); return; }
  await toggleHidden(o.id); // pede motivo e registra no histórico
  const after=occurrences.find(x=>x.id===r.occurrence_id);
  if(after&&after.hidden) await resolveReport(reportId,"resolvida");
}

function renderModeration(){
  const nav=document.getElementById("mod-nav");
  if(nav) nav.hidden=!isModerator();
  const panel=document.getElementById("moderacao");
  if(!panel) return;
  if(!isModerator()){
    if(currentScreen==="moderacao") showScreen("inicio");
    return;
  }
  const note=document.getElementById("mod-role-note");
  if(note) note.textContent=userRole==="master"
    ? "Você é o master: modera demandas e define quem mais pode moderar. Toda ação fica registrada com quem fez, quando e o motivo."
    : "Você é moderador: pode ocultar, remover com motivo, corrigir categoria/bairro e avançar a situação oficial. Toda ação fica registrada.";

  // Equipe (só master)
  const usersBox=document.getElementById("mod-users");
  if(usersBox){
    usersBox.hidden=userRole!=="master";
    if(userRole==="master"){
      document.getElementById("mod-users-list").innerHTML=modUsers.length
        ? modUsers.map(u=>`
          <div class="mod-user-row">
            <span class="who"><strong>${esc(u.display_name)}</strong><br>
              <span class="hint">${esc(u.email||"")}</span></span>
            <span class="badge ${u.role==="master"?"role-master":u.role==="moderador"?"role-moderador":""}">${u.role==="master"?"Master":u.role==="moderador"?"Moderador":"Morador"}</span>
            ${u.role==="morador"?`<button type="button" data-promote="${u.id}">Promover a moderador</button>`:""}
            ${u.role==="moderador"?`<button type="button" data-demote="${u.id}">Rebaixar</button>`:""}
          </div>`).join("")
        : `<p class="hint">Carregando usuários… (se não carregar, confira se o script supabase/moderacao.sql já foi rodado)</p>`;
      document.querySelectorAll("[data-promote]").forEach(b=>b.onclick=()=>setUserRole(b.dataset.promote,true));
      document.querySelectorAll("[data-demote]").forEach(b=>b.onclick=()=>setUserRole(b.dataset.demote,false));
    }
  }

  // Fila de denúncias da comunidade
  const reportsBox=document.getElementById("mod-reports");
  if(reportsBox){
    if(modReportsUnavailable){
      reportsBox.innerHTML=`<p class="hint">⚠️ A fila de denúncias ainda não foi ativada no banco: rode o script <strong>supabase/editar-denuncias.sql</strong> no SQL Editor do Supabase. Até lá, o botão Denunciar avisa o morador com elegância.</p>`;
    }else{
      const pending=modReports.filter(r=>r.status==="pendente");
      const done=modReports.filter(r=>r.status!=="pendente").slice(0,10);
      const reportHtml=r=>{
        const o=occurrences.find(x=>x.id===r.occurrence_id);
        return `<article class="card mod-card report-card">
          <p><span class="badge ${r.status==="pendente"?"hidden-badge":"resolved"}">${r.status==="pendente"?"🚩 Pendente":r.status==="resolvida"?"✓ Resolvida":"Ignorada"}</span>
          ${o&&o.hidden?`<span class="badge hidden-badge">Demanda OCULTA</span>`:""}</p>
          <h3>${esc(o?o.title:"(demanda removida)")}</h3>
          ${o?`<p><strong>${esc(o.neighborhood)}</strong>${o.address?" — "+esc(o.address):""} · registrado por ${esc(o.author)}</p>`:""}
          <p><strong>Motivo:</strong> ${esc(r.reason)}</p>
          ${r.details?`<p>${esc(r.details)}</p>`:""}
          <p class="hint">Denunciado por ${esc(r.profiles?.display_name||"morador")} · ${new Date(r.created_at).toLocaleString("pt-BR")}</p>
          ${r.status==="pendente"?`<div class="mod-actions">
            ${o&&!o.hidden?`<button type="button" data-report-hide="${r.id}">🙈 Ocultar demanda</button>`:""}
            <button type="button" data-report-resolve="${r.id}">✓ Marcar resolvida</button>
            <button type="button" data-report-ignore="${r.id}">Ignorar</button>
          </div>`:""}
        </article>`;
      };
      reportsBox.innerHTML=(pending.length
        ? pending.map(reportHtml).join("")
        : `<p class="hint">Nenhuma denúncia pendente. 🎉</p>`)
        +(done.length?`<details><summary>Denúncias já tratadas (${done.length})</summary>${done.map(reportHtml).join("")}</details>`:"");
      reportsBox.querySelectorAll("[data-report-hide]").forEach(b=>b.onclick=()=>hideFromReport(b.dataset.reportHide));
      reportsBox.querySelectorAll("[data-report-resolve]").forEach(b=>b.onclick=()=>resolveReport(b.dataset.reportResolve,"resolvida"));
      reportsBox.querySelectorAll("[data-report-ignore]").forEach(b=>b.onclick=()=>resolveReport(b.dataset.reportIgnore,"ignorada"));
    }
  }

  // Demandas, incluindo ocultas (exemplos nunca entram)
  const filter=(document.getElementById("mod-filter")||{}).value||"todas";
  const real=occurrences.filter(o=>!o.example);
  const nbSel=document.getElementById("mod-neighborhood");
  let modNeighborhood=nbSel?nbSel.value:"";
  if(nbSel){
    const counts={};
    real.forEach(o=>{ const nb=(o.neighborhood||"").trim()||"Sem bairro"; counts[nb]=(counts[nb]||0)+1; });
    if(modNeighborhood&&!counts[modNeighborhood]) modNeighborhood="";
    nbSel.innerHTML=`<option value="">Todos os bairros (${real.length})</option>`+
      Object.keys(counts).sort((a,b)=>a.localeCompare(b,"pt-BR"))
        .map(nb=>`<option value="${esc(nb)}"${nb===modNeighborhood?" selected":""}>${esc(nb)} (${counts[nb]})</option>`).join("");
  }
  const list=real.filter(o=>
    (!modNeighborhood||(((o.neighborhood||"").trim()||"Sem bairro")===modNeighborhood))&&(
    filter==="todas" ? true :
    filter==="sem-protocolo" ? o.status==="open"&&!o.hidden&&(o.cityStatus==="deolho"||o.cityStatus==="lote") :
    filter==="no-lote" ? o.status==="open"&&o.cityStatus==="lote" :
    filter==="protocoladas" ? o.cityStatus==="protocolada" :
    filter==="respondidas" ? o.cityStatus==="respondida" :
    filter==="resolvidas" ? o.status==="resolved" :
    filter==="ocultas" ? o.hidden :
    filter==="visiveis" ? !o.hidden :
    filter==="abertas" ? o.status==="open" :
    filter==="antigas" ? o.status==="open"&&!o.hidden :
    filter==="com-apoio" ? o.status==="open"&&!o.hidden&&o.supports>0 :
    filter==="sem-endereco" ? o.status==="open"&&!o.hidden&&!(o.address&&o.address.trim()) : true));
  if(filter==="antigas"||filter==="sem-protocolo"||filter==="no-lote") list.sort((a,b)=>a.createdAt-b.createdAt);
  if(filter==="com-apoio") list.sort((a,b)=>b.supports-a.supports||a.createdAt-b.createdAt);
  if(filter==="sem-endereco") list.sort((a,b)=>a.createdAt-b.createdAt);
  document.getElementById("mod-list").innerHTML=list.length?list.map(o=>`
    <article class="card mod-card ${o.hidden?"is-hidden-card":""}">
      ${o.photo?`<img src="${o.photo}" alt="Foto da demanda">`:""}
      <p><span class="badge">${esc(o.category)}</span>
      ${o.hidden?`<span class="badge hidden-badge">OCULTA do público</span>`:""}
      ${o.status==="resolved"?`<span class="badge resolved">Resolvida</span>`:""}
      <span class="badge city-${o.cityStatus}">${CITY_STATUS[o.cityStatus].label}</span></p>
      <h3>${esc(o.title)}</h3>
      <p><strong>${esc(o.neighborhood)}</strong>${o.address?" — "+esc(o.address):""}</p>
      <p class="hint">Registrado no De Olho por ${esc(o.author)} em ${fmtDate(o.createdAt)} · ${o.supports} apoio(s) · ${counterLabel(o)}${o.resolvedSignals&&o.status==="open"?` · 👀 ${o.resolvedSignals} sinalização(ões) de moradores que viram resolvido (aguardando confirmação)`:""}</p>
      ${o.hidden&&o.hiddenReason?`<p class="hint">Motivo da ocultação: ${esc(o.hiddenReason)}</p>`:""}
      <div class="mod-edit">
        <label>Categoria
          <select id="mod-cat-${o.id}">
            ${CATEGORIES.map(c=>`<option ${c===o.category?"selected":""}>${esc(c)}</option>`).join("")}
            ${CATEGORIES.includes(o.category)?"":`<option selected>${esc(o.category)}</option>`}
          </select>
        </label>
        <label>Bairro <input id="mod-bairro-${o.id}" value="${esc(o.neighborhood)}"></label>
        <label>Situação oficial
          <select id="mod-city-${o.id}">
            ${Object.entries(CITY_STATUS).map(([v,st])=>`<option value="${v}" ${v===o.cityStatus?"selected":""}>${st.label}</option>`).join("")}
          </select>
        </label>
        <button type="button" data-mod-save="${o.id}">Salvar correção</button>
      </div>
      <div class="mod-actions">
        <button type="button" data-mod-toggle="${o.id}">${o.hidden?"👀 Reexibir":"🙈 Ocultar do público"}</button>
        <button type="button" data-mod-remove="${o.id}">🗑️ Remover de vez</button>
      </div>
    </article>`).join("")
    :`<p class="hint">Nenhuma demanda real neste filtro ainda. Quando os moradores registrarem, elas aparecem aqui para moderação.</p>`;
  document.querySelectorAll("[data-mod-toggle]").forEach(b=>b.onclick=()=>toggleHidden(b.dataset.modToggle));
  document.querySelectorAll("[data-mod-remove]").forEach(b=>b.onclick=()=>removeOccurrence(b.dataset.modRemove));
  document.querySelectorAll("[data-mod-save]").forEach(b=>b.onclick=()=>saveModerationEdit(b.dataset.modSave));

  // Histórico
  const logBox=document.getElementById("mod-log");
  if(logBox){
    logBox.innerHTML=modLog.length?modLog.map(l=>`
      <div class="mod-log-item">
        <strong>${MOD_ACTION_LABEL[l.action]||esc(l.action)}</strong>
        ${l.occurrence_title?`“${esc(l.occurrence_title)}”`:""}
        ${l.details&&l.details.nome?esc(l.details.nome):""}
        <br><span class="hint">por ${esc(l.profiles?.display_name||"equipe")} · ${new Date(l.created_at).toLocaleString("pt-BR")}${l.reason?" · motivo: "+esc(l.reason):""}</span>
      </div>`).join("")
      :`<p class="hint">Nenhuma ação de moderação registrada ainda.</p>`;
  }
}
const modFilter=document.getElementById("mod-filter");
if(modFilter) modFilter.addEventListener("change",renderModeration);
const modNeighborhoodFilter=document.getElementById("mod-neighborhood");
if(modNeighborhoodFilter) modNeighborhoodFilter.addEventListener("change",renderModeration);

["filter-status","filter-category","filter-sort","filter-mine"].forEach(id=>$("#"+id).addEventListener("change",()=>{
  if(exclusiveDemandId) exitExclusiveDemand();
  directDemandId=null; pendingDemandId=null; renderAll();
}));
renderAll();
document.addEventListener("DOMContentLoaded",()=>{
  if(typeof L!=="undefined"&&!exclusiveDemandId) renderMap(visibleOccurrences());
});
// Link direto para a ação (bio do Instagram, WhatsApp): ?registrar ou #registrar.
if(pendingDemandId){
  // Link direto de demanda: já nasce na aba Demandas (carregando ali),
  // sem passar pela inicial e pular depois.
  restoreDraft(false); showScreen("demandas",{scroll:"instant"});
} else if(/[?&]registrar\b/.test(location.search)||location.hash==="#registrar"){
  restoreDraft(true); showScreen("registrar",{scroll:"instant"});
} else { restoreDraft(false); showScreen("inicio",{scroll:"instant"}); }
if(REMOTE){
  showAuthErrorFromUrl();
  sb.auth.getSession().then(({data})=>setRemoteUser(data.session));
  // setTimeout: chamar o Supabase dentro do callback de auth pode travar
  // a sessão (lock interno), sobretudo no Safari do iPhone.
  sb.auth.onAuthStateChange((_event,session)=>{ setTimeout(()=>setRemoteUser(session),0); });
  if(exclusiveDemandId) fetchExclusiveDemandFirst().then(()=>fetchRemote());
  else fetchRemote();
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
