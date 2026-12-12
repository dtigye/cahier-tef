/* Cahier TEF app: offline-first UI. State lives on the device (localStorage) and syncs to a private GitHub file when online. */
(function(){
"use strict";
var VERSION = "2.3.0";
var Core = window.CahierCore, DAYS = window.CAHIER_INDEX, PHASES = window.CAHIER_PHASES, PACKS = window.CahierPacks, CHECK = window.makeChecker([]);
var BLOCKS = {
  lesson:[["vocab","Vocabulary","Vocabulaire",20],["grammar","Grammar","Grammaire",20],["listen","Listening","Compréhension orale",25],["read","Reading","Compréhension écrite",15],["speak","Speaking","Expression orale",20],["write","Writing","Expression écrite",15],["log","Review & log","Bilan",5]],
  production:[["vocab","Vocabulary review","Révision",15],["grammar","Grammar mix","Grammaire",15],["listen","Listening test","Compréhension orale",25],["read","Reading test","Compréhension écrite",20],["speak","Speaking simulation","Expression orale",25],["write","Writing task","Expression écrite",20],["log","Log","Bilan",0]],
  assessment:[["vocab","Vocabulary test","Vocabulaire",15],["grammar","Grammar test","Grammaire",15],["listen","Listening test","Compréhension orale",25],["read","Reading test","Compréhension écrite",20],["speak","Speaking recording","Expression orale",20],["write","Weekly writing","Expression écrite",20],["log","Progress log","Bilan",5]],
  review:[["vocab","Word review","Révision",20],["grammar","Grammar mix","Grammaire",20],["listen","Listen again","Compréhension orale",20],["speak","Speak again","Expression orale",20],["write","Rewrite","Expression écrite",20],["log","Log","Bilan",5]]
};
var EXTRAS=[["anki","Anki",20],["duo","Duolingo",20],["lis","Listening for pleasure",20]];
var SHORT={vocab:"Words",grammar:"Grammar",listen:"Listening",read:"Reading",speak:"Speaking",write:"Writing",log:"Log"};
var ICON = {
  say:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg>',
  stop:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  tools:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>'
};

/* ---------------- helpers ---------------- */
var $ = function(s, el){ return (el||document).querySelector(s); };
var $$ = function(s, el){ return Array.prototype.slice.call((el||document).querySelectorAll(s)); };
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function hash(str){ var h=2166136261; for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619);} return h>>>0; }
function rng(seed){ var a=seed>>>0; return function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function shuffled(arr, seed){ var r=rng(hash(String(seed))), a=arr.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(r()*(i+1)); var x=a[i]; a[i]=a[j]; a[j]=x; } return a; }
function wordCount(t){ return (String(t||"").trim().match(/[\p{L}\p{N}'’-]+/gu)||[]).length; }
var isPhone = function(){ return window.matchMedia("(max-width:899px)").matches; };
var isWide = function(){ return window.matchMedia("(min-width:1280px)").matches; };

/* ---------------- state ---------------- */
var S = Core.loadState(), DEV = Core.loadDevice();
function saveDev(){ Core.saveDevice(DEV); }
function startDate(){ return Core.parseYMD(S.settings.startDate) || Core.parseYMD(Core.DEFAULT_START); }
var idx = function(d){ return (d.week-1)*7 + (d.day-1); };
var dateOf = function(d){ return Core.addDays(startDate(), idx(d)); };
var frDate = function(dt){ return dt.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}); };
var enDate = function(dt){ return dt.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"}); };
var longDate = function(dt){ return dt.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"}); };
function todayIndex(){ return Core.dayDiff(startDate(), Core.today()); }
function logOf(id){ var L = S.log[id]; if(!L){ L = S.log[id] = {blocks:{},quiz:{},ex:{},ts:0}; } L.blocks=L.blocks||{}; L.quiz=L.quiz||{}; L.ex=L.ex||{}; return L; }
var saveTimer = null;
function commit(L){ if(L) L.ts = Date.now(); clearTimeout(saveTimer); saveTimer = setTimeout(function(){ Core.saveState(S); }, 250); markDirty(); }
function commitNow(L){ if(L) L.ts = Date.now(); Core.saveState(S); markDirty(); }
window.addEventListener("pagehide", function(){ Core.saveState(S); saveDev(); });
document.addEventListener("visibilitychange", function(){ if(document.visibilityState==="hidden"){ Core.saveState(S); saveDev(); } });

function blocksOf(d){ return d.blocks || BLOCKS[d.kind] || BLOCKS.lesson; }
function totalMin(d){ return blocksOf(d).reduce(function(s,b){ return s+b[3]; },0); }
function isDone(d){ var L=S.log[d.id]; return !!(L && L.blocks && blocksOf(d).every(function(b){ return L.blocks[b[0]]; })); }
function doneCount(d){ var L=S.log[d.id]; return L && L.blocks ? blocksOf(d).filter(function(b){ return L.blocks[b[0]]; }).length : 0; }
function autoMinutes(d){ var L=S.log[d.id]; if(!L) return 0; var m=blocksOf(d).reduce(function(s,b){ return s+(L.blocks&&L.blocks[b[0]]?b[3]:0); },0); EXTRAS.forEach(function(x){ if(L.extra&&L.extra[x[0]]) m+=x[2]; }); return m; }
function minutesOf(d){ var L=S.log[d.id]; if(!L) return 0; return (typeof L.minutes==="number" && L.minutes>=0) ? L.minutes : autoMinutes(d); }
function pct(d, kind){ var L=S.log[d.id]; if(!L||!L.quiz) return null; var s=0,t=0; Object.keys(L.quiz).forEach(function(k){ if(k.indexOf(kind)===0){ s+=L.quiz[k].s; t+=L.quiz[k].t; } }); return t ? Math.round(100*s/t) : null; }
function weekDays(w){ return DAYS.filter(function(d){ return d.week===w; }); }
function weekVocab(w){ var out=[]; weekDays(w).forEach(function(d){ (d.vocab||[]).forEach(function(v){ out.push({fr:v[0],en:v[1],day:d.id}); }); }); return out; }
function rangeVocab(a,b){ var out=[]; DAYS.forEach(function(d){ if(d.week>=a && d.week<=b && d.kind!=="review") (d.vocab||[]).forEach(function(v){ out.push({fr:v[0],en:v[1],day:d.id}); }); }); return out; }
function rangeExercises(a,b){ var out=[]; DAYS.forEach(function(d){ if(d.week>=a && d.week<=b && d.kind==="lesson" && d.grammar && d.grammar.ex) d.grammar.ex.forEach(function(e){ out.push({q:e[0],a:e[1]}); }); }); return out; }
function cpRange(d){ return d.range || (d.checkpoint && d.checkpoint.weeks) || (d.checkpoint ? [1,4] : [d.week,d.week]); }
function phaseOf(w){ return PHASES.find(function(p){ return w>=p.weeks[0] && w<=p.weeks[1]; }) || PHASES[PHASES.length-1]; }
function isLight(w){ return w%8===0; }
function weekTarget(w){ return isLight(w) ? 840 : 1260; }
function levelOf(w){ var c=phaseOf(w).code; return c==="TEF" ? "B2" : c; }
/* Lesson packs load on demand; the service worker keeps them for offline use. */
function loadPack(n){ return new Promise(function(res, rej){ (PACKS.waiting[n]=PACKS.waiting[n]||[]).push(res); if(document.getElementById("pack-"+n)) return; var s=document.createElement("script"); s.id="pack-"+n; s.src="js/packs/"+n+".js?v="+VERSION; s.onerror=function(){ s.remove(); rej(new Error("pack")); }; document.head.appendChild(s); }); }
function ensurePacks(list){ var need=list.filter(function(n,i,a){ return n && a.indexOf(n)===i && !PACKS.loaded[n]; }); return need.length ? Promise.all(need.map(loadPack)) : Promise.resolve(); }
function packsFor(d){ var r=cpRange(d), out=[d.pack]; DAYS.forEach(function(x){ if(x.week>=r[0] && x.week<=r[1] && out.indexOf(x.pack)<0) out.push(x.pack); }); return out; }
PACKS.onadd=function(){ CHECK = window.makeChecker(DAYS.filter(function(d){ return d._full; })); };
function defaultDay(){ var t=todayIndex(); if(t>=0 && t<DAYS.length) return DAYS[t]; if(t<0) return DAYS[0]; return DAYS.find(function(d){ return !isDone(d); }) || DAYS[DAYS.length-1]; }

/* ---------------- toasts & dialogs ---------------- */
function toast(msg, action, fn, ms){
  var box=$("#toasts"), el=document.createElement("div"); el.className="toast";
  var sp=document.createElement("span"); sp.textContent=msg; el.appendChild(sp);
  if(action){ var b=document.createElement("button"); b.type="button"; b.textContent=action; b.addEventListener("click", function(){ el.remove(); fn(); }); el.appendChild(b); }
  box.appendChild(el); setTimeout(function(){ el.remove(); }, ms || (action ? 12000 : 4200));
}
function ask(title, text, okLabel, danger){
  return new Promise(function(resolve){
    var host=$("#dialog");
    host.innerHTML='<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlgT"><div class="box"><h2 id="dlgT"></h2><p></p><div class="row" style="justify-content:flex-end"><button class="btn" type="button" data-r="0">Cancel</button><button class="btn '+(danger?"danger":"primary")+'" type="button" data-r="1"></button></div></div></div>';
    $("#dlgT",host).textContent=title; $("p",host).textContent=text; $('[data-r="1"]',host).textContent=okLabel;
    var done=function(v){ host.innerHTML=""; document.removeEventListener("keydown", key); resolve(v); };
    var key=function(e){ if(e.key==="Escape") done(false); };
    document.addEventListener("keydown", key);
    host.querySelectorAll("[data-r]").forEach(function(b){ b.addEventListener("click", function(){ done(b.dataset.r==="1"); }); });
    $('[data-r="1"]',host).focus();
  });
}
async function copyText(text, btn){
  var ok=false; try{ await navigator.clipboard.writeText(text); ok=true; }catch(e){ ok=false; }
  if(!ok){ var ta=document.createElement("textarea"); ta.value=text; ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); try{ ok=document.execCommand("copy"); }catch(e){} ta.remove(); }
  if(btn){ var sp=btn.querySelector("span")||btn, old=sp.textContent; sp.textContent = ok ? "Copied" : "Copy failed"; setTimeout(function(){ sp.textContent=old; }, 1800); }
  if(!ok) toast("Couldn't copy. Select the text and copy it manually.");
  return ok;
}
function downloadFile(name, text, type){
  var blob=new Blob([text],{type:type||"application/json"}), a=document.createElement("a");
  a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ---------------- speech (on-device voices first, so audio works offline) ---------------- */
var VOICES = [];
function loadVoices(){ try{ VOICES=(speechSynthesis.getVoices()||[]).filter(function(v){ return /^fr/i.test(v.lang); }).sort(function(a,b){ return (b.localService?1:0)-(a.localService?1:0); }); }catch(e){ VOICES=[]; } }
if("speechSynthesis" in window){ loadVoices(); speechSynthesis.onvoiceschanged=function(){ loadVoices(); var vs=$("#voiceSel"); if(vs) renderVoices(); }; }
function pickVoice(alt, localOnly){
  var pool = (localOnly || navigator.onLine===false) ? VOICES.filter(function(v){ return v.localService; }) : VOICES;
  if(!pool.length) pool = VOICES; if(!pool.length) return null;
  var main = pool.find(function(v){ return v.name===DEV.voice; }) || pool.find(function(v){ return /fr-FR/i.test(v.lang); }) || pool[0];
  if(!alt) return main;
  return pool.find(function(v){ return v!==main && v.lang===main.lang; }) || pool.find(function(v){ return v!==main; }) || main;
}
function cleanSay(t){ return String(t).replace(/\((?:e|m\.|f\.|m\.\/f\.|\+ time)\)/g,"").replace(/\s\/\s/g,", ").replace(/…/g," ").replace(/[«»]/g,"").replace(/\s+/g," ").trim(); }
var speechWarned=false;
function utter(text, opts, voice){
  var u=new SpeechSynthesisUtterance(cleanSay(text)); u.lang="fr-FR"; u.rate=opts.rate||DEV.rate;
  if(voice){ u.voice=voice; u.lang=voice.lang; }
  u.onerror=function(ev){
    if(ev.error==="interrupted"||ev.error==="canceled") return;
    if(voice && !voice.localService){ var lv=pickVoice(false,true); if(lv && lv.localService){ speechSynthesis.speak(utter(text, opts, lv)); return; } }
    if(!speechWarned){ speechWarned=true; toast("No offline French voice on this device. Settings → Audio shows how to add one."); }
  };
  return u;
}
function speak(text, opts){
  opts=opts||{}; if(!("speechSynthesis" in window)){ toast("This browser can't play speech."); return; }
  speechSynthesis.cancel();
  var turns = opts.dialogue ? String(text).split(/\s*—\s*/).filter(Boolean) : [String(text)];
  turns.forEach(function(t,i){ speechSynthesis.speak(utter(t, opts, pickVoice(opts.dialogue && i%2===1))); });
}
function speakList(list, rate){ if(!("speechSynthesis" in window)) return; speechSynthesis.cancel(); list.forEach(function(w){ speechSynthesis.speak(utter(w,{rate:rate||DEV.rate},pickVoice())); var p=new SpeechSynthesisUtterance(" "); p.volume=0; speechSynthesis.speak(p); }); }
function stopSpeech(){ try{ speechSynthesis.cancel(); }catch(e){} }
var SAY=[], SCRIPTS=[];
function sayBtn(text, label){ SAY.push(text); return '<button class="say" type="button" data-say="'+(SAY.length-1)+'" aria-label="Listen: '+esc(label||text)+'">'+ICON.say+'</button>'; }

/* ---------------- sync ---------------- */
var syncing=false, syncTimer=null, syncAgain=false, changeCounter=0;
function markDirty(){ DEV.dirty=true; changeCounter++; saveDev(); scheduleSync(4000); updatePill(); }
function scheduleSync(ms){ if(!DEV.token) return; clearTimeout(syncTimer); syncTimer=setTimeout(function(){ syncNow(false); }, ms); }
function updatePill(){
  var p=$("#syncPill"); if(!p) return; var s, label, title="";
  if(!DEV.token){ s="off"; label= DEV.dirty ? "Saved on this device" : "Sync off"; title="Set up sync between your devices in Settings"; }
  else if(syncing){ s="busy"; label="Syncing…"; }
  else if(navigator.onLine===false){ s="wait"; label= DEV.dirty ? "Offline · changes waiting" : "Offline"; title="Everything is saved on this device. It syncs when you're back online."; }
  else if(DEV.syncError){ s="err"; label="Sync problem"; title=DEV.syncError; }
  else if(DEV.dirty){ s="wait"; label="Saving…"; }
  else { s="ok"; label="Synced"; title= DEV.lastSync ? "Last synced "+new Date(DEV.lastSync).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) : ""; }
  p.dataset.s=s; p.querySelector("span").textContent=label; p.title=title;
  var st=$("#syncStatus"); if(st) st.textContent = title || label;
}
async function syncNow(manual){
  if(!DEV.token){ updatePill(); if(manual) toast("Set up sync in Settings first."); return; }
  if(navigator.onLine===false){ updatePill(); if(manual) toast("You're offline. Everything is saved on this device and will sync later."); return; }
  if(syncing){ syncAgain=true; return; }
  syncing=true; updatePill(); var startCount=changeCounter, pulled=false;
  try{
    var store=Core.GitHubStore({owner:DEV.owner,repo:DEV.repo,path:DEV.path,token:DEV.token});
    var r=await Core.syncOnce(function(){ return S; }, function(ns){ S=ns; Core.saveState(S); pulled=true; }, store);
    DEV.lastSync=Date.now(); DEV.syncError=""; if(changeCounter===startCount) DEV.dirty=false; saveDev();
    if(pulled) afterPull();
    if(manual) toast(r.pulled ? "Synced. Progress from your other device is now here." : "Synced.");
  }catch(e){
    if(e.code==="network"){ DEV.syncError=""; if(manual) toast("No connection. It will sync when you're back online."); scheduleSync(60000); }
    else { DEV.syncError=e.message; if(manual || e.code==="auth") toast(e.message); if(e.code!=="auth" && e.code!=="notfound" && e.code!=="forbidden") scheduleSync(60000); }
    saveDev();
  }finally{ syncing=false; updatePill(); if(syncAgain){ syncAgain=false; scheduleSync(800); } }
}
function afterPull(){ if(VIEW==="today" && CUR){ refreshDayStatus(); renderRail(); var n=$("#notes"); if(n && document.activeElement!==n) n.value=logOf(CUR.id).notes||""; } else render(); }
window.addEventListener("online", function(){ updatePill(); scheduleSync(500); });
window.addEventListener("offline", updatePill);
document.addEventListener("visibilitychange", function(){ if(document.visibilityState==="visible" && DEV.token && Date.now()-DEV.lastSync>60000) scheduleSync(300); });
setInterval(function(){ if(document.visibilityState==="visible" && DEV.token) syncNow(false); }, 180000);

/* ---------------- routing ---------------- */
var VIEW="today", CUR=null, CURBLOCK=null;
var VIEWS=["today","plan","progress","tef","ai","settings"];
function go(view, dayId, block){
  if(view==="claude") view="ai";
  VIEW=view; if(dayId){ CUR=DAYS.find(function(d){ return d.id===dayId; })||CUR; CURBLOCK=block||null; }
  var h = view==="today" && CUR ? CUR.id : view;
  if(location.hash.slice(1)!==h){ try{ history.replaceState(null,"","#"+h); }catch(e){ location.hash=h; } }
  DEV.lastView=view; saveDev(); stopSpeech(); closeDrawers(); render(); window.scrollTo(0,0);
}
window.addEventListener("hashchange", function(){ route(location.hash.slice(1)); });
function route(h){ if(h==="claude") h="ai"; if(/^w\d{1,2}d[1-7]$/.test(h) && DAYS.some(function(d){ return d.id===h; })) go("today", h); else if(VIEWS.indexOf(h)>=0) go(h); }
function render(){
  SAY=[]; SCRIPTS=[]; QUIZ={}; EXS={}; FLASH=null;
  document.body.classList.toggle("today-view", VIEW==="today");
  $$("[data-nav]").forEach(function(b){ if(b.tagName==="BUTTON" && !b.classList.contains("pill") && !b.classList.contains("iconbtn")) b.setAttribute("aria-current", b.dataset.nav===VIEW ? "page" : "false"); });
  var v=$("#view");
  if((VIEW==="today" || VIEW==="ai") && CUR){ var want=VIEW==="today"?packsFor(CUR):[CUR.pack];
    if(!want.every(function(n){ return PACKS.loaded[n]; })){ v.innerHTML='<div class="page"><p class="muted">Opening the lesson…</p></div>'; var at=CUR.id, vw=VIEW;
      ensurePacks(want).then(function(){ if(CUR && CUR.id===at && VIEW===vw) render(); }).catch(function(){ v.innerHTML='<div class="page"><div class="panel"><h2>This lesson isn\'t on this device yet</h2><p class="prose">Open the app once while online so it can store this part of the course, then it works offline.</p><button class="btn primary" type="button" data-act="retry">Try again</button></div></div>'; }); renderMiniTimer(); updatePill(); return; } }
  if(VIEW==="today"){ v.innerHTML=renderToday(CUR); afterToday(CUR); }
  else if(VIEW==="plan") v.innerHTML=renderPlan();
  else if(VIEW==="progress") v.innerHTML=renderProgress();
  else if(VIEW==="tef") v.innerHTML=renderTef();
  else if(VIEW==="ai") v.innerHTML=renderAI();
  else if(VIEW==="settings"){ v.innerHTML=renderSettings(); afterSettings(); }
  renderMiniTimer(); updatePill();
}

/* ---------------- Today: course map, lesson, tools ---------------- */
function renderRail(){
  var el=$("#rail"); if(!el) return; el.innerHTML=railHtml();
}
var RAILPHASE=null;
function railHtml(){
  var t=todayIndex(), ph=RAILPHASE ? PHASES.find(function(p){ return p.n===RAILPHASE; }) : phaseOf(CUR?CUR.week:1);
  var pdays=DAYS.filter(function(d){ return d.week>=ph.weeks[0] && d.week<=ph.weeks[1]; }), done=pdays.filter(isDone).length, mins=pdays.reduce(function(s,d){ return s+minutesOf(d); },0), target=0;
  for(var w=ph.weeks[0]; w<=ph.weeks[1]; w++) target+=weekTarget(w);
  var h='<div class="railstat"><label class="lab" for="phaseSel">Phase</label><select id="phaseSel">'+PHASES.map(function(p){ return '<option value="'+p.n+'"'+(p.n===ph.n?' selected':'')+'>'+p.n+' · '+esc(p.name)+' (weeks '+p.weeks[0]+'–'+p.weeks[1]+')</option>'; }).join("")+'</select>'+
    '<div class="big num">'+done+' / '+pdays.length+' days</div><div class="small muted num">'+(mins/60).toFixed(1)+' of '+Math.round(target/60)+' hours</div><div class="meter"><i style="width:'+Math.min(100,done/Math.max(1,pdays.length)*100)+'%"></i></div></div><h2>Course</h2>';
  for(var wk=ph.weeks[0]; wk<=ph.weeks[1]; wk++){ (function(w){
    var open = CUR ? CUR.week===w : w===ph.weeks[0], sun=DAYS.find(function(d){ return d.week===w && d.day===7; }), tag=sun&&sun.checkpoint?' · '+(sun.checkpoint.level||"A1")+' check':(isLight(w)?' · review':'');
    h+='<div class="wkmap"><button type="button" data-wk="'+w+'" aria-expanded="'+open+'"><span>Week '+w+tag+'</span><span class="small muted num">'+weekDays(w).filter(isDone).length+'/7</span></button><div'+(open?'':' hidden')+'>';
    weekDays(w).forEach(function(d){
      var n=doneCount(d), tot=blocksOf(d).length, cls=(n===tot?"done":(n?"part":""))+(idx(d)===t?" today":"");
      h+='<button type="button" class="dayln '+cls+'" data-open="'+d.id+'" aria-current="'+(CUR&&CUR.id===d.id)+'"><span class="dot"></span><span>'+esc(shortTitle(d))+'</span><span class="d num">'+esc(dateOf(d).toLocaleDateString("en-GB",{day:"numeric",month:"short"}))+'</span></button>';
    });
    h+='</div></div>'; })(wk); }
  return h;
}
function kindLabel(d){ if(d.kind==="production") return "Production day"; if(d.kind==="assessment") return d.checkpoint ? (d.checkpoint.level||"A1")+" checkpoint" : (d.tef ? "TEF mini-mock" : "Assessment day"); if(d.kind==="review") return "Review day"; if(d.kind==="tefprep") return "TEF practice"; if(d.kind==="c1") return "C1 practice"; return "Lesson"; }
function shortTitle(d){ return (d.kind==="lesson"||d.kind==="tefprep"||d.kind==="c1"||d.kind==="review") ? d.title.split(" — ")[0].replace(/ !$/,"") : (d.kind==="production" ? "Production day" : kindLabel(d)); }
function band(d){
  var dt=dateOf(d), t=todayIndex(), i=idx(d);
  var rel = i===t ? '<span class="chip accent">Today</span>' : (i>t ? '<span class="chip">In '+(i-t)+' day'+(i-t===1?'':'s')+'</span>' : '');
  var kind = kindLabel(d);
  var note="";
  if(t<0 && i===0) note='<div class="notice"><b>Day 1 is '+esc(longDate(startDate()))+'.</b> Look around now: test an audio button, open Settings to set up sync and install the app on your phone.</div>';
  if(t>=DAYS.length) note='<div class="notice"><b>You have reached the end of the course plan.</b> Ask for an AI review in your TEF project chat to plan what comes next.</div>';
  return '<section class="band"><div class="when">Semaine '+d.week+' · Jour '+d.day+' · '+esc(frDate(dt))+'</div><h1>'+esc(d.title)+'</h1><p class="goal">'+esc(d.goal)+'</p>'+
    '<div class="chips">'+rel+'<span class="chip">'+kind+'</span><span class="chip num" id="statusChip"></span>'+
    '<span class="navgrp"><button class="btn small" type="button" data-act="prevday" aria-label="Previous day">←</button><button class="btn small" type="button" data-act="nextday" aria-label="Next day">→</button>'+
    '<button class="btn small" type="button" data-act="drawer-rail" id="railBtn">'+ICON.list+'<span>Days</span></button><button class="btn small" type="button" data-act="drawer-tools" id="toolsBtn">'+ICON.tools+'<span>Tools</span></button></span></div>'+note+'</section>';
}
function renderToday(d){
  var bl=blocksOf(d), focus = DEV.focus || isPhone();
  if(!CURBLOCK || !bl.some(function(b){ return b[0]===CURBLOCK; })) CURBLOCK = firstOpenBlock(d);
  var tabs='<nav class="blocktabs" aria-label="Blocks">'+bl.map(function(b){ return '<button type="button" class="bt" data-block-tab="'+b[0]+'"><span class="ring"></span><span class="long">'+esc(b[1])+'</span><span class="short">'+SHORT[b[0]]+'</span>'+(b[3]?'<span class="m num">'+b[3]+'′</span>':'')+'</button>'; }).join("")+
    '<span class="sp"></span>'+(isPhone()?'':'<button type="button" class="bt" data-act="focus" title="Show one block at a time (F)">'+(focus?"Show all":"Focus")+'</button>')+'</nav>';
  var sheets='';
  bl.forEach(function(b, i){ sheets+='<section class="sheet'+(b[0]===CURBLOCK?' cur':'')+'" id="s-'+b[0]+'" data-sheet="'+b[0]+'">'+sheetHead(d,b)+blockBody(d,b[0])+stepper(bl,i)+'</section>'; });
  return '<div class="workspace"><aside class="rail" id="rail" aria-label="Course">'+railHtml()+'</aside>'+
    '<div class="center">'+band(d)+tabs+'<div class="sheets'+(focus?' focus':'')+'" id="sheets">'+sheets+'</div></div>'+
    '<aside class="tools" id="tools" aria-label="Tools">'+toolsHtml(d)+'</aside></div>';
}
function firstOpenBlock(d){ var L=S.log[d.id]||{blocks:{}}; var b=blocksOf(d).find(function(b){ return !(L.blocks||{})[b[0]]; }); return (b||blocksOf(d)[0])[0]; }
function stepper(bl, i){
  var prev=bl[i-1], next=bl[i+1];
  return '<div class="stepper">'+(prev?'<button class="btn" type="button" data-goblock="'+prev[0]+'">← '+esc(prev[1])+'</button>':'<span></span>')+
    (next?'<button class="btn primary" type="button" data-goblock="'+next[0]+'" data-markdone="'+bl[i][0]+'">Done · '+esc(next[1])+' →</button>':'<button class="btn primary" type="button" data-act="nextday">Next day →</button>')+'</div>';
}
function sheetHead(d, b){
  var on=!!(S.log[d.id] && S.log[d.id].blocks && S.log[d.id].blocks[b[0]]);
  return '<div class="sh-head"><h2><small>'+esc(b[2])+(b[3]?' · '+b[3]+' min':'')+'</small>'+esc(b[1])+'</h2><div class="row">'+
    (b[3]?'<button class="btn small" type="button" data-act="timer" data-min="'+b[3]+'" data-label="'+esc(b[1])+'">'+ICON.clock+'<span>'+b[3]+':00</span></button>':'')+
    '<label class="donebox '+(on?'on':'')+'"><input type="checkbox" data-block="'+b[0]+'" '+(on?'checked':'')+'> Done</label></div></div>';
}
function toolsHtml(d){
  var words = d.kind==="assessment" ? [] : (d.vocab||[]).map(function(v){ return {fr:v[0],en:v[1]}; });
  return '<div class="tool"><h2>Timer <button class="btn ghost small" type="button" data-act="timer-reset">Reset</button></h2><div class="clock" id="clock"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--rule)" stroke-width="8"/><circle id="clockArc" cx="50" cy="50" r="42" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round" stroke-dasharray="263.9" stroke-dashoffset="263.9" transform="rotate(-90 50 50)"/></svg><div><div class="t" id="clockT">'+fmt(TM.left|| (blockMin(d)*60))+'</div><div class="tl" id="clockL">'+esc(TM.label||("Ready: "+blockName(d)))+'</div><div class="row" style="margin-top:8px"><button class="btn small primary" type="button" data-act="timer-toggle" id="clockBtn">'+(TM.run?"Pause":"Start")+'</button></div></div></div></div>'+
    (words.length?'<div class="tool"><h2>Today\'s words <button class="btn ghost small" type="button" data-act="playwords">'+ICON.play+'<span>Play</span></button></h2><div class="words">'+words.map(function(w){ return '<div class="w">'+sayBtn(w.fr)+'<div>'+esc(w.fr)+' <small>'+esc(w.en)+'</small></div></div>'; }).join("")+'</div></div>':'<div class="tool"><h2>Test day</h2><p class="small muted" style="margin:0">No word list today.</p></div>')+
    '<div class="tool"><h2>My notes for this day</h2><textarea class="notes" id="notes" placeholder="Words to remember, questions for your AI review…">'+esc(logOf(d.id).notes||"")+'</textarea></div>'+
    '<div class="tool"><h2>Shortcuts</h2><div class="kbd"><span><kbd>←</kbd> <kbd>→</kbd></span><span>Previous / next block</span><span><kbd>[</kbd> <kbd>]</kbd></span><span>Previous / next day</span><span><kbd>F</kbd></span><span>Focus on one block</span><span><kbd>T</kbd></span><span>Start the block timer</span></div></div>';
}
function blockMin(d){ var b=blocksOf(d).find(function(b){ return b[0]===CURBLOCK; }); return b ? b[3] : 20; }
function blockName(d){ var b=blocksOf(d).find(function(b){ return b[0]===CURBLOCK; }); return b ? b[1] : ""; }
function blockBody(d, key){
  if(key==="vocab") return vocabBlock(d); if(key==="grammar") return grammarBlock(d); if(key==="listen") return listenBlock(d);
  if(key==="read") return readBlock(d); if(key==="speak") return speakBlock(d); if(key==="write") return writeBlock(d); if(key==="log") return logBlock(d); return "";
}

/* Vocabulary */
var FLASH=null;
function vocabBlock(d){
  var items, intro;
  if(d.kind==="production"){ items=weekVocab(d.week); intro='<p class="muted small">Review all '+items.length+' words from this week. New today: '+(d.vocab||[]).map(function(v){ return esc(v[0]); }).join(", ")+'.</p>'; }
  else if(d.kind==="assessment"){ var cr=cpRange(d), pool=rangeVocab(cr[0],cr[1]); items=shuffled(pool,"vt"+d.id).slice(0,Math.min(50,pool.length)); intro='<p class="muted small">You see the English: say the French out loud, then reveal. Mark "Got it" only if you said it without hesitating. '+items.length+' words'+(cr[0]!==cr[1]?' from weeks '+cr[0]+'–'+cr[1]:'')+'.</p>'; }
  else { items=(d.vocab||[]).map(function(v){ return {fr:v[0],en:v[1]}; }); intro='<p class="muted small">'+(d.kind==="review"?'Words from the last weeks. Say each one out loud, then use the flashcards in the direction you find harder.':'Say each word out loud after the audio. Then do today\'s cards in Anki (deck <b>French TEF::Week '+d.week+'</b>).')+'</p>'; }
  var test=d.kind==="assessment";
  FLASH={items:shuffled(items,"f"+d.id),i:0,flipped:false,dir:test?"en":"fr",got:0,seen:0,test:test,day:d.id,all:items};
  var list='<div class="vlist" id="vlist">'+items.map(function(v){ return '<div class="vitem">'+sayBtn(v.fr)+'<div><span class="fr">'+esc(v.fr)+'</span><span class="en">'+esc(v.en)+'</span></div></div>'; }).join("")+'</div>';
  var L=S.log[d.id];
  return intro+'<div class="row" style="margin-bottom:12px"><button class="btn primary" type="button" data-act="flash-start">'+(test?"Start the test":"Flashcards")+'</button>'+
    (test?'':'<button class="btn" type="button" data-act="hide-en">Hide English</button><button class="btn" type="button" data-act="flash-dir">Direction: <span id="fdir">French → English</span></button>')+
    '<button class="btn" type="button" data-act="playall">'+ICON.play+'<span>Play all</span></button><button class="btn" type="button" data-act="stop">'+ICON.stop+'<span>Stop</span></button></div>'+
    '<div id="flashbox" hidden></div>'+(test?'<details><summary>Show the word list</summary>'+list+'</details><p class="score" id="vtScore">'+(L&&L.vocabTest?'Last result: '+L.vocabTest.s+'/'+L.vocabTest.t:'')+'</p>':list);
}
function renderFlash(){
  var F=FLASH, box=$("#flashbox"); if(!F||!box) return;
  if(F.i>=F.items.length){
    var p=F.seen?Math.round(100*F.got/F.seen):0;
    box.innerHTML='<div class="flash"><div class="face">Done: '+F.got+' / '+F.seen+'</div><div class="back">'+p+'%</div><div class="row"><button class="btn" type="button" data-act="flash-start">Again</button></div></div>';
    if(F.test){ var L=logOf(F.day); L.vocabTest={s:F.got,t:F.seen}; commit(L); var s=$("#vtScore"); if(s) s.textContent="Vocabulary test: "+F.got+"/"+F.seen+" ("+p+"%) saved."; }
    return;
  }
  var v=F.items[F.i], front=F.dir==="fr"?v.fr:v.en, back=F.dir==="fr"?v.en:v.fr;
  box.innerHTML='<div class="flash"><div class="small muted num">'+(F.i+1)+' / '+F.items.length+' · '+F.got+' correct</div><div class="face">'+esc(front)+'</div><div class="back">'+(F.flipped?esc(back):"&nbsp;")+'</div><div class="row">'+
    (F.flipped?'<button class="btn" type="button" data-act="flash-no">Again</button><button class="btn primary" type="button" data-act="flash-yes">Got it</button>'+sayBtn(v.fr):'<button class="btn primary" type="button" data-act="flash-flip">Show answer</button>'+(F.dir==="fr"?sayBtn(v.fr):''))+'</div></div>';
  if(F.dir==="fr" && !F.flipped) speak(v.fr); if(F.dir==="en" && F.flipped) speak(v.fr);
}

/* Grammar */
var EXS={};
function exList(group, list){
  EXS[group]=list.map(function(e){ return {q:e.q||e[0],a:e.a||e[1],state:null}; });
  return '<div class="exs">'+EXS[group].map(function(e,i){ return '<div class="exr"><div><div class="q">'+esc(e.q)+'</div><div class="inp"><input id="ex-'+group+'-'+i+'" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Answer '+(i+1)+'" data-exkey="'+group+':'+i+'"><button class="btn small" type="button" data-act="check-ex" data-ex="'+group+':'+i+'">Check</button></div><div class="fb" id="fb-'+group+'-'+i+'" aria-live="polite"></div></div></div>'; }).join("")+'</div>'+
    '<div class="row" style="margin-top:12px"><button class="btn" type="button" data-act="check-all" data-group="'+group+'">Check all</button><button class="btn ghost" type="button" data-act="show-ex" data-group="'+group+'">Show all answers</button><span class="score" id="sc-'+group+'"></span></div>'+
    '<p class="muted small">Accents: '+(DEV.strict?'<b>strict</b>':'a missing accent counts as "almost"')+' · <button class="btn ghost small" type="button" data-act="strict">change</button></p>';
}
function grammarBlock(d){
  if(d.grammar){
    var g=d.grammar;
    var tables=(g.tables||[]).map(function(t){ return '<div class="tbl"><table><caption>'+esc(t.cap)+'</caption><thead><tr>'+t.head.map(function(h){ return '<th>'+esc(h)+'</th>'; }).join("")+'</tr></thead><tbody>'+t.rows.map(function(r){ return '<tr>'+r.map(function(c){ return '<td>'+esc(c)+'</td>'; }).join("")+'</tr>'; }).join("")+'</tbody></table></div>'; }).join("");
    var exs=(g.examples||[]).map(function(e){ return '<div class="exl">'+sayBtn(e[0])+'<div>'+esc(e[0])+'<span class="en">'+esc(e[1])+'</span></div></div>'; }).join("");
    return '<h3>'+esc(g.title)+'</h3><div class="prose">'+(g.body||"")+'</div>'+tables+(exs?'<div class="sub">Examples</div><div class="examples">'+exs+'</div>':'')+'<div class="sub">Practice · '+g.ex.length+' exercises</div>'+exList("g",g.ex);
  }
  var cr=cpRange(d), pool=rangeExercises(cr[0],cr[1]), pick=shuffled(pool,(d.kind==="production"?"sat":"sun")+d.id).slice(0,d.checkpoint?15:10);
  return '<p class="muted small">'+(d.kind==="production"?"Ten mixed exercises from this week's lessons. Don't look back at the lessons first.":"Grammar test: "+pick.length+" questions"+(cr[0]!==cr[1]?" from weeks "+cr[0]+"–"+cr[1]:" from this week")+". Your score is saved.")+'</p>'+exList("g",pick);
}
function norm(s){ return String(s).normalize("NFC").toLowerCase().replace(/[’`´ʼ]/g,"'").replace(/[«»"?!.,;:]/g," ").replace(/\s*'\s*/g,"'").replace(/\s+/g," ").trim().replace(/œ/g,"oe").replace(/æ/g,"ae"); }
function stripAcc(s){ return s.normalize("NFD").replace(/[̀-ͯ]/g,""); }
function checkEx(group, i){
  var e=EXS[group]&&EXS[group][i]; if(!e) return;
  var inp=$("#ex-"+group+"-"+i), fb=$("#fb-"+group+"-"+i), val=inp.value; if(!val.trim()){ fb.textContent=""; return; }
  var answers=e.a.split("|"), v=norm(val), res="no";
  if(answers.some(function(a){ return norm(a)===v; })) res="ok";
  else if(answers.some(function(a){ return stripAcc(norm(a))===stripAcc(v); })) res=DEV.strict?"no":"near";
  e.state=res; fb.className="fb "+res;
  fb.textContent = res==="ok" ? "✓ Correct" : (res==="near" ? "Almost: check the accents → "+answers[0] : "✗ Answer: "+answers[0]);
  var list=EXS[group], tried=list.filter(function(x){ return x.state; }), right=list.filter(function(x){ return x.state==="ok"||x.state==="near"; }).length;
  var sc=$("#sc-"+group); if(sc) sc.textContent = tried.length ? right+"/"+list.length+" correct" : "";
  if(tried.length && CUR){ var L=logOf(CUR.id); L.ex[group]={s:right,t:list.length}; commit(L); refreshDayStatus(); }
}

/* Listening & reading */
var QUIZ={};
function quiz(group, qs){
  QUIZ[group]=qs.map(function(q){ return {q:q.q,o:q.o,a:q.a,order:shuffled(q.o.map(function(_,k){ return k; }),group+":"+q.q)}; });
  return '<div class="mcq">'+QUIZ[group].map(function(q,i){ return '<fieldset><legend>'+(i+1)+'. '+esc(q.q)+'</legend><div class="opts">'+q.order.map(function(k){ return '<label class="opt" id="o-'+group+'-'+i+'-'+k+'"><input type="radio" name="q-'+group+'-'+i+'" value="'+k+'"><span>'+esc(q.o[k])+'</span></label>'; }).join("")+'</div></fieldset>'; }).join("")+'</div>'+
    '<div class="row"><button class="btn primary" type="button" data-act="check-quiz" data-group="'+group+'">Check answers</button><span class="score" id="qs-'+group+'"></span></div>';
}
function checkQuiz(group){
  var Q=QUIZ[group], s=0;
  Q.forEach(function(q,i){ var sel=$('input[name="q-'+group+'-'+i+'"]:checked'); q.o.forEach(function(_,k){ $("#o-"+group+"-"+i+"-"+k).classList.remove("right","wrong"); });
    $("#o-"+group+"-"+i+"-"+q.a).classList.add("right"); if(sel){ var k=+sel.value; if(k===q.a) s++; else $("#o-"+group+"-"+i+"-"+k).classList.add("wrong"); } });
  $("#qs-"+group).textContent=s+"/"+Q.length+" · "+Math.round(100*s/Q.length)+"%";
  if(CUR){ var L=logOf(CUR.id); L.quiz[group]={s:s,t:Q.length}; commit(L); refreshDayStatus(); }
}
function sentences(text){ return String(text).split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Ý—«0-9])/u); }
function transcript(text){ return '<div class="text-fr">'+sentences(text).map(function(s){ SAY.push(s); return '<span class="sent" role="button" tabindex="0" data-say="'+(SAY.length-1)+'" title="Play this sentence">'+esc(s)+'</span>'; }).join(" ")+'</div>'; }
function player(text, label, dialogue){
  SCRIPTS.push({text:text,dialogue:dialogue}); var n=SCRIPTS.length-1;
  return '<div class="player"><span class="lbl">'+esc(label)+'</span><button class="btn primary small" type="button" data-act="script" data-n="'+n+'" data-rate="0.95">'+ICON.play+'<span>Play</span></button><button class="btn small" type="button" data-act="script" data-n="'+n+'" data-rate="0.72">'+ICON.play+'<span>Slow</span></button><button class="btn small" type="button" data-act="stop">'+ICON.stop+'<span>Stop</span></button><span class="small muted" id="plays-'+n+'">Played 0×</span></div>';
}
function listenUnit(L, group, test){
  return '<h3>'+esc(L.title)+'</h3>'+player(L.script,"Audio",/—/.test(L.script))+
    '<p class="muted small">'+(test==="once"?"Exam conditions: play it once at normal speed, then answer.":test?"Test conditions: listen twice at normal speed, answer, then check.":"Listen twice without reading. Answer, then open the transcript and shadow it: tap a sentence to hear it.")+'</p>'+quiz(group,L.qs)+
    '<div class="row" style="margin-top:12px"><button class="btn" type="button" data-act="toggle" data-target="tr-'+group+'">Transcript</button>'+(L.en?'<button class="btn" type="button" data-act="toggle" data-target="en-'+group+'">English</button>':'')+'</div><div id="tr-'+group+'" hidden>'+transcript(L.script)+'</div>'+(L.en?'<div id="en-'+group+'" class="trans" hidden>'+esc(L.en)+'</div>':'');
}
function moreListening(w){
  var links=[["TV5MONDE · Apprendre le français","https://apprendre.tv5monde.com/","Choose level A1 and do one listening exercise."],["Alice Ayel (YouTube)","https://www.youtube.com/results?search_query=Alice+Ayel+learn+French+beginner","Slow French for beginners."]];
  if(w>=3) links.push(["Easy French · Super Easy (YouTube)","https://www.youtube.com/results?search_query=Super+Easy+French","Street interviews with subtitles."]);
  return '<div class="sub">More listening when you\'re online</div><ul class="linklist">'+links.map(function(l){ return '<li><a href="'+l[1]+'" target="_blank" rel="noopener">'+esc(l[0])+'</a><span class="ld">'+esc(l[2])+'</span></li>'; }).join("")+'</ul>';
}
function listenBlock(d){ var intro=d.listenIntro?'<p class="prose small">'+esc(d.listenIntro)+'</p>':''; if(d.listening) return intro+d.listening.map(function(L,i){ return listenUnit(L,"listen"+i,d.kind==="tefprep"?"once":d.kind!=="review"); }).join('<hr class="rule">'); return intro+listenUnit(d.listen,"listen0",d.kind==="production")+(d.kind==="lesson"?moreListening(d.week):""); }
function readUnit(R, group){
  SCRIPTS.push({text:R.text}); var n=SCRIPTS.length-1;
  return '<h3>'+esc(R.title)+'</h3><div class="row"><button class="btn small" type="button" data-act="say-text" data-n="'+n+'">'+ICON.play+'<span>Read it to me</span></button><button class="btn small" type="button" data-act="stop">'+ICON.stop+'<span>Stop</span></button></div><div class="text-fr" style="white-space:pre-line">'+esc(R.text)+'</div>'+
    (R.gloss?'<details><summary>Help words</summary><div class="gloss">'+esc(R.gloss)+'</div></details>':'')+(R.qs&&R.qs.length?quiz(group,R.qs):'')+
    (R.en?'<div class="row" style="margin-top:10px"><button class="btn" type="button" data-act="toggle" data-target="en-'+group+'">English translation</button></div><div id="en-'+group+'" class="trans" hidden>'+esc(R.en)+'</div>':'');
}
function readBlock(d){ var intro=d.readIntro?'<p class="prose small">'+esc(d.readIntro)+'</p>':''; if(d.reading) return intro+d.reading.map(function(R,i){ return readUnit(R,"read"+i); }).join('<hr class="rule">'); return intro+readUnit(d.read,"read0"); }

/* Speaking & writing (with the offline checker) */
function speakBlock(d){
  var Sp=d.speak, L=logOf(d.id), h="";
  if(d.pron){
    h+='<h3>Pronunciation · '+esc(d.pron.title)+' <span class="muted small">10 min</span></h3><ul class="tips">'+d.pron.tips.map(function(t){ return '<li>'+esc(t)+'</li>'; }).join("")+'</ul>'+
      '<div class="row" style="margin:6px 0 10px"><button class="btn small" type="button" data-act="drill">'+ICON.play+'<span>Play the drill</span></button><span class="muted small">Repeat each one aloud, then record yourself and compare.</span></div>'+
      '<div class="drill">'+d.pron.drill.map(function(w){ return '<div class="exl">'+sayBtn(w[0])+'<div>'+esc(w[0])+'<span class="en">'+esc(w[1])+'</span></div></div>'; }).join("")+'</div><hr class="rule">';
  }
  h+='<h3>'+esc(Sp.title||(d.kind==="lesson"?"Speaking task":(d.kind==="production"?"Speaking simulation":(d.kind==="assessment"?"Speaking recording":"Speaking"))))+' <span class="muted small">'+esc(Sp.target||"")+'</span></h3><p class="prose">'+esc(Sp.prompt)+'</p>'+(Sp.doc?'<div class="model"><div class="text-fr" style="white-space:pre-line">'+esc(Sp.doc)+'</div></div>':'')+
    '<p class="muted small">Record yourself with your phone\'s voice recorder. Use the timer. Listen back once before you check the model.</p>'+((Sp.frames||[]).length?'<div class="sub">Useful sentence frames</div><div class="frames">'+Sp.frames.map(function(f){ return '<div class="frame">'+sayBtn(f)+'<div>'+esc(f)+'</div></div>'; }).join("")+'</div>':'');
  if(Sp.model) h+='<div class="row" style="margin-top:10px"><button class="btn" type="button" data-act="toggle" data-target="model-speak">Show the model answer</button></div><div id="model-speak" hidden><div class="model">'+player(Sp.model,"Model answer",false)+'<div class="text-fr">'+esc(Sp.model)+'</div><div class="trans">'+esc(Sp.modelEn||"")+'</div></div></div>';
  h+='<div class="sub">Check what you said</div><p class="muted small">Type what you said (or use your phone keyboard\'s microphone). The checker works offline; it can\'t hear your pronunciation.</p>'+
    '<textarea id="speakText" placeholder="Bonjour ! Je m\'appelle …">'+esc(L.speakText||"")+'</textarea>'+
    '<div class="row" style="margin-top:8px"><button class="btn primary" type="button" data-act="check-speak">'+ICON.check+'<span>Check it</span></button><button class="btn" type="button" data-act="copy-speak">'+ICON.copy+'<span>Copy for AI review</span></button><span class="wc" id="wcS"></span></div><div id="rep-speak"></div>';
  if(d.kind==="assessment" || Sp.score) h+=selfScore(d,"speakScore","Score your recording (1–5)",["Fluency","Grammar","Vocabulary","Pronunciation","Organisation"]);
  return h;
}
function selfScore(d,key,title,crit){
  var cur=logOf(d.id)[key]||{};
  return '<div class="sub">'+esc(title)+'</div><div class="selfscore">'+crit.map(function(c){ return '<span>'+esc(c)+'</span><span class="pips">'+[1,2,3,4,5].map(function(n){ return '<button type="button" class="pip '+(cur[c]===n?'on':'')+'" data-act="pip" data-key="'+key+'" data-c="'+esc(c)+'" data-n="'+n+'" aria-label="'+esc(c)+' '+n+'">'+n+'</button>'; }).join("")+'</span>'; }).join("")+'</div>';
}
function writeBlock(d){
  var W=d.write, L=logOf(d.id);
  var h=(W.title?'<h3>'+esc(W.title)+'</h3>':'')+'<p class="prose">'+esc(W.prompt)+'</p>'+(W.doc?'<div class="model"><div class="text-fr" style="white-space:pre-line">'+esc(W.doc)+'</div></div>':'')+'<p class="muted small">Target: '+esc(W.words)+'. Write without a dictionary first, then check.</p>'+
    '<textarea id="writeText" placeholder="Écrivez ici…">'+esc(L.writing||"")+'</textarea>'+
    '<div class="row" style="margin-top:8px"><span class="wc" id="wc">0 words</span><span style="flex:1"></span><button class="btn primary" type="button" data-act="check-write">'+ICON.check+'<span>Check my writing</span></button><button class="btn" type="button" data-act="copy-write">'+ICON.copy+'<span>Copy for AI review</span></button></div>'+
    '<div id="rep-write"></div>'+(W.model?'<div class="row" style="margin-top:12px"><button class="btn" type="button" data-act="toggle" data-target="model-write">Show a model answer</button></div><div id="model-write" hidden><div class="model">'+(W.modelA?'<div class="sub">'+esc((W.labels||["Section A"])[0])+'</div><div class="text-fr" style="white-space:pre-line">'+esc(W.modelA)+'</div><div class="sub">'+esc((W.labels||["","Section B"])[1])+'</div>':'')+'<div class="text-fr" style="white-space:pre-line">'+esc(W.model)+'</div></div></div>':'');
  if(d.kind==="assessment" || W.score) h+=selfScore(d,"writeScore","Score your writing (1–5)",["Task completion","Organisation","Grammar","Vocabulary","Coherence"]);
  return h;
}
var TAG={error:"Fix",check:"Check",accent:"Accent",style:"Style"};
var LAST_REPORT={};
function runCheck(kind){
  var d=CUR, ta=$(kind==="write"?"#writeText":"#speakText"), out=$(kind==="write"?"#rep-write":"#rep-speak");
  if(wordCount(ta.value)<3){ out.innerHTML='<p class="muted small">Write at least a few words first.</p>'; return; }
  var task = kind==="write" ? d.write : d.speak;
  var res=CHECK.check(ta.value,{dayId:d.id,kind:kind,gender:S.settings.gender,target:kind==="write"?task.words:"",tasks:task.checks});
  LAST_REPORT[kind]=res;
  var n={error:0,check:0,accent:0,style:0}; res.issues.forEach(function(i){ n[i.sev]++; });
  var covOk=res.coverage.filter(function(c){ return c.ok; }).length;
  var sum='<div class="sum"><span><b class="num">'+n.error+'</b>to fix</span><span><b class="num">'+n.check+'</b>to check</span><span><b class="num">'+n.accent+'</b>accents</span>'+
    (res.coverage.length?'<span><b class="num">'+covOk+'/'+res.coverage.length+'</b>task points</span>':'')+
    (res.length?'<span><b class="num">'+res.length.have+'</b>'+res.length.unit+' (target '+res.length.min+(res.length.max?'–'+res.length.max:'+')+')</span>':'<span><b class="num">'+res.stats.words+'</b>words</span>')+'</div>';
  var iss=res.issues.length ? res.issues.map(function(i,k){ return '<div class="issue '+i.sev+'"><span class="tag">'+TAG[i.sev]+'</span><div>'+(i.right?'<span class="w">'+esc(i.wrong)+'</span> → <span class="r">'+esc(i.right)+'</span>':'<span class="q">« '+esc(String(i.wrong).replace(/[.…]+$/,""))+' »</span>')+'</div>'+
      (i.right&&i.sev!=="style"?'<button class="btn ghost small" type="button" data-act="err-from-check" data-kind="'+kind+'" data-k="'+k+'">Add to error log</button>':'<span></span>')+'<div class="why">'+esc(i.why)+'</div></div>'; }).join("") : '<div class="issue style"><span class="tag" style="background:var(--ok-soft);color:var(--ok)">Clean</span><div>No common mistakes found.</div><span></span></div>';
  var cov=res.coverage.length?'<div class="cov">'+res.coverage.map(function(c){ return '<span class="'+(c.ok?'y':'n')+'">'+esc(c.label)+(c.need>1?' <span class="muted">('+c.have+')</span>':'')+'</span>'; }).join("")+'</div>':'';
  var foot='<div class="foot">'+(res.vocabUsed.length?'Course words you used ('+res.vocabUsed.length+'): '+esc(res.vocabUsed.slice(0,14).join(", "))+(res.vocabUsed.length>14?'…':'')+'. ':'')+'This checker finds common beginner mistakes offline. For a full correction, use Copy for AI review.</div>';
  out.innerHTML='<div class="report">'+sum+iss+cov+foot+'</div>';
  var L=logOf(d.id); L[kind==="write"?"checkWrite":"checkSpeak"]={errors:n.error,checks:n.check,accents:n.accent,task:covOk+"/"+res.coverage.length,ts:Date.now()};
  var first=res.issues.find(function(i){ return i.sev==="error" && i.right; });
  if(first && !L.correction){ L.correction=first.wrong+" → "+first.right; var f=$("#f-corr"); if(f) f.value=L.correction; }
  commit(L);
}
function writePrompt(task, text){ return "You are a warm, precise French teacher. Your student is an adult learner (CEFR "+(CUR?levelOf(CUR.week):"A1")+", "+weekLabel()+" of a 60-week plan) preparing for TEF Canada with a target of NCLC 7.\n\nTask:\n\""+task+"\"\n\nStudent's text:\n\"\"\""+text+"\"\"\"\n\nReply in English with French examples:\n1. Verdict: one encouraging sentence about task completion and length.\n2. Top errors: the 3 to 5 that matter most, one per line as  wrong → right (short rule).\n3. Corrected version, kept at my level.\n4. One structure to reuse next time."; }
function speakPrompt(task, text){ return "You are a warm, precise French speaking coach. My level: "+(CUR?levelOf(CUR.week):"A1")+" ("+weekLabel()+"), preparing for TEF Canada (target NCLC 7). This is a transcript of what I said aloud, so ignore punctuation.\n\nTask:\n\""+task+"\"\n\nTranscript:\n\"\"\""+text+"\"\"\"\n\nReply in English: 1. What I covered and what is missing. 2. The 3 most important errors as  wrong → right (short rule). 3. My answer rewritten one step above my level, to practise aloud. 4. One thing to do better next recording."; }
function weekLabel(){ return CUR ? "week "+CUR.week+", day "+CUR.day : "phase 1"; }
function addError(dayId, wrong, right, why){
  var id="e"+Date.now().toString(36)+Math.random().toString(36).slice(2,6), now=Date.now();
  S.errors[id]={dayId:dayId,wrong:wrong,right:right,why:why||"",created:new Date(now).toISOString(),due:new Date(now+2*86400000).toISOString(),done:false,ts:now};
  commitNow(null);
}

/* Log */
function logBlock(d){
  var L=logOf(d.id), lp=pct(d,"listen"), rp=pct(d,"read");
  var h='<p class="muted small">Fill this in at the end of the session. It feeds your Progress page and the check-in for your AI review.</p><div class="form">'+
    field("f-min","Minutes studied",'<input id="f-min" type="number" min="0" max="300" inputmode="numeric" placeholder="'+autoMinutes(d)+' (from ticked blocks)" value="'+(typeof L.minutes==="number"?L.minutes:"")+'">')+
    field("f-lis","Listening %",'<input id="f-lis" type="number" value="'+(lp==null?"":lp)+'" placeholder="from the quiz" readonly>')+
    field("f-rea","Reading %",'<input id="f-rea" type="number" value="'+(rp==null?"":rp)+'" placeholder="from the quiz" readonly>')+
    field("f-spk","Speaking minutes recorded",'<input id="f-spk" type="number" min="0" max="60" inputmode="numeric" value="'+(L.speakingMin==null?"":L.speakingMin)+'">')+
    field("f-wrd","Writing words",'<input id="f-wrd" type="number" min="0" inputmode="numeric" value="'+(L.writingWords==null?"":L.writingWords)+'" placeholder="from the writing box">')+
    field("f-win","One success today",'<input id="f-win" type="text" value="'+esc(L.success||"")+'" placeholder="e.g. I said my introduction without notes">',true)+
    field("f-corr","Key correction",'<input id="f-corr" type="text" value="'+esc(L.correction||"")+'" placeholder="e.g. je suis 30 ans → j\'ai 30 ans">',true)+
    field("f-q","Question for the AI review",'<input id="f-q" type="text" value="'+esc(L.question||"")+'" placeholder="optional">',true)+'</div>'+
    '<div class="sub">Also today (outside the app)</div><div class="row">'+EXTRAS.map(function(x){ var on=!!(L.extra&&L.extra[x[0]]); return '<label class="donebox '+(on?'on':'')+'"><input type="checkbox" data-extra="'+x[0]+'" '+(on?'checked':'')+'> '+esc(x[1])+' · '+x[2]+' min</label>'; }).join("")+'</div>';
  if(d.kind==="assessment"){
    h+='<div class="sub">Weekly review</div><div class="form">'+field("f-main","Main recurring error this week",'<input id="f-main" type="text" value="'+esc(L.mainError||"")+'">',true)+field("f-next","Next week's priority",'<input id="f-next" type="text" value="'+esc(L.nextPriority||"")+'" placeholder="the one skill you\'ll give extra time">',true)+'</div><div id="weekLight" style="margin-top:12px"></div>';
    if(d.checkpoint) h+=checkpointTable(d);
    if(d.tef) h+='<div class="sub">Mini-mock estimate</div><div id="tefEst" class="prose small"></div><div class="row" style="margin-top:8px"><button class="btn" type="button" data-act="save-minimock">Save to my mock log</button><span class="muted small">A rough estimate from today\'s quizzes and self-scores, not an official score.</span></div>';
  }
  h+='<div class="sub">Add to your error log</div><p class="muted small">The mistake, the correct form and why. It comes back for a redo in 48 hours.</p><div class="form">'+field("e-w","I wrote / said",'<input id="e-w" type="text">')+field("e-r","Correct form",'<input id="e-r" type="text">')+field("e-y","Why",'<input id="e-y" type="text">')+'</div>'+
    '<div class="row" style="margin-top:10px"><button class="btn" type="button" data-act="add-err">Add to error log</button></div><hr class="rule">'+
    '<div class="row"><button class="btn primary" type="button" data-act="copy-checkin">'+ICON.copy+'<span>Copy check-in for AI review</span></button><span class="muted small">Paste it into your TEF project chat.</span></div>';
  return h;
}
function field(id, label, input, wide){ return '<div class="'+(wide?"wide":"")+'"><label class="lab" for="'+id+'">'+label+'</label>'+input+'</div>'; }
var A1KPIS=[["Study hours","56"],["Vocabulary mastered","400–500"],["Listening accuracy","60%"],["Reading accuracy","60%"],["Speaking","1–2 minutes"],["Writing","50–80 words"],["Grammar","A1"]];
function checkpointTable(d){
  var rows=(d.checkpoint&&d.checkpoint.kpis)||A1KPIS, lvl=(d.checkpoint&&d.checkpoint.level)||"A1";
  return '<div class="sub">'+esc(lvl)+' checkpoint targets from your plan</div><div class="tbl"><table><thead><tr><th>KPI</th><th>Target</th><th>You</th></tr></thead><tbody>'+rows.map(function(r,i){ return '<tr><td>'+esc(r[0])+'</td><td class="num">'+esc(r[1])+'</td><td class="num" id="kpi-'+i+'">—</td></tr>'; }).join("")+'</tbody></table></div>';
}
function weekStats(w){
  var days=weekDays(w), mins=0, done=0, ls=[], rs=[];
  days.forEach(function(d){ mins+=minutesOf(d); if(isDone(d)) done++; var l=pct(d,"listen"), r=pct(d,"read"); if(l!=null) ls.push(l); if(r!=null) rs.push(r); });
  var avg=function(a){ return a.length?Math.round(a.reduce(function(x,y){ return x+y; },0)/a.length):null; };
  var work=mins/weekTarget(w), light=work>=0.9?"GREEN":(work>=0.7?"YELLOW":"RED"), t=todayIndex(), first=(w-1)*7, last=first+6;
  var state=t<first?"future":(t<=last?"current":"past");
  if(state==="current" && light!=="GREEN") light="PROGRESS"; if(state==="future") light = mins ? "PROGRESS" : "FUTURE";
  return {mins:mins,done:done,l:avg(ls),r:avg(rs),work:work,light:light,target:weekTarget(w)};
}
function lightHtml(s){
  if(s.light==="FUTURE") return '<span class="small muted">Not started</span>';
  if(s.light==="PROGRESS") return '<span class="light"><i style="background:var(--accent)"></i>In progress</span> <span class="small muted">'+Math.round(s.work*100)+'% of '+(s.target/60)+' h so far</span>';
  var c=s.light==="GREEN"?"var(--ok)":(s.light==="YELLOW"?"var(--warn)":"var(--margin)");
  var act=s.light==="GREEN"?"Continue.":(s.light==="YELLOW"?"Add 20–30 minutes of your weak skill on three days.":"Pause new material and repair the weakness.");
  return '<span class="light"><i style="background:'+c+'"></i>'+s.light+'</span> <span class="small muted">'+Math.round(s.work*100)+'% of '+(s.target/60)+' h · '+act+'</span>';
}
function checkin(d){
  var L=logOf(d.id), lp=pct(d,"listen"), rp=pct(d,"read"), ex=L.ex&&L.ex.g?L.ex.g.s+"/"+L.ex.g.t:"—";
  var t="Cahier TEF check-in — Week "+d.week+", Day "+d.day+" ("+enDate(dateOf(d))+"): "+d.title+"\n";
  t+="Minutes: "+minutesOf(d)+" / "+totalMin(d)+" · Blocks done: "+doneCount(d)+"/"+blocksOf(d).length+"\n";
  t+="Listening: "+(lp==null?"—":lp)+"% · Reading: "+(rp==null?"—":rp)+"% · Grammar: "+ex+(L.vocabTest?" · Vocab test: "+L.vocabTest.s+"/"+L.vocabTest.t:"")+"\n";
  t+="Speaking recorded: "+(L.speakingMin==null?"—":L.speakingMin)+" min · Writing: "+(L.writingWords==null?"—":L.writingWords)+" words\n";
  if(L.checkWrite) t+="Offline checker on my writing: "+L.checkWrite.errors+" to fix, "+L.checkWrite.checks+" to check, task "+L.checkWrite.task+"\n";
  if(L.success) t+="Success: "+L.success+"\n"; if(L.correction) t+="Key correction: "+L.correction+"\n";
  if(L.speakScore) t+="Speaking self-score: "+Object.keys(L.speakScore).map(function(k){ return k+" "+L.speakScore[k]; }).join(", ")+"\n";
  if(L.writeScore) t+="Writing self-score: "+Object.keys(L.writeScore).map(function(k){ return k+" "+L.writeScore[k]; }).join(", ")+"\n";
  if(L.mainError) t+="Main error this week: "+L.mainError+"\n"; if(L.nextPriority) t+="Next priority: "+L.nextPriority+"\n";
  if(L.question) t+="Question: "+L.question+"\n"; if(L.notes) t+="My notes: "+L.notes+"\n";
  if(L.writing) t+="\nMy writing ("+(d.write?d.write.prompt:"")+"):\n"+L.writing+"\n";
  return t+"\nPlease correct my writing (top errors first), answer my question, and tell me tomorrow's focus.";
}

/* After render: bind inputs, statuses, scroll spy */
var spy=null;
function afterToday(d){
  refreshDayStatus();
  var wt=$("#writeText"); if(wt){ var upd=function(){ var n=wordCount(wt.value); $("#wc").textContent=n+" word"+(n===1?"":"s"); }; upd();
    wt.addEventListener("input", function(){ upd(); var L=logOf(d.id); L.writing=wt.value; L.writingWords=wordCount(wt.value); var f=$("#f-wrd"); if(f) f.value=L.writingWords; commit(L); }); }
  var st=$("#speakText"); if(st){ var upd2=function(){ var n=wordCount(st.value); $("#wcS").textContent=n?n+" words":""; }; upd2(); st.addEventListener("input", function(){ upd2(); var L=logOf(d.id); L.speakText=st.value; commit(L); }); }
  var nt=$("#notes"); if(nt) nt.addEventListener("input", function(){ var L=logOf(d.id); L.notes=nt.value; commit(L); });
  var map={"f-min":"minutes","f-spk":"speakingMin","f-wrd":"writingWords","f-win":"success","f-corr":"correction","f-q":"question","f-main":"mainError","f-next":"nextPriority"};
  Object.keys(map).forEach(function(id){ var el=$("#"+id); if(!el) return; el.addEventListener("change", function(){ var L=logOf(d.id), v=el.type==="number"?(el.value===""?undefined:Number(el.value)):el.value; if(v===undefined) delete L[map[id]]; else L[map[id]]=v; commit(L); refreshDayStatus(); }); });
  $$("#view .text-fr .sent").forEach(function(s){ s.addEventListener("keydown", function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); speak(SAY[+s.dataset.say]); } }); });
  $$("#view input[data-exkey]").forEach(function(inp){ inp.addEventListener("keydown", function(e){ if(e.key==="Enter"){ e.preventDefault(); var p=inp.dataset.exkey.split(":"); checkEx(p[0],+p[1]); } }); });
  if(spy) spy.disconnect();
  var focus=$("#sheets").classList.contains("focus");
  if(!focus && "IntersectionObserver" in window){
    spy=new IntersectionObserver(function(ents){ ents.forEach(function(en){ if(en.isIntersecting){ CURBLOCK=en.target.dataset.sheet; markTabs(); } }); },{rootMargin:"-40% 0px -55% 0px"});
    $$("#sheets .sheet").forEach(function(s){ spy.observe(s); });
  }
  markTabs(); updateClock();
  if(!focus && CURBLOCK && CURBLOCK!==blocksOf(d)[0][0]){ var target=$("#s-"+CURBLOCK); if(target) setTimeout(function(){ target.scrollIntoView({block:"start"}); },0); }
}
function markTabs(){ $$("[data-block-tab]").forEach(function(t){ var cur=t.dataset.blockTab===CURBLOCK; t.setAttribute("aria-current", cur); if(cur && t.scrollIntoView && isPhone()) t.scrollIntoView({block:"nearest",inline:"center"}); });
  $$("#sheets .sheet").forEach(function(s){ s.classList.toggle("cur", s.dataset.sheet===CURBLOCK); }); var cl=$("#clockL"); if(cl && !TM.run && !TM.left) cl.textContent="Ready: "+blockName(CUR); var ct=$("#clockT"); if(ct && !TM.run && !TM.left) ct.textContent=fmt(blockMin(CUR)*60); }
function showBlock(key){
  CURBLOCK=key; var focus=$("#sheets").classList.contains("focus"); markTabs();
  var s=$("#s-"+key); if(!s) return;
  if(focus){ window.scrollTo({top:Math.max(0,$(".blocktabs").offsetTop-4),behavior:"auto"}); }
  else s.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
}
function refreshDayStatus(){
  var d=CUR; if(!d) return; var n=doneCount(d), t=blocksOf(d).length, chip=$("#statusChip");
  if(chip){ chip.textContent=n+"/"+t+" blocks · "+minutesOf(d)+" min"; chip.className="chip num "+(n===t?"ok":(n?"warn":"")); }
  var L=S.log[d.id]||{blocks:{}};
  $$("#view [data-block]").forEach(function(cb){ var on=!!(L.blocks&&L.blocks[cb.dataset.block]); cb.checked=on; cb.parentElement.classList.toggle("on",on); });
  $$("[data-block-tab]").forEach(function(t){ t.classList.toggle("done", !!(L.blocks&&L.blocks[t.dataset.blockTab])); });
  var fm=$("#f-min"); if(fm) fm.placeholder=autoMinutes(d)+" (from ticked blocks)";
  var fl=$("#f-lis"), fr=$("#f-rea"), lp=pct(d,"listen"), rp=pct(d,"read"); if(fl) fl.value=lp==null?"":lp; if(fr) fr.value=rp==null?"":rp;
  var wl=$("#weekLight"); if(wl) wl.innerHTML='<div class="sub" style="margin-top:0">This week</div>'+lightHtml(weekStats(d.week));
  if(d.checkpoint){ var cr=cpRange(d), rd=DAYS.filter(function(x){ return x.week<=cr[1]; }), pr=DAYS.filter(function(x){ return x.week>=cr[0] && x.week<=cr[1]; });
    var tot=rd.reduce(function(s,x){ return s+minutesOf(x); },0), vocabDone=rd.filter(isDone).reduce(function(s,x){ return s+(x.nv||(x.vocab||[]).length); },0);
    var ls=pr.map(function(x){ return pct(x,"listen"); }).filter(function(x){ return x!=null; }), rs=pr.map(function(x){ return pct(x,"read"); }).filter(function(x){ return x!=null; });
    var avg=function(a){ return a.length?Math.round(a.reduce(function(p,q){ return p+q; },0)/a.length)+"%":"—"; };
    var vals={hours:(tot/60).toFixed(1)+" h",vocab:vocabDone+" studied"+(L.vocabTest?" · "+Math.round(100*L.vocabTest.s/L.vocabTest.t)+"% on test":""),listen:avg(ls),read:avg(rs),speak:L.speakingMin!=null?L.speakingMin+" min":"—",write:L.writingWords!=null?L.writingWords+" words":"—",grammar:L.ex&&L.ex.g?L.ex.g.s+"/"+L.ex.g.t+" on test":"—",writescore:(function(){ var v=L.writeScore?Object.keys(L.writeScore).map(function(k){ return L.writeScore[k]; }):[]; return v.length?(v.reduce(function(x,y){ return x+y; },0)/v.length).toFixed(1)+" / 5":"—"; })(),speakscore:(function(){ var v=L.speakScore?Object.keys(L.speakScore).map(function(k){ return L.speakScore[k]; }):[]; return v.length?(v.reduce(function(x,y){ return x+y; },0)/v.length).toFixed(1)+" / 5":"—"; })(),tefreal:(function(){ var t=mockList().filter(function(x){ return x[1].source==="tef"; })[0]; if(!t) return "Not logged yet (TEF page, source: Real TEF)"; var n=t[1].n||{}; return "L "+(n.l==null?"—":n.l)+" · R "+(n.r==null?"—":n.r)+" · W "+(n.w==null?"—":n.w)+" · S "+(n.s==null?"—":n.s)+" ("+t[1].date+")"; })(),gate:(function(){ var g=tefGate(); if(!g.count) return "No full mocks logged on the TEF page yet"; return g.last.map(function(x){ var m=mockMin(x[1]); return "NCLC "+(m==null?"—":m); }).join(" · ")+(g.ok?" · ready to book":" · not yet"); })(),tefest:(function(){ var e=miniMockEstimate(d); return "L "+e.l+" · R "+e.r+" · W "+e.w+" · S "+e.s; })()};
    var keys=(d.checkpoint&&d.checkpoint.keys)||["hours","vocab","listen","read","speak","write","grammar"];
    keys.forEach(function(k,i){ var el=$("#kpi-"+i); if(el) el.textContent=vals[k]||"—"; }); }
  var te=$("#tefEst"); if(te){ var e=miniMockEstimate(d); te.innerHTML='Listening ≈ NCLC '+e.l+' · Reading ≈ NCLC '+e.r+' · Writing ≈ NCLC '+e.w+' · Speaking ≈ NCLC '+e.s; }
  var rail=$("#rail"); if(rail){ var cur=rail.querySelector('[data-open="'+d.id+'"]'); if(cur){ cur.classList.toggle("done", n===t); cur.classList.toggle("part", n>0&&n<t); } }
}

/* ---------------- NCLC and mocks ---------------- */
var NCLC_TABLE={r:[[121,4],[151,5],[181,6],[207,7],[233,8],[248,9],[263,10],[278,11]],l:[[145,4],[181,5],[217,6],[249,7],[280,8],[298,9],[316,10],[334,11]],w:[[181,4],[226,5],[271,6],[310,7],[349,8],[371,9],[393,10],[416,11]],s:[[181,4],[226,5],[271,6],[310,7],[349,8],[371,9],[393,10],[416,11]]};
function toNclc(skill, v){ v=Number(v); if(!isFinite(v) || v<=0) return null; if(v<=12) return Math.round(v); var n=3; NCLC_TABLE[skill].forEach(function(p){ if(v>=p[0]) n=p[1]; }); return n; }
function pctToNclc(p){ if(p==null) return "—"; return p>=90?"9+":(p>=80?"8":(p>=70?"7":(p>=60?"6":(p>=50?"5":"4 or below")))); }
function scoreToNclc(sc){ if(!sc) return "—"; var v=Object.keys(sc).map(function(k){ return sc[k]; }); if(!v.length) return "—"; var a=v.reduce(function(x,y){ return x+y; },0)/v.length; return a>=4.6?"9+":(a>=4.1?"8":(a>=3.6?"7":(a>=3.1?"6":(a>=2.5?"5":"4 or below")))); }
function miniMockEstimate(d){ var L=logOf(d.id); return {l:pctToNclc(pct(d,"listen")), r:pctToNclc(pct(d,"read")), w:scoreToNclc(L.writeScore), s:scoreToNclc(L.speakScore)}; }
function mockList(){ return Object.keys(S.mocks||{}).map(function(k){ return [k,S.mocks[k]]; }).filter(function(x){ return !x[1].deleted; }).sort(function(a,b){ return String(b[1].date).localeCompare(String(a[1].date)) || b[1].ts-a[1].ts; }); }
function mockMin(m){ var n=m.n||{}; var v=["r","l","w","s"].map(function(k){ return n[k]; }); return v.some(function(x){ return x==null; }) ? null : Math.min.apply(null,v); }
function tefGate(){ var full=mockList().filter(function(x){ return x[1].source!=="app"; }); var last2=full.slice(0,2); var ok=last2.length===2 && last2.every(function(x){ var m=mockMin(x[1]); return m!=null && m>=8; }); return {ok:ok, count:full.length, last:last2}; }

/* ---------------- Plan ---------------- */
var PLANPHASE=null;
function renderPlan(){
  var t=todayIndex(), st=startDate(), cur=phaseOf(CUR?CUR.week:Math.max(1,Math.floor(Math.max(0,t)/7)+1)), ph=PLANPHASE ? PHASES.find(function(p){ return p.n===PLANPHASE; }) : cur;
  var pStart=Core.addDays(st,(ph.weeks[0]-1)*7), pEnd=Core.addDays(st,ph.weeks[1]*7-1);
  var h='<div class="page"><div class="pagehead"><h1>Plan</h1><p>Three hours a day, 9 pm to midnight: two hours of lessons here, then Anki, Duolingo and listening. Every eighth week is a lighter review week. Weekdays are lessons, Saturday is production day, Sunday is the weekly test.</p></div>'+
    '<div class="row" style="margin-bottom:16px" role="tablist">'+PHASES.map(function(p){ return '<button class="btn small'+(p.n===ph.n?' primary':'')+'" type="button" data-act="plan-phase" data-n="'+p.n+'">'+p.n+' · '+esc(p.name)+'</button>'; }).join("")+'</div>'+
    '<div class="panel" style="margin-bottom:18px"><h2>'+esc(ph.name)+'</h2><p class="prose small">Weeks '+ph.weeks[0]+'–'+ph.weeks[1]+': '+esc(enDate(pStart))+' to '+esc(enDate(pEnd))+'. '+esc(ph.goal||"")+'</p></div><div class="weekgrid">';
  for(var w=ph.weeks[0]; w<=ph.weeks[1]; w++){ (function(w){
    var s=weekStats(w), sun=DAYS.find(function(d){ return d.week===w && d.day===7; });
    h+='<div class="panel"><div class="row" style="justify-content:space-between;margin-bottom:12px"><h2 style="margin:0">Week '+w+(sun&&sun.checkpoint?' · '+esc(sun.checkpoint.level||"A1")+' checkpoint':(isLight(w)?' · lighter review week':''))+'</h2><span class="small">'+(s.mins/60).toFixed(1)+' / '+(s.target/60)+' h · '+lightHtml(s)+'</span></div><div class="days7">';
    weekDays(w).forEach(function(d){ var n=doneCount(d), tot=blocksOf(d).length, cls=n===tot?"done":(n?"part":""), isT=idx(d)===t;
      h+='<button class="dcell '+cls+(isT?' today':'')+'" type="button" data-open="'+d.id+'"><span class="dd">'+esc(enDate(dateOf(d)))+(isT?' · today':'')+'</span><span class="dt">'+esc(d.title)+'</span><span class="ds muted">'+(n===tot?"Done":(n?n+"/"+tot+" blocks":kindLabel(d)))+'</span></button>'; });
    h+='</div></div>'; })(w); }
  return h+'</div></div>';
}

/* ---------------- Progress ---------------- */
function renderProgress(){
  var t=todayIndex(), upto=DAYS.filter(function(d){ return idx(d)<=Math.max(t,0); });
  var totalMins=DAYS.reduce(function(s,d){ return s+minutesOf(d); },0), doneDays=DAYS.filter(isDone).length;
  var cw=Math.max(1,Math.min(60,Math.floor(Math.max(0,t)/7)+1)), ph=phaseOf(cw), planMins=0; for(var w0=1; w0<=cw; w0++) planMins+=weekTarget(w0);
  var pd=DAYS.filter(function(d){ return d.week>=ph.weeks[0] && d.week<=cw; });
  var ls=pd.map(function(d){ return pct(d,"listen"); }).filter(function(x){ return x!=null; }), rs=pd.map(function(d){ return pct(d,"read"); }).filter(function(x){ return x!=null; });
  var avg=function(a){ return a.length?Math.round(a.reduce(function(x,y){ return x+y; },0)/a.length):null; };
  var vocab=DAYS.filter(isDone).reduce(function(s,d){ return s+(d.nv||(d.vocab||[]).length); },0), streak=0;
  for(var i=Math.min(t,DAYS.length-1); i>=0; i--){ if(minutesOf(DAYS[i])>0) streak++; else if(i===t) continue; else break; }
  var tile=function(k,v,s,p){ return '<div class="tile"><div class="k">'+k+'</div><div class="v">'+v+'</div><div class="s">'+s+'</div>'+(p!=null?'<div class="meter"><i style="width:'+Math.max(0,Math.min(100,p))+'%"></i></div>':'')+'</div>'; };
  var dayT=isLight(cw)?120:180;
  var bars=weekDays(cw).map(function(d){ var m=minutesOf(d); return '<div class="b"><span>'+esc(dateOf(d).toLocaleDateString("en-GB",{weekday:"short"}))+'</span><div class="track" title="'+m+' min"><i style="width:'+Math.min(100,m/(dayT*1.25)*100)+'%"></i><u style="left:80%"></u></div><span class="num">'+m+'′</span></div>'; }).join("");
  var now=Date.now(), errs=Object.keys(S.errors).map(function(k){ return [k,S.errors[k]]; }).filter(function(x){ return !x[1].deleted; }).sort(function(a,b){ return (a[1].done-b[1].done)||String(a[1].due).localeCompare(String(b[1].due)); });
  var errHtml=errs.length?errs.slice(0,40).map(function(x){ var id=x[0], e=x[1], due=!e.done&&Date.parse(e.due)<=now; return '<div class="err '+(due?'due':'')+'"><div><span class="w">'+esc(e.wrong)+'</span> → <span class="r">'+esc(e.right)+'</span>'+(e.why?'<div class="why">'+esc(e.why)+'</div>':'')+'<div class="why">'+(e.done?"Repaired":(due?"Redo now: use it in a new sentence without looking":"Redo from "+new Date(e.due).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"})))+'</div></div><button class="btn small" type="button" data-act="err-done" data-id="'+id+'">'+(e.done?"Undo":"Repaired")+'</button></div>'; }).join(""):'<p class="muted">No errors logged yet. Add mistakes from the checker or the Review & log block; each comes back for a redo after 48 hours.</p>';
  var weeks=[]; for(var x=ph.weeks[0]; x<=ph.weeks[1]; x++) weeks.push(x);
  var wrows=weeks.map(function(x){ var s=weekStats(x), sun=S.log["w"+x+"d7"]||{}; return '<tr><td>Week '+x+'</td><td class="num">'+(s.mins/60).toFixed(1)+' / '+(s.target/60)+' h</td><td class="num">'+(s.l==null?"—":s.l+"%")+'</td><td class="num">'+(s.r==null?"—":s.r+"%")+'</td><td>'+lightHtml(s)+'</td><td class="small">'+esc(sun.nextPriority||"")+'</td></tr>'; }).join("");
  var gate=tefGate();
  var gates=DAYS.filter(function(d){ return d.checkpoint; }).map(function(d){ var L=S.log[d.id]||{}, done=isDone(d); return '<tr><td>'+esc((d.checkpoint.level||"A1")+" checkpoint")+'</td><td>'+esc(enDate(dateOf(d)))+'</td><td>'+(done?"Done"+(L.ex&&L.ex.g?" · grammar "+L.ex.g.s+"/"+L.ex.g.t:""):(idx(d)<t?"Not finished":"Coming"))+'</td></tr>'; }).join("")+
    '<tr><td>TEF booking gate</td><td>'+esc(enDate(Core.addDays(startDate(),32*7+6)))+'</td><td>'+(gate.ok?"Passed: two full mocks in a row at NCLC 8+":(gate.count?gate.count+" full mock"+(gate.count===1?"":"s")+" logged":"No full mocks logged yet"))+'</td></tr>';
  return '<div class="page"><div class="pagehead"><h1>Progress</h1><p>Week '+cw+' of 60 · phase '+ph.n+', '+esc(ph.name)+'. The plan is about 21 hours a week (14 in a lighter week), so '+Math.round(planMins/60)+' hours by the end of this week.</p></div><div class="stack">'+
    '<div class="tiles">'+tile("Hours logged",(totalMins/60).toFixed(1),"plan: "+Math.round(planMins/60)+" h by end of week "+cw,totalMins/planMins*100)+tile("Days completed",doneDays,"of "+upto.length+" so far",doneDays/Math.max(1,upto.length)*100)+tile("Words studied",vocab,"in finished days",null)+
    tile("Listening",avg(ls)!=null?avg(ls)+"%":"—","average this phase",avg(ls))+tile("Reading",avg(rs)!=null?avg(rs)+"%":"—","average this phase",avg(rs))+tile("Streak",streak,"days in a row",null)+'</div>'+
    '<div class="two"><div class="panel"><h2>Week '+cw+' minutes</h2><p class="muted small">The line marks your '+dayT+'-minute day. Tick Anki, Duolingo and listening in the log block so they count.</p><div class="bars">'+bars+'</div></div><div class="panel"><h2>Error log</h2><div class="errlist">'+errHtml+'</div></div></div>'+
    '<div class="panel"><h2>Checkpoints</h2><div class="tbl"><table><thead><tr><th>Gate</th><th>Date</th><th>Status</th></tr></thead><tbody>'+gates+'</tbody></table></div></div>'+
    '<div class="panel"><h2>Weekly traffic light · phase '+ph.n+'</h2><p class="muted small">GREEN ≥ 90% of the week\'s hours: continue. YELLOW 70–89%: add 20–30 minutes of your weak skill on three days. RED under 70%, or the same target missed two weeks running: pause and repair.</p><div class="tbl"><table><thead><tr><th>Week</th><th>Hours</th><th>Listening</th><th>Reading</th><th>Status</th><th>Next priority</th></tr></thead><tbody>'+wrows+'</tbody></table></div></div></div></div>';
}

/* ---------------- TEF ---------------- */
function renderTef(){
  var st=startDate(), ready=Core.addDays(st,33*7-1), w1=Core.addDays(st,33*7), w2=Core.addDays(st,40*7-1), gate=tefGate();
  var comp=[["Compréhension écrite","Reading","40 questions","60 min",60],["Compréhension orale","Listening","40 questions","40 min",40],["Expression écrite A","Writing: continue a news article","80+ words","25 min",25],["Expression écrite B","Writing: argue your point of view","200+ words","35 min",35],["Expression orale A","Speaking: obtain information","role play","5 min",5],["Expression orale B","Speaking: argue to convince","role play","10 min",10]];
  var mocks=mockList(), srcName={prep:"PrepMyFuture",official:"Official sample",app:"App mini-mock",tef:"Real TEF",other:"Other"};
  var rows=mocks.length?mocks.map(function(x){ var m=x[1], n=m.n||{}; var c=function(k){ var v=n[k]; return '<td class="num"'+(v!=null&&v<7?' style="color:var(--margin)"':'')+'>'+(v==null?"—":v)+'</td>'; }; return '<tr><td>'+esc(m.date)+'</td><td>'+esc(srcName[m.source]||m.source)+'</td>'+c("r")+c("l")+c("w")+c("s")+'<td><button class="btn ghost small" type="button" data-act="mock-del" data-id="'+x[0]+'">Remove</button></td></tr>'; }).join(""):'<tr><td colspan="7" class="muted">No mocks logged yet.</td></tr>';
  var today=Core.ymd(Core.today());
  return '<div class="page"><div class="pagehead"><h1>TEF Canada: NCLC 7 in all four skills</h1><p>Plan: TEF-ready around '+esc(longDate(ready))+', sitting between '+esc(enDate(w1))+' and '+esc(enDate(w2))+'. Book only after two full mocks in a row at NCLC 8 or better in every skill.</p></div><div class="stack">'+
    '<div class="panel" id="mocks"><h2>Mock log</h2><p class="prose small"><b>'+(gate.ok?"Ready to book: your last two full mocks are NCLC 8+ in every skill.":"Not ready to book yet.")+'</b> Full mocks come from PrepMyFuture or the official samples; the app\'s Sunday mini-mocks are logged too but do not count for the gate. Enter NCLC levels (1–12) or the Équivalence ancien scores; scores are converted for you.</p>'+
    '<div class="form" style="margin-top:10px">'+field("m-date","Date",'<input id="m-date" type="date" value="'+today+'">')+field("m-src","Source",'<select id="m-src"><option value="prep">PrepMyFuture</option><option value="official">Official sample</option><option value="tef">Real TEF</option><option value="other">Other</option></select>')+
    field("m-r","Reading",'<input id="m-r" type="number" min="0" max="360" inputmode="numeric" placeholder="NCLC or score">')+field("m-l","Listening",'<input id="m-l" type="number" min="0" max="360" inputmode="numeric" placeholder="NCLC or score">')+field("m-w","Writing",'<input id="m-w" type="number" min="0" max="450" inputmode="numeric" placeholder="NCLC or score">')+field("m-s","Speaking",'<input id="m-s" type="number" min="0" max="450" inputmode="numeric" placeholder="NCLC or score">')+'</div>'+
    '<div class="row" style="margin-top:10px"><button class="btn primary" type="button" data-act="mock-save">Add to mock log</button></div>'+
    '<div class="tbl" style="margin-top:14px"><table><thead><tr><th>Date</th><th>Source</th><th>Reading</th><th>Listening</th><th>Writing</th><th>Speaking</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div><p class="small muted">Levels shown are NCLC. Any skill below 7 is marked.</p></div>'+
    '<div class="panel"><h2>The test (2 h 55 of exam time)</h2><p class="muted small">Tap a timer to practise under real conditions.</p><div class="tefgrid">'+comp.map(function(c){ return '<div class="tefcard"><h3>'+esc(c[0])+'</h3><div>'+esc(c[1])+'</div><div class="small muted">'+esc(c[2])+' · '+esc(c[3])+'</div><div><button class="btn small" type="button" data-act="timer" data-min="'+c[4]+'" data-label="'+esc(c[0])+'">'+ICON.clock+'<span>Start '+c[3]+'</span></button></div></div>'; }).join("")+'</div></div>'+
    '<div class="two"><div class="panel"><h2>Scores by level</h2><div class="tbl"><table><thead><tr><th>Skill</th><th>NCLC 7</th><th>NCLC 8</th><th>NCLC 9</th></tr></thead><tbody><tr><td>Reading</td><td class="num">207–232</td><td class="num">233–247</td><td class="num">248–262</td></tr><tr><td>Listening</td><td class="num">249–279</td><td class="num">280–297</td><td class="num">298–315</td></tr><tr><td>Writing</td><td class="num">310–348</td><td class="num">349–370</td><td class="num">371–392</td></tr><tr><td>Speaking</td><td class="num">310–348</td><td class="num">349–370</td><td class="num">371–392</td></tr></tbody></table></div><p class="small muted">Équivalence ancien score, the scale Express Entry uses. Results are valid for two years.</p></div>'+
    '<div class="panel"><h2>Why NCLC 7 is worth it</h2><ul class="tips"><li>Up to 62 CRS points: 12 for French as a second official language, plus 50 when your English is CLB 5 or higher (25 if it is CLB 4 or lower).</li><li>NCLC 9 adds up to 12 more.</li><li>Eligibility for French-language category draws. One skill at NCLC 6 makes you ineligible, so train your weakest skill hardest.</li></ul><p class="small muted">Checked December 2026. Confirm on the official pages before booking.</p></div></div>'+
    '<div class="panel"><h2>Official links (online)</h2><ul class="linklist"><li><a href="https://www.lefrancaisdesaffaires.fr/wp-content/uploads/2024/10/tef-exemples-epreuve-eo.pdf" target="_blank" rel="noopener">TEF speaking examples (PDF, CCI Paris Île-de-France)</a><span class="ld">Official sample tasks for Expression orale.</span></li><li><a href="https://www.afnigeria.org/lagos/exams/tef-canada-tefaq" target="_blank" rel="noopener">E-TEF Canada at Alliance Française de Lagos</a><span class="ld">Registration, fees, recommended level.</span></li><li><a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html" target="_blank" rel="noopener">IRCC: CRS criteria</a><span class="ld">Points for French.</span></li></ul></div></div></div>';
}

/* ---------------- AI review ---------------- */
function renderAI(){
  var d=CUR||defaultDay();
  var prompts=[["Conversation partner","Act as my French conversation partner. My level is "+levelOf(d.week)+" (week "+d.week+"). Speak French at my level, ask one question at a time about [TOPIC], and correct my important mistakes after each answer."],
    ["Grammar drill","Teach me [GRAMMAR TOPIC] at "+levelOf(d.week)+" level: a short explanation, 5 examples with English, then 10 exercises. Wait for my answers before correcting."],
    ["Vocabulary quiz","Quiz me on these French words with active recall, English → French, one at a time. Don't show the answer until I reply: [PASTE WORDS]"],
    ["TEF speaking","Act as a TEF Canada oral examiner. Give me a realistic Expression orale Task A (obtain information) scenario at my level. Play the other person, don't help me, then score task completion, fluency, vocabulary, grammar and coherence and give three improvements."],
    ["Weekly review","Review my week "+d.week+" in Cahier TEF: read my progress file in dtigye/cahier-tef-data, compare with last week, name the single highest-priority problem and give me next week's corrective exercises."]];
  return '<div class="page"><div class="pagehead"><h1>AI review</h1><p>The app works on its own, with no AI account. When you want deeper feedback, copy what you need and paste it into your TEF project chat for an AI review.</p></div><div class="stack">'+
    '<div class="panel"><h2>Today\'s check-in</h2><p class="muted small">Week '+d.week+', day '+d.day+': '+esc(d.title)+'</p><pre class="prompt pb" style="white-space:pre-wrap;max-height:260px;overflow:auto;margin:0 0 10px">'+esc(checkin(d))+'</pre><button class="btn primary" type="button" data-act="copy-checkin">'+ICON.copy+'<span>Copy check-in</span></button></div>'+
    '<div class="panel"><h2>Weekly review without pasting</h2><p class="prose small">Once sync is on, your progress lives in your private <b>cahier-tef-data</b> repository. In the TEF project chat, say <b>"Review my week"</b> and the AI reviewer can read it there.</p></div>'+
    '<div class="panel"><h2>Prompts</h2><div class="stack">'+prompts.map(function(p,i){ return '<div class="prompt"><div class="pt">'+esc(p[0])+'</div><div class="pb">'+esc(p[1])+'</div><button class="btn ghost small" type="button" data-act="copy-prompt">'+ICON.copy+'<span>Copy</span></button></div>'; }).join("")+'</div></div></div></div>';
}

/* ---------------- Settings ---------------- */
var installEvt=null;
function renderSettings(){
  var standalone=window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  return '<div class="page"><div class="pagehead"><h1>Settings</h1><p>Sync, backup, audio and course dates. Everything here works offline except syncing.</p></div><div class="stack">'+
  '<div class="panel" id="sync"><h2>Sync between laptop and phone</h2><p class="muted small" id="syncStatus"></p>'+
    '<div class="form" style="margin-top:12px">'+field("s-owner","GitHub account",'<input id="s-owner" type="text" value="'+esc(DEV.owner)+'" autocomplete="off" spellcheck="false">')+field("s-repo","Private repository",'<input id="s-repo" type="text" value="'+esc(DEV.repo)+'" autocomplete="off" spellcheck="false">')+field("s-token","Access key (token)",'<input id="s-token" type="password" value="'+esc(DEV.token)+'" placeholder="github_pat_…" autocomplete="off" spellcheck="false">',true)+'</div>'+
    '<div class="row" style="margin-top:12px"><button class="btn primary" type="button" data-act="sync-save">Save and sync</button><button class="btn" type="button" data-act="sync-now">Sync now</button>'+(DEV.token?'<button class="btn ghost" type="button" data-act="sync-off">Stop syncing on this device</button>':'')+'</div>'+
    '<details style="margin-top:14px"'+(DEV.token?'':' open')+'><summary>How to create the access key (once, about 3 minutes)</summary><ol class="steps" style="margin-top:10px">'+
    '<li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a> and sign in.</li>'+
    '<li><b>Token name:</b> Cahier TEF. <b>Expiration:</b> Custom, about one year.</li>'+
    '<li><b>Repository access:</b> Only select repositories → choose <b>cahier-tef-data</b>.</li>'+
    '<li><b>Permissions → Repository permissions → Contents:</b> Read and write. Leave everything else as it is.</li>'+
    '<li>Click <b>Generate token</b>, copy it, paste it above and press <b>Save and sync</b>.</li>'+
    '<li>On your phone, open the app and paste the same key here. (Send it to yourself in a private note; never post it publicly.)</li></ol>'+
    '<p class="small muted">The key can only read and write that one private repository. It stays on this device. If it\'s ever exposed, delete it on GitHub and make a new one.</p></details></div>'+
  '<div class="panel"><h2>Install the app</h2>'+(standalone?'<p>You\'re using the installed app.</p>':'<p class="prose small">Installed, it opens in its own window and works with no internet.</p><ul class="tips"><li><b>Laptop (Chrome or Edge):</b> click the install icon at the right of the address bar, or menu ⋮ → <b>Install Cahier TEF</b>.</li><li><b>Android (Chrome):</b> menu ⋮ → <b>Add to Home screen</b> or <b>Install app</b>.</li></ul><div class="row" style="margin-top:8px"><button class="btn primary" type="button" data-act="install" '+(installEvt?'':'hidden')+' id="installBtn2">Install now</button></div>')+'</div>'+
  '<div class="panel"><h2>Backup</h2><p class="prose small">A backup file holds all your progress. Keep one now and then, or use it to move progress without sync.</p><div class="row"><button class="btn" type="button" data-act="export">Download backup</button><label class="btn" for="importFile">Restore from a backup…</label><input id="importFile" type="file" accept=".json,application/json" hidden></div></div>'+
  '<div class="panel" id="audio"><h2>Audio</h2><p class="small muted" id="voiceNote"></p><div class="form" style="margin-top:10px">'+field("voiceSel","French voice",'<select id="voiceSel"></select>')+field("rateSel","Speed",'<select id="rateSel">'+[0.7,0.8,0.9,1].map(function(r){ return '<option value="'+r+'"'+(DEV.rate===r?" selected":"")+'>'+(r===1?"Normal":r+"×")+'</option>'; }).join("")+'</select>')+'</div>'+
    '<div class="row" style="margin-top:10px"><button class="btn" type="button" data-act="test-voice">'+ICON.say+'<span>Test the voice</span></button></div>'+
    '<details style="margin-top:12px"><summary>Get a French voice that works offline</summary><ul class="tips" style="margin-top:8px"><li><b>Windows:</b> Settings → Time &amp; language → Speech → Add voices → Français (France). Restart the browser.</li><li><b>Android:</b> Settings → search "Text-to-speech" → Preferred engine: Speech Services by Google → settings ⚙ → Install voice data → Français → download. Then restart Chrome.</li></ul></details></div>'+
  '<div class="panel"><h2>Writing checker</h2><div class="form">'+field("genderSel","I write about myself as",'<select id="genderSel"><option value="">Don\'t check je suis + adjective</option><option value="m"'+(S.settings.gender==="m"?" selected":"")+'>a man (je suis content)</option><option value="f"'+(S.settings.gender==="f"?" selected":"")+'>a woman (je suis contente)</option></select>')+field("themeSel","Appearance",'<select id="themeSel"><option value="">Match the device</option><option value="light"'+(DEV.theme==="light"?" selected":"")+'>Light</option><option value="dark"'+(DEV.theme==="dark"?" selected":"")+'>Dark</option></select>')+'</div></div>'+
  '<div class="panel"><h2>Course dates</h2><div class="form">'+field("startSel","Day 1 is on",'<input id="startSel" type="date" value="'+esc(S.settings.startDate)+'">')+'</div><p class="small muted">Changing this moves every lesson date. Your progress stays.</p>'+
    '<div class="row" style="margin-top:10px"><button class="btn danger" type="button" data-act="restart">Start over from Day 1…</button></div></div>'+
  '<div class="panel"><h2>About</h2><dl class="kv"><dt>Version</dt><dd>'+VERSION+'</dd><dt>Offline</dt><dd id="swState">Checking…</dd><dt>Saved on this device</dt><dd>'+Object.keys(S.log).length+' days, '+Object.keys(S.errors).length+' errors</dd></dl><div class="row" style="margin-top:10px"><button class="btn small" type="button" data-act="update">Check for updates</button></div></div>'+
  '</div></div>';
}
function renderVoices(){
  var el=$("#voiceNote"), sel=$("#voiceSel"); var local=VOICES.filter(function(v){ return v.localService; }).length;
  if(el) el.textContent = VOICES.length ? VOICES.length+" French voice"+(VOICES.length===1?"":"s")+" found; "+local+" work"+(local===1?"s":"")+" offline. Dialogues use two voices when available." : "No French voice found yet. See below to add one.";
  if(sel) sel.innerHTML = VOICES.length ? VOICES.map(function(v){ return '<option value="'+esc(v.name)+'"'+(v.name===DEV.voice?" selected":"")+'>'+esc(v.name)+" ("+esc(v.lang)+")"+(v.localService?" · offline":" · online only")+'</option>'; }).join("") : "<option>Default</option>";
}
function afterSettings(){
  renderVoices(); updatePill();
  var sw=$("#swState"); if(sw){ sw.textContent = navigator.serviceWorker && navigator.serviceWorker.controller ? "Ready: this app works without internet" : ("serviceWorker" in navigator ? "Getting ready… reopen the app once while online" : "Not supported in this browser"); }
  var f=$("#importFile"); if(f) f.addEventListener("change", function(){ var file=f.files[0]; if(!file) return; var r=new FileReader(); r.onload=function(){ importText(String(r.result)); f.value=""; }; r.readAsText(file); });
  if(location.hash==="#sync"||DEV.openSync){ DEV.openSync=false; }
}
function importText(text){
  try{ var inc=Core.parseImport(text); var m=Core.merge(S, inc); S=m.state; Core.saveState(S); markDirty(); toast(m.localChanged?"Backup restored and merged with your progress.":"Nothing new in that backup."); render(); }
  catch(e){ toast(e.message); }
}

/* ---------------- timer ---------------- */
var TM={end:0,left:0,run:false,h:null,label:"",total:0};
function fmt(sec){ var m=Math.floor(sec/60), s=sec%60; return (m<10?"0":"")+m+":"+(s<10?"0":"")+s; }
function startTimer(min, label){ TM.total=min*60; TM.left=TM.total; TM.label=label; TM.run=true; TM.end=Date.now()+TM.left*1000; clearInterval(TM.h); TM.h=setInterval(tick,500); tick(); renderMiniTimer(); }
function toggleTimer(){ if(TM.left<=0 && !TM.run){ startTimer(blockMin(CUR), blockName(CUR)); return; } if(TM.run){ TM.run=false; } else { TM.run=true; TM.end=Date.now()+TM.left*1000; clearInterval(TM.h); TM.h=setInterval(tick,500); } updateClock(); renderMiniTimer(); }
function resetTimer(){ TM.run=false; TM.left=0; TM.label=""; clearInterval(TM.h); updateClock(); renderMiniTimer(); }
function tick(){ if(TM.run){ TM.left=Math.max(0,Math.round((TM.end-Date.now())/1000)); if(TM.left<=0){ TM.run=false; clearInterval(TM.h); beep(); toast(TM.label+": time's up."); } } updateClock(); updateMini(); }
function updateClock(){
  var t=$("#clockT"), l=$("#clockL"), a=$("#clockArc"), b=$("#clockBtn"), c=$("#clock"); if(!t) return;
  if(TM.label){ t.textContent=fmt(TM.left); l.textContent=TM.label+(TM.run?"":(TM.left?" · paused":" · done")); }
  var frac=TM.total?TM.left/TM.total:0; a.setAttribute("stroke-dashoffset", String(263.9*(1-frac)));
  b.textContent=TM.run?"Pause":(TM.left?"Resume":"Start"); c.classList.toggle("end", !!TM.label && TM.left===0);
}
function renderMiniTimer(){
  var m=$("#mini"); if(!TM.label){ if(m) m.remove(); return; }
  if(!m){ m=document.createElement("div"); m.id="mini"; m.className="minitimer"; m.innerHTML='<div><span class="tl" id="miniL"></span><span class="t" id="miniT"></span></div><button type="button" data-act="timer-toggle" id="miniB"></button><button type="button" data-act="timer-reset" aria-label="Close timer">✕</button>'; document.body.appendChild(m); }
  updateMini();
}
function updateMini(){ var m=$("#mini"); if(!m) return; $("#miniL").textContent=TM.label; $("#miniT").textContent=fmt(TM.left); $("#miniB").textContent=TM.run?"Pause":(TM.left?"Resume":"Again"); m.classList.toggle("end", TM.left===0); }
function beep(){ try{ var C=new (window.AudioContext||window.webkitAudioContext)(); [0,0.25,0.5].forEach(function(t){ var o=C.createOscillator(), g=C.createGain(); o.frequency.value=880; o.connect(g); g.connect(C.destination); g.gain.setValueAtTime(0.0001,C.currentTime+t); g.gain.exponentialRampToValueAtTime(0.2,C.currentTime+t+0.02); g.gain.exponentialRampToValueAtTime(0.0001,C.currentTime+t+0.2); o.start(C.currentTime+t); o.stop(C.currentTime+t+0.22); }); }catch(e){} }

/* ---------------- drawers ---------------- */
function closeDrawers(){ $$(".rail.open,.tools.open").forEach(function(e){ e.classList.remove("open"); }); var s=$(".scrim"); if(s) s.remove(); }
function openDrawer(sel){ var el=$(sel); if(!el) return; var was=el.classList.contains("open"); closeDrawers(); if(was) return; el.classList.add("open"); var s=document.createElement("div"); s.className="scrim"; s.addEventListener("click", closeDrawers); document.body.appendChild(s); }

/* ---------------- events ---------------- */
document.addEventListener("click", function(e){
  var nav=e.target.closest("[data-nav]"); if(nav){ e.preventDefault(); go(nav.dataset.nav, nav.dataset.nav==="today"&&CUR?CUR.id:null); return; }
  var open=e.target.closest("[data-open]"); if(open){ go("today", open.dataset.open); return; }
  var wk=e.target.closest("[data-wk]"); if(wk){ var list=wk.nextElementSibling; var exp=wk.getAttribute("aria-expanded")==="true"; wk.setAttribute("aria-expanded",!exp); list.hidden=exp; return; }
  var sayEl=e.target.closest("[data-say]"); if(sayEl){ speak(SAY[+sayEl.dataset.say]); return; }
  var tab=e.target.closest("[data-block-tab]"); if(tab){ showBlock(tab.dataset.blockTab); return; }
  var gb=e.target.closest("[data-goblock]"); if(gb){ if(gb.dataset.markdone && CUR){ var L0=logOf(CUR.id); L0.blocks[gb.dataset.markdone]=true; commit(L0); refreshDayStatus(); } showBlock(gb.dataset.goblock); return; }
  var b=e.target.closest("[data-act]"); if(!b) return;
  var act=b.dataset.act, d=CUR;
  switch(act){
    case "retry": render(); break;
    case "plan-phase": PLANPHASE=+b.dataset.n; render(); break;
    case "mock-save": { var vals={r:$("#m-r").value,l:$("#m-l").value,w:$("#m-w").value,s:$("#m-s").value}, n={}; Object.keys(vals).forEach(function(k){ n[k]=toNclc(k,vals[k]); });
      if(["r","l","w","s"].every(function(k){ return n[k]==null; })){ toast("Enter at least one skill."); return; }
      var mid="m"+Date.now().toString(36); S.mocks=S.mocks||{}; S.mocks[mid]={date:$("#m-date").value||Core.ymd(Core.today()),source:$("#m-src").value,raw:vals,n:n,ts:Date.now()}; commitNow(null); render(); toast(tefGate().ok?"Saved. Your last two full mocks are NCLC 8+: ready to book.":"Saved to your mock log."); break; }
    case "mock-del": { var mm=S.mocks&&S.mocks[b.dataset.id]; if(mm){ mm.deleted=true; mm.ts=Date.now(); commitNow(null); render(); } break; }
    case "save-minimock": { var est=miniMockEstimate(d), num=function(x){ return x==="—"?null:parseInt(x,10); }; var id2="m"+Date.now().toString(36); S.mocks=S.mocks||{}; S.mocks[id2]={date:Core.ymd(dateOf(d)),source:"app",n:{r:num(est.r),l:num(est.l),w:num(est.w),s:num(est.s)},day:d.id,ts:Date.now()}; commitNow(null); toast("Saved to your mock log (TEF page)."); break; }
    case "prevday": go("today", DAYS[Math.max(0,idx(d)-1)].id); break;
    case "nextday": go("today", DAYS[Math.min(DAYS.length-1,idx(d)+1)].id); break;
    case "drawer-rail": openDrawer("#rail"); break;
    case "drawer-tools": openDrawer("#tools"); break;
    case "focus": DEV.focus=!DEV.focus; saveDev(); render(); break;
    case "timer": startTimer(+b.dataset.min, b.dataset.label); break;
    case "timer-toggle": toggleTimer(); break;
    case "timer-reset": resetTimer(); break;
    case "stop": stopSpeech(); break;
    case "script": { var s=SCRIPTS[+b.dataset.n]; speak(s.text,{dialogue:s.dialogue,rate:+b.dataset.rate*(DEV.rate/0.9)}); var p=$("#plays-"+b.dataset.n); if(p){ var n=(+p.dataset.n||0)+1; p.dataset.n=n; p.textContent="Played "+n+"×"; } break; }
    case "say-text": speak(SCRIPTS[+b.dataset.n].text); break;
    case "playall": speakList(FLASH?FLASH.all.map(function(v){ return v.fr; }):[]); break;
    case "playwords": speakList((d.vocab||[]).map(function(v){ return v[0]; })); break;
    case "drill": speakList(d.pron.drill.map(function(w){ return w[0]; }), DEV.rate*0.9); break;
    case "hide-en": { var vl=$("#vlist"); vl.classList.toggle("hide-en"); b.textContent=vl.classList.contains("hide-en")?"Show English":"Hide English"; break; }
    case "flash-dir": FLASH.dir=FLASH.dir==="fr"?"en":"fr"; $("#fdir").textContent=FLASH.dir==="fr"?"French → English":"English → French"; if(!$("#flashbox").hidden) renderFlash(); break;
    case "flash-start": FLASH.items=shuffled(FLASH.all,Date.now()); FLASH.i=0; FLASH.got=0; FLASH.seen=0; FLASH.flipped=false; $("#flashbox").hidden=false; renderFlash(); $("#flashbox").scrollIntoView({block:"nearest"}); break;
    case "flash-flip": FLASH.flipped=true; renderFlash(); break;
    case "flash-yes": FLASH.got++; FLASH.seen++; FLASH.i++; FLASH.flipped=false; renderFlash(); break;
    case "flash-no": FLASH.seen++; if(!FLASH.test) FLASH.items.push(FLASH.items[FLASH.i]); FLASH.i++; FLASH.flipped=false; renderFlash(); break;
    case "check-ex": { var pe=b.dataset.ex.split(":"); checkEx(pe[0],+pe[1]); break; }
    case "check-all": EXS[b.dataset.group].forEach(function(_,i){ checkEx(b.dataset.group,i); }); break;
    case "show-ex": { var g=b.dataset.group; EXS[g].forEach(function(x,i){ var fb=$("#fb-"+g+"-"+i); if(!x.state){ fb.className="fb"; fb.textContent="Answer: "+x.a.split("|")[0]; } }); break; }
    case "strict": DEV.strict=!DEV.strict; saveDev(); render(); break;
    case "check-quiz": checkQuiz(b.dataset.group); break;
    case "toggle": { var tg=$("#"+b.dataset.target); if(tg) tg.hidden=!tg.hidden; break; }
    case "check-write": runCheck("write"); break;
    case "check-speak": runCheck("speak"); break;
    case "err-from-check": { var it=LAST_REPORT[b.dataset.kind].issues[+b.dataset.k]; addError(d.id,it.wrong,it.right,it.why); b.textContent="Added"; b.disabled=true; break; }
    case "copy-write": copyText(writePrompt(d.write.prompt, $("#writeText").value.trim()||"[paste your text]"), b); break;
    case "copy-speak": copyText(speakPrompt(d.speak.prompt, $("#speakText").value.trim()||"[paste what you said]"), b); break;
    case "pip": { var L=logOf(d.id); L[b.dataset.key]=L[b.dataset.key]||{}; L[b.dataset.key][b.dataset.c]=+b.dataset.n; commit(L); $$('[data-act="pip"][data-key="'+b.dataset.key+'"]').forEach(function(p){ if(p.dataset.c===b.dataset.c) p.classList.toggle("on",p===b); }); break; }
    case "add-err": { var w=$("#e-w").value.trim(), r=$("#e-r").value.trim(), y=$("#e-y").value.trim(); if(!w||!r){ toast("Fill in the mistake and the correct form."); return; } addError(d.id,w,r,y); $("#e-w").value=""; $("#e-r").value=""; $("#e-y").value=""; toast("Added. It comes back for a redo in 48 hours."); break; }
    case "copy-checkin": copyText(checkin(d||defaultDay()), b); break;
    case "err-done": { var id=b.dataset.id; if(S.errors[id]){ S.errors[id].done=!S.errors[id].done; S.errors[id].ts=Date.now(); commitNow(null); render(); } break; }
    case "copy-prompt": copyText(b.parentElement.querySelector(".pb").textContent, b); break;
    case "test-voice": speak("Bonjour ! Bienvenue dans votre cahier de français."); break;
    case "sync-save": { DEV.owner=$("#s-owner").value.trim()||"dtigye"; DEV.repo=$("#s-repo").value.trim()||"cahier-tef-data"; DEV.token=$("#s-token").value.trim(); DEV.syncError=""; saveDev(); if(!DEV.token){ toast("Paste your access key first."); updatePill(); return; } syncNow(true).then(function(){ if(VIEW==="settings") render(); }); break; }
    case "sync-now": syncNow(true); break;
    case "sync-off": DEV.token=""; DEV.syncError=""; saveDev(); toast("Sync stopped on this device. Your progress stays here."); render(); break;
    case "export": downloadFile("cahier-tef-backup-"+Core.ymd(Core.today())+".json", JSON.stringify(Core.exportState(S),null,1)); toast("Backup downloaded."); break;
    case "install": if(installEvt){ installEvt.prompt(); installEvt.userChoice.then(function(){ installEvt=null; render(); }); } break;
    case "restart": ask("Start over from Day 1?","This clears your progress on this device and, once synced, on your other devices too. Day 1 moves to "+longDate(Core.nextMonday(Core.today()))+". Download a backup first if you might want it.","Start over",true).then(function(ok){ if(!ok) return; var now=Date.now(); S.log={}; S.errors={}; S.settings.startDate=Core.ymd(Core.nextMonday(Core.today())); S.settings.resetAt=now; S.settings.ts=now; commitNow(null); CUR=DAYS[0]; toast("Done. Day 1 is "+longDate(startDate())+"."); go("today", DAYS[0].id); }); break;
    case "update": if(navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(function(r){ if(r){ r.update().then(function(){ toast(r.waiting||r.installing?"Update found. It will be ready in a moment.":"You have the latest version."); }); } else toast("Updates are checked when the app is installed."); }); break;
  }
});
document.addEventListener("change", function(e){
  var ex=e.target.closest("[data-extra]"); if(ex && CUR){ var Lx=logOf(CUR.id); Lx.extra=Lx.extra||{}; if(ex.checked) Lx.extra[ex.dataset.extra]=true; else delete Lx.extra[ex.dataset.extra]; ex.parentElement.classList.toggle("on",ex.checked); commit(Lx); refreshDayStatus(); return; }
  if(e.target.id==="phaseSel"){ RAILPHASE=+e.target.value; renderRail(); var r=$("#rail"); if(r && !r.classList.contains("open") && isPhone()){} return; }
  var cb=e.target.closest("[data-block]"); if(cb && CUR){ var L=logOf(CUR.id); if(cb.checked) L.blocks[cb.dataset.block]=true; else delete L.blocks[cb.dataset.block]; commit(L); refreshDayStatus(); return; }
  var id=e.target.id;
  if(id==="voiceSel"){ DEV.voice=e.target.value; saveDev(); }
  if(id==="rateSel"){ DEV.rate=+e.target.value; saveDev(); }
  if(id==="themeSel"){ DEV.theme=e.target.value; saveDev(); if(DEV.theme) document.documentElement.dataset.theme=DEV.theme; else delete document.documentElement.dataset.theme; }
  if(id==="genderSel"){ S.settings.gender=e.target.value; S.settings.ts=Date.now(); commitNow(null); }
  if(id==="startSel"){ var v=e.target.value; if(Core.parseYMD(v)){ S.settings.startDate=v; S.settings.ts=Date.now(); commitNow(null); CUR=defaultDay(); toast("Day 1 is now "+longDate(startDate())+"."); } }
});
document.addEventListener("keydown", function(e){
  if(e.key==="Escape"){ closeDrawers(); return; }
  if(VIEW!=="today" || e.ctrlKey || e.metaKey || e.altKey) return;
  var tag=(e.target.tagName||"").toLowerCase(); if(tag==="input"||tag==="textarea"||tag==="select"||e.target.isContentEditable) return;
  var bl=blocksOf(CUR), i=bl.findIndex(function(b){ return b[0]===CURBLOCK; });
  if(e.key==="ArrowRight" && i<bl.length-1){ e.preventDefault(); showBlock(bl[i+1][0]); }
  else if(e.key==="ArrowLeft" && i>0){ e.preventDefault(); showBlock(bl[i-1][0]); }
  else if(e.key==="]"){ go("today", DAYS[Math.min(DAYS.length-1,idx(CUR)+1)].id); }
  else if(e.key==="["){ go("today", DAYS[Math.max(0,idx(CUR)-1)].id); }
  else if(e.key==="f"||e.key==="F"){ if(!isPhone()){ DEV.focus=!DEV.focus; saveDev(); render(); } }
  else if(e.key==="t"||e.key==="T"){ startTimer(blockMin(CUR), blockName(CUR)); }
});
var lastPhone=isPhone();
window.addEventListener("resize", function(){ var p=isPhone(); if(p!==lastPhone){ lastPhone=p; if(VIEW==="today"){ Core.saveState(S); render(); } } });

/* ---------------- install & offline (service worker) ---------------- */
window.addEventListener("beforeinstallprompt", function(e){ e.preventDefault(); installEvt=e; var b=$("#installBtn"); if(b) b.hidden=false; var b2=$("#installBtn2"); if(b2) b2.hidden=false; });
window.addEventListener("appinstalled", function(){ installEvt=null; var b=$("#installBtn"); if(b) b.hidden=true; toast("Installed. Open Cahier TEF from your apps."); });
$("#installBtn").addEventListener("click", function(){ if(installEvt){ installEvt.prompt(); installEvt.userChoice.then(function(){ installEvt=null; $("#installBtn").hidden=true; }); } });
if("serviceWorker" in navigator && location.protocol!=="file:"){
  var reloading=false;
  navigator.serviceWorker.addEventListener("controllerchange", function(){ if(reloading) return; reloading=true; Core.saveState(S); location.reload(); });
  navigator.serviceWorker.register("sw.js").then(function(reg){
    var offer=function(w){ toast("A new version of Cahier TEF is ready.","Update",function(){ w.postMessage("skipWaiting"); }); };
    if(reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener("updatefound", function(){ var w=reg.installing; if(!w) return; w.addEventListener("statechange", function(){ if(w.state==="installed" && navigator.serviceWorker.controller) offer(w); }); });
  }).catch(function(){});
}

/* ---------------- boot ---------------- */
CUR=defaultDay();
var h0=location.hash.slice(1); if(h0==="claude"){ h0="ai"; try{ history.replaceState(null,"","#ai"); }catch(e){} }
if(/^w\d{1,2}d[1-7]$/.test(h0) && DAYS.some(function(d){ return d.id===h0; })){ VIEW="today"; CUR=DAYS.find(function(d){ return d.id===h0; }); }
else if(VIEWS.indexOf(h0)>=0) VIEW=h0;
else if(h0==="sync"){ VIEW="settings"; }
render();
if(h0==="sync"){ var sy=$("#sync"); if(sy) sy.scrollIntoView(); }
setTimeout(function(){ if(DEV.token) syncNow(false); }, 1200);
window.__cahier = { state: function(){ return S; }, device: function(){ return DEV; }, syncNow: syncNow, version: VERSION };
})();
