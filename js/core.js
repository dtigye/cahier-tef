/* Cahier TEF core: dates, local storage, merge and GitHub sync. No DOM. */
var CahierCore = (function(){
"use strict";
var KEY = "cahier-tef:v2";
var DEV_KEY = "cahier-tef:device";
var DEFAULT_START = "2026-12-14";
var APP = "cahier-tef";
var SCHEMA = 2;

/* ---------- dates (local calendar days, never UTC) ---------- */
function pad(n){ return (n<10?"0":"")+n; }
function parseYMD(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); return m ? new Date(+m[1], +m[2]-1, +m[3]) : null; }
function ymd(dt){ return dt.getFullYear()+"-"+pad(dt.getMonth()+1)+"-"+pad(dt.getDate()); }
function addDays(dt, n){ return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()+n); }
function dayDiff(a, b){ return Math.round((Date.UTC(b.getFullYear(),b.getMonth(),b.getDate()) - Date.UTC(a.getFullYear(),a.getMonth(),a.getDate()))/86400000); }
function nextMonday(from){ var d = new Date(from.getFullYear(), from.getMonth(), from.getDate()); var add = (8 - d.getDay()) % 7; return addDays(d, add); }
function today(){ var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }

/* ---------- state ---------- */
function emptyState(){ return { app: APP, schema: SCHEMA, settings: { startDate: DEFAULT_START, gender: "", resetAt: 0, ts: 0 }, log: {}, errors: {}, mocks: {} }; }
function normalize(s){
  var e = emptyState();
  if(!s || typeof s !== "object") return e;
  e.settings = Object.assign(e.settings, s.settings || {});
  e.log = (s.log && typeof s.log === "object") ? s.log : {};
  e.errors = (s.errors && typeof s.errors === "object") ? s.errors : {};
  e.mocks = (s.mocks && typeof s.mocks === "object") ? s.mocks : {};
  return e;
}
function stamp(doc){ return doc ? (typeof doc.ts === "number" ? doc.ts : (Date.parse(doc.updatedAt) || 0)) : 0; }

/* Merge two states. Each day log, each error and the settings keep their newest copy.
   Returns which side needs updating. A reset (settings.resetAt) drops everything older than it. */
function mergeMaps(a, b){
  var out = {}, aCh = false, bCh = false, keys = {};
  Object.keys(a||{}).forEach(function(k){ keys[k]=1; }); Object.keys(b||{}).forEach(function(k){ keys[k]=1; });
  Object.keys(keys).forEach(function(k){
    var x = a ? a[k] : undefined, y = b ? b[k] : undefined;
    if(x === undefined){ out[k] = y; aCh = true; }
    else if(y === undefined){ out[k] = x; bCh = true; }
    else if(stamp(y) > stamp(x)){ out[k] = y; aCh = true; }
    else if(stamp(x) > stamp(y)){ out[k] = x; bCh = true; }
    else out[k] = x;
  });
  return { out: out, aChanged: aCh, bChanged: bCh };
}
function prune(map, resetAt){
  var out = {}, dropped = false;
  Object.keys(map).forEach(function(k){ if(resetAt && stamp(map[k]) < resetAt) dropped = true; else out[k] = map[k]; });
  return { out: out, dropped: dropped };
}
function merge(local, remote){
  local = normalize(local); remote = normalize(remote);
  var sL = local.settings, sR = remote.settings, settings, setL = false, setR = false;
  if(stamp(sR) > stamp(sL)){ settings = sR; setL = true; } else if(stamp(sL) > stamp(sR)){ settings = sL; setR = true; } else settings = sL;
  var resetAt = Math.max(sL.resetAt||0, sR.resetAt||0);
  var lg = mergeMaps(local.log, remote.log), er = mergeMaps(local.errors, remote.errors), mk = mergeMaps(local.mocks, remote.mocks);
  var pl = prune(lg.out, resetAt), pe = prune(er.out, resetAt), pm = prune(mk.out, resetAt);
  var state = { app: APP, schema: SCHEMA, settings: settings, log: pl.out, errors: pe.out, mocks: pm.out };
  var anyDrop = pl.dropped || pe.dropped || pm.dropped;
  var localChanged = setL || lg.aChanged || er.aChanged || mk.aChanged || (anyDrop && hasOld(local, resetAt));
  var remoteChanged = setR || lg.bChanged || er.bChanged || mk.bChanged || (anyDrop && hasOld(remote, resetAt));
  return { state: state, localChanged: localChanged, remoteChanged: remoteChanged };
}
function hasOld(s, resetAt){ var old = function(m){ return Object.keys(m).some(function(k){ return stamp(m[k]) < resetAt; }); }; return old(s.log) || old(s.errors) || old(s.mocks || {}); }

/* ---------- browser storage ---------- */
function safeGet(k){ try { var v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch(e){ return null; } }
function safeSet(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ return false; } }
function loadState(){ return normalize(safeGet(KEY)); }
function saveState(s){ return safeSet(KEY, s); }
function loadDevice(){ return Object.assign({ rate: 0.9, voice: "", strict: false, token: "", owner: "dtigye", repo: "cahier-tef-data", path: "progress.json", lastSync: 0, dirty: false, focus: false, tools: true, lastView: "today", syncError: "" }, safeGet(DEV_KEY) || {}); }
function saveDevice(d){ return safeSet(DEV_KEY, d); }

/* ---------- export / import ---------- */
function exportState(s){ var n = normalize(s); return { app: APP, schema: SCHEMA, exported: new Date().toISOString(), settings: n.settings, log: n.log, errors: n.errors, mocks: n.mocks }; }
function parseImport(text){
  var obj; try { obj = JSON.parse(text); } catch(e){ throw new Error("That file isn't a Cahier TEF backup (it isn't valid JSON)."); }
  if(!obj || obj.app !== APP) throw new Error("That file isn't a Cahier TEF backup.");
  return normalize(obj);
}

/* ---------- UTF-8 base64 ---------- */
function b64encode(str){
  var bytes = new TextEncoder().encode(str), bin = "", CH = 0x8000;
  for(var i=0;i<bytes.length;i+=CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i+CH));
  return btoa(bin);
}
function b64decode(b64){
  var bin = atob(String(b64||"").replace(/\s+/g,"")), bytes = new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/* ---------- GitHub storage: one JSON file in a private repository ---------- */
function SyncError(code, message, status){ var e = new Error(message); e.code = code; e.status = status; return e; }
function GitHubStore(cfg, fetchImpl){
  var f = fetchImpl || (typeof fetch !== "undefined" ? fetch.bind(globalThis) : null);
  var base = "https://api.github.com/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo);
  var file = base + "/contents/" + String(cfg.path||"progress.json").split("/").map(encodeURIComponent).join("/");
  var headers = { "Authorization": "Bearer " + cfg.token, "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  function fail(res){
    if(res.status === 401) return SyncError("auth", "GitHub rejected the access key. Create a new one and paste it in Settings.", 401);
    if(res.status === 403) return SyncError("forbidden", "The access key can't use this repository. Check it has Contents: Read and write for cahier-tef-data.", 403);
    if(res.status === 404) return SyncError("notfound", "Repository not found. Check the name in Settings, and that the key includes this repository.", 404);
    if(res.status === 409 || res.status === 422) return SyncError("conflict", "Another device saved at the same moment.", res.status);
    return SyncError("http", "GitHub answered " + res.status + ". Try again later.", res.status);
  }
  return {
    get: async function(){
      var res;
      try { res = await f(file + "?t=" + Date.now(), { headers: headers, cache: "no-store" }); }
      catch(e){ throw SyncError("network", "No connection to GitHub."); }
      if(res.status === 404){
        var repoRes; try { repoRes = await f(base, { headers: headers, cache: "no-store" }); } catch(e){ throw SyncError("network", "No connection to GitHub."); }
        if(repoRes.ok) return { sha: null, data: null };
        throw fail(repoRes);
      }
      if(!res.ok) throw fail(res);
      var j = await res.json(), text;
      if(j.content) text = b64decode(j.content);
      else {
        var blob = await f(base + "/git/blobs/" + j.sha, { headers: headers, cache: "no-store" });
        if(!blob.ok) throw fail(blob);
        text = b64decode((await blob.json()).content);
      }
      var data; try { data = JSON.parse(text); } catch(e){ throw SyncError("corrupt", "The progress file on GitHub is damaged. Restore it from a backup."); }
      return { sha: j.sha, data: data };
    },
    put: async function(data, sha){
      var body = { message: "Cahier TEF sync " + new Date().toISOString(), content: b64encode(JSON.stringify(data, null, 1)) };
      if(sha) body.sha = sha;
      var res;
      try { res = await f(file, { method: "PUT", headers: Object.assign({ "Content-Type": "application/json" }, headers), body: JSON.stringify(body) }); }
      catch(e){ throw SyncError("network", "No connection to GitHub."); }
      if(!res.ok) throw fail(res);
      var j = await res.json();
      return j && j.content ? j.content.sha : null;
    }
  };
}

/* One sync round: read remote, merge, write back if needed. Retries on write conflicts. */
async function syncOnce(getLocal, applyLocal, store){
  for(var attempt = 0; attempt < 4; attempt++){
    var remote = await store.get();
    var local = getLocal();
    var m = merge(local, remote.data || emptyState());
    if(m.localChanged) applyLocal(m.state);
    if(m.remoteChanged || !remote.sha){
      try { await store.put(exportState(m.state), remote.sha); }
      catch(e){ if(e.code === "conflict" && attempt < 3) continue; throw e; }
      return { pulled: m.localChanged, pushed: true };
    }
    return { pulled: m.localChanged, pushed: false };
  }
  throw SyncError("conflict", "Couldn't save after several tries. It will retry shortly.");
}

return { KEY: KEY, DEFAULT_START: DEFAULT_START, parseYMD: parseYMD, ymd: ymd, addDays: addDays, dayDiff: dayDiff, nextMonday: nextMonday, today: today,
  emptyState: emptyState, normalize: normalize, stamp: stamp, merge: merge, loadState: loadState, saveState: saveState, loadDevice: loadDevice, saveDevice: saveDevice,
  exportState: exportState, parseImport: parseImport, b64encode: b64encode, b64decode: b64decode, GitHubStore: GitHubStore, syncOnce: syncOnce };
})();
if(typeof module !== "undefined" && module.exports) module.exports = CahierCore;
