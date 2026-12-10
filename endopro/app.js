/* ================= LOGO ================= */

/* ================= STATE ================= */
var proc = 'colo';
var S = {
  colo: freshState('colo'),
  ogd:  freshState('ogd')
};
function freshState(p){
  return {
    pt:{name:'',age:'',sex:'',mrn:'',date:new Date().toISOString().slice(0,10),
        referrer:'',facility:'', instrument:'', email:''},
    indications:[], indOther:'',
    sedation:{}, tolerance:'Good',
    // colonoscopy
    bbps:{R:null,T:null,L:null},
    extent:'Caecum', ileum:false, retro:true, dre:'Normal', withdrawal:'',
    // ogd
    ogdExtent:'Second part of duodenum (D2)', gej:'', jman:true, clo:'Not taken', cloResult:'',
    findings:{},           // segment -> [findingObj]
    photos:[],             // {data, caption}
    diagnosis:'', recs:[], recOther:'', histology:false,
    complications:'None', compOther:''
  };
}
const st = () => S[proc];

/* ================= DATA ================= */
const COLO_SEGS = ['Terminal ileum','Caecum','Ascending colon','Hepatic flexure','Transverse colon','Splenic flexure','Descending colon','Sigmoid colon','Rectum','Anal canal'];
const OGD_SEGS  = ['Oesophagus','Gastro-oesophageal junction','Fundus','Body','Antrum','Pylorus','Duodenum D1','Duodenum D2'];

const IND_COLO = ['PR bleeding','Iron-deficiency anaemia','Altered bowel habit','CRC screening','Polyp surveillance','Post-CRC surveillance','Abdominal pain','Chronic diarrhoea','Constipation','Weight loss','Family history of CRC','Positive FIT/FOBT'];
const IND_OGD  = ['Dyspepsia','Epigastric pain','GORD symptoms','Dysphagia','Upper GI bleed / melaena','Iron-deficiency anaemia','Weight loss','Persistent vomiting','Ulcer healing check','Barrett\u2019s surveillance','H. pylori follow-up'];

const SEDS = [
  {k:'midaz', n:'Midazolam', u:'mg',  step:0.5, max:10},
  {k:'fent',  n:'Fentanyl',  u:'mcg', step:25,  max:200},
  {k:'peth',  n:'Pethidine', u:'mg',  step:25,  max:100},
  {k:'prop',  n:'Propofol',  u:'mg',  step:10,  max:300},
  {k:'hyos',  n:'Hyoscine butylbromide', u:'mg', step:10, max:40},
  {k:'ligno', n:'Lignocaine throat spray', u:'', step:0, max:0}
];

/* Finding schemas: label + fields (chips / num / check) */
const F_COLO = [
 {t:'Polyp', f:[
   {n:'Size (mm)', k:'size', ty:'num', step:1, def:5},
   {n:'Morphology', k:'morph', ty:'chips', o:['Pedunculated (Ip)','Sessile (Is)','Flat (IIa)']},
   {n:'Number', k:'count', ty:'num', step:1, def:1},
   {n:'Action', k:'act', ty:'chips', o:['Not removed','Biopsied','Cold snare polypectomy','Hot snare polypectomy','Forceps polypectomy']},
   {n:'Retrieved for histology', k:'retr', ty:'check'}]},
 {t:'Diverticulosis', f:[
   {n:'Extent', k:'ext', ty:'chips', o:['Scattered','Moderate','Extensive']},
   {n:'Appearance', k:'app', ty:'chips', o:['Uncomplicated','Inflamed / diverticulitis features']}]},
 {t:'Haemorrhoids', f:[
   {n:'Grade', k:'gr', ty:'chips', o:['Grade I','Grade II','Grade III','Grade IV']}]},
 {t:'Anal fissure', f:[
   {n:'Number', k:'num', ty:'chips', o:['Single','Multiple']},
   {n:'Position', k:'pos', ty:'chips', o:['Posterior midline','Anterior midline','Lateral (atypical)']},
   {n:'Chronicity', k:'chr', ty:'chips', o:['Acute','Chronic \u2014 with sentinel pile / fibrosis']}]},
 {t:'Colitis / inflammation', f:[
   {n:'Appearance', k:'app', ty:'chips', o:['Erythema','Erosions','Ulceration','Pseudopolyps']},
   {n:'Severity', k:'sev', ty:'chips', o:['Mild','Moderate','Severe']},
   {n:'Biopsied', k:'bx', ty:'check'}]},
 {t:'Mass / tumour', f:[
   {n:'Size (cm)', k:'size', ty:'num', step:1, def:3},
   {n:'Circumference', k:'circ', ty:'chips', o:['<\u00bc','\u00bc\u2013\u00bd','\u00bd\u2013\u00be','Circumferential']},
   {n:'Traversable with scope', k:'trav', ty:'chips', o:['Yes','No']},
   {n:'Biopsies taken (n)', k:'bxn', ty:'num', step:1, def:6}]},
 {t:'Angiodysplasia', f:[{n:'Treated (APC/clip)', k:'rx', ty:'check'}]},
 {t:'Stricture', f:[
   {n:'Appearance', k:'app', ty:'chips', o:['Benign-appearing','Malignant-appearing']},
   {n:'Traversable', k:'trav', ty:'chips', o:['Yes','No']},
   {n:'Biopsied', k:'bx', ty:'check'}]},
 {t:'Melanosis coli', f:[]},
 {t:'Blood in lumen', f:[{n:'Character', k:'ch', ty:'chips', o:['Fresh','Altered','Old / melanotic']}]},
 {t:'Biopsy (mucosal)', f:[{n:'Number', k:'n', ty:'num', step:1, def:2},
   {n:'Reason', k:'why', ty:'chips', o:['Random / mapping','Targeted','Chronic diarrhoea workup']}]},
 {t:'Other (free text)', f:[{n:'Describe', k:'txt', ty:'text'}]}
];

const F_OGD = [
 {t:'Oesophagitis', f:[{n:'LA Grade', k:'la', ty:'chips', o:['LA Grade A','LA Grade B','LA Grade C','LA Grade D']}]},
 {t:'Barrett\u2019s oesophagus', f:[
   {n:'Prague C (cm)', k:'c', ty:'num', step:1, def:2},
   {n:'Prague M (cm)', k:'m', ty:'num', step:1, def:3},
   {n:'Biopsied (Seattle protocol)', k:'bx', ty:'check'}]},
 {t:'Oesophageal varices', f:[
   {n:'Grade', k:'gr', ty:'chips', o:['Grade 1 (small)','Grade 2 (medium)','Grade 3 (large)']},
   {n:'Red signs / stigmata', k:'red', ty:'check'},
   {n:'Banded', k:'band', ty:'check'}]},
 {t:'Hiatus hernia', f:[{n:'Size (cm)', k:'size', ty:'num', step:1, def:3}]},
 {t:'Gastritis', f:[
   {n:'Type', k:'ty2', ty:'chips', o:['Erythematous','Erosive','Atrophic','Portal hypertensive']},
   {n:'Severity', k:'sev', ty:'chips', o:['Mild','Moderate','Severe']},
   {n:'Biopsied', k:'bx', ty:'check'}]},
 {t:'Ulcer', f:[
   {n:'Size (mm)', k:'size', ty:'num', step:2, def:10},
   {n:'Forrest class', k:'fo', ty:'chips', o:['Ia (spurting)','Ib (oozing)','IIa (visible vessel)','IIb (adherent clot)','IIc (flat pigmentation)','III (clean base)']},
   {n:'Biopsied (edges)', k:'bx', ty:'check'},
   {n:'Endoscopic therapy', k:'rx', ty:'chips', o:['None','Adrenaline injection','Clips','Adrenaline + clips','Thermal']}]},
 {t:'Polyp', f:[
   {n:'Size (mm)', k:'size', ty:'num', step:1, def:5},
   {n:'Number', k:'count', ty:'num', step:1, def:1},
   {n:'Action', k:'act', ty:'chips', o:['Not removed','Biopsied','Snare polypectomy','Forceps polypectomy']}]},
 {t:'Mass / tumour', f:[
   {n:'Size (cm)', k:'size', ty:'num', step:1, def:3},
   {n:'Appearance', k:'app', ty:'chips', o:['Ulcerated','Fungating','Infiltrative','Polypoid']},
   {n:'Biopsies taken (n)', k:'bxn', ty:'num', step:1, def:6}]},
 {t:'Candidiasis', f:[{n:'Extent', k:'ext', ty:'chips', o:['Patchy','Confluent']}]},
 {t:'Duodenitis', f:[{n:'Severity', k:'sev', ty:'chips', o:['Mild','Moderate','Severe']}]},
 {t:'Blood in lumen', f:[{n:'Character', k:'ch', ty:'chips', o:['Fresh','Coffee-ground','Melaena']}]},
 {t:'Biopsy (mucosal)', f:[{n:'Number', k:'n', ty:'num', step:1, def:2},
   {n:'Reason', k:'why', ty:'chips', o:['H. pylori (CLO)','Coeliac workup','Targeted','Random']}]},
 {t:'Other (free text)', f:[{n:'Describe', k:'txt', ty:'text'}]}
];

const RECS_COLO = ['Await histology and review','High-fibre diet & fluids','Haemorrhoid measures (fibre, sitz baths)','Repeat colonoscopy in 10 years','Repeat colonoscopy in 5\u20137 years','Repeat colonoscopy in 3 years','Repeat colonoscopy in 1 year','Surgical outpatient review','Gastroenterology referral','CT staging & MDT discussion'];
const RECS_OGD  = ['Await histology and review','PPI \u2014 8-week course','H. pylori eradication if CLO positive','Repeat OGD in 8\u201312 weeks (ulcer healing check)','Lifestyle & dietary advice (GORD)','Variceal banding programme / follow-up','Surgical outpatient review','Gastroenterology referral','CT staging & MDT discussion'];

/* ================= RENDER FORM ================= */
var curSeg = null;
function setProc(p){ proc=p;
  document.getElementById('tabColo').classList.toggle('active',p==='colo');
  document.getElementById('tabOgd').classList.toggle('active',p==='ogd');
  curSeg = (p==='colo') ? 'Rectum' : 'Oesophagus';
  hidePreview(); render();
}
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

function render(){
  const s = st(), isC = proc==='colo';
  const segs = isC ? COLO_SEGS : OGD_SEGS;
  const inds = isC ? IND_COLO : IND_OGD;
  const recs = isC ? RECS_COLO : RECS_OGD;
  if(!curSeg) curSeg = isC ? 'Rectum' : 'Oesophagus';

  let h = '';
  /* 1 Patient */
  h += card(1,'Patient & procedure',`
    <label class="fl">Patient name</label><input type="text" id="ptName" value="${esc(s.pt.name)}" oninput="st().pt.name=this.value">
    <div class="row3">
      <div><label class="fl">Age</label><input type="text" id="ptAge" value="${esc(s.pt.age)}" oninput="st().pt.age=this.value"></div>
      <div><label class="fl">Sex</label><select onchange="st().pt.sex=this.value">
        <option ${s.pt.sex===''?'selected':''} value=""></option>
        <option ${s.pt.sex==='Male'?'selected':''}>Male</option>
        <option ${s.pt.sex==='Female'?'selected':''}>Female</option></select></div>
      <div><label class="fl">MRN / ID</label><input type="text" value="${esc(s.pt.mrn)}" oninput="st().pt.mrn=this.value"></div>
    </div>
    <div class="row2">
      <div><label class="fl">Date</label><input type="date" value="${esc(s.pt.date)}" onchange="st().pt.date=this.value"></div>
      <div><label class="fl">Facility</label><input type="text" placeholder="e.g. CRH Endoscopy Suite" value="${esc(s.pt.facility)}" oninput="st().pt.facility=this.value"></div>
    </div>
    <div class="row2">
      <div><label class="fl">Referring doctor</label><input type="text" value="${esc(s.pt.referrer)}" oninput="st().pt.referrer=this.value"></div>
      <div><label class="fl">Instrument</label><input type="text" placeholder="e.g. Olympus CF-H190" value="${esc(s.pt.instrument)}" oninput="st().pt.instrument=this.value"></div>
    </div>
    <label class="fl">Patient email (for sending report)</label>
    <input type="text" inputmode="email" placeholder="patient@example.com" value="${esc(s.pt.email)}" oninput="st().pt.email=this.value">`);

  /* 2 Indications */
  h += card(2,'Indications',
    chipset(inds, s.indications, 'toggleInd') +
    `<label class="fl">Other</label><input type="text" value="${esc(s.indOther)}" oninput="st().indOther=this.value">`);

  /* 3 Sedation */
  let sed = SEDS.filter(d=>!isC || d.k!=='ligno').map(d=>{
    if(d.step===0){
      const on = !!s.sedation[d.k];
      return `<div class="sed-row"><div class="sed-name">${d.n}</div>
        <button class="chip small ${on?'on':''}" onclick="st().sedation['${d.k}']=${on?'0':'1'};render()">${on?'Given':'Not given'}</button></div>`;
    }
    const v = s.sedation[d.k]||0;
    return `<div class="sed-row"><div><div class="sed-name">${d.n}</div><div class="sed-unit">${d.u}</div></div>
      <div class="stepper">
        <button onclick="stepSed('${d.k}',-${d.step},${d.max})">\u2212</button>
        <div class="val">${v?v+' '+d.u:'\u2014'}</div>
        <button onclick="stepSed('${d.k}',${d.step},${d.max})">+</button>
      </div></div>`;
  }).join('');
  sed += `<label class="fl">Tolerance</label>` + chipset(['Good','Fair','Poor'], [s.tolerance], 'setTol');
  h += card(3,'Sedation & tolerance', sed + `<p class="hint">Pulse oximetry & supplemental oxygen are added to the report automatically when sedation is given.</p>`);

  /* 4 Procedure detail */
  if(isC){
    h += card(4,'Preparation & extent',`
      <label class="fl">Boston Bowel Prep Score</label>
      <div class="bbps">${bbpsSeg('R','Right colon')}${bbpsSeg('T','Transverse')}${bbpsSeg('L','Left colon')}</div>
      <div class="bbps-total">Total: ${bbpsTotal(s)===null?'\u2014':bbpsTotal(s)+' / 9'}</div>
      <label class="fl">Digital rectal examination</label>
      ${chipset(['Normal','Haemorrhoids','Anal fissure(s)','Mass palpable','Blood on glove','Not performed'],[s.dre],'setDre')}
      <label class="fl">Extent reached</label>
      ${chipset(COLO_SEGS.slice().reverse(),[s.extent],'setExtent')}
      <div class="chips" style="margin-top:10px">
        <button class="chip ${s.ileum?'on':''}" onclick="st().ileum=!st().ileum;render()">Terminal ileum intubated</button>
        <button class="chip ${s.retro?'on':''}" onclick="st().retro=!st().retro;render()">Retroflexion in rectum</button>
      </div>
      <label class="fl">Withdrawal time (min)</label>
      <input type="number" inputmode="numeric" style="max-width:130px" value="${esc(s.withdrawal)}" oninput="st().withdrawal=this.value">`);
  } else {
    h += card(4,'Extent & H. pylori',`
      <label class="fl">Extent reached</label>
      ${chipset(['Second part of duodenum (D2)','First part of duodenum (D1)','Pylorus','Stomach only','Oesophagus only'],[s.ogdExtent],'setOgdExtent')}
      <label class="fl">GE junction from the incisors (cm)</label>
      <input type="number" inputmode="decimal" step="0.5" min="0" max="60" placeholder="e.g. 38" style="max-width:130px" value="${esc(s.gej||'')}" oninput="st().gej=this.value">
      <div class="chips" style="margin-top:10px">
        <button class="chip ${s.jman?'on':''}" onclick="st().jman=!st().jman;render()">Retroflexion in fundus (J-manoeuvre)</button>
      </div>
      <label class="fl">CLO / rapid urease test</label>
      ${chipset(['Not taken','Taken \u2014 result pending','Positive','Negative'],[s.clo],'setClo')}`);
  }

  /* 5 Findings */
  const segHtml = segs.map(g=>{
    const n = (s.findings[g]||[]).length;
    return `<button class="seg-pill ${curSeg===g?'sel':''}" onclick="curSeg='${g}';render()">${g}${n?`<span class="badge">${n}</span>`:''}</button>`;
  }).join('');
  const fl = (s.findings[curSeg]||[]).map((f,i)=>
    `<div class="finding-item"><div class="fx"><b>${esc(f.t)}</b> \u2014 ${esc(findingText(f))}</div>
     <button class="del" onclick="delFinding('${curSeg.replace(/'/g,"\\'")}',${i})">\u00d7</button></div>`).join('') || `<p class="hint">No findings recorded for <b>${curSeg}</b>. Segments without findings are reported as normal automatically.</p>`;
  h += card(5,'Findings',`
    <p class="hint">Tap a segment, then add findings. Anything without findings is reported as normal (to the extent reached).</p>
    <div class="seg-track">${segHtml}</div>
    <div class="finding-list">${fl}</div>
    <button class="add-btn" onclick="openModal()">+ Add finding \u2014 ${curSeg}</button>`);

  /* 6 Photos */
  const pg = s.photos.map((p,i)=>`
    <div class="photo-cell"><img src="${p.data}">
      <input type="text" placeholder="Caption (e.g. Caecum \u2014 polyp)" value="${esc(p.caption)}" oninput="st().photos[${i}].caption=this.value">
      <button class="rm" onclick="st().photos.splice(${i},1);render()">Remove</button></div>`).join('');
  h += card(6,'Images',`
    <input type="file" id="photoIn" accept="image/*" multiple style="display:none" onchange="addPhotos(this.files)">
    <input type="file" id="photoFiles" multiple style="display:none" onchange="addPhotos(this.files)">
    <div class="photo-btns">
      <button class="add-btn" onclick="document.getElementById('photoIn').click()">+ Photos from gallery / camera</button>
      <button class="add-btn" onclick="document.getElementById('photoFiles').click()">+ From Google Drive or other folders</button>
    </div>
    <p class="hint">On a phone or tablet, <b>From Google Drive or other folders</b> opens the file browser: tap <b>\u2630</b> (top left) to pick <b>Drive</b>, a USB stick or another folder. On a computer, open your Google Drive folder (e.g. G:\\My Drive).</p>
    <div class="photo-grid">${pg}</div>`);

  /* 7 Conclusion */
  h += card(7,'Diagnosis, complications & plan',`
    <label class="fl">Diagnosis / conclusion</label>
    <textarea oninput="st().diagnosis=this.value" placeholder="Leave blank to auto-generate from findings">${esc(s.diagnosis)}</textarea>
    <button class="chip small" style="margin-top:6px" onclick="st().diagnosis=autoDiagnosis();render()">Auto-fill from findings</button>
    <label class="fl">Complications</label>
    ${chipset(['None','Bleeding \u2014 controlled endoscopically','Perforation','Hypoxia \u2014 recovered','Other'],[s.complications],'setComp')}
    ${s.complications==='Other'?`<input type="text" style="margin-top:8px" placeholder="Describe" value="${esc(s.compOther)}" oninput="st().compOther=this.value">`:''}
    <label class="fl">Recommendations</label>
    <textarea rows="5" placeholder="One per line: press Enter for the next. They're numbered on the report." oninput="st().recOther=this.value">${esc(s.recOther)}</textarea>
    <p class="hint" style="margin-top:8px">Quick picks (optional): tap to add</p>
    ${chipset(recs, s.recs, 'toggleRec')}`);

  document.getElementById('formWrap').innerHTML = h;
}
var collapsed = {};   // section number -> true when folded away; kept across re-draws
function card(n,t,body){ return `<div class="card ${collapsed[n]?'':'open'}"><div class="card-h" onclick="collapsed[${n}]=!collapsed[${n}];this.parentElement.classList.toggle('open')">
  <span><span class="num">${n}</span><span class="ttl">${t}</span></span><span class="chev">\u25bc</span></div>
  <div class="card-b">${body}</div></div>`; }
function chipset(opts, selArr, fn){
  return `<div class="chips">`+opts.map(o=>{
    const on = selArr.includes(o);
    return `<button class="chip ${on?'on':''}" onclick="${fn}('${o.replace(/'/g,"\\'")}')">${o}</button>`;
  }).join('')+`</div>`;
}
function bbpsSeg(k,nm){ const v = st().bbps[k];
  return `<div class="seg"><div class="nm">${nm}</div><div class="opts">${[0,1,2,3].map(x=>
    `<button class="o ${v===x?'on':''}" onclick="st().bbps['${k}']=${x};render()">${x}</button>`).join('')}</div></div>`; }
function bbpsTotal(s){ const b=s.bbps; return (b.R===null||b.T===null||b.L===null)?null:b.R+b.T+b.L; }

/* toggles */
function toggleInd(v){ tog(st().indications,v); render(); }
function toggleRec(v){ tog(st().recs,v); render(); }
function tog(a,v){ const i=a.indexOf(v); i>=0?a.splice(i,1):a.push(v); }
function setTol(v){ st().tolerance=v; render(); }
function setDre(v){ st().dre=v; render(); }
function setExtent(v){ st().extent=v; render(); }
function setOgdExtent(v){ st().ogdExtent=v; render(); }
function setClo(v){ st().clo=v; render(); }
function setComp(v){ st().complications=v; render(); }
function stepSed(k,d,max){ const s=st(); let v=+(s.sedation[k]||0)+d;
  v=Math.max(0,Math.min(max,Math.round(v*10)/10)); s.sedation[k]=v; render(); }
function delFinding(seg,i){ st().findings[seg].splice(i,1); render(); }

/* ================= FINDING MODAL ================= */
var draft = null;
function openModal(){
  const defs = proc==='colo'?F_COLO:F_OGD;
  draft = {t:null, v:{}};
  const box = document.getElementById('modalBox');
  box.innerHTML = `<h3>Add finding \u2014 ${curSeg}</h3><div class="sub">Choose a finding type</div>
    <div class="chips">${defs.map(d=>`<button class="chip" onclick="pickType('${d.t.replace(/'/g,"\\'")}')">${d.t}</button>`).join('')}</div>
    <div class="own-finding">
      <label class="fl">Not in the list? Type the finding</label>
      <input type="text" id="ownT" placeholder="e.g. Cameron lesion, diverticulum, foreign body">
      <label class="fl">Details (optional)</label>
      <input type="text" id="ownD" placeholder="e.g. 8 mm, at 36 cm from the incisors">
      <button class="add-btn" onclick="saveOwnFinding()">Add this finding</button>
    </div>
    <div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Cancel</button></div>`;
  document.getElementById('modalBg').classList.add('show');
}
function pickType(t){
  const defs = proc==='colo'?F_COLO:F_OGD;
  const def = defs.find(d=>d.t===t);
  draft = {t, v:{}};
  def.f.forEach(f=>{ if(f.ty==='num') draft.v[f.k]=f.def; });
  renderModalFields(def);
}
function renderModalFields(def){
  const box = document.getElementById('modalBox');
  let fh = def.f.map(f=>{
    if(f.ty==='chips') return `<label class="fl">${f.n}</label><div class="chips">${f.o.map(o=>
      `<button class="chip small ${draft.v[f.k]===o?'on':''}" onclick="draft.v['${f.k}']='${o.replace(/'/g,"\\'")}';renderModalFields(currentDef())">${o}</button>`).join('')}</div>`;
    if(f.ty==='num') return `<label class="fl">${f.n}</label><div class="stepper">
      <button onclick="draft.v['${f.k}']=Math.max(0,(draft.v['${f.k}']||0)-${f.step});renderModalFields(currentDef())">\u2212</button>
      <div class="val">${draft.v[f.k]||0}</div>
      <button onclick="draft.v['${f.k}']=(draft.v['${f.k}']||0)+${f.step};renderModalFields(currentDef())">+</button></div>`;
    if(f.ty==='check') return `<div class="chips" style="margin-top:12px"><button class="chip ${draft.v[f.k]?'on':''}" onclick="draft.v['${f.k}']=!draft.v['${f.k}'];renderModalFields(currentDef())">${f.n}</button></div>`;
    if(f.ty==='text') return `<label class="fl">${f.n}</label><input type="text" value="${esc(draft.v[f.k]||'')}" oninput="draft.v['${f.k}']=this.value">`;
    return '';
  }).join('');
  box.innerHTML = `<h3>${def.t} \u2014 ${curSeg}</h3>${fh||'<p class="hint">No further detail needed.</p>'}
    <div class="modal-actions">
      <button class="btn ghost" onclick="openModal()">Back</button>
      <button class="btn primary" onclick="saveFinding()">Add finding</button></div>`;
}
function saveOwnFinding(){
  const t = (document.getElementById('ownT').value||'').trim(), d = (document.getElementById('ownD').value||'').trim();
  if(!t){ const el = document.getElementById('ownT'); el.focus(); el.placeholder = 'Type the finding here first'; return; }
  const s = st();
  (s.findings[curSeg] = s.findings[curSeg]||[]).push({t, v:{d}, custom:true});
  closeModal(); render();
}
function currentDef(){ return (proc==='colo'?F_COLO:F_OGD).find(d=>d.t===draft.t); }
function saveFinding(){
  const s = st();
  (s.findings[curSeg] = s.findings[curSeg]||[]).push(draft);
  closeModal(); render();
}
function closeModal(){ document.getElementById('modalBg').classList.remove('show'); }

/* Compose readable text for a finding */
function findingText(f){
  if(f.custom) return (f.v&&f.v.d) || 'noted';
  const def = F_COLO.concat(F_OGD).find(d=>d.t===f.t);
  if(!def) return '';
  const parts = [];
  def.f.forEach(fd=>{
    const v = f.v[fd.k];
    if(fd.ty==='check'){ if(v) parts.push(fd.n.toLowerCase()); return; }
    if(v===undefined||v===''||v===null) return;
    if(fd.ty==='num'){
      const unit = fd.n.includes('(mm)')?' mm':fd.n.includes('(cm)')?' cm':'';
      parts.push(`${fd.n.replace(/ \(.+\)/,'').toLowerCase()} ${v}${unit}`);
    } else parts.push(String(v));
  });
  return parts.join(', ') || 'noted';
}

/* ================= PHOTOS ================= */
// Photos still being read (Save PDF / Share / Preview wait for these)
var PHOTOS_PENDING = 0;
function waitForPhotos(){
  if(!PHOTOS_PENDING) return Promise.resolve();
  (typeof toast==='function') && toast('Waiting for the photos to finish loading…', 60000);
  return new Promise(res=>{ const t0 = Date.now(); const iv = setInterval(()=>{ if(!PHOTOS_PENDING || Date.now()-t0 > 60000){ clearInterval(iv); res(); } }, 150); });
}
// Read a picture whatever label the file came with (Drive files can arrive unlabelled): the browser works it out from the contents.
function decodePicture(f){
  const viaReader = ()=> new Promise((res,rej)=>{ const r = new FileReader();
    r.onload = e=>{ const im = new Image(); im.onload = ()=>res(im); im.onerror = rej; im.src = e.target.result; };
    r.onerror = rej; r.readAsDataURL(f); });
  const viaBlob = ()=> new Promise((res,rej)=>{ const u = URL.createObjectURL(new Blob([f], {type:'image/jpeg'})), im = new Image();
    im.onload = ()=>{ URL.revokeObjectURL(u); res(im); }; im.onerror = ()=>{ URL.revokeObjectURL(u); rej(); }; im.src = u; });
  return (window.createImageBitmap ? createImageBitmap(f) : Promise.reject()).catch(viaReader).catch(viaBlob);
}
function addPhotos(files){
  const list = [...files], bad = [];
  const say = (m,ms)=>{ (typeof toast==='function') ? toast(m, ms||2500) : 0; };
  if(!list.length) return;
  PHOTOS_PENDING += list.length; let done = 0;
  say(`Adding ${list.length} photo${list.length===1?'':'s'}…`, 60000);
  const finished = ()=>{ PHOTOS_PENDING = Math.max(0, PHOTOS_PENDING-1); if(++done < list.length) return;
    const n = st().photos.length;
    if(bad.length) say(`${n} photo${n===1?'':'s'} on this report. Couldn't add: ${bad.join(', ')}`, 7000);
    else say(`Photos added ✓ (${n} on this report)`);
    if(typeof previewing!=='undefined' && previewing) showPreview(); };   // a preview that's open shows them too
  list.forEach(f=>{
    if(f.type && !/^image\//.test(f.type) && !/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(f.name) && f.type!=='application/octet-stream'){ bad.push(f.name+' (not a picture)'); finished(); return; }
    decodePicture(f).then(img=>{
      const w = img.width, h = img.height, mx = 1200, sc = Math.min(1, mx/Math.max(w,h));
      const c = document.createElement('canvas');
      c.width = Math.round(w*sc); c.height = Math.round(h*sc);
      const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
      if(img.close) img.close();
      st().photos.push({data:c.toDataURL('image/jpeg',0.82), caption:'', w:c.width, h:c.height});
      render(); finished();
    }).catch(()=>{
      bad.push(/\.(heic|heif)$/i.test(f.name) ? f.name+' (HEIC: save it as JPG first)' : f.name);
      finished();
    });
  });
}

/* ================= REPORT COMPOSITION ================= */
function sedationText(s){
  const bits = SEDS.filter(d=>s.sedation[d.k] && (proc==='ogd' || d.k!=='ligno')).map(d=> d.step===0 ? d.n : `${d.n} ${s.sedation[d.k]} ${d.u}`);
  if(!bits.length) return 'None (unsedated procedure). Tolerance: '+s.tolerance.toLowerCase()+'.';
  return bits.join(', ') + '. Continuous pulse oximetry and supplemental oxygen throughout. Tolerance: ' + s.tolerance.toLowerCase() + '.';
}
function findingsLines(s, isC){
  const segs = isC?COLO_SEGS:OGD_SEGS;
  const lines = [];
  segs.forEach(g=>{
    (s.findings[g]||[]).forEach(f=> lines.push({seg:g, t:f.t, txt:findingText(f)}));
  });
  return lines;
}
function autoDiagnosis(){
  const s = st(); const lines = findingsLines(s, proc==='colo');
  if(!lines.length) return proc==='colo' ? 'Normal colonoscopy.' : 'Normal upper GI endoscopy.';
  const seen = [];
  lines.forEach(l=>{
    const d = `${l.t} \u2014 ${l.seg.toLowerCase()}`;
    if(!seen.includes(d)) seen.push(d);
  });
  return seen.map((d,i)=>`${i+1}. ${d}`).join('\n');
}

/* ================= PREVIEW ================= */
var previewing = false;
function togglePreview(){ if(previewing) return hidePreview(); waitForPhotos().then(showPreview); }
function hidePreview(){ previewing=false;
  document.getElementById('previewWrap').style.display='none';
  document.getElementById('formWrap').style.display='block';
  document.getElementById('btnPreview').textContent='Preview'; }
function showPreview(){
  previewing=true;
  const s = st(), isC = proc==='colo';
  const lines = findingsLines(s,isC);
  const inds = s.indications.concat(s.indOther?[s.indOther]:[]).join('; ') || '\u2014';
  let extra = '';
  if(isC){
    extra = `<div class="kv">
      <div class="k">Bowel prep (BBPS)</div><div>${bbpsTotal(s)===null?'Not scored':bbpsTotal(s)+' / 9 (R'+s.bbps.R+' T'+s.bbps.T+' L'+s.bbps.L+')'}</div>
      <div class="k">DRE</div><div>${s.dre}</div>
      <div class="k">Extent</div><div>${s.extent}${s.ileum?' (terminal ileum intubated)':''}</div>
      <div class="k">Retroflexion</div><div>${s.retro?'Performed in rectum':'Not performed'}</div>
      <div class="k">Withdrawal time</div><div>${s.withdrawal?s.withdrawal+' min':'\u2014'}</div></div>`;
  } else {
    extra = `<div class="kv">
      <div class="k">Extent</div><div>${s.ogdExtent}</div>
      <div class="k">GE junction</div><div>${s.gej?esc(s.gej)+' cm from the incisors':'\u2014'}</div>
      <div class="k">J-manoeuvre</div><div>${s.jman?'Performed':'Not performed'}</div>
      <div class="k">CLO test</div><div>${s.clo}</div></div>`;
  }
  const fh = lines.length ? lines.map(l=>`<div style="margin-bottom:4px"><b>${l.seg}:</b> ${esc(l.t)} \u2014 ${esc(l.txt)}</div>`).join('')
      + `<div style="color:var(--muted);font-size:12px;margin-top:6px">All other examined segments normal to the extent reached.</div>`
    : '<div>No abnormality detected. Examined mucosa normal throughout.</div>';
  const recsAll = s.recs.concat(recLines(s.recOther));
  // header and signature as on the PDF: logo, report title, your name + qualifications, title
  const lg = (typeof logoForPdf==='function') ? logoForPdf() : null, ps = (typeof proSet==='function') ? proSet() : {};
  const pvHead = `<div class="rpt-head">${lg?`<img class="rpt-logo" src="${lg.data}" alt="">`:'<span></span>'}
      <div class="rpt-ttl"><b>${isC?'COLONOSCOPY REPORT':'UPPER GI ENDOSCOPY REPORT'}</b>
        <span>${esc(typeof doctorLine==='function'?doctorLine():'')}</span><span>${esc(ps.title||'')}</span></div></div>`;
  const pvSign = `<div class="rpt-sign"><div class="rpt-line"></div><b>${esc(typeof doctorSignName==='function'?doctorSignName():'')}</b><span>${esc(ps.signRole||'')}</span></div>`;
  document.getElementById('previewWrap').innerHTML = `<div class="rpt">
    ${pvHead}
    <div class="rpt-pt"><div class="kv">
      <div class="k">Name</div><div><b>${esc(s.pt.name)||'\u2014'}</b></div>
      <div class="k">Age / Sex</div><div>${[s.pt.age,s.pt.sex].filter(Boolean).map(esc).join(' / ')||'\u2014'}</div>
      <div class="k">Date</div><div>${fmtDate(s.pt.date)}</div>
      <div class="k">MRN / ID</div><div>${esc(s.pt.mrn)||'\u2014'}</div>
      <div class="k">Facility</div><div>${esc(s.pt.facility)||'\u2014'}</div>
      <div class="k">Referrer</div><div>${esc(s.pt.referrer)||'\u2014'}</div></div></div>
    <div class="${s.photos.length?'rpt-cols':''}"><div class="rpt-main">
    <h4>Indications</h4><div>${esc(inds)}</div>
    <h4>Sedation</h4><div>${esc(sedationText(s))}</div>
    <h4>Procedure</h4>${extra}
    <h4>Findings</h4>${fh}
    <h4>Diagnosis / Conclusion</h4><div class="rpt-dx">${esc(s.diagnosis||autoDiagnosis())}</div>
    <h4>Complications</h4><div>${esc(s.complications==='Other'?(s.compOther||'Other'):s.complications)}</div>
    <h4>Recommendations</h4><div>${recsAll.map((r,i)=>`${i+1}. ${esc(r)}`).join('<br>')||'\u2014'}</div>
    </div>
    ${s.photos.length?`<div class="rpt-side"><h4>Endoscopic images</h4>${s.photos.map((p,i)=>`<div class="photo-cell"><img src="${p.data}"><div style="font-size:11.5px;padding:5px 8px;text-align:center">${esc(p.caption||('Image '+(i+1)))}</div></div>`).join('')}</div>`:''}
    </div>
    ${pvSign}

  </div>`;
  document.getElementById('previewWrap').style.display='block';
  document.getElementById('formWrap').style.display='none';
  document.getElementById('btnPreview').textContent='Back to form';
  window.scrollTo(0,0);
}

/* ================= PDF ================= */
const MM = {W:210, H:297, ML:16, MR:16};
const C = {sky:[0,150,199], light:[232,244,248], dark:[0,53,84], grey:[91,122,138]};

/* Email: replaced by Share the report in pro.js */

/* makePDF() — saving the PDF — is in pro.js */
function buildPDFAt(s, isC, lvl){
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({unit:'mm', format:'a4'});
  const W = MM.W, ML = MM.ML, CW = W - MM.ML - MM.MR;
  let X = ML, TW = CW;
  // Fit-to-page levels: 0 = normal; each step is a little tighter (used only when a report would spill over)
  const LV = [
    {secTop:1.5, sec:9,   row:7,   fs:9.5, line:4.4, bl:4.6, reserve:0},
    {secTop:1.2, sec:8.4, row:6.6, fs:9.5, line:4.3, bl:4.4, reserve:0},
    {secTop:1,   sec:8,   row:6.3, fs:9.1, line:4.1, bl:4.2, reserve:0},
    {secTop:0.8, sec:7.6, row:6,   fs:8.8, line:3.9, bl:4,   reserve:0},
  ][lvl||0];   // the text column: full width, or the left column when photos sit beside it
  let y = 0;

  const title = isC ? 'COLONOSCOPY REPORT' : 'UPPER GI ENDOSCOPY REPORT';

  function header(){
    { const lg = logoForPdf(); if(lg){ const lh = 21.1, lw = Math.min(60, lh*lg.ratio); doc.addImage(lg.data, lg.fmt, ML, 10, lw, lh); } }
    doc.setTextColor(...C.dark);
    doc.setFont('helvetica','bold'); doc.setFontSize(14.5);
    doc.text(title, W-MM.MR, 16, {align:'right'});
    doc.setFont('helvetica','normal'); doc.setFontSize(9);
    doc.setTextColor(...C.grey);
    doc.text(doctorLine(), W-MM.MR, 22, {align:'right'});
    doc.text(proSet().title, W-MM.MR, 26.5, {align:'right'});
    doc.setDrawColor(...C.sky); doc.setLineWidth(0.5);
    doc.line(ML, 34, W-MM.MR, 34);
    y = 42;
  }
  function footer(pg, total){
    // no footer line any more: the signature sits at the foot of the page. Page numbers only on multi-page reports.
    if(total < 2) return;
    doc.setFontSize(7.5); doc.setTextColor(...C.grey); doc.setFont('helvetica','normal');
    doc.text((s.pt.name?s.pt.name+'  \u2022  ':'')+'Page '+pg+' of '+total, W-MM.MR, 289, {align:'right'});
  }
  function needSpace(h){ if(y+h > 278){ doc.addPage(); header(); X = ML; TW = CW; } }
  function section(t, keep){
    needSpace(13 + (keep||0));              // keep: room needed for what follows (no heading stranded at a page foot)
    y += LV.secTop;
    doc.setTextColor(...C.dark); doc.setFont('helvetica','bold'); doc.setFontSize(9.5);
    doc.setCharSpace(0.35); doc.text(t.toUpperCase(), X, y+4); doc.setCharSpace(0);
    doc.setFillColor(...C.sky); doc.rect(X, y+6, 12, 0.9, 'F');
    y += LV.sec;
  }
  function fieldRow(pairs){
    needSpace(8);
    if(TW < 140 && pairs.length > 1){ pairs.forEach(p=>fieldRow([p])); return; }   // narrow column: one item per line
    const n = pairs.length, cw = TW/Math.max(n,2);   // 1 or 2 items: half-page columns, so rows line up; 3 items: thirds
    const lw = n>2 ? 17 : 30;
    pairs.forEach((p,i)=>{
      const x = X + i*cw, vw = (n===1 ? TW : cw) - lw - 3;
      doc.setTextColor(...C.grey); doc.setFont('helvetica','bold'); doc.setFontSize(7.4);
      doc.text(String(p[0]).toUpperCase(), x, y+4.6, {maxWidth:lw-2});
      doc.setFont('helvetica','normal'); doc.setFontSize(9.5); doc.setTextColor(20,44,58);
      doc.text(String(p[1]||'\u2014'), x+lw, y+4.8, {maxWidth:vw});
    });
    doc.setDrawColor(228,234,240); doc.setLineWidth(0.2); doc.line(X, y+LV.row-0.4, X+TW, y+LV.row-0.4);
    y += LV.row;
  }
  function textBlock(txt, opts={}){
    doc.setFont('helvetica', opts.bold?'bold':'normal');
    doc.setFontSize(opts.size||LV.fs); doc.setTextColor(...(opts.color||[20,44,58]));
    const lines = doc.splitTextToSize(String(txt), TW - (opts.indent||0));
    lines.forEach(ln=>{
      needSpace(6);
      doc.text(ln, X+(opts.indent||0), y+3.4);
      y += LV.line;
    });
    y += (opts.gap===undefined?1.5:opts.gap);
  }
  function bulletLine(head, rest){
    doc.setFontSize(LV.fs);
    doc.setFont('helvetica','bold');
    const headTxt = head+':  ';
    const hw = doc.getTextWidth(headTxt);
    doc.setFont('helvetica','normal');
    const lines = doc.splitTextToSize(rest, TW-6-hw);
    needSpace(lines.length*LV.bl+2);
    doc.setFillColor(...C.sky); doc.circle(X+1.6, y+2.2, 0.9, 'F');
    doc.setTextColor(20,44,58);
    doc.setFont('helvetica','bold');
    doc.text(headTxt, X+5, y+3.4);
    doc.setFont('helvetica','normal');
    lines.forEach((ln,i)=>{
      doc.text(ln, X+5+(i===0?hw:0), y+3.4);
      y += LV.bl;
    });
    y += 0.8;
  }
  function numberLine(i, txt){
    doc.setFontSize(LV.fs);
    const lines = doc.splitTextToSize(txt, TW-8);
    needSpace(lines.length*LV.bl+1);
    doc.setFont('helvetica','bold'); doc.setTextColor(...C.sky);
    doc.text(i+'.', X+1, y+3.4);
    doc.setFont('helvetica','normal'); doc.setTextColor(20,44,58);
    lines.forEach(ln=>{ doc.text(ln, X+7, y+3.4); y += LV.bl; });
    y += 0.6;
  }

  header();
  let photoCol = null;   // {px, pw, bottom, page}: where the photo column ends, so the signature can go under it

  { // patient details: a slim band, two rows of three
    const y0 = y - 2, rowH = 6.6, bandH = 3 + 2*rowH + 1.5;
    const colX = [0, (CW-8)*0.34, (CW-8)*0.72], colW = [(CW-8)*0.34, (CW-8)*0.38, (CW-8)*0.28];
    const cells = [[['Name', s.pt.name],['Age / Sex', [s.pt.age, s.pt.sex].filter(Boolean).join(' / ')],['Date', fmtDate(s.pt.date)]],
                   [['MRN / ID', s.pt.mrn],['Facility', s.pt.facility],['Referrer', s.pt.referrer]]];
    doc.setFillColor(...C.light); doc.roundedRect(ML, y0, CW, bandH, 2, 2, 'F');
    cells.forEach((row,r)=>row.forEach((c,k)=>{
      const x = ML + 4 + colX[k], yy = y0 + 3 + r*rowH + 4.2, lw = k===0 ? 12 : k===1 ? 15 : 16;
      doc.setTextColor(...C.grey); doc.setFont('helvetica','bold'); doc.setFontSize(6.8);
      doc.text(String(c[0]).toUpperCase(), x, yy);
      doc.setTextColor(20,44,58); doc.setFont('helvetica', k===0&&r===0 ? 'bold' : 'normal'); doc.setFontSize(9.3);
      doc.text(String(c[1]||'\u2014'), x + lw, yy+0.1, {maxWidth: colW[k] - lw - 3});
    }));
    y = y0 + bandH + 3; X = ML; TW = CW; }

  // Photos beside the text: written report on the left, images down the right
  let leftover = s.photos.slice();
  if(s.photos.length){
    TW = Math.round(CW*0.56); const px = ML + TW + 7, pw = CW - TW - 7;
    let py = y + 2;
    doc.setTextColor(...C.dark); doc.setFont('helvetica','bold'); doc.setFontSize(9.5);
    doc.setCharSpace(0.35); doc.text('ENDOSCOPIC IMAGES', px, py+4); doc.setCharSpace(0);
    doc.setFillColor(...C.sky); doc.rect(px, py+6, 12, 0.9, 'F');
    py += 10;
    leftover = [];
    const fitN = Math.min(s.photos.length, 4), maxIH = Math.min(95, (276 - LV.reserve - py)/fitN - 13);   // up to 4 photos beside the text
    s.photos.forEach((p,i)=>{
      const ar = p.w/p.h; let iw = pw-2, ih = iw/ar; if(ih > maxIH){ ih = maxIH; iw = ih*ar; }
      const cellH = ih + 9;
      if(leftover.length || py + cellH > 276){ leftover.push(p); return; }
      doc.setDrawColor(222,230,236); doc.setLineWidth(0.25); doc.rect(px, py, pw, cellH);
      doc.addImage(p.data,'JPEG', px+(pw-iw)/2, py+1, iw, ih);
      doc.setFontSize(7.8); doc.setTextColor(...C.grey); doc.setFont('helvetica','normal');
      doc.text(p.caption||('Image '+(i+1)), px+pw/2, py+ih+5.5, {align:'center', maxWidth:pw-4});
      py += cellH + 4;
    });
    photoCol = {px, pw, bottom:py, page:doc.getNumberOfPages()};
  }

  section('Indications');
  const inds = s.indications.concat(s.indOther?[s.indOther]:[]);
  textBlock(inds.length?inds.join('; ')+'.':'\u2014');
  y += 1;

  section('Sedation & monitoring');
  textBlock(sedationText(s));
  y += 1;

  section(isC?'Preparation & extent':'Procedure detail');
  if(isC){
    const bt = bbpsTotal(s);
    if(s.pt.instrument) fieldRow([['Instrument', s.pt.instrument]]);
    fieldRow([['BBPS', bt===null?'Not scored':bt+' / 9  (R'+s.bbps.R+'  T'+s.bbps.T+'  L'+s.bbps.L+')'],['DRE', s.dre]]);
    fieldRow([['Extent reached', s.extent + (s.ileum?' + terminal ileum':'')],['Withdrawal', s.withdrawal?s.withdrawal+' min':'\u2014']]);
    fieldRow([['Retroflexion', s.retro?'Performed (rectum)':'Not performed'],['Ileal intubation', s.ileum?'Yes':'No']]);
  } else {
    if(s.pt.instrument) fieldRow([['Instrument', s.pt.instrument]]);
    fieldRow([['Extent reached', s.ogdExtent],['GE junction', s.gej?s.gej+' cm from the incisors':'\u2014']]);
    fieldRow([['J-manoeuvre', s.jman?'Performed':'Not performed'],['CLO test', s.clo]]);
  }
  y += 2;

  section('Findings');
  const lines = findingsLines(s,isC);
  if(!lines.length){
    textBlock('No abnormality detected. The examined mucosa was normal throughout to the extent reached.');
  } else {
    lines.forEach(l=> bulletLine(l.seg, l.t + ' \u2014 ' + l.txt));
    textBlock('All other examined segments were normal to the extent reached.', {color:C.grey, size:8.8});
  }
  y += 1;

  section('Diagnosis / Conclusion');
  { const y0 = y, pg = doc.getNumberOfPages(); textBlock(s.diagnosis || autoDiagnosis(), {indent:4, bold:true});
    if(doc.getNumberOfPages()===pg){ doc.setFillColor(...C.sky); doc.rect(X, y0+0.4, 1.2, y-y0-2, 'F'); } }
  y += 1;

  section('Complications');
  textBlock((s.complications==='Other'?(s.compOther||'Other'):s.complications)+'.');
  y += 1;

  section('Recommendations');
  const recsAll = s.recs.concat(recLines(s.recOther));
  if(recsAll.length) recsAll.forEach((r,i)=> numberLine(i+1, r));
  else textBlock('\u2014');

  if(leftover.length){
    X = ML; TW = CW;
    const cellW = (CW-6)/2, cellH = 66;
    section(leftover.length===s.photos.length ? 'Endoscopic images' : 'Endoscopic images (continued)', cellH+13);
    for(let i=0;i<leftover.length;i+=2){
      needSpace(cellH+13);
      for(let j=0;j<2;j++){
        const p = leftover[i+j]; if(!p) break;
        const x = ML + j*(cellW+6);
        const ar = p.w/p.h;
        let iw = cellW-2, ih = iw/ar;
        if(ih>cellH-2){ ih = cellH-2; iw = ih*ar; }
        doc.setDrawColor(222,230,236); doc.setLineWidth(0.25); doc.rect(x, y, cellW, cellH+8);
        doc.addImage(p.data,'JPEG', x+(cellW-iw)/2, y+1+(cellH-2-ih)/2, iw, ih);
        doc.setFontSize(8); doc.setTextColor(...C.grey); doc.setFont('helvetica','normal');
        doc.text(p.caption||('Image '+(s.photos.indexOf(p)+1)), x+cellW/2, y+cellH+5, {align:'center', maxWidth:cellW-4});
      }
      y += cellH+13;
    }
  }

  // Signature: bottom-left corner of the last page, with the name and credentials, then the role, under the line.
  // The text must end clear of it; if it doesn't, the fit-to-page step lays the report out a little tighter.
  const SIG_LINE = 279, SIG_W = 82;      // at the very foot of the page; name and role below it, near the edge
  if(y > SIG_LINE - 14){ doc.addPage(); header(); }
  doc.setDrawColor(...C.dark); doc.setLineWidth(0.4);
  doc.line(ML, SIG_LINE, ML+SIG_W, SIG_LINE);
  { let sy = SIG_LINE + 5;
    doc.setFontSize(9.5); doc.setTextColor(...C.dark); doc.setFont('helvetica','bold');
    doc.splitTextToSize(doctorSignName(), SIG_W+20).forEach(l=>{ doc.text(l, ML, sy); sy += 4.3; });
    doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(...C.grey);
    doc.splitTextToSize(proSet().signRole, SIG_W+20).forEach(l=>{ doc.text(l, ML, sy+0.2); sy += 4; }); }

  const total = doc.getNumberOfPages();
  for(let p=1;p<=total;p++){ doc.setPage(p); footer(p,total); }

  const nm = (s.pt.name||'Patient').trim().replace(/\s+/g,'_');
  return {doc, name:`${isC?'Colonoscopy':'OGD'}_${nm}_${(s.pt.date||'').replace(/-/g,'')}.pdf`};
}
function recLines(t){ return String(t||'').split(/\n+/).map(x=>x.replace(/^\s*(\d+[.)]|[-\u2022*])\s*/,'').trim()).filter(Boolean); }
// Build the report, tightening the layout a step at a time only if it would spill onto an extra page
// (e.g. the signature alone on page 2). Normal reports are unchanged.
function buildPDF(s, isC){
  const target = s.photos.length > 4 ? 2 : 1;
  let first = null, out = null;
  for(let lvl=0; lvl<=3; lvl++){
    const r = buildPDFAt(s, isC, lvl);
    if(!first) first = r;
    if(r.doc.getNumberOfPages() <= target){ out = r; break; }
  }
  out = out || first;   // a genuinely long report: keep the normal layout over several pages
  embedReport(out.doc, s, isC);
  return out;
}
// The PDF carries the report itself (everything but the photo pixels, which are the PDF's own pictures),
// so "Open previous report" can rebuild the report from the PDF on any device.
function embedReport(doc, s, isC){
  try{
    const lite = Object.assign({}, s, {photos:(s.photos||[]).map(p=>({caption:p.caption||'', w:p.w, h:p.h}))});
    const json = JSON.stringify({app:'endopro', v:1, id:(typeof currentId!=='undefined'?currentId:null), proc:isC?'colo':'ogd', s:lite, doctor:(typeof doctorInfo==='function'?doctorInfo():null)});
    const b64 = btoa(unescape(encodeURIComponent(json)));
    doc.setProperties({title:(isC?'Colonoscopy':'Upper GI endoscopy')+' report'+(s.pt.name?' \u2013 '+s.pt.name:''), creator:'Endo Report Pro', keywords:'ENDOPRO1:'+b64});
  }catch(_){}
}
// Rebuild a report from an OLDER PDF made by this app (before the details were stored inside it):
// read its text in order (headings, labels, values) and take the photos from its pictures.
function legacyReportFromPdf(buf){
  const bytes = new Uint8Array(buf); let raw = '';
  for(let i=0;i<bytes.length;i+=65536) raw += String.fromCharCode.apply(null, bytes.subarray(i, i+65536));
  if(!/Endo Report Pro|ENDOSCOPY REPORT|COLONOSCOPY REPORT/.test(raw)) return null;
  const W1252 = {'\x95':'•','\x97':'—','\x96':'–','\x91':'‘','\x92':'’','\x93':'“','\x94':'”','\x85':'…'};
  const toks = []; const re = /\(((?:\\.|[^\\)])*)\)\s*Tj/g; let m;
  while((m = re.exec(raw))){
    const t = m[1].replace(/\\([()\\])/g,'$1').replace(/[\x85\x91-\x97]/g, c=>W1252[c]||c).replace(/\s+/g,' ').trim();
    if(t) toks.push(t);
  }
  if(!toks.length) return null;
  const isC = /COLONOSCOPY REPORT/.test(toks[0]) || toks.some(t=>t==='COLONOSCOPY REPORT');
  const p = isC ? 'colo' : 'ogd', s = freshState(p);
  const docName = ((toks[1]||'').split('•')[0]||'').trim();
  const HEAD = {'PATIENT DETAILS':'pt','INDICATIONS':'ind','SEDATION & MONITORING':'sed','PROCEDURE DETAIL':'proc','PREPARATION & EXTENT':'proc',
    'FINDINGS':'find','DIAGNOSIS / CONCLUSION':'dx','COMPLICATIONS':'comp','RECOMMENDATIONS':'rec','ENDOSCOPIC IMAGES':'img','ENDOSCOPIC IMAGES (CONTINUED)':'img'};
  const LABELS = ['NAME','MRN / ID','AGE / SEX','AGE','SEX','DATE','REFERRER','FACILITY','INSTRUMENT','EXTENT REACHED','GE JUNCTION','J-MANOEUVRE','CLO TEST',
    'BBPS','DRE','WITHDRAWAL','RETROFLEXION','RETROFLEXION (RECTUM)','ILEAL INTUBATION'];
  const isNoise = t => t==='UPPER GI ENDOSCOPY REPORT' || t==='COLONOSCOPY REPORT' || /^Page \d+ of \d+$/.test(t) || t===toks[1] || t===toks[2]
                    || /•\s*\d{2}\/\d{2}\/\d{4}$/.test(t);
  const field = {}, bag = {ind:[], sed:[], find:[], dx:[], comp:[], rec:[], img:[]};
  let sec = 'pt';
  for(let i=3;i<toks.length;i++){
    const t = toks[i];
    if(HEAD[t]){ sec = HEAD[t]; continue; }
    if(isNoise(t)) continue;
    if(docName && t.startsWith(docName)){ i++; continue; }          // the signature (name, then role)
    if(LABELS.includes(t) && i+1<toks.length && !HEAD[toks[i+1]]){ field[t] = toks[++i]; continue; }
    if(bag[sec]) bag[sec].push(t);
  }
  const v = k => { const x = field[k]; return (!x || x==='—') ? '' : x; };
  s.pt.name = v('NAME'); s.pt.mrn = v('MRN / ID'); s.pt.referrer = v('REFERRER'); s.pt.facility = v('FACILITY'); s.pt.instrument = v('INSTRUMENT');
  if(v('AGE / SEX')){ const [a,b] = v('AGE / SEX').split('/').map(x=>x.trim()); s.pt.age = a||''; s.pt.sex = b||''; } else { s.pt.age = v('AGE'); s.pt.sex = v('SEX'); }
  const dm = v('DATE').match(/(\d{2})\/(\d{2})\/(\d{4})/); if(dm) s.pt.date = `${dm[3]}-${dm[2]}-${dm[1]}`;
  // indications: known ones become chips, the rest goes in "other"
  const indList = isC ? IND_COLO : IND_OGD;
  bag.ind.join(' ').replace(/\.$/,'').split(/;\s*/).map(x=>x.trim()).filter(x=>x && x!=='—').forEach(x=>{
    const hit = indList.find(k=>k.toLowerCase()===x.toLowerCase()); if(hit) s.indications.push(hit); else s.indOther = s.indOther ? s.indOther+'; '+x : x; });
  // sedation doses and tolerance
  const sed = bag.sed.join(' ');
  SEDS.forEach(d=>{ if(d.step===0){ if(sed.includes(d.n)) s.sedation[d.k] = 1; return; }
    const mm = sed.match(new RegExp(d.n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s+([\\d.]+)')); if(mm) s.sedation[d.k] = +mm[1]; });
  const tol = sed.match(/Tolerance:\s*(\w+)/i); if(tol) s.tolerance = tol[1][0].toUpperCase()+tol[1].slice(1).toLowerCase();
  // procedure details
  if(isC){
    if(v('EXTENT REACHED')){ s.extent = v('EXTENT REACHED').replace(/\s*\+\s*terminal ileum$/i,''); s.ileum = /terminal ileum/i.test(v('EXTENT REACHED')); }
    if(v('ILEAL INTUBATION')) s.ileum = /yes/i.test(v('ILEAL INTUBATION'));
    const r = v('RETROFLEXION')||v('RETROFLEXION (RECTUM)'); if(r) s.retro = /performed/i.test(r) && !/not/i.test(r);
    if(v('DRE')) s.dre = v('DRE'); const w = v('WITHDRAWAL').match(/[\d.]+/); if(w) s.withdrawal = w[0];
    const bb = v('BBPS').match(/R(\d)\s+T(\d)\s+L(\d)/); if(bb) s.bbps = {R:+bb[1], T:+bb[2], L:+bb[3]};
  } else {
    if(v('EXTENT REACHED')) s.ogdExtent = v('EXTENT REACHED');
    const g = v('GE JUNCTION').match(/[\d.]+/); if(g) s.gej = g[0];
    if(v('J-MANOEUVRE')) s.jman = !/not/i.test(v('J-MANOEUVRE'));
    if(v('CLO TEST')) s.clo = v('CLO TEST');
  }
  // findings: "Segment:" then "Finding — details" (kept as typed findings in that segment)
  // each finding starts with "Segment:"; lines without it are the same finding wrapped onto the next line
  const segs = isC ? COLO_SEGS : OGD_SEGS, items = [];
  bag.find.forEach(t=>{
    if(/^All other examined segments|^No abnormality detected/.test(t)) return;
    const sm = t.match(/^(.+?):\s*(.*)$/);
    if(sm && segs.includes(sm[1].trim())) items.push({seg:sm[1].trim(), text:sm[2].trim()});
    else if(items.length) items[items.length-1].text = (items[items.length-1].text+' '+t).trim();
  });
  items.forEach(({seg,text})=>{
    if(!text) return;
    const [ft, ...rest] = text.split(' — '); const det = rest.join(' — ').trim();
    (s.findings[seg] = s.findings[seg]||[]).push({t:ft.trim(), v:{d: det==='noted' ? '' : det}, custom:true});
  });
  s.diagnosis = bag.dx.join(/^\d+\./.test(bag.dx[0]||'') ? '\n' : ' ').trim();
  const comp = bag.comp.join(' ').replace(/\.$/,'').trim();
  if(comp && comp!=='None'){ s.complications = 'Other'; s.compOther = comp; }
  // recommendations: "1." then the text
  const recs = []; bag.rec.forEach(t=>{ if(/^\d+\.$/.test(t)) recs.push(''); else if(recs.length) recs[recs.length-1] = (recs[recs.length-1]+' '+t).trim(); else recs.push(t); });
  s.recs = []; s.recOther = recs.filter(Boolean).join('\n');
  // photos from the PDF's pictures, with their captions
  const pics = []; const ire = /\/Subtype \/Image[^]*?\/Filter \/DCTDecode[^]*?stream\r?\n/g; let k;
  while((k = ire.exec(raw))){
    const head = raw.slice(Math.max(0, k.index-400), ire.lastIndex), len = +((head.match(/\/Length (\d+)/g)||[]).pop()||'').replace(/\D/g,'');
    const wm = head.match(/\/Width (\d+)/), hm = head.match(/\/Height (\d+)/);
    if(!len) continue;
    const start = ire.lastIndex, jpg = bytes.subarray(start, start+len);
    let bin = ''; for(let i=0;i<jpg.length;i+=65536) bin += String.fromCharCode.apply(null, jpg.subarray(i, i+65536));
    pics.push({data:'data:image/jpeg;base64,'+btoa(bin), w:wm?+wm[1]:1000, h:hm?+hm[1]:800});
    ire.lastIndex = start + len;
  }
  const caps = bag.img.filter(t=>!/^Image \d+$/.test(t));
  s.photos = pics.map((ph,i)=>({data:ph.data, caption:caps[i]||'', w:ph.w, h:ph.h}));
  const [dn, ...dq] = (toks[1]||'').split('\u2022').map(x=>x.trim());
  const sigAt = toks.findIndex((t,i)=>i>3 && dn && t.startsWith(dn));
  const doctor = dn ? {name:dn, quals:dq.join(' \u2022 '), title:toks[2]||'', signRole:sigAt>0 && toks[sigAt+1] && !/^Page /.test(toks[sigAt+1]) ? toks[sigAt+1] : ''} : null;
  return {app:'endopro', v:1, id:null, proc:p, s, legacy:true, doctor};
}
// Read the report back out of a PDF made by this app: details from the PDF's keywords, photos from its JPEG pictures.
function reportFromPdf(buf){
  const bytes = new Uint8Array(buf); let txt = '';
  for(let i=0;i<bytes.length;i+=65536) txt += String.fromCharCode.apply(null, bytes.subarray(i, i+65536));
  const m = txt.match(/ENDOPRO1:([A-Za-z0-9+\/=]+)/); if(!m) return null;
  let d; try{ d = JSON.parse(decodeURIComponent(escape(atob(m[1])))); }catch(_){ return null; }
  const pics = []; const re = /\/Subtype \/Image[^]*?\/Filter \/DCTDecode[^]*?stream\r?\n/g; let k;
  while((k = re.exec(txt))){
    const head = txt.slice(Math.max(0, k.index-400), re.lastIndex), len = +((head.match(/\/Length (\d+)/g)||[]).pop()||'').replace(/\D/g,'');
    if(!len) continue;
    const start = re.lastIndex, jpg = bytes.subarray(start, start+len);
    let bin = ''; for(let i=0;i<jpg.length;i+=65536) bin += String.fromCharCode.apply(null, jpg.subarray(i, i+65536));
    pics.push('data:image/jpeg;base64,' + btoa(bin));
    re.lastIndex = start + len;
  }
  d.s.photos = (d.s.photos||[]).map((p,i)=> pics[i] ? Object.assign({}, p, {data:pics[i]}) : null).filter(Boolean);
  return d;
}
function fmtDate(d){
  if(!d) return '';
  const [Y,M,D] = d.split('-');
  return `${D}/${M}/${Y}`;
}

/* ================= FULLSCREEN ================= */
function toggleFullscreen(){
  const el = document.documentElement;
  if(!document.fullscreenElement){
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if(req) req.call(el).catch(()=>{});
  } else {
    const ext = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
    if(ext) ext.call(document);
  }
}
document.addEventListener('fullscreenchange', syncFsBtn);
document.addEventListener('webkitfullscreenchange', syncFsBtn);
function syncFsBtn(){
  const btn = document.getElementById('fsBtn');
  if(!btn) return;
  const on = !!document.fullscreenElement;
  btn.classList.toggle('on', on);
  btn.innerHTML = on ? '&#x2715;' : '&#x26F6;';
}

/* start-up runs from pro.js */
