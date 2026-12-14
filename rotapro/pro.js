/* Rota Pro — screens, team & settings, PDF, sharing, install and updates.
   The rota rules (duty cycle, day-offs, audit, overtime import, Excel) live in app.js, unchanged
   from the Firm C Rota app v5.2.1 apart from the settings hooks noted there. */

const APP_VERSION = "1.3.1";
const $id = id => document.getElementById(id);
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/* ============ settings (this device) ============ */
const PRO_DEFAULTS = {user:"", title:"GENERAL SURGERY FIRM C ROTA", hospital:"Cornwall Regional Hospital", prefix:"GenSx_C", attachPdf:"1", attachXlsx:"0"};
function proSettings(){ try{ return Object.assign({}, PRO_DEFAULTS, JSON.parse(localStorage.getItem("rotapro.settings")||"{}")); }catch(e){ return {...PRO_DEFAULTS}; } }
function saveProSettings(o){ try{ localStorage.setItem("rotapro.settings", JSON.stringify(o)); }catch(e){} }
function saveTeam(t){ try{ localStorage.setItem("rotapro.team", JSON.stringify(t)); }catch(e){} }
function teamIsEmpty(){ const t = teamDefaults(); return ALL_EDIT.every(r=>!String(t[r.key]||"").trim()); }

/* ============ tactile feedback ============ */
document.addEventListener("pointerdown", e=>{
  const el = e.target.closest(".tap, .btn"); if(!el || el.disabled) return;
  try{ navigator.vibrate && navigator.vibrate(8); }catch(_){}
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
  const s = document.createElement("span"); s.className = "ripple";
  s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX-r.left-size/2}px;top:${e.clientY-r.top-size/2}px`;
  el.appendChild(s); s.addEventListener("animationend", ()=>s.remove());
}, {passive:true});

/* ============ navigation ============ */
const PANES = ["home","setup","rota","audit","export","settings"];
let lastPane = "home";
function goTab(t, replace){
  if(t==="preview") t = "export";
  if(t==="check") t = "audit";
  if(!PANES.includes(t)) t = "home";
  if((t==="rota"||t==="audit"||t==="export") && !S.built) t = "setup";
  const url = "#"+t;
  if(location.hash !== url){ replace ? history.replaceState(null,"",url) : history.pushState(null,"",url); }
  showPane(t);
}
function showPane(t){
  PANES.forEach(x=>{ const el = $id("pane-"+x); if(el) el.style.display = x===t ? "" : "none"; });
  const flow = ["setup","rota","audit","export"], idx = flow.indexOf(t);
  $id("stepper").hidden = idx < 0;
  flow.forEach((x,i)=>{
    const b = $id(x==="audit" ? "tab-check" : "tab-"+x);
    b.classList.toggle("active", i===idx); b.classList.toggle("done", i<idx);
    b.disabled = i>0 && !S.built;
  });
  document.body.classList.toggle("wide", t==="rota");   // the planner uses the full screen width
  if(t!=="settings") lastPane = t;
  if(t==="home") renderHome();
  if(t==="setup") buildNamesForm();
  if(t==="rota") updateRotaTitle();
  if(t==="export") renderExport();
  if(t==="settings") renderSettingsPane();
  window.scrollTo(0,0);
}
window.addEventListener("popstate", ()=>{
  let t = location.hash.slice(1); if(!PANES.includes(t)) t = "home";
  if((t==="rota"||t==="audit"||t==="export") && !S.built) t = "setup";
  showPane(t);
});

/* ============ home ============ */
function renderHome(){
  const st = proSettings(), h = new Date().getHours();
  const part = h<12 ? "Good morning" : h<17 ? "Good afternoon" : "Good evening";
  $id("greeting").textContent = st.user ? `${part}, ${st.user}` : part;
  $id("hero-team").textContent = `${titleCase(rotaTitle())} · ${hospitalName()}`;
  $id("hero-continue-label").textContent = S.built ? `Continue the ${MONTHS[S.month]} ${S.year} rota` : "Start a rota";
  $id("team-alert").hidden = !teamIsEmpty();
  $id("home-version").textContent = "Version " + APP_VERSION;
  renderInstallCard();
}
function titleCase(s){ return String(s).toLowerCase().replace(/\b([a-z])/g, c=>c.toUpperCase()).replace(/\bFirm ([a-z])\b/i, (m,c)=>"Firm "+c.toUpperCase()); }
function continueRota(){ goTab(S.built ? "rota" : "setup"); }
function newMonth(){
  if(S.built){
    let m = S.month+1, y = S.year; if(m>11){ m = 0; y++; }
    ensureYear(y); $id("selM").value = m; $id("selY").value = y;
    stateChange();
  }
  goTab("setup");
}
function updateRotaTitle(){ $id("rota-title").textContent = S.built ? `${MONTHS[S.month]} ${S.year} rota` : "Rota"; }

/* ============ years: always a few either side of today (the old list stopped at 2027) ============ */
function fillYears(){
  const sel = $id("selY"), y0 = new Date().getFullYear();
  sel.innerHTML = "";
  for(let y=y0-1; y<=y0+3; y++) sel.add(new Option(String(y), String(y)));
}
function ensureYear(y){ const sel = $id("selY"); if(![...sel.options].some(o=>+o.value===y)){ sel.add(new Option(String(y), String(y))); [...sel.options].sort((a,b)=>a.value-b.value).forEach(o=>sel.add(o)); } }

/* ============ team & settings ============ */
function roleLabel(r){ const suffix = r.key==="mo1a"?" (a)":r.key==="mo1b"?" (b)":r.key==="con1"?" 1":r.key==="con2"?" 2":""; return r.label.replace("CON","Consultant")+suffix; }
function renderSettingsPane(){
  const st = proSettings(), team = teamDefaults();
  $id("s-user").value = st.user; $id("s-title").value = st.title; $id("s-hospital").value = st.hospital; $id("s-prefix").value = st.prefix;
  $id("teamForm").innerHTML = ALL_EDIT.map(r=>`<label class="field"><span class="lbl">${roleLabel(r)}</span>
    <input type="text" id="t-${r.key}" value="${escHtml(team[r.key]||"")}" placeholder="Name, or blank if vacant" autocapitalize="characters"></label>`).join("");
  $id("version").textContent = "Rota Pro · version " + APP_VERSION;
  renderDevInfo();
}
function saveSettingsForm(){
  const st = proSettings();
  ["user","title","hospital","prefix"].forEach(k=>{ st[k] = $id("s-"+k).value.trim(); });
  saveProSettings(st);
  const team = {}; ALL_EDIT.forEach(r=>{ team[r.key] = $id("t-"+r.key).value.trim().toUpperCase(); });
  saveTeam(team);
  if(!S.built){ S.names = teamDefaults(); buildNamesForm(); }
  toast("Saved ✓");
  goTab(lastPane==="settings" ? "home" : lastPane);
}

/* Generate: warn when no names are entered; remember the team the first time. */
const _generate = generate;
generate = async function(){
  ALL_EDIT.forEach(r=>{ const el = $id("n-"+r.key); if(el) S.names[r.key] = el.value.trim(); });
  if(ALL_EDIT.every(r=>!String(S.names[r.key]||"").trim())){
    const go = await choose("No names entered", "<p>Every position is blank, so the rota will show them all as vacant.</p><p>Add your team first?</p>",
      [{label:"Add my team", value:"team", primary:true},{label:"Generate anyway", value:"go"},{label:"Cancel", value:null, ghost:true}]);
    if(go==="team"){ goTab("settings"); return; }
    if(go!=="go") return;
  }
  _generate();
  if(teamIsEmpty()){ const t = {}; ALL_EDIT.forEach(r=>{ t[r.key] = String(S.names[r.key]||"").toUpperCase(); }); saveTeam(t); }
};
/* ============ the rota as a planner grid ============
   Same data and rules as before; only the drawing changes. One row per day, one column per position. */
const LEAVE_CODES = ["DL","VL","SL","EDL"];
function gridCell(d, r, isCon){
  const isoD = iso(d.date), hol = isHoliday(isoD);
  let cls = "gc", main = "", codes = [], sub = "";
  if(isCon){
    const {sym,mark} = getE(isoD, r.key);
    const lv = LEAVE_CODES.includes(sym);
    cls += " con" + (lv ? " leave" : "");
    if(lv){ main = sym; } else { main = S.names[r.key] || "—"; if(hol) codes.push("Ⓗ"); }
    if(mark) codes.push(mark);
  } else {
    const nm = nameOn(isoD, r.key);
    if(!nm){
      const {ext,sym} = getE(isoD, r.key);
      if(sym==="$" && ext){ cls += " ext" + (d.duty ? " on-duty" : ""); main = ext; codes.push("$"); if(hol) codes.push("Ⓗ"); }
      else { cls += " vacant"; main = "vacant"; }
    } else {
      const {sym,ovt,cover,mark} = getE(isoD, r.key);
      const lv = LEAVE_CODES.includes(sym), doh = sym==="DOH";
      if(lv || doh){
        cls += doh ? " doh" : " leave";
        main = sym;
        if(cover){ sub = `${cover}${d.duty?" $":""}${hol&&d.duty?" Ⓗ":""}`; if(d.duty) cls += " on-duty"; }
      } else {
        main = nm;
        if(sym==="*") cls += " off1"; else if(sym==="**") cls += " off2";
        if(ovt){ cls += " ovt"; codes.push({t:`OT ${ovt}`, c:"ot"}); }   // overtime: clear orange tag on the working rota
        else if(sym) codes.push(sym);
        if(hol) codes.push("Ⓗ");
        if(d.duty) cls += " on-duty";
      }
      if(mark){ codes.push(mark); cls += " marked"; }
    }
  }
  const badge = codes.map(c=>typeof c==="object" ? `<i class="cd ${c.c}">${escHtml(c.t)}</i>` : `<i class="cd${c==="Ⓗ"?" h":/^\(/.test(c)?" mk":""}">${escHtml(c)}</i>`).join("");
  return `<td class="${cls}" data-iso="${isoD}" data-k="${r.key}"><span class="cm">${escHtml(main)}</span>${badge}${sub?`<span class="cs">${escHtml(sub)}</span>`:""}</td>`;
}
function rotaStats(){
  const inMonth = S.days.filter(d=>d.inMonth);
  let leave = 0, ovt = 0;
  S.days.forEach(d=>ROLES.concat(CONS).forEach(r=>{ const e = getE(iso(d.date), r.key); if(LEAVE_CODES.includes(e.sym)) leave++; if(e.ovt) ovt++; }));
  return {duty:inMonth.filter(d=>d.duty).length, issues:runAudit().length, leave, ovt,
          hol:Object.keys(S.holidays||{}).length, changes:Object.values(S.changes||{}).reduce((a,c)=>a+c.length,0)};
}
renderRota = function(){
  updateRotaTitle();
  const host = $id("rotaList");
  if(!S.built){ host.innerHTML = '<div class="empty"><p>Set up the month and tap Generate.</p></div>'; return; }
  const st = rotaStats();
  const kpi = (v,l,cls="")=>`<div class="kpi ${cls}"><b>${v}</b><span>${l}</span></div>`;
  let h = `<div class="ops">
    <div class="kpis">
      ${kpi(S.cycle, "cycle wk 1")}${kpi(st.duty, "duty days")}
      ${kpi(st.issues ? st.issues : "✓", st.issues ? "check issues" : "checks pass", st.issues ? "bad" : "good")}
      ${kpi(st.leave, "leave days")}${kpi(st.ovt, "overtime")}${kpi(st.hol, "holidays")}${kpi(st.changes, "staff changes")}${(S.late||[]).length?kpi(S.late.length, "late entries"):""}
    </div>
    <div class="ops-actions">
      <label for="ovtFile" class="btn btn-out tap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0L7 9m5-5l5 5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg> Import overtime</label>
      <button class="btn btn-out tap" onclick="saveRotaFile()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg> Save rota file</button>
    </div>
  </div>
  <div class="legend">
    <span><i class="sw duty"></i>Duty day</span><span><i class="sw off1"></i>* Day off 1</span><span><i class="sw off2"></i>** Day off 2</span>
    <span><i class="sw leave"></i>Leave</span><span><i class="sw doh"></i>DOH</span><span><i class="sw ovt"></i>OT = overtime</span><span><i class="sw vac"></i>Vacant</span>
    <span class="tip">Tap any cell to edit that day</span>
  </div>
  <div class="grid-wrap"><table class="rgrid"><thead><tr><th class="dcol">Date</th>`;
  ROLES.forEach(r=>{ h += `<th>${r.label}${r.key==="mo1a"?" a":r.key==="mo1b"?" b":""}<small>${escHtml(nameOn(iso(S.days[0].date), r.key)||"vacant")}</small></th>`; });
  CONS.forEach((r,i)=>{ h += `<th class="conh">CON ${i+1}</th>`; });
  h += `</tr></thead><tbody>`;
  for(let i=0; i<S.days.length; i+=7){
    const week = S.days.slice(i,i+7), a = week[0].date, z = week[week.length-1].date;
    const cyc = classifyCycleWeek(new Set(week.filter(d=>d.duty).map(d=>wd(d.date))));
    h += `<tr class="wk"><td colspan="${ROLES.length+CONS.length+1}"><b>Week ${i/7+1}</b> · ${a.getDate()} ${MON3[a.getMonth()]} – ${z.getDate()} ${MON3[z.getMonth()]}${cyc?` · cycle ${cyc}`:""}</td></tr>`;
    week.forEach(d=>{
      const isoD = iso(d.date), hol = isHoliday(isoD);
      h += `<tr class="${d.duty?"duty":""}${d.inMonth?"":" adj"}"><th class="dcol" data-iso="${isoD}">
        <span class="dd">${DAYS[wd(d.date)]} <b>${d.date.getDate()}</b> ${MON3[d.date.getMonth()]}</span>
        ${d.duty?'<i class="tag duty">DUTY</i>':""}${hol?'<i class="tag hol">Ⓗ</i>':""}</th>`;
      ROLES.forEach(r=>{ h += gridCell(d, r, false); });
      CONS.forEach(r=>{ h += gridCell(d, r, true); });
      h += `</tr>`;
    });
  }
  h += `</tbody></table></div>`;
  host.innerHTML = h;
};
// Tap a cell: open that day's editor and jump to that person.
$id("rotaList").addEventListener("click", e=>{
  const c = e.target.closest("[data-iso]"); if(!c) return;
  openDayIso(c.dataset.iso);
  if(c.dataset.k){
    const idx = ROLES.concat(CONS).findIndex(r=>r.key===c.dataset.k);
    const row = document.querySelectorAll("#mContent .srow")[idx];
    if(row){ setTimeout(()=>{ row.scrollIntoView({block:"start", behavior:"smooth"}); row.classList.add("flash"); setTimeout(()=>row.classList.remove("flash"), 1200); }, 60); }
  }
});

/* ============ late entries ============
   Work from earlier months that was missed off that month's rota (forgotten overtime forms,
   phoned-in claims, a regular day or duty left off). Listed in their own table at the bottom
   of this month's rota, PDF and Excel. They never change the grid above. */
const LATE_TYPES = [
  {v:"REG", short:"Regular hours",          long:"Regular work hours (8 am–4 pm)",          from:"08:00", to:"16:00"},
  {v:"RD",  short:"Rostered duty",          long:"Rostered duty hours (4 pm–8 am)",         from:"16:00", to:"08:00"},
  {v:"$",   short:"Emergency duty ($)",     long:"Emergency duty session ($, 8 am–8 am)",   from:"08:00", to:"08:00"},
  {v:"*",   short:"Day Off 1 worked (*)",   long:"Day off worked: Day Off 1 (*, Sat rate)", from:"08:00", to:"16:00", grp:"Day off worked"},
  {v:"**",  short:"Day Off 2 worked (**)",  long:"Day off worked: Day Off 2 (**, Sun rate)",from:"08:00", to:"16:00", grp:"Day off worked"},
  {v:"+",   short:"Overtime (+)",           long:"Overtime on a regular day (+)",           from:"", to:"", ot:true, grp:"Overtime"},
  {v:"*+",  short:"Overtime, Day Off 1 (*+)", long:"Overtime on Day Off 1 (*+, Sat rate)", from:"", to:"", ot:true, grp:"Overtime"},
  {v:"**+", short:"Overtime, Day Off 2 (**+)",long:"Overtime on Day Off 2 (**+, Sun rate)",from:"", to:"", ot:true, grp:"Overtime"},
];
const LATE_LOOKBACK_MONTHS = 1;   // only overtime since the last rota: the month before this rota's month
const lateType = v => LATE_TYPES.find(t=>t.v===v) || LATE_TYPES[0];
const isoToDate = s => new Date(s+"T00:00:00");
function lateDayStr(isoD){ const d = isoToDate(isoD); return `${DAYS[wd(d)]} ${d.getDate()} ${MON3[d.getMonth()]} ${d.getFullYear()}`; }
function lateHours(e){ return e.from && e.to ? `${e.from}–${e.to}` : e.to ? `ended ${e.to}` : e.from ? `from ${e.from}` : ""; }
function lateSorted(){ return (S.late||[]).slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.name.localeCompare(b.name)); }
function roleLabelOf(key){ const r = ROLES.concat(CONS).find(x=>x.key===key); return r ? roleLabel(r) : ""; }

// The rota saved on this device that covers a date (that month's own rota first).
function savedRotaFor(isoD){
  const d = isoToDate(isoD), own = `firmc-${d.getFullYear()}-${d.getMonth()}`, keys = [];
  try{ for(let i=0;i<localStorage.length;i++){ const k = localStorage.key(i); if(/^firmc-\d{4}-\d{1,2}$/.test(k) && k!==sk()) keys.push(k); } }catch(_){}
  keys.sort((a,b)=>(b===own)-(a===own));
  for(const k of keys){
    try{ const s = JSON.parse(localStorage.getItem(k)); const day = (s.days||[]).find(x=>x.d===isoD);
         if(day) return {snap:s, day, label:`${MONTHS[s.month]} ${s.year}`}; }catch(_){}
  }
  return null;
}
// What that saved rota says about this person on that day.
function checkAgainstSaved(isoD, key, name){
  const r = savedRotaFor(isoD); if(!r) return null;
  const ov = (r.snap.over||{})[isoD]?.[key], off = (r.snap.offs||{})[isoD]?.[key] || "";
  const sym = ov && ov.sym!==undefined ? ov.sym : off;
  const listed = (r.snap.late||[]).some(e=>e.date===isoD && normName(e.name)===normName(name));
  return {label:r.label, duty:!!r.day.dt, sym, hasOvt:!!(ov && ov.ovt), listed};
}
function listedElsewhere(isoD, name){
  try{ for(let i=0;i<localStorage.length;i++){ const k = localStorage.key(i); if(!/^firmc-\d{4}-\d{1,2}$/.test(k) || k===sk()) continue;
    const s = JSON.parse(localStorage.getItem(k)); if((s.late||[]).some(e=>e.date===isoD && normName(e.name)===normName(name))) return `${MONTHS[s.month]} ${s.year}`; } }catch(_){}
  return null;
}

/* ---------- the section under the rota ---------- */
function renderLateCard(){
  const host = $id("lateCard"); if(!host) return;
  if(!S.built){ host.innerHTML = ""; return; }
  const list = lateSorted();
  host.innerHTML = `<div class="card late-card">
    <div class="late-h"><div><div class="card-h" style="margin:0;">Late entries</div>
      <p class="hint" style="margin:2px 0 0;">Work from earlier months that was missed off that month's rota. Printed in its own table at the bottom of this rota, the PDF and the Excel.</p></div>
      <button class="btn btn-sky tap" onclick="addLateEntry()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> Late entry</button></div>
    ${list.length ? `<div class="late-list">${list.map(e=>`<div class="late-row${lateIsDuty(e)?" duty":""}">
        <div class="late-main"><b>${escHtml(e.name)}</b>${e.post?` <span class="late-post">${escHtml(e.post)}</span>`:""}
          <span class="late-meta">${lateDayStr(e.date)} · ${escHtml(lateHours(e))} · <b>${escHtml(lateType(e.type).short)}</b>${e.note?` · ${escHtml(e.note)}`:""}${e.src==="form"?' · <i>from the Google Form</i>':""}</span></div>
        <button class="btn btn-ghost tap late-x" aria-label="Edit" onclick="editLateEntry('${e.id}')"><svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
        <button class="btn btn-ghost tap late-x" aria-label="Remove" onclick="removeLateEntry('${e.id}')"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>
      </div>`).join("")}</div>`
      : `<p class="fine" style="text-align:left;margin:10px 0 0;">No late entries on this rota. Tap <b>Late entry</b> to add one, or import the overtime spreadsheet: claims from earlier months are offered here.</p>`}
  </div>`;
}
const _renderRotaLate = renderRota;
renderRota = function(){ _renderRotaLate(); renderLateCard(); };

/* ---------- add / edit by hand ---------- */
function staffChoices(){
  const out = [];
  ROLES.concat(CONS).forEach(r=>{
    const names = [S.names[r.key], ...((S.changes[r.key]||[]).map(c=>c.name))].filter(Boolean);
    names.forEach(n=>{ if(!out.some(o=>o.name===n)) out.push({name:n, key:r.key, post:roleLabel(r)}); });
  });
  return out;
}
async function addLateEntry(prefill){
  if(!S.built){ toast("Generate the rota first"); return; }
  const p = Object.assign({type:"REG", from:"08:00", to:"16:00", date:"", name:"", note:""}, prefill||{});
  const staff = staffChoices(), known = staff.some(s=>s.name===p.name);
  const opts = (grp)=>LATE_TYPES.filter(t=>t.grp===grp).map(t=>`<option value="${t.v}"${t.v===p.type?" selected":""}>${t.long}</option>`).join("");
  const html = `
    <label class="field"><span class="lbl">Doctor</span><select id="le-doc">
      ${staff.map(s=>`<option value="${escHtml(s.name)}"${s.name===p.name?" selected":""}>${escHtml(s.name)} (${escHtml(s.post)})</option>`).join("")}
      <option value="__other"${p.name&&!known?" selected":""}>Someone else (type the name)</option></select></label>
    <label class="field" id="le-other-wrap"${p.name&&!known?"":" hidden"}><span class="lbl">Name</span><input type="text" id="le-other" value="${escHtml(known?"":p.name)}" placeholder="e.g. Dr. J. Brown"></label>
    <label class="field"><span class="lbl">What was worked</span><select id="le-type">
      ${opts(undefined)}<optgroup label="Day off worked">${opts("Day off worked")}</optgroup><optgroup label="Overtime">${opts("Overtime")}</optgroup></select></label>
    <label class="field"><span class="lbl">Date worked</span><input type="date" id="le-date" value="${p.date}"></label>
    <div class="row2"><label class="field"><span class="lbl">From</span><input type="time" id="le-from" value="${p.from}"></label>
      <label class="field"><span class="lbl">To</span><input type="time" id="le-to" value="${p.to}"></label></div>
    <label class="field"><span class="lbl">Note (optional)</span><input type="text" id="le-note" value="${escHtml(p.note)}" placeholder="e.g. phoned in 3 Dec"></label>
    <p class="fine" id="le-hint" style="text-align:left;"></p>`;
  const buttons = p.id ? [{label:"Save changes", value:"ok", primary:true}] : [{label:"Add to late entries", value:"ok", primary:true},{label:"Add, then enter another", value:"more"}];
  const go = choose(p.id ? "Edit late entry" : `Late entry${(S.late||[]).length?` (${S.late.length} already on this rota)`:""}`, html, [...buttons, {label:"Cancel", value:null, ghost:true}]);
  // live behaviour: "someone else", and default hours for each type
  const doc = $id("le-doc"), type = $id("le-type");
  doc.onchange = ()=>{ $id("le-other-wrap").hidden = doc.value!=="__other"; clearErr(); };
  const hint = ()=>{ const t = lateType(type.value); $id("le-hint").textContent = t.ot ? "Overtime: must end at 6 pm or later (or after midnight), and not on that person's duty day." : ""; };
  type.onchange = ()=>{ const t = lateType(type.value); $id("le-from").value = t.from; $id("le-to").value = t.to; hint(); clearErr(); };
  hint();
  // Problems are shown INSIDE this box (a message behind it can't be seen). Warnings can be
  // overridden by pressing the button again; only real mistakes block.
  $id("le-hint").insertAdjacentHTML("afterend", '<p class="le-err" id="le-err" hidden></p>');
  let warned = "";
  function clearErr(){ const el = $id("le-err"); if(el){ el.hidden = true; el.textContent = ""; } warned = ""; }
  ["le-date","le-from","le-to","le-other"].forEach(id=>{ const el = $id(id); if(el) el.addEventListener("input", clearErr); });
  const read = ()=>{
    const e = {id:p.id || (Date.now().toString(36)+Math.random().toString(36).slice(2,6)), src:p.src||"manual",
      name: doc.value==="__other" ? $id("le-other").value.trim() : doc.value, type:type.value, date:$id("le-date").value,
      from:$id("le-from").value, to:$id("le-to").value, note:$id("le-note").value.trim()};
    const who = staff.find(s=>s.name===e.name); e.key = who ? who.key : ""; e.post = who ? who.post : "";
    return e;
  };
  const problem = e=>{
    if(!e.name) return {block:"Choose or type the doctor's name."};
    if(!e.date) return {block:"Enter the date worked."};
    const t = lateType(e.type);
    if(t.ot){
      if(!e.to) return {block:"Enter the time the overtime ended."};
      const [h] = e.to.split(":").map(Number);
      if(!isOvertimeTime(h,0)) return {block:`It ended at ${e.to}. Overtime must end at 6 pm or later (or after midnight). If this was a normal day, choose "Regular work hours" instead.`};
    }
    if((S.late||[]).some(x=>x.id!==e.id && x.date===e.date && normName(x.name)===normName(e.name) && x.type===e.type && x.from===e.from && x.to===e.to))
      return {block:"This exact entry is already on the list."};
    if(e.date >= iso(S.days[0].date)) return {warn:`${lateDayStr(e.date)} is also on this month's rota. Usually you'd tap that day on the rota instead. Press the button again to add it as a late entry anyway.`};
    const chk = e.key ? checkAgainstSaved(e.date, e.key, e.name) : null;
    if(chk && t.ot && chk.duty) return {warn:`${lateDayStr(e.date)} was ${e.name}'s duty day on the ${chk.label} rota, and overtime isn't normally payable on a duty session. Press the button again to add it anyway.`};
    if(chk && t.ot && chk.hasOvt) return {warn:`The ${chk.label} rota already shows overtime for ${e.name} on that day. Press the button again to add it anyway.`};
    return null;
  };
  const showErr = msg=>{ const el = $id("le-err"); el.textContent = msg; el.hidden = false; el.scrollIntoView({block:"nearest"}); };
  $id("dlg-actions").querySelectorAll("button").forEach(btn=>{
    if(btn.textContent==="Cancel") return;
    const done = btn.onclick;
    btn.onclick = ()=>{
      const e = read(), pr = problem(e);
      if(pr && pr.block){ showErr(pr.block); return; }
      if(pr && pr.warn && warned!==pr.warn){ warned = pr.warn; showErr(pr.warn); return; }
      done();
    };
  });
  const choice = await go;
  if(choice!=="ok" && choice!=="more") return;
  const e = read();
  S.late = (S.late||[]).filter(x=>x.id!==e.id).concat(e); S.lateFor = `${S.year}-${S.month}`;
  autoSave(); renderLateCard();
  if(choice==="more"){ toast(`Added ✓ (${S.late.length} late entr${S.late.length===1?"y":"ies"}). Enter the next one.`); addLateEntry({type:e.type, from:e.from, to:e.to}); return; }
  toast(p.id ? "Late entry updated ✓" : `Late entry added ✓ (${S.late.length} on this rota)`);
}
function editLateEntry(id){ const e = (S.late||[]).find(x=>x.id===id); if(e) addLateEntry({...e}); }
async function removeLateEntry(id){
  const e = (S.late||[]).find(x=>x.id===id); if(!e) return;
  const ok = await choose("Remove this late entry?", `<p>${escHtml(e.name)} · ${lateDayStr(e.date)} · ${escHtml(lateType(e.type).short)}</p>`, [{label:"Remove", value:true, primary:true},{label:"Cancel", value:false, ghost:true}]);
  if(!ok) return;
  S.late = S.late.filter(x=>x.id!==id); autoSave(); renderLateCard(); toast("Late entry removed");
}

/* ---------- from the Google Form spreadsheet ---------- */
let LATE_CANDS = [], LATE_HDR = [], LATE_OLD = [];
function lateCandidate(c){
  const cutoff = new Date(S.year, S.month - LATE_LOOKBACK_MONTHS, 1);
  if(c.date < cutoff && !c.belowRed) return false;   // no red line: only last month is considered
  const posCol = LATE_HDR.findIndex(h=>h.includes("job position")); const mm = matchStaff(c.raw, iso(c.date), posCol>=0 ? c.row[posCol] : ""); if(!mm.key) { LATE_CANDS.push({raw:c.raw, name:String(c.raw).trim(), date:iso(c.date), from:"", to:c.end, ts:c.ts?`${c.ts.getDate()} ${MON3[c.ts.getMonth()]}`:"", type:"+", status:"noname", why:"name not on this rota: tick to add it under this spelling"}); return true; }
  const isoD = iso(c.date), name = S.names[mm.key];
  const startCol = LATE_HDR.findIndex(h=>h.includes("start") && h.includes("time") && !h.includes("date"));   // a start TIME column, if the form has one
  const st = startCol>=0 ? readEndTime(c.row[startCol]) : null;
  const from = st ? `${String(st.h).padStart(2,"0")}:${String(st.mi).padStart(2,"0")}` : "";
  const ts = c.ts ? `${c.ts.getDate()} ${MON3[c.ts.getMonth()]}` : "";
  const cand = {raw:c.raw, key:mm.key, name, post:roleLabelOf(mm.key), date:isoD, from, to:c.end, ts};
  if(LATE_CANDS.some(x=>x.key===mm.key && x.date===isoD)) return true;   // one per person per day
  if((S.late||[]).some(x=>x.date===isoD && normName(x.name)===normName(name))){ cand.status = "listed"; cand.why = "already in this rota's late entries"; }
  else { const other = listedElsewhere(isoD, name); if(other){ cand.status = "listed"; cand.why = `already a late entry on the ${other} rota`; } }
  if(!cand.status){
    const chk = checkAgainstSaved(isoD, mm.key, name);
    if(!chk){ cand.status = "unchecked"; cand.type = "+"; cand.why = c.belowRed ? "" : "that month's rota isn't on this device"; }
    else if(chk.duty){ cand.status = "duty"; cand.why = `duty day on the ${chk.label} rota: overtime not payable`; }
    else if(chk.hasOvt){ cand.status = "paid"; cand.why = `already on the ${chk.label} rota`; }
    else { cand.status = c.belowRed ? "unchecked" : "missed"; cand.type = chk.sym==="*" ? "*+" : chk.sym==="**" ? "**+" : "+"; cand.why = `not on the ${chk.label} rota`; }
  }
  LATE_CANDS.push(cand); return true;
}
const _processOvtRowsLate = processOvtRows;
processOvtRows = function(rows){
  LATE_CANDS = []; LATE_OLD = []; LATE_HDR = (rows[0]||[]).map(x=>String(x||"").toLowerCase());
  _processOvtRowsLate(rows);
  if(LATE_OLD.length){
    const since = new Date(S.year, S.month - LATE_LOOKBACK_MONTHS, 1);
    const box = `<div class="old-box"><b>⛔ ${LATE_OLD.length} claim${LATE_OLD.length===1?"":"s"} thrown out: dated before ${MONTHS[since.getMonth()]} ${since.getFullYear()}</b>
      <p>Only overtime done since the last rota (${MONTHS[since.getMonth()]} ${since.getFullYear()} onward) is accepted. These were sent in late and are not added:</p>
      ${LATE_OLD.sort((a,b)=>a.date<b.date?-1:1).map(o=>`<div class="old-row">${escHtml(o.raw)} — ${lateDayStr(o.date)}, ended ${o.end}${o.ts?` <i>(submitted ${o.ts})</i>`:""}</div>`).join("")}
      <p class="fine" style="text-align:left;margin-top:6px;">If one of these must be paid, add it yourself with <b>+ Late entry</b> under the rota.</p></div>`;
    const ri = document.querySelector("#ovtContent .red-info");
    ri ? ri.insertAdjacentHTML("afterend", box) : $id("ovtContent").insertAdjacentHTML("afterbegin", box);
  }
  if(!LATE_CANDS.length) return;
  const red = !!window.OVT_RED_INFO;
  const pick = LATE_CANDS.filter(c=>red ? c.status!=="listed" : (c.status==="missed"||c.status==="unchecked"));
  const other = LATE_CANDS.filter(c=>!pick.includes(c));
  if(!pick.length && !other.length) return;
  const first = S.days[0].date, firstStr = `${DAYS[wd(first)]} ${first.getDate()} ${MON3[first.getMonth()]}`;
  const lastMonthStart = new Date(S.year, S.month-1, 1);
  let h = `<div class="late-sec before-box"><b>${pick.length} claim${pick.length===1?"":"s"} dated BEFORE this rota (before ${firstStr}): not added</b>
    <p>This rota only takes overtime done between its own dates. These are earlier claims. Leave them for the doctor to send you separately, or tick any you accept and they go in the <b>Late entries</b> table at the bottom of the rota.</p>`;
  if(pick.length){
    const byMonth = {};
    pick.forEach(c=>{ const d = isoToDate(c.date), k = `${d.getFullYear()}-${String(d.getMonth()).padStart(2,"0")}`; (byMonth[k] = byMonth[k] || {label:`${MONTHS[d.getMonth()]} ${d.getFullYear()}`, old:d<lastMonthStart, items:[]}).items.push(c); });
    Object.keys(byMonth).sort().reverse().forEach(k=>{
      const g = byMonth[k];
      h += `<div class="late-month${g.old?" old":""}" data-m="${k}"><div class="late-mh"><b>${g.label}</b> · ${g.items.length} claim${g.items.length===1?"":"s"}${g.old?' <span class="old-tag">months old</span>':""}
        <button class="btn btn-out tap" style="padding:4px 10px;font-size:12px;" onclick="this.closest('.late-month').querySelectorAll('[data-lc]').forEach(x=>x.checked=true)">Tick all in ${MONTHS[+k.slice(5)]}</button></div>`;
      g.items.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:String(a.name).localeCompare(b.name)).forEach(c=>{
        const note = c.status==="duty"||c.status==="paid"||c.status==="noname" ? c.why : (c.why||"");
        h += `<label class="late-cand"><input type="checkbox" data-lc="${LATE_CANDS.indexOf(c)}"${!red&&c.status==="missed"?" checked":""}>
        <span><b>${escHtml(c.name)}</b> — ${lateDayStr(c.date)}, ${escHtml(lateHours(c))} → <b>${c.type}</b>${c.ts?` <i>(submitted ${c.ts})</i>`:""}${note?`<br><small>${escHtml(note)}</small>`:""}</span></label>`; });
      h += `</div>`;
    });
    h += `<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button class="btn btn-out tap" onclick="document.querySelectorAll('#ovtContent [data-lc]').forEach(x=>x.checked=false)">Untick all</button>
      <button class="btn btn-sky tap" style="flex:1" onclick="addTickedLate()">Add ticked to the Late entries table</button></div>`;
  }
  if(other.length){
    h += `<details style="margin-top:10px;font-size:12px;"><summary>${other.length} already in the Late entries table</summary>`;
    other.forEach(c=>{ h += `<div style="padding:5px 10px;border-bottom:1px solid var(--line);color:var(--muted);">${escHtml(c.name||c.raw)} — ${lateDayStr(c.date)}: ${escHtml(c.why)}</div>`; });
    h += `</details>`;
  }
  h += `</div>`;
  // straight after the red-line note, so it's seen before the list of applied overtime
  const ri = document.querySelector("#ovtContent .red-info");
  ri ? ri.insertAdjacentHTML("afterend", h) : $id("ovtContent").insertAdjacentHTML("afterbegin", h);
};
function addTickedLate(){
  let n = 0;
  document.querySelectorAll("#ovtContent [data-lc]:checked").forEach(cb=>{
    const c = LATE_CANDS[+cb.dataset.lc]; if(!c) return;
    if((S.late||[]).some(x=>x.date===c.date && normName(x.name)===normName(c.name))) return;
    S.late = (S.late||[]).concat({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6), src:"form", name:c.name, key:c.key, post:c.post,
      type:c.type||"+", date:c.date, from:c.from, to:c.to, note:c.ts?`form submitted ${c.ts}`:""});
    n++;
  });
  S.lateFor = `${S.year}-${S.month}`; autoSave(); renderLateCard(); closeOvt();
  toast(n ? `${n} late entr${n===1?"y":"ies"} added ✓` : "Nothing ticked");
}

/* ---------- printed rota, PDF, Excel ---------- */
const LATE_TITLE = "LATE ENTRIES (work from earlier months missed off that month's rota)";
const LATE_HEAD = ["DOCTOR","POST","DATE","DAY","HOURS","ENTRY","NOTE"];
const lateIsDuty = e=>e.type==="RD" || e.type==="$";   // duty entries print in bold, as duty rows do on the rota
function lateRowsPlain(){ return lateSorted().map(e=>{ const d = isoToDate(e.date);
  const r = [e.name, e.post||"", `${String(d.getDate()).padStart(2,"0")}-${MON3[d.getMonth()]}-${d.getFullYear()}`, DAYFULL[wd(d)], lateHours(e), lateType(e.type).long, e.note||""]; r.bold = lateIsDuty(e); return r; }); }
function lateOutputHTML(){
  const rows = lateRowsPlain(); if(!rows.length) return "";
  return `<div class="ptitle" style="font-size:12px;margin-top:14px;text-align:left;">${LATE_TITLE}</div>
    <table class="ptable"><thead><tr>${LATE_HEAD.map(h=>`<th>${h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r=>`<tr>${r.map(c=>`<td class="nm${r.bold?" b":""}">${escHtml(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
function lateExcelRows(B,P){
  const rows = lateRowsPlain(); if(!rows.length) return [];
  // spread over the sheet's 10 columns: doctor | post | date | day | hours | entry (3 cols wide) | note
  return [[], [B(LATE_TITLE)], ["DOCTOR","POST","DATE","DAY","HOURS","ENTRY","","","NOTE"].map(x=>B(x)),
    ...rows.map(r=>{ const X = r.bold ? B : P; return [X(r[0]),X(r[1]),X(r[2]),X(r[3]),X(r[4]),X(r[5]),P(""),P(""),X(r[6])]; })];
}
function latePdfTable(doc, startY, M, W, H){
  const rows = lateRowsPlain(); if(!rows.length) return startY;
  let y = startY + 12; if(y > H - M - 60){ doc.addPage(); y = M + 14; }
  doc.setFont("helvetica","bold"); doc.setFontSize(9); doc.text(LATE_TITLE, M, y);
  doc.autoTable({startY:y+4, head:[LATE_HEAD], body:rows.map(r=>r.map(c=>({content:c, styles:{fontStyle:r.bold?"bold":"normal"}}))), theme:"grid", margin:{left:M, right:M, bottom:M},
    styles:{font:"helvetica", fontSize:7.4, textColor:0, lineColor:0, lineWidth:0.5, cellPadding:2},
    headStyles:{fillColor:[232,232,232], textColor:0, fontStyle:"bold"}});
  return doc.lastAutoTable.finalY;
}

/* ============ saving files ============ */
const IS_ANDROID = /Android/i.test(navigator.userAgent);
const ANDROID_SAVE_TIP = "To choose where files go, turn on “Ask where to save files” in Chrome: ⋮ → Settings → Downloads.";
function downloadBlob(blob, name){
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}
function pickerTypes(name){
  return name.endsWith(".pdf") ? [{description:"PDF document", accept:{"application/pdf":[".pdf"]}}]
                               : [{description:"Excel workbook", accept:{[XLSX_MIME]:[".xlsx"]}}];
}
async function saveBlob(blob, name){
  if(window.showSaveFilePicker){
    try{
      const h = await window.showSaveFilePicker({suggestedName:name, types:pickerTypes(name), id:"rotapro-save", startIn:"documents"});
      const w = await h.createWritable(); await w.write(blob); await w.close(); return "saved";
    }catch(e){ if(e.name==="AbortError") return "cancelled"; }
  }
  downloadBlob(blob, name); return "downloaded";
}
async function saveFiles(files){
  if(files.length===1) return saveBlob(files[0], files[0].name);
  if(window.showDirectoryPicker){
    try{
      const dir = await window.showDirectoryPicker({mode:"readwrite", id:"rotapro-save", startIn:"documents"});
      for(const f of files){ const h = await dir.getFileHandle(f.name, {create:true}); const w = await h.createWritable(); await w.write(f); await w.close(); }
      return "saved";
    }catch(e){ if(e.name==="AbortError") return "cancelled"; }
  }
  files.forEach((f,i)=>setTimeout(()=>downloadBlob(f, f.name), i*350));
  return "downloaded";
}
function savedToast(what, how){
  if(how==="saved") toast(`${what} saved ✓`);
  else if(how==="downloaded") toast(`${what} saved to Downloads ✓`);
}

/* ============ Excel and PDF files ============ */
function excelFile(){
  const r = makeExcelBook(); if(!r) return null;
  const buf = XLSX.write(r.wb, {bookType:"xlsx", type:"array"});
  return new File([buf], r.fname, {type:XLSX_MIME});
}
async function downloadExcel(){ const f = excelFile(); if(f) savedToast("Excel file", await saveBlob(f, f.name)); }

// one printed row's ten cells, worked out exactly as the preview / print does
function rotaCells(d){
  const isoD = iso(d.date), w = wd(d.date), hol = isHoliday(isoD);
  const out = [{t:`${String(d.date.getDate()).padStart(2,"0")}-${MON3[d.date.getMonth()]}`, b:d.duty}, {t:DAYFULL[w], b:d.duty}];
  ROLES.forEach(r=>{
    const nm = nameOn(isoD, r.key);
    if(!nm){ const {ext,sym} = getE(isoD, r.key); out.push(sym==="$"&&ext ? {t:`${ext} $${hol?" Ⓗ":""}`, b:d.duty} : {t:"", b:false}); return; }
    const {sym,ovt,cover,mark} = getE(isoD, r.key);
    const isLv = ["DOH","DL","VL","SL","EDL"].includes(sym);
    out.push({t:cellText(nm,sym,ovt,cover,mark,d.duty,hol), b:d.duty && (!isLv || !!cover)});
  });
  CONS.forEach(r=>{
    const {sym,mark} = getE(isoD, r.key);
    out.push({t:cellText(S.names[r.key], ["DL","VL","SL","EDL"].includes(sym)?sym:"", "", "", mark, false, hol), b:true});
  });
  return out;
}
function pdfFileName(){ return `${filePrefix()}_${MONTHS[S.month].toUpperCase()}_${S.year}_rota_BW.pdf`; }
function buildPdfFile(){
  if(!S.built){ toast("Generate the rota first"); return null; }
  if(!window.jspdf){ toast("The PDF maker didn't load. Reopen the app and try again."); return null; }
  const pdfText = s => String(s).replace(/Ⓗ/g, "(H)");   // the built-in PDF font has no Ⓗ
  const doc = new window.jspdf.jsPDF({orientation:"landscape", unit:"pt", format:"legal"});
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 18;
  doc.setTextColor(0); doc.setFont("helvetica","bold"); doc.setFontSize(15);
  doc.text(rotaTitle(), W/2, M+12, {align:"center"});
  doc.setFontSize(11); doc.text(`${MONTHS[S.month]} ${S.year}  |  ${hospitalName()}`, W/2, M+27, {align:"center"});
  doc.setFont("helvetica","normal"); doc.setFontSize(6.6);
  const legend = [
    "BOLD ROW = Emergency Duty (8am–8am next day)  |  Plain row = Regular hours (8am–4pm)",
    "NAME = No overtime  |  NAME+ = Overtime on regular day  |  NAME*+ = Overtime on Day Off 1 (Sat rate)  |  NAME**+ = Overtime on Day Off 2 (Sun rate)",
    "* = Day Off 1 worked (Sat rate)  |  ** = Day Off 2 worked (Sun rate)  |  DOH = Day Off Honoured (stayed home)  |  DL = Dept Leave  |  VL = Vacation Leave  |  SL = Sick Leave  |  EDL = Emergency Dept Leave",
    "(EOR) = End of Rotation  |  (SF) = Switched Firms  |  (AD) = Assumed Duties  |  (ROD) = Resumption of Duties  |  $ = emergency duty session (bracketed grade after a name = covering doctor's actual rank, if different)  |  (H) = Public Holiday worked",
  ];
  let y = M+37; legend.forEach(l=>{ doc.splitTextToSize(l, W-2*M).forEach(part=>{ doc.text(part, M, y); y += 7.4; }); });
  const wch = [11,14,20,20,20,20,20,20,14,16], scale = (W-2*M)/wch.reduce((a,c)=>a+c,0);
  const columnStyles = {}; wch.forEach((w,i)=>{ columnStyles[i] = {cellWidth:w*scale, halign:(i>=2&&i<=7)?"left":"center"}; });
  const body = [];
  S.days.forEach((d,i)=>{
    if(wd(d.date)===0 && i>0) body.push([{content:"", colSpan:10, styles:{fillColor:[153,153,153], fontSize:1, minCellHeight:3, cellPadding:0}}]);
    body.push(rotaCells(d).map(c=>({content:pdfText(c.t), styles:{fontStyle:c.b?"bold":"normal", fillColor:d.duty?[255,253,231]:[255,255,255]}})));
  });
  // Fit the whole rota on one page: 6-week months use the normal size, longer ones shrink a little.
  const weeks = S.days.length/7, rowsNeeded = S.days.length + 1 + (weeks-1)*0.35;
  const avail = (H - M - 22) - (y + 2);
  let fs = 7.4, pad = 1.15;
  if(rowsNeeded*(fs*1.15 + 2*pad) > avail*0.95){ pad = 0.8; fs = Math.max(5.5, ((avail*0.95)/rowsNeeded - 2*pad)/1.15); }
  doc.autoTable({
    startY: y+2, head:[["DATE","DAY","INTERN #1","INTERN #2","SHO","MO1","MO1","MO2","CON","CON"]], body, theme:"grid",
    margin:{left:M, right:M, bottom:M},
    styles:{font:"helvetica", fontSize:fs, textColor:0, lineColor:0, lineWidth:0.5, cellPadding:pad, valign:"middle", overflow:"linebreak"},
    headStyles:{fillColor:[232,232,232], textColor:0, fontStyle:"bold", halign:"center"},
    columnStyles,
  });
  let fy = latePdfTable(doc, doc.lastAutoTable.finalY, M, W, H) + 14;
  if(fy > H-M){ doc.addPage(); fy = M+20; }
  doc.setFont("helvetica","normal"); doc.setFontSize(8.5);
  doc.text("Prepared by: ___________________________", M, fy);
  doc.text("Date: ____________________", W/2, fy, {align:"center"});
  doc.text("Approved by: ___________________________", W-M, fy, {align:"right"});
  doc.setProperties({title:`${rotaTitle()} – ${MONTHS[S.month]} ${S.year}`, creator:"Rota Pro"});
  return new File([doc.output("blob")], pdfFileName(), {type:"application/pdf"});
}
async function downloadPdf(){ const f = buildPdfFile(); if(f) savedToast("PDF", await saveBlob(f, f.name)); }

/* ============ export screen ============ */
function renderExport(){
  renderPreview();
  if(!S.built) return;
  const issues = runAudit(), duty = S.days.filter(d=>d.duty).length;
  $id("export-sub").textContent = `${MONTHS[S.month]} ${S.year} · ${Math.ceil(S.days.length/7)} weeks · ${duty} duty days · ${issues.length ? issues.length+" check issue"+(issues.length>1?"s":"") : "all checks pass ✓"}`;
  const st = proSettings();
  $id("att-pdf").checked = st.attachPdf==="1"; $id("att-xlsx").checked = st.attachXlsx==="1";
  const shP = canShareOne(new File([""],"x.pdf",{type:"application/pdf"})), shX = canShareOne(new File([""],"x.xlsx",{type:XLSX_MIME}));
  $id("share-help").innerHTML = (shP && shX)
    ? "Tap <b>Share the rota</b> and choose <b>WhatsApp</b>, <b>Gmail</b>, <b>Outlook</b>, <b>Drive</b> or another app. The ticked files go with it."
    : shP ? "Tap <b>Share the rota</b> and choose WhatsApp, Gmail, Drive or another app. On this device the <b>PDF</b> can be shared but the <b>Excel</b> file can't, so if Excel is ticked the app asks what you'd like to do."
    : "This browser can't open the share menu with files. Tap <b>Share the rota</b> to save the files instead and send them yourself.";
}
["att-pdf","att-xlsx"].forEach(id=>$id(id).addEventListener("change", ()=>{
  const st = proSettings(); st.attachPdf = $id("att-pdf").checked?"1":"0"; st.attachXlsx = $id("att-xlsx").checked?"1":"0"; saveProSettings(st);
}));

/* ============ sharing (same tested approach as OT List Pro) ============ */
function excelRefusedHere(){ try{ return localStorage.getItem("rotapro.excelShareRefused")==="1"; }catch(_){ return false; } }
function markExcelRefused(){ try{ localStorage.setItem("rotapro.excelShareRefused","1"); }catch(_){} }
// Android browsers say Excel can be shared, then refuse it ("Permission denied").
function canShareOne(f){
  if(f.name.endsWith(".xlsx") && (IS_ANDROID || excelRefusedHere())) return false;
  try{ return !!(navigator.canShare && navigator.canShare({files:[f]})); }catch(e){ return false; }
}
function choose(title, html, options){
  return new Promise(resolve=>{
    const d = $id("dlg"); let done = false;
    const finish = v=>{ if(done) return; done = true; if(d.open) d.close(); resolve(v); };
    $id("dlg-title").textContent = title; $id("dlg-body").innerHTML = html;
    const box = $id("dlg-actions"); box.innerHTML = "";
    options.forEach(o=>{
      const b = document.createElement("button");
      b.className = "btn tap " + (o.primary ? "btn-sky" : o.ghost ? "btn-ghost" : "btn-out");
      b.textContent = o.label; b.onclick = ()=>finish(o.value); box.appendChild(b);
    });
    d.oncancel = e=>{ e.preventDefault(); finish(null); };
    d.showModal();
  });
}
function shareSubject(){ return `${titleCase(rotaTitle())} – ${MONTHS[S.month]} ${S.year}`; }
function shareBody(){
  const f = S.days[0].date, l = S.days[S.days.length-1].date, fmt = d=>`${d.getDate()} ${MON3[d.getMonth()]}`;
  return `Good day,\n\nPlease find attached the ${titleCase(rotaTitle())} for ${MONTHS[S.month]} ${S.year} (${fmt(f)} – ${fmt(l)}).\n\nRegards,\n${proSettings().user||""}`.trimEnd();
}
function noteShareProblem(e){
  const msg = `${e && e.name || "Error"}: ${e && e.message || "no details"}`;
  try{ localStorage.setItem("rotapro.lastShareError", new Date().toLocaleString()+" · "+msg); }catch(_){}
  return msg;
}
// Some devices refuse a file when the subject/message has long dashes or line breaks: try simpler versions, remember what works.
const SHARE_STYLES = [
  {id:"full",     label:"subject and message",                 make:f=>({files:f, title:shareSubject(), text:shareBody()})},
  {id:"plain",    label:"subject and message (plain hyphens)", make:f=>({files:f, title:shareSubject().replace(/[–—]/g,"-"), text:shareBody().replace(/[–—]/g,"-")})},
  {id:"oneline",  label:"subject and message (single line)",   make:f=>({files:f, title:shareSubject().replace(/[–—]/g,"-"), text:shareBody().replace(/[–—]/g,"-").replace(/\s*\n+\s*/g," ")})},
  {id:"subject",  label:"subject only",                        make:f=>({files:f, title:shareSubject().replace(/[–—]/g,"-")})},
  {id:"fileonly", label:"file only",                           make:f=>({files:f})},
];
function shareStyleHere(){ try{ return localStorage.getItem("rotapro.shareStyle"); }catch(_){ return null; } }
async function tryShare(files){
  const known = shareStyleHere();
  const order = known ? [SHARE_STYLES.find(x=>x.id===known), ...SHARE_STYLES.filter(x=>x.id!==known)].filter(Boolean) : SHARE_STYLES;
  let last;
  for(const st of order){
    try{ await navigator.share(st.make(files)); try{ localStorage.setItem("rotapro.shareStyle", st.id); }catch(_){} return "shared"; }
    catch(e){ if(e.name==="AbortError") return "closed"; last = e; }
  }
  return last;
}
const kindOf = f=> f.name.endsWith(".pdf") ? "PDF" : "Excel file";
async function shareFiles(files){
  let r = await tryShare(files);
  if(r==="shared" || r==="closed") return;
  const xl = files.filter(f=>f.name.endsWith(".xlsx")), rest = files.filter(f=>!f.name.endsWith(".xlsx"));
  if(r && r.name==="NotAllowedError" && xl.length && rest.length){ noteShareProblem(r); markExcelRefused(); return partialShare(rest, xl); }
  const go = await choose("Open the share menu", "<p>Tap <b>Share</b>, then choose WhatsApp, Gmail, Drive or another app.</p>",
    [{label:"Share", value:true, primary:true},{label:"Cancel", value:false, ghost:true}]);
  if(!go) return;
  r = await tryShare(files);
  if(r==="shared" || r==="closed") return;
  const msg = noteShareProblem(r);
  const next = await choose("The share menu didn't open",
    `<p>This device refused to open the share menu.</p><p class="errline">Reason given: <code>${escHtml(msg)}</code></p><p>You can save the files instead and send them yourself.</p>`,
    [{label:"Save the files instead", value:"save", primary:true},{label:"Close", value:null, ghost:true}]);
  if(next==="save") savedToast("Files", await saveFiles(files));
}
async function partialShare(ok, blocked){
  const okN = ok.map(kindOf).join(" and "), blN = blocked.map(kindOf).join(" and ");
  const choice = await choose(`The ${blN} can't be shared from here`,
    `<p>This device lets the app share the <b>${okN}</b>, but not the <b>${blN}</b>.</p><p>What would you like to do?</p>`,
    [{label:`Share the ${okN} only`, value:"ok", primary:true},{label:`Save the ${blN}, then share`, value:"save"},{label:"Cancel", value:null, ghost:true}]);
  if(!choice) return;
  if(choice==="save"){
    const how = await saveFiles(blocked); if(how==="cancelled") return;
    const go = await choose(`${blN.charAt(0).toUpperCase()+blN.slice(1)} saved`,
      `<p>${how==="downloaded" ? `It's in your <b>Downloads</b> folder.${IS_ANDROID?" "+ANDROID_SAVE_TIP:""}` : "It's in the folder you chose."}</p><p>Next, the share menu opens with the <b>${okN}</b>. If you choose email, add the saved <b>${blN}</b> with the paper-clip button.</p>`,
      [{label:"Share", value:true, primary:true},{label:"Cancel", value:false, ghost:true}]);
    if(!go) return;
  }
  return shareFiles(ok);
}
const UA = navigator.userAgent;
const IS_ANDROID_CHROME = IS_ANDROID && /Chrome\//.test(UA) && !/SamsungBrowser|EdgA|OPR|Firefox|; wv\)/.test(UA);
function browserName(){
  return /SamsungBrowser/.test(UA) ? "Samsung Internet" : /EdgA?\//.test(UA) ? "Microsoft Edge" : /Firefox\//.test(UA) ? "Firefox"
       : /OPR\//.test(UA) ? "Opera" : /; wv\)/.test(UA) ? "an in-app browser" : /Chrome\//.test(UA) ? "Chrome" : /Safari\//.test(UA) ? "Safari" : "this browser";
}
$id("sharebtn").addEventListener("click", async ()=>{
  if(!S.built){ toast("Generate the rota first"); return; }
  const wantP = $id("att-pdf").checked, wantX = $id("att-xlsx").checked;
  if(!wantP && !wantX){ toast("Tick PDF, Excel or both"); return; }
  const files = [];
  if(wantP){ const f = buildPdfFile(); if(!f) return; files.push(f); }
  if(wantX){ const f = excelFile(); if(!f) return; files.push(f); }
  if(await desktopSendChoice(files)) return;
  const ok = files.filter(canShareOne), blocked = files.filter(f=>!canShareOne(f));
  if(!blocked.length){ await shareFiles(files); return; }
  if(ok.length){ await partialShare(ok, blocked); return; }
  const blN = blocked.map(kindOf).join(" and ");
  if(IS_ANDROID && !IS_ANDROID_CHROME){
    const c = await choose("The share menu isn't available here",
      `<p>Rota Pro is running in <b>${browserName()}</b>, which doesn't let apps share files. In <b>Chrome</b> it can share to WhatsApp, Gmail, Drive and more.</p>`,
      [{label:"Open in Chrome", value:"chrome", primary:true},{label:`Save the ${blN} instead`, value:"save"},{label:"Cancel", value:null, ghost:true}]);
    if(c==="chrome"){ location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(location.href.split("#")[0])};end`; return; }
    if(c==="save") savedToast("Files", await saveFiles(files));
    return;
  }
  const c = await choose("The share menu isn't available here",
    `<p>This browser doesn't let apps share files. Save the <b>${blN}</b> to a folder you choose and send ${files.length>1?"them":"it"} yourself.</p>`,
    [{label:`Save the ${blN}`, value:true, primary:true},{label:"Cancel", value:null, ghost:true}]);
  if(c) savedToast("Files", await saveFiles(files));
});

/* ============ Install card: shown while the app is open as an ordinary browser tab ============ */
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
const IS_DESKTOP = !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !IS_IOS;
function isInstalled(){ return matchMedia("(display-mode: standalone)").matches || navigator.standalone===true; }
function renderInstallCard(){
  const el = $id("install-card"); if(!el) return;
  let dismissed = 0; try{ dismissed = +localStorage.getItem("rotapro.installDismissed") || 0; }catch(_){}
  if(isInstalled() || Date.now()-dismissed < 7*864e5){ el.hidden = true; return; }
  const ua = navigator.userAgent, android = /Android/.test(ua);
  let steps = "";
  if(installEvt) steps = "";
  else if(android && !IS_ANDROID_CHROME) steps = `This page is open in <b>${browserName()}</b>. Open it in <b>Chrome</b>, then tap <b>⋮</b> → <b>Install app</b>.`;
  else if(android) steps = "In Chrome, tap <b>⋮</b> (top right) → <b>Install app</b>. If you only see <b>Add to Home screen</b>, tap it and choose <b>Install</b>.";
  else if(IS_IOS) steps = "In Safari, tap the <b>Share</b> button → <b>Add to Home Screen</b>.";
  else if(/Edg\//.test(ua)) steps = "In Edge, click <b>⋯</b> (top right) → <b>Apps</b> → <b>Install this site as an app</b>.";
  else steps = "Click the <b>install icon</b> at the right end of the address bar, or <b>⋮</b> → <b>Cast, save and share</b> → <b>Install page as app</b>.";
  const btn = installEvt ? `<button class="btn btn-sky tap" data-install>Install</button>`
            : (android && !IS_ANDROID_CHROME) ? `<button class="btn btn-sky tap" data-openchrome>Open in Chrome</button>` : "";
  el.innerHTML = `<div class="ic-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 7v7m0 0l-3-3m3 3l3-3M10 18h4"/></svg></div>
    <div class="ic-text"><b>Install Rota Pro as an app</b>
      <span>It's open as a web page right now, so you see the browser's address bar and menus. Installed, it gets its own icon and a clean full-screen window, and it works offline.</span>
      ${steps ? `<span class="ic-steps">${steps}</span>` : ""}</div>
    <div class="ic-actions">${btn}<button class="btn btn-ghost tap" data-install-dismiss>Not now</button></div>`;
  el.hidden = false;
}
function openInChromeAndroid(){
  location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(location.href.split("#")[0])};end`;
}
document.addEventListener("click", async e=>{
  if(e.target.closest("[data-install]") && installEvt){ installEvt.prompt(); await installEvt.userChoice; installEvt = null; renderInstallCard(); }
  if(e.target.closest("[data-install-dismiss]")){ try{ localStorage.setItem("rotapro.installDismissed", String(Date.now())); }catch(_){} renderInstallCard(); }
  if(e.target.closest("[data-openchrome]")) openInChromeAndroid();
});
window.addEventListener("beforeinstallprompt", ()=>setTimeout(renderInstallCard, 0));
window.addEventListener("appinstalled", ()=>setTimeout(renderInstallCard, 0));

/* ============ Computers: send with Gmail in the browser, or the system share menu ============ */
// The Windows share menu only lists installed apps (Outlook, Mail…), never Gmail, which runs in the browser.
function gmailComposeUrl(){
  return "https://mail.google.com/mail/?view=cm&fs=1&tf=1&su=" + encodeURIComponent(shareSubject()) + "&body=" + encodeURIComponent(shareBody());
}
async function desktopSendChoice(files){   // true = handled here; false = carry on with the share menu
  if(!IS_DESKTOP) return false;
  let last = null; try{ last = localStorage.getItem("rotapro.desktopSend"); }catch(_){}
  const win = /Windows/.test(navigator.userAgent);
  const gm = {label:"Gmail (in your browser)", value:"gmail"};
  const sys = {label: win ? "Windows share menu (Outlook, Mail…)" : "Share menu (Mail and other apps)", value:"system"};
  const opts = last==="system" ? [{...sys, primary:true}, gm] : [{...gm, primary:true}, sys];
  const c = await choose("How would you like to send it?",
    `<p><b>Gmail</b> opens in your browser with the subject and message filled in, and you attach the saved file. The <b>${win?"Windows share menu":"share menu"}</b> offers Outlook, Mail and other installed apps.</p>`,
    [...opts, {label:"Cancel", value:null, ghost:true}]);
  if(!c) return true;
  try{ localStorage.setItem("rotapro.desktopSend", c); }catch(_){}
  if(c==="system") return false;
  const how = await saveFiles(files);
  if(how==="cancelled") return true;
  const names = files.map(f=>`<b>${f.name}</b>`).join(" and ");
  const go = await choose("Now attach it in Gmail",
    `<p>Saved ${names}${how==="downloaded" ? " to your <b>Downloads</b> folder" : ""}.</p><p>Gmail opens in a new tab with the subject and message filled in. Click the <b>📎 paper-clip</b>, choose the saved file${files.length>1?"s":""}, add who it goes to, and send.</p>`,
    [{label:"Open Gmail", value:true, primary:true}, {label:"Cancel", value:false, ghost:true}]);
  if(go) window.open(gmailComposeUrl(), "_blank", "noopener");
  return true;
}

/* ============ about this device ============ */
function renderDevInfo(){
  const yes = v=> v ? "Yes" : "No";
  const os = /Android/.test(UA) ? "Android" : /Windows/.test(UA) ? "Windows" : /iPhone|iPad|Mac OS/.test(UA) ? "Apple" : /Linux/.test(UA) ? "Linux" : "Other";
  const style = SHARE_STYLES.find(x=>x.id===shareStyleHere());
  const rows = [
    ["App version", APP_VERSION], ["Device", `${os} · ${browserName()}`],
    ["Opened as installed app", yes(matchMedia("(display-mode: standalone)").matches)],
    ["Can share a PDF", yes(canShareOne(new File([""],"x.pdf",{type:"application/pdf"})))],
    ["Can share an Excel file", yes(canShareOne(new File([""],"x.xlsx",{type:XLSX_MIME})))],
    ["“Save as” window for files", yes(!!window.showSaveFilePicker)],
    ["Sharing works with", style ? style.label : "Not shared yet"],
    ["Last share problem", (()=>{ try{ return localStorage.getItem("rotapro.lastShareError") || "None"; }catch(_){ return "None"; } })()],
  ];
  $id("devinfo").innerHTML = rows.map(([k,v])=>`<div><span>${k}</span><b>${escHtml(v)}</b></div>`).join("");
}

/* ============ install, offline, updates ============ */
let installEvt = null;
window.addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); installEvt = e; $id("installbtn").hidden = false; });
$id("installbtn").addEventListener("click", async ()=>{ if(!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $id("installbtn").hidden = true; });
window.addEventListener("appinstalled", ()=>{ $id("installbtn").hidden = true; toast("Rota Pro installed ✓"); });

let swReg = null, applyUpdate = null, updateRequested = false;
async function checkForUpdates(){
  if(!swReg){ toast("Updates can be checked once the app is opened from its web link"); return; }
  if(!navigator.onLine){ toast("You're offline. Connect, then check again."); return; }
  const btn = $id("updatebtn"); if(btn){ btn.disabled = true; btn.textContent = "Checking…"; }
  try{
    await swReg.update();
    const w = swReg.waiting || swReg.installing;
    if(w){ toast("New version found. Updating…"); if(w.state==="installed") applyUpdate(w); }
    else toast(`You have the latest version (${APP_VERSION})`);
  }catch(e){ toast("Couldn't check for updates. Try again shortly."); }
  finally{ if(btn){ btn.disabled = false; btn.textContent = "Check for updates"; } }
}
document.addEventListener("click", e=>{ if(e.target.closest("[data-update]")) checkForUpdates(); });
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  navigator.serviceWorker.register("sw.js").then(reg=>{
    swReg = reg;
    // The rota is saved on the device after every change, so updating never loses work.
    const switchTo = applyUpdate = w=>{ updateRequested = true; w.postMessage("skipWaiting"); };
    if(reg.waiting && navigator.serviceWorker.controller) switchTo(reg.waiting);
    reg.addEventListener("updatefound", ()=>{
      const w = reg.installing;
      w && w.addEventListener("statechange", ()=>{ if(w.state==="installed" && navigator.serviceWorker.controller) switchTo(w); });
    });
    const check = ()=>reg.update().catch(()=>{});
    check();
    document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") check(); });
    setInterval(check, 60*60*1000);
  }).catch(()=>{});
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(!updateRequested || reloading) return; reloading = true; location.reload(); });
}

/* ============ start ============ */
const START_PANE = location.hash.slice(1) || "home";   // read before the auto-resume below moves to the rota
fillYears();
buildNamesForm();
{ const now = new Date(); S.month = now.getMonth(); S.year = now.getFullYear(); }
$id("selM").value = S.month; $id("selY").value = S.year;
checkContinuity();

/* ============ rota files: move a rota between devices (e.g. through Google Drive) ============ */
function openRotaFile(){ $id("rotaFileInput").click(); }
loadRotaFile = function(input){
  const file = input.files && input.files[0]; input.value = ""; if(!file) return;
  const fr = new FileReader();
  fr.onerror = ()=>toast("Couldn't open that file. If it's in Drive, check it has finished downloading.");
  fr.onload = async ()=>{
    let d; try{ d = JSON.parse(String(fr.result).replace(/^﻿/, "")); }catch(_){ d = null; }
    if(!d || !d.days || !d.names || d.month===undefined || !d.year){
      await choose("That isn't a rota file", `<p><b>${escHtml(file.name)}</b> isn't a Rota Pro rota file.</p><p>Choose the file made by <b>Save rota file</b>. Its name ends in <b>_rota_WORKING.txt</b>, for example <i>${escHtml(filePrefix())}_DECEMBER_2026_rota_WORKING.txt</i>.</p>`, [{label:"OK", value:true, primary:true}]);
      return;
    }
    const label = `${MONTHS[d.month]} ${d.year}`;
    let here = null; try{ here = localStorage.getItem(`firmc-${d.year}-${d.month}`); }catch(_){}
    if(here && here!==JSON.stringify(d)){
      const ok = await choose(`Replace the ${label} rota on this device?`, `<p>This device already has a ${label} rota. Loading <b>${escHtml(file.name)}</b> replaces it with the version in the file.</p>`,
        [{label:"Load the file's version", value:true, primary:true},{label:"Cancel", value:false, ghost:true}]);
      if(!ok) return;
    }
    restoreSnapshot(d); autoSave(); goTab("rota");
    toast(`${label} rota loaded ✓ Carry on where you left off.`);
  };
  fr.readAsText(file);
};
// Phones and tablets have no "Save as" window, so offer the share menu (Drive) as well as Downloads.
const _saveRotaFileOrig = saveRotaFile;
saveRotaFile = async function(){
  if(!S.built){ toast("Generate the rota first"); return; }
  if(window.showSaveFilePicker) return _saveRotaFileOrig();      // computers: Save-as window (e.g. into Google Drive)
  const name = `${filePrefix()}_${MONTHS[S.month].toUpperCase()}_${S.year}_rota_WORKING.txt`;
  const file = new File([JSON.stringify(rotaSnapshot(), null, 1)], name, {type:"text/plain"});
  if(!canShareOne(file)) return _saveRotaFileOrig();
  const c = await choose("Save the rota file", `<p>Save it to <b>Google Drive</b> to carry on from another device. In the share menu, choose <b>Drive</b>, pick a folder (for example <b>Pro Apps</b>) and tap <b>Save</b>.</p>`,
    [{label:"Save to Google Drive", value:"drive", primary:true},{label:"Save to Downloads", value:"dl"},{label:"Cancel", value:null, ghost:true}]);
  if(c==="dl") return _saveRotaFileOrig();
  if(c!=="drive") return;
  try{ await navigator.share({files:[file], title:name}); toast("Rota file sent ✓ Check it appears in Drive."); markRotaSaved("sent to the share menu (Drive)"); }
  catch(e){ if(e.name!=="AbortError"){ toast("The share menu didn't open. Saving to Downloads instead."); _saveRotaFileOrig(); } }
};
function markRotaSaved(where){
  const el = $id("rotaSaveStatus"); if(!el) return; const n = new Date();
  el.textContent = `Last saved ${String(n.getHours()).padStart(2,"0")}:${String(n.getMinutes()).padStart(2,"0")}, ${where}.`; el.style.color = "var(--pass)";
}


/* ============ accounts submission date + online overtime deadline ============ */
function setSubmitBy(v){ S.submitBy = v || ""; renderSubmitInfo(); if(S.built) toast("Tap Generate to apply the new end date"); }
function renderSubmitInfo(){
  const el = $id("subInfo"); if(!el) return;
  const days = buildDayList(+$id("selY").value, +$id("selM").value);
  const end = S.submitBy ? isoToDate(S.submitBy) : days[days.length-1].date;
  const dl = addDays(end, -2);
  el.innerHTML = `${S.submitBy ? "The rota ends on the submission date" : "Usual dates"}: <b>${fmtDay(days[0].date)} to ${fmtDay(end)}</b>. Online overtime must be in by the end of <b>${fmtDay(dl)}</b>; later submissions are refused.` + (S.submitBy ? ` <button class="linkbtn" onclick="$id('selSub').value='';setSubmitBy('')">Clear date</button>` : "");
}
const _stateChangeSub = stateChange;
stateChange = function(){ _stateChangeSub(); renderSubmitInfo(); };
const _newMonthSub = newMonth;
newMonth = function(){ S.submitBy = ""; const el = $id("selSub"); if(el) el.value = ""; _newMonthSub(); renderSubmitInfo(); };
const _renderRotaSub = renderRota;
renderRota = function(){
  _renderRotaSub();
  const sub = $id("rota-sub"); if(!sub) return;
  if(!S.built){ sub.textContent = "Planner view. Duty days are highlighted; tap any cell to edit."; return; }
  const dl = ovtDeadline();
  sub.innerHTML = `${fmtDay(S.days[0].date)} to ${fmtDay(rotaLastDate())}${S.submitBy?" (accounts submission date)":""} · <b>online overtime deadline: end of ${fmtDay(dl)}</b>`;
};


// A claim refused as "Overtime submission late" can still be accepted, but only with a reason.
async function acceptLateClaim(i){
  const c = (window.OVT_REFUSED||[])[i]; if(!c) return;
  const mm = matchStaff(c.raw, c.date, c.pos);
  const name = mm.key ? nameOn(c.date, mm.key) || S.names[mm.key] : c.raw;
  const html = `<p><b>${escHtml(name)}</b> — ${lateDayStr(c.date)}, ended ${escHtml(c.end)}.<br>Submitted ${escHtml(c.sub)}, after the deadline.</p>
    <label class="field"><span class="lbl">Reason for accepting it (printed on the rota)</span><textarea id="acc-why" rows="3" placeholder="e.g. On sick leave 1–4 Jan, unable to submit"></textarea></label>
    <p class="le-err" id="acc-err" hidden></p>`;
  const go = choose("Accept a late submission?", html, [{label:"Accept as a late entry", value:"ok", primary:true},{label:"Cancel", value:null, ghost:true}]);
  const btn = $id("dlg-actions").querySelector(".btn-sky"), done = btn.onclick;
  btn.onclick = ()=>{ const w = $id("acc-why").value.trim(); if(w.length < 5){ const e = $id("acc-err"); e.textContent = "Type the reason you're accepting it."; e.hidden = false; return; } done(); };
  if(await go!=="ok") return;
  const why = $id("acc-why").value.trim();
  if((S.late||[]).some(x=>x.date===c.date && normName(x.name)===normName(name) && x.to===c.end)){ toast("That claim is already in the Late entries table"); return; }
  S.late = (S.late||[]).concat({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6), src:"form", name, key:mm.key||"", post:mm.key?roleLabelOf(mm.key):"",
    type:"+", date:c.date, from:"", to:c.end, note:`Submitted late (${c.sub}). Accepted: ${why}`});
  S.lateFor = `${S.year}-${S.month}`; autoSave(); renderLateCard();
  const row = $id("lateRef"+i); if(row) row.innerHTML = `<span style="color:var(--pass);">✓ ${escHtml(name)} — ${lateDayStr(c.date)} accepted as a late entry (${escHtml(why)})</span>`;
  toast("Accepted as a late entry ✓");
}


/* ============ Setup is the master spelling of each name ============
   A name can also live in a staff change, a cover or a late entry. When Setup's spelling differs only slightly
   (e.g. BAGWANDAS vs BHAGWANDAS), offer to correct it everywhere. */
function nameVariants(){
  const master = ALL_EDIT.map(r=>S.names[r.key]).filter(Boolean);
  const same = (a,b)=> normName(a)===normName(b);
  const close = (a,b)=>{ const x = nameTokens(a), y = nameTokens(b);
    if(!x.length || x.length!==y.length || same(a,b)) return false;
    return x.every((t,i)=> t===y[i] || tokensAkin(t,y[i]) || (Math.min(t.length,y[i].length)>=4 && editDist(t,y[i])<=2)); };
  const found = [];   // {old, fix, where}
  const note = (old, where)=>{ if(!old || master.some(m=>same(m,old))) return; const fix = master.find(m=>close(m,old)); if(fix) found.push({old, fix, where}); };
  Object.entries(S.changes||{}).forEach(([k,list])=>(list||[]).forEach(ch=>note(ch.name, "staff change")));
  Object.values(S.over||{}).forEach(day=>Object.values(day||{}).forEach(e=>{ if(e){ note(e.cover, "cover"); note(e.ext, "duty session"); } }));
  (S.late||[]).forEach(e=>note(e.name, "late entry"));
  return found;
}
async function checkNameSpellings(){
  if(!S.built) return;
  const v = nameVariants(); if(!v.length) return;
  const pairs = [...new Map(v.map(x=>[normName(x.old)+'>'+x.fix, x])).values()];
  const list = pairs.map(x=>`<li><b>${escHtml(x.old)}</b> → <b>${escHtml(x.fix)}</b> <span class="fine">(${[...new Set(v.filter(y=>normName(y.old)===normName(x.old)).map(y=>y.where))].join(", ")})</span></li>`).join("");
  const ok = await choose("Correct the spelling on the rota?", `<p>Setup spells ${pairs.length===1?"this name":"these names"} differently from the rota's staff changes, covers or late entries:</p><ul style="margin:8px 0 0 18px">${list}</ul><p>Use the Setup spelling everywhere?</p>`,
    [{label:"Yes, correct them", value:true, primary:true},{label:"Leave as is", value:false, ghost:true}]);
  if(!ok) return;
  const fixOf = n => { const h = pairs.find(x=>normName(x.old)===normName(n||"")); return h ? h.fix : n; };
  Object.values(S.changes||{}).forEach(list=>(list||[]).forEach(ch=>{ ch.name = fixOf(ch.name); }));
  Object.values(S.over||{}).forEach(day=>Object.values(day||{}).forEach(e=>{ if(e){ if(e.cover) e.cover = fixOf(e.cover); if(e.ext) e.ext = fixOf(e.ext); } }));
  (S.late||[]).forEach(e=>{ e.name = fixOf(e.name); });
  renderRota(); renderAudit(); autoSave();
  toast(`Spelling corrected on the rota ✓`);
}
// after a name is edited in Setup, and after generating
document.addEventListener("change", e=>{ if(e.target && e.target.id && e.target.id.startsWith("n-")) setTimeout(checkNameSpellings, 50); });
const _generateSpell = generate;
generate = async function(){ await _generateSpell(); setTimeout(checkNameSpellings, 300); };
const _restoreSpell = restoreSnapshot;
restoreSnapshot = function(d){ _restoreSpell(d); setTimeout(checkNameSpellings, 300); };

if(!loadActive(true)) tryLoad();
renderSubmitInfo();
if(S.built) ensureYear(S.year), $id("selY").value = S.year;
renderAudit();
goTab(START_PANE, true);
