// ═══════════════════════════════════════════════
//  CONSTANTES
// ═══════════════════════════════════════════════
const CATS=['Visuel / Aspect','Dimensionnel','Fonctionnel','Documentation','Matière / Matériau','Soudure / Assemblage'];
const CAT_COL=['#185FA5','#BA7517','#A32D2D','#5F5E5A','#0F6E56','#533AB7'];
const CAT_BG =['#E6F1FB','#FAEEDA','#FCEBEB','#F1EFE8','#E1F5EE','#EEEDFE'];
const CAT_T  =['#0C447C','#633806','#791F1F','#444441','#085041','#26215C'];
const STAT_CLS={Ouvert:'b-red','En cours':'b-amb',Clos:'b-grn',Annulé:'b-gry'};
const SEV_C={Critique:'#A32D2D',Majeure:'#854F0B',Mineure:'#3B6D11'};

const ADMIN={login:'nassima',pass:'admin1234',name:'Nassima',role:'Admin',initials:'NA'};

const SAMPLE=[
  {id:'NC-2025-001',date:'2025-07-01',of:'OF-2025-0101',qty:2,op:'Karim M.',loc:'Poste 4 – Bobinage',cat:'Visuel / Aspect',sev:'Mineure',desc:'Rayure superficielle carcasse TRF 250kVA face avant ~3cm.',stat:'Clos',com:'Retouche peinture OK',photo:'',printed:true},
  {id:'NC-2025-002',date:'2025-07-03',of:'OF-2025-0103',qty:1,op:'Sara A.',loc:'Ligne 2 – Assemblage',cat:'Dimensionnel',sev:'Majeure',desc:'Écart +0.4mm perçage noyau magnétique — hors tolérance ±0.1mm.',stat:'Clos',com:'Reprise usinage validée',photo:'',printed:true},
  {id:'NC-2025-003',date:'2025-07-05',of:'OF-2025-0105',qty:1,op:'Karim M.',loc:'Zone test HT',cat:'Fonctionnel',sev:'Critique',desc:'Échec test diélectrique 12kV — claquage isolant primaire.',stat:'En cours',com:'Démontage en cours',photo:'',printed:false},
  {id:'NC-2025-004',date:'2025-07-08',of:'OF-2025-0108',qty:5,op:'Sara A.',loc:'Réception matière',cat:'Matière / Matériau',sev:'Majeure',desc:'Tôle magnétique lot L2241 grade non conforme fiche technique.',stat:'Ouvert',com:'',photo:'',printed:false},
  {id:'NC-2025-005',date:'2025-07-09',of:'OF-2025-0109',qty:1,op:'Karim M.',loc:'Poste 2 – Soudure',cat:'Soudure / Assemblage',sev:'Majeure',desc:'Porosités cordon soudure cuve TRF 630kVA.',stat:'Ouvert',com:'',photo:'',printed:false},
  {id:'NC-2025-006',date:'2025-07-10',of:'OF-2025-0110',qty:3,op:'Nassima',loc:'Bureau qualité',cat:'Documentation',sev:'Mineure',desc:'Fiche FRT-CM-002 non signée avant expédition lot 10/07.',stat:'Ouvert',com:'',photo:'',printed:false},
];

// ═══════════════════════════════════════════════
//  STORAGE
// ═══════════════════════════════════════════════
// ─── CONFIGURATION API ────────────────────────────────────────────
// ⚠️ Remplacez la valeur ci-dessous par votre URL Google Apps Script
// ⚠️ Remplacez VOTRE_URL_ICI par l'URL de votre déploiement Google Apps Script
const API_URL = 'https://script.google.com/macros/s/AKfycbximsQnInbXCYuONhlP1XSAbT5ZUVKW1JEVRNx79zrQ5jthPOfhYiB6h-Dq7jmcZG8W/exec';
const _API_PLACEHOLDER = 'VOTRE_URL_ICI';

function isConfigured(){ return API_URL && API_URL !== _API_PLACEHOLDER && API_URL.startsWith('https://script.google.com/macros/s/'); }

// Données en mémoire + cache local de secours
let db=[], users=[], me=null, editId=null, photoB64='';
let apiToken=localStorage.getItem('et_api_token')||'';
let _syncTimer=null;

// ── Appel GET ──
async function apiGet(params){
  const url=new URL(API_URL);
  Object.entries({...params,token:apiToken}).forEach(([k,v])=>url.searchParams.set(k,v));
  const r=await fetch(url.toString(),{redirect:'follow'});
  if(!r.ok) throw new Error('HTTP '+r.status);
  return r.json();
}

// ── Appel POST ──
async function apiPost(body){
  const r=await fetch(API_URL,{method:'POST',redirect:'follow',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...body,token:apiToken})});
  if(!r.ok) throw new Error('HTTP '+r.status);
  return r.json();
}

// ── Spinner ──
function showSpinner(m){
  let s=document.getElementById('_sp');
  if(!s){s=document.createElement('div');s.id='_sp';
    s.style.cssText='position:fixed;bottom:76px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.78);color:#fff;padding:8px 18px;border-radius:18px;font-size:12px;font-weight:600;z-index:900';
    document.body.appendChild(s);}
  s.textContent='⏳ '+m; s.style.display='block';
}
function hideSpinner(){const s=document.getElementById('_sp');if(s)s.style.display='none';}

// ── Chargement depuis API avec fallback cache ──
async function loadFromAPI(){
  if(!isConfigured()){
    const c=localStorage.getItem('et_nc_cache');
    db=c?JSON.parse(c):SAMPLE.slice();
    if(!c) localStorage.setItem('et_nc_cache',JSON.stringify(db));
    toast('ℹ️ Mode local — configurez API_URL pour le multi-utilisateur','amb');
    renderAll(); return;
  }
  showSpinner('Chargement des données partagées...');
  try {
    const r=await apiGet({action:'getNC'});
    if(r.ok){ db=r.data||[]; localStorage.setItem('et_nc_cache',JSON.stringify(db)); }
    else { const c=localStorage.getItem('et_nc_cache'); if(c){db=JSON.parse(c);toast('⚡ Cache local (API: '+r.error+')','amb');} }
  } catch(e) {
    const c=localStorage.getItem('et_nc_cache');
    if(c){ db=JSON.parse(c); toast('⚡ Hors-ligne — données locales','amb'); }
    else { db=SAMPLE.slice(); toast('⚡ Hors-ligne — données démo chargées','amb'); }
  }
  hideSpinner(); renderAll();
}

// ── Sync auto toutes les 60s ──
function startAutoSync(){
  if(!isConfigured()) return; // Mode local : pas de sync
  if(_syncTimer) clearInterval(_syncTimer);
  _syncTimer=setInterval(async()=>{
    try{const r=await apiGet({action:'getNC'});if(r.ok){db=r.data||[];localStorage.setItem('et_nc_cache',JSON.stringify(db));renderDash();filterList();}}catch(e){}
  },60000);
}

// ═══════════════════════════════════════════════
//  AUTH
// ═══════════════════════════════════════════════
const isAdmin=()=>me&&me.role==='Admin';

function toggleHint(){
  const h=g('login-hint');
  h.style.display=h.style.display==='block'?'none':'block';
}

async function login(){
  const u=g('l-usr').value.trim().toLowerCase();
  const p=g('l-pwd').value;
  g('l-err').style.display='none';
  const btn=document.querySelector('.login-btn');
  if(btn){btn.disabled=true;btn.textContent='Connexion...';}
  try{
    if(!isConfigured()){
      // Mode local : vérification admin + contrôleurs par défaut
      const LOCAL_USERS=[
        {login:'nassima',pass:'admin1234',name:'Nassima',role:'Admin',initials:'NA'},
        {login:'karim',  pass:'ctrl2024', name:'Karim',  role:'Contrôleur',initials:'KA'},
        {login:'sara',   pass:'ctrl2024', name:'Sara',   role:'Contrôleur',initials:'SA'},
      ];
      const found=LOCAL_USERS.find(x=>x.login===u&&x.pass===p);
      if(found){me={...found};apiToken='local';}
      else{g('l-err').textContent='Identifiants incorrects';g('l-err').style.display='block';return;}
    } else {
      const r=await apiGet({action:'login',login:u,pass:p});
      if(!r.ok){g('l-err').textContent=r.error||'Identifiants incorrects';g('l-err').style.display='block';return;}
      me=r.user; apiToken=r.token; localStorage.setItem('et_api_token',apiToken);
    }
    g('tb-name2').textContent=me.name;
    g('tb-role2').textContent=me.role;
    g('tb-av').textContent=me.initials||me.name.slice(0,2).toUpperCase();
    g('adm-av').textContent=me.initials||'?';
    g('adm-name').textContent=me.name;
    g('ctrl-banner').style.display=isAdmin()?'none':'flex';
    g('dash-admin-btns').style.display=isAdmin()?'flex':'none';
    g('list-admin-btns').style.display=isAdmin()?'flex':'none';
    g('login-wrap').style.display='none';
    g('app').style.display='block';
    // Afficher bandeau statut API
    const sb=g('api-status-bar');
    if(!isConfigured()){
      sb.style.display='block';
      sb.style.background='#FAEEDA';sb.style.color='#633806';sb.style.borderBottom='1px solid #E6C98A';
      sb.innerHTML='⚠️ <b>Mode local</b> — Données stockées sur cet appareil uniquement. Pour activer le multi-utilisateur, configurez <code>API_URL</code> dans le code.';
    } else {
      sb.style.display='block';
      sb.style.background='#EAF3DE';sb.style.color='#27500A';sb.style.borderBottom='1px solid #B8D99A';
      sb.innerHTML='✅ <b>Mode partagé actif</b> — Données synchronisées en temps réel avec le Google Sheet ECO TRANSFO.';
    }
    await loadFromAPI(); showTab('dash'); startAutoSync();
  } catch(e){g('l-err').textContent='Erreur: '+e.message;g('l-err').style.display='block';}
  finally{if(btn){btn.disabled=false;btn.textContent='Se connecter';}}
}

function logout(){
  me=null;editId=null;photoB64='';apiToken='';
  localStorage.removeItem('et_api_token');
  if(_syncTimer){clearInterval(_syncTimer);_syncTimer=null;}
  g('login-wrap').style.display='flex';
  g('app').style.display='none';
  g('l-usr').value='';g('l-pwd').value='';
  g('login-hint').style.display='none';
}

// ═══════════════════════════════════════════════
//  NAV
// ═══════════════════════════════════════════════
function showTab(t){
  document.querySelectorAll('.sec').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  g('sec-'+t).classList.add('active');
  g('tab-'+t).classList.add('active');
  if(t==='list')renderList(db);
  if(t==='dash')renderDash();
  if(t==='settings')renderSettings();
  // Refresh depuis API à chaque clic sur Liste NC (mode connecté uniquement)
  if(t==='list'&&isConfigured()&&apiToken&&apiToken!=='local'){
    apiGet({action:'getNC'}).then(r=>{if(r.ok){db=r.data||[];localStorage.setItem('et_nc_cache',JSON.stringify(db));renderList(db);renderDash();}}).catch(()=>{});
  }
}

// ═══════════════════════════════════════════════
//  DASHBOARD
// ═══════════════════════════════════════════════
function renderAll(){renderDash();renderList(db);}

function renderDash(){
  const tot=db.length,opn=db.filter(n=>n.stat==='Ouvert').length,
    enc=db.filter(n=>n.stat==='En cours').length,
    cls=db.filter(n=>n.stat==='Clos').length,
    crit=db.filter(n=>n.sev==='Critique').length,
    prnt=db.filter(n=>n.printed).length;
  txt('k-tot',tot);txt('k-opn',opn);txt('k-crit',crit);
  txt('k-rat',tot?Math.round(cls/tot*100)+'%':'—');
  txt('k-rat-s',cls+' clôturées sur '+tot);
  txt('k-prnt',prnt);txt('k-prnt-s','sur '+tot+' NC');
  txt('dc-lbl',tot);txt('lg-cls','Clos — '+cls);txt('lg-enc','En cours — '+enc);txt('lg-opn','Ouvert — '+opn);
  g('tb-opn').style.display=opn?'':'none';g('tb-enc').style.display=enc?'':'none';
  g('tb-opn').textContent=opn+' ouvertes';g('tb-enc').textContent=enc+' en cours';
  const C=2*Math.PI*34;
  setD('dc-cls',cls,tot,C);setD('dc-enc',enc,tot,C);setD('dc-opn',opn,tot,C);
  const counts=CATS.map(c=>db.filter(n=>n.cat===c).length),mx=Math.max(...counts,1);
  g('cat-bars').innerHTML=CATS.map((c,i)=>`<div class="bwrap" title="${c}: ${counts[i]}"><div class="bval">${counts[i]}</div><div class="bar" style="height:${Math.round(counts[i]/mx*100)}%;background:${CAT_COL[i]}"></div><div class="blbl">${c.split(' / ')[0].slice(0,6)}</div></div>`).join('');
  const recent=db.slice().reverse().slice(0,5);
  g('recent').innerHTML=recent.length?recent.map(nc=>`
    <div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--bdr)">
      <div class="print-dot ${nc.printed?'printed':'not-printed'}" title="${nc.printed?'Fiche imprimée':'Fiche non imprimée'}"></div>
      <span class="nc-badge">${nc.id}</span>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${nc.desc.slice(0,55)}${nc.desc.length>55?'…':''}</div>
        <div style="font-size:11px;color:var(--muted);margin-top:1px">OF: ${nc.of||'—'} · Qté: ${nc.qty||1} · ${nc.op} · ${nc.date}</div>
      </div>
      <span class="badge ${STAT_CLS[nc.stat]||'b-gry'}">${nc.stat}</span>
      <button class="ibtn" title="Imprimer fiche" onclick="printNC('${nc.id}')">🖨️</button>
    </div>`).join(''):'<div class="empty">Aucune NC enregistrée</div>';
}
function setD(id,v,tot,C){const e=g(id);if(!e)return;e.setAttribute('stroke-dasharray',C);e.setAttribute('stroke-dashoffset',tot?C*(1-v/tot):C);}

// ═══════════════════════════════════════════════
//  LISTE
// ═══════════════════════════════════════════════
function renderList(data){
  txt('list-count',data.length+' NC trouvée'+(data.length!==1?'s':''));
  if(!data.length){g('nc-list').innerHTML='<div class="empty">🔍 Aucune NC trouvée</div>';return;}
  g('nc-list').innerHTML=data.map(nc=>{
    const ci=CATS.indexOf(nc.cat),cb=ci>=0?CAT_BG[ci]:'#eee',ct=ci>=0?CAT_T[ci]:'#333';
    const sevMap={Critique:'sev-C',Majeure:'sev-Ma',Mineure:'sev-Mi'};
    const printDotClass=nc.printed?'printed':'not-printed';
    const printTitle=nc.printed?'✅ Fiche imprimée':'🔴 Fiche NON imprimée';
    const adminBtns=isAdmin()?`<button class="ibtn" title="Modifier" onclick="openEdit('${nc.id}')">✏️</button>`:'';
    return `<div class="nc-row">
      <div class="print-dot ${printDotClass}" title="${printTitle}"></div>
      <span class="nc-badge">${nc.id}</span>
      <div style="min-width:0">
        <div class="nc-title">${nc.desc.slice(0,62)}${nc.desc.length>62?'…':''}</div>
        <div class="nc-meta">
          <span>📋 OF: <b>${nc.of||'—'}</b></span>
          <span>🔢 Qté: <b>${nc.qty||1}</b></span>
          <span>👤 ${nc.op}</span>
          <span>📍 ${nc.loc}</span>
          <span>📅 ${nc.date}</span>
          <span class="badge" style="background:${cb};color:${ct};font-size:10px;padding:2px 7px">${nc.cat}</span>
          <span class="${sevMap[nc.sev]||'sev-Mi'}">${nc.sev}</span>
          ${nc.photo?'<span title="Photo jointe">📷</span>':''}
          ${nc.printed?'<span style="color:var(--grn-t);font-weight:700;font-size:11px">✅ Imprimée</span>':'<span style="color:var(--red-t);font-weight:700;font-size:11px">🔴 Non imprimée</span>'}
        </div>
      </div>
      <span class="badge ${STAT_CLS[nc.stat]||'b-gry'}">${nc.stat}</span>
      <div class="nc-acts">
        ${adminBtns}
        <button class="ibtn" style="background:var(--pur-bg);color:var(--pur-t);border-radius:6px" title="Imprimer fiche NC" onclick="printNC('${nc.id}')">🖨️</button>
      </div>
    </div>`;
  }).join('');
}

function filterList(){
  const q=g('s-q').value.toLowerCase(),st=g('s-stat').value,cat=g('s-cat').value,sev=g('s-sev').value,prnt=g('s-prnt').value;
  renderList(db.filter(nc=>{
    const t2=(nc.id+nc.op+nc.desc+nc.loc+nc.of+nc.com).toLowerCase();
    const prntOk=!prnt||(prnt==='printed'&&nc.printed)||(prnt==='not-printed'&&!nc.printed);
    return(!q||t2.includes(q))&&(!st||nc.stat===st)&&(!cat||nc.cat===cat)&&(!sev||nc.sev===sev)&&prntOk;
  }));
}

// ═══════════════════════════════════════════════
//  SAISIE NC
// ═══════════════════════════════════════════════
function nextId(){
  const yr=new Date().getFullYear(),nums=db.map(n=>{const m=n.id.match(/(\d+)$/);return m?parseInt(m[1]):0;});
  return`NC-${yr}-${String((nums.length?Math.max(...nums):0)+1).padStart(3,'0')}`;
}
function refreshNextId(){g('next-id').textContent=nextId();}

async function saveNC(){
  const of=g('f-of').value.trim(),qty=parseInt(g('f-qty').value)||1;
  const op=g('f-op').value.trim(),loc=g('f-loc').value.trim();
  const cat=g('f-cat').value,sev=g('f-sev').value,desc=g('f-desc').value.trim();
  if(!of||!op||!loc||!cat||!sev||!desc){toast('⚠️ Remplir tous les champs obligatoires (*)','red');return;}
  const nc={date:new Date().toISOString().slice(0,10),of,qty,op,loc,cat,sev,desc,
    com:g('f-com').value.trim(),stat:g('f-stat').value,photo:photoB64,user:me.name,printed:false};
  const btn=document.querySelector('[onclick="saveNC()"]');
  if(btn){btn.disabled=true;btn.textContent='Enregistrement...';}
  try{
    if(!isConfigured()){
      // Mode local : sauvegarde directement en localStorage
      nc.id=nextId();
      db.unshift(nc);
      localStorage.setItem('et_nc_cache',JSON.stringify(db));
      cancelForm(); renderDash();
      toast('✅ '+nc.id+' enregistrée — Mode local (non partagée)','amb');
      showTab('list'); return;
    }
    const r=await apiPost({action:'saveNC',nc});
    if(!r.ok){toast('❌ '+r.error,'red');return;}
    db.unshift(r.nc); localStorage.setItem('et_nc_cache',JSON.stringify(db));
    cancelForm(); renderDash();
    toast('✅ '+r.nc.id+' enregistrée — OF: '+of+' — Qté: '+qty+' — Partagée ✓');
    showTab('list');
  } catch(e){ toast('❌ Erreur: '+e.message,'red'); }
  finally{ if(btn){btn.disabled=false;btn.textContent='💾 Enregistrer la NC';} }
}

function cancelForm(){
  ['f-of','f-op','f-loc','f-desc','f-com'].forEach(id=>g(id).value='');
  ['f-cat','f-sev'].forEach(id=>g(id).value='');
  g('f-qty').value='1';g('f-stat').value='Ouvert';
  clearPic();refreshNextId();
}

function previewPic(input){
  if(!input.files[0])return;
  const r=new FileReader();
  r.onload=e=>{photoB64=e.target.result;g('pic-img').src=e.target.result;g('pic-wrap').style.display='block';};
  r.readAsDataURL(input.files[0]);
}
function clearPic(){g('f-ph').value='';g('pic-wrap').style.display='none';photoB64='';}

// ═══════════════════════════════════════════════
//  MODIFIER / SUPPRIMER (ADMIN)
// ═══════════════════════════════════════════════
function openEdit(id){
  if(!isAdmin()){toast('🔒 Réservé à l\'administrateur','red');return;}
  editId=id;const nc=db.find(n=>n.id===id);if(!nc)return;
  txt('edit-nc-title','Modifier — '+id);
  g('e-stat').value=nc.stat;g('e-qty').value=nc.qty||1;g('e-com').value=nc.com||'';
  openModal('modal-edit');
}
async function saveEdit(){
  if(!isAdmin())return;
  const nc=db.find(n=>n.id===editId);if(!nc)return;
  nc.stat=g('e-stat').value; nc.qty=parseInt(g('e-qty').value)||1;
  const c=g('e-com').value.trim(); if(c) nc.com=c;
  try{
    if(!isConfigured()){
      localStorage.setItem('et_nc_cache',JSON.stringify(db));
      closeModal('modal-edit'); filterList(); renderDash();
      toast('✅ '+editId+' mise à jour — Mode local ✓');
      return;
    }
    const r=await apiPost({action:'updateNC',nc});
    if(!r.ok){toast('❌ '+r.error,'red');return;}
    localStorage.setItem('et_nc_cache',JSON.stringify(db));
    closeModal('modal-edit'); filterList(); renderDash();
    toast('✅ '+editId+' mise à jour — Synchronisée ✓');
  } catch(e){ toast('❌ Erreur: '+e.message,'red'); }
}
async function deleteNC(){
  if(!isAdmin())return;
  if(!confirm('Supprimer définitivement '+editId+' ?'))return;
  try{
    if(!isConfigured()){
      db=db.filter(n=>n.id!==editId);
      localStorage.setItem('et_nc_cache',JSON.stringify(db));
      closeModal('modal-edit'); filterList(); renderDash();
      toast('🗑️ '+editId+' supprimée — Mode local ✓','amb');
      return;
    }
    const r=await apiPost({action:'deleteNC',id:editId});
    if(!r.ok){toast('❌ '+r.error,'red');return;}
    db=db.filter(n=>n.id!==editId);
    localStorage.setItem('et_nc_cache',JSON.stringify(db));
    closeModal('modal-edit'); filterList(); renderDash();
    toast('🗑️ '+editId+' supprimée — Synchronisée ✓','amb');
  } catch(e){ toast('❌ Erreur: '+e.message,'red'); }
}

// ═══════════════════════════════════════════════
//  PARAMÈTRES (ADMIN)
// ═══════════════════════════════════════════════
async function renderSettings(){
  if(!isAdmin()){g('settings-denied').style.display='block';g('settings-admin').style.display='none';return;}
  g('settings-denied').style.display='none';g('settings-admin').style.display='block';
  await renderUserList();
}
async function renderUserList(){
  let remoteUsers=[];
  if(!isConfigured()){
    // Mode local : utilisateurs hardcodés
    remoteUsers=[
      {login:'karim',name:'Karim',role:'Contrôleur',initials:'KA'},
      {login:'sara', name:'Sara', role:'Contrôleur',initials:'SA'},
    ];
  } else {
    try{
      const r=await apiGet({action:'getUsers'});
      if(r.ok) remoteUsers=r.data||[];
      else remoteUsers=users;
    } catch(e){ remoteUsers=users; }
  }
  users=remoteUsers;
  const all=[{login:'nassima',name:'Nassima',role:'Admin',initials:'NA',fixed:true},...users];
  g('user-list').innerHTML=all.map((u,i)=>`
    <div class="user-row">
      <div class="avatar" style="background:${u.role==='Admin'?'var(--eco-green)':'var(--tel-bg)'};color:${u.role==='Admin'?'#fff':'var(--tel-t)'}">${u.initials||u.name.slice(0,2).toUpperCase()}</div>
      <div style="flex:1"><div style="font-size:13px;font-weight:700">${u.name}${u.fixed?' <span style="font-size:10px;background:var(--eco-gold);color:#1A1917;padding:2px 7px;border-radius:10px;font-weight:700">ADMIN FIXE</span>':''}</div>
      <div style="font-size:11px;color:var(--muted)">${u.role} · @${u.login}</div></div>
      <span class="badge ${u.role==='Admin'?'b-grn':'b-tel'}">${u.role}</span>
      ${!u.fixed?`<button class="ibtn" style="color:var(--red)" onclick="removeUser(${i-1})">🗑️</button>`:''}
    </div>`).join('');
}
async function addUser(){
  if(!isAdmin())return;
  const n=g('u-name').value.trim(),l=g('u-login').value.trim().toLowerCase(),p=g('u-pass').value,r=g('u-role').value;
  if(!n||!l||!p){toast('⚠️ Tous les champs requis','red');return;}
  if(l==='nassima'){toast('⚠️ Identifiant réservé','red');return;}
  try{
    const newU={name:n,login:l,pass:p,role:r,
      initials:n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase()};
    if(!isConfigured()){
      // Mode local : ajout en mémoire uniquement
      if(users.find(u=>u.login===l)){toast('⚠️ Identifiant déjà utilisé','red');return;}
      users.push(newU);
      closeModal('modal-adduser');
      ['u-name','u-login','u-pass'].forEach(id=>g(id).value='');
      await renderUserList();
      toast('✅ '+n+' créé(e) — Mode local (non persisté)','amb');
      return;
    }
    const resp=await apiPost({action:'addUser',user:newU});
    if(!resp.ok){toast('❌ '+resp.error,'red');return;}
    closeModal('modal-adduser');
    ['u-name','u-login','u-pass'].forEach(id=>g(id).value='');
    await renderUserList();
    toast('✅ '+n+' créé(e) et synchronisé(e) ✓');
  } catch(e){ toast('❌ Erreur: '+e.message,'red'); }
}
async function removeUser(i){
  if(!isAdmin())return;
  if(!confirm('Supprimer '+users[i].name+' ?'))return;
  try{
    if(!isConfigured()){
      users.splice(i,1);
      await renderUserList(); toast('Utilisateur supprimé — Mode local ✓','amb');
      return;
    }
    const resp=await apiPost({action:'removeUser',login:users[i].login});
    if(!resp.ok){toast('❌ '+resp.error,'red');return;}
    await renderUserList(); toast('Utilisateur supprimé et synchronisé ✓','amb');
  } catch(e){ toast('❌ Erreur: '+e.message,'red'); }
}

// ═══════════════════════════════════════════════
//  IMPRESSION FICHE NC (avec logo ECO TRANSFO)
// ═══════════════════════════════════════════════
function printNC(id){
  const nc=db.find(n=>n.id===id);if(!nc)return;
  const ci=CATS.indexOf(nc.cat),cb=ci>=0?CAT_BG[ci]:'#eee',ct=ci>=0?CAT_T[ci]:'#333';
  const sc={Critique:'#A32D2D',Majeure:'#854F0B',Mineure:'#3B6D11'};
  const ss={Ouvert:'#A32D2D','En cours':'#854F0B',Clos:'#3B6D11',Annulé:'#5F5E5A'};
  // Logo ECO TRANSFO (image externe)
  const logoSVG=`<img src="images/logo.png" alt="Logo ECO TRANSFO" style="height:52px;width:auto">`;

  g('print-area').innerHTML=`
  <style>
    @page{margin:12mm 14mm;size:A4}
    body{font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#1A1917}
    table{border-collapse:collapse}td{border:1px solid #D9D6CE}
  </style>
  <div style="max-width:760px;margin:0 auto">

    <!-- EN-TÊTE avec logo ECO TRANSFO -->
    <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #1B6B2F;padding-bottom:12px;margin-bottom:18px">
      <div style="display:flex;align-items:center;gap:14px">
        ${logoSVG}
        <div>
          <div style="font-size:20px;font-weight:900;color:#1B6B2F;letter-spacing:.06em">ECO TRANSFO</div>
          <div style="font-size:10px;font-weight:700;color:#C8960C;letter-spacing:.1em;text-transform:uppercase">Qualité Industrielle · Électrotechnique</div>
        </div>
      </div>
      <div style="text-align:right">
        <div style="font-size:9px;font-weight:700;color:#5F5E5A;text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px">Fiche de Non-Conformité</div>
        <div style="font-size:26px;font-weight:900;color:#1B6B2F;font-family:'Courier New',monospace">${nc.id}</div>
        <div style="font-size:10px;color:#5F5E5A">Détectée le : <b>${nc.date}</b></div>
        <div style="font-size:10px;color:#5F5E5A">Imprimée le : ${new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric'})}</div>
      </div>
    </div>

    <!-- TABLEAU PRINCIPAL -->
    <table style="width:100%;margin-bottom:14px">
      <tr>
        <td style="padding:7px 10px;background:#F7F6F3;font-size:10px;font-weight:700;width:130px;color:#5F5E5A;text-transform:uppercase">N° Ordre Fabrication</td>
        <td style="padding:7px 10px;font-size:13px;font-weight:900;color:#1B6B2F">${nc.of||'—'}</td>
        <td style="padding:7px 10px;background:#F7F6F3;font-size:10px;font-weight:700;width:130px;color:#5F5E5A;text-transform:uppercase">Quantité NC</td>
        <td style="padding:7px 10px;font-size:18px;font-weight:900;color:#A32D2D">${nc.qty||1} pièce${(nc.qty||1)>1?'s':''}</td>
      </tr>
      <tr>
        <td style="padding:7px 10px;background:#F7F6F3;font-size:10px;font-weight:700;color:#5F5E5A;text-transform:uppercase">Opérateur</td>
        <td style="padding:7px 10px;font-size:13px;font-weight:700">${nc.op}</td>
        <td style="padding:7px 10px;background:#F7F6F3;font-size:10px;font-weight:700;color:#5F5E5A;text-transform:uppercase">Localisation</td>
        <td style="padding:7px 10px;font-size:13px">${nc.loc}</td>
      </tr>
      <tr>
        <td style="padding:7px 10px;background:#F7F6F3;font-size:10px;font-weight:700;color:#5F5E5A;text-transform:uppercase">Catégorie</td>
        <td style="padding:7px 10px"><span style="background:${cb};color:${ct};padding:3px 10px;border-radius:4px;font-size:12px;font-weight:700">${nc.cat}</span></td>
        <td style="padding:7px 10px;background:#F7F6F3;font-size:10px;font-weight:700;color:#5F5E5A;text-transform:uppercase">Sévérité</td>
        <td style="padding:7px 10px;font-size:14px;font-weight:900;color:${sc[nc.sev]||'#333'}">⬤ ${nc.sev}</td>
      </tr>
      <tr>
        <td style="padding:7px 10px;background:#F7F6F3;font-size:10px;font-weight:700;color:#5F5E5A;text-transform:uppercase">Statut</td>
        <td colspan="3" style="padding:7px 10px;font-size:13px;font-weight:700;color:${ss[nc.stat]||'#333'}">${nc.stat}</td>
      </tr>
      ${nc.user?`<tr><td style="padding:7px 10px;background:#F7F6F3;font-size:10px;font-weight:700;color:#5F5E5A;text-transform:uppercase">Enregistré par</td><td colspan="3" style="padding:7px 10px">${nc.user}</td></tr>`:''}
    </table>

    <div style="margin-bottom:13px">
      <div style="font-size:10px;font-weight:700;color:#1B6B2F;margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em;display:flex;align-items:center;gap:8px"><div style="width:3px;height:14px;background:#1B6B2F;border-radius:2px"></div>DESCRIPTION DE LA NON-CONFORMITÉ</div>
      <div style="border:1px solid #D9D6CE;border-radius:5px;padding:11px;font-size:13px;min-height:60px;line-height:1.65;background:#FAFAF8">${nc.desc}</div>
    </div>

    ${nc.com?`<div style="margin-bottom:13px"><div style="font-size:10px;font-weight:700;color:#1B6B2F;margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em;display:flex;align-items:center;gap:8px"><div style="width:3px;height:14px;background:#1B6B2F;border-radius:2px"></div>COMMENTAIRE / MISE À JOUR</div><div style="border:1px solid #D9D6CE;border-radius:5px;padding:11px;font-size:13px;line-height:1.65;background:#FAFAF8">${nc.com}</div></div>`:''}

    ${nc.photo?`<div style="margin-bottom:13px"><div style="font-size:10px;font-weight:700;color:#1B6B2F;margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em;display:flex;align-items:center;gap:8px"><div style="width:3px;height:14px;background:#1B6B2F;border-radius:2px"></div>PHOTO DU DÉFAUT</div><img src="${nc.photo}" style="max-width:100%;max-height:200px;border-radius:5px;border:1px solid #D9D6CE"></div>`:''}

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:18px">
      <div style="border:1px solid #D9D6CE;border-radius:5px;padding:13px">
        <div style="font-size:9px;font-weight:700;color:#5F5E5A;text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">SIGNATURE DU CONTRÔLEUR</div>
        <div style="height:50px;border-bottom:1px dashed #bbb;margin-bottom:8px"></div>
        <div style="font-size:11px;color:#999">Nom : ___________________________</div>
        <div style="font-size:11px;color:#999;margin-top:4px">Date : ___________________________</div>
      </div>
      <div style="border:1px solid #D9D6CE;border-radius:5px;padding:13px">
        <div style="font-size:9px;font-weight:700;color:#5F5E5A;text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">VISA SUPERVISEUR QUALITÉ — ECO TRANSFO</div>
        <div style="height:50px;border-bottom:1px dashed #bbb;margin-bottom:8px"></div>
        <div style="font-size:11px;color:#999">Nom : ___________________________</div>
        <div style="font-size:11px;color:#999;margin-top:4px">Date : ___________________________</div>
      </div>
    </div>

    <div style="margin-top:18px;padding-top:9px;border-top:1px solid #D9D6CE;display:flex;justify-content:space-between;align-items:center">
      <div style="display:flex;align-items:center;gap:8px">
        ${logoSVG.replace('height:52px','height:20px')}
        <span style="font-size:10px;color:#5F5E5A;font-weight:700">ECO TRANSFO · Gestion Qualité · Document interne confidentiel</span>
      </div>
      <div style="font-size:10px;color:#8C8A85;font-family:'Courier New',monospace">${nc.id} · OF: ${nc.of||'—'} · ${nc.date}</div>
    </div>
  </div>`;

  // Marquer comme imprimée
  const ncObj=db.find(n=>n.id===id);
  if(ncObj){
    ncObj.printed=true;
    localStorage.setItem('et_nc_cache',JSON.stringify(db));
    apiPost({action:'markPrinted',id}).catch(()=>{});
  }

  g('print-area').style.display='block';
  setTimeout(()=>{window.print();g('print-area').style.display='none';renderDash();filterList();},150);
  toast('🖨️ Impression fiche '+id+' — marquée comme imprimée ✅');
}

// ═══════════════════════════════════════════════
//  EXPORT EXCEL (ADMIN)
// ═══════════════════════════════════════════════
function exportExcel(){
  if(!isAdmin()){toast('🔒 Export Excel réservé à l\'administratrice Nassima','red');return;}
  if(typeof XLSX==='undefined'){toast('❌ xlsx.js introuvable — vérifiez le dossier','red');return;}
  try{
    const wb=XLSX.utils.book_new();
    // Feuille 1 — Toutes les NC
    const ws1=XLSX.utils.json_to_sheet(db.map(nc=>({
      'N° NC':nc.id,'Date':nc.date,'N° OF':nc.of||'','Quantité NC':nc.qty||1,
      'Opérateur':nc.op,'Localisation':nc.loc,'Catégorie':nc.cat,
      'Sévérité':nc.sev,'Statut':nc.stat,'Description':nc.desc,
      'Commentaire':nc.com||'','Photo':nc.photo?'Oui':'Non',
      'Fiche imprimée':nc.printed?'Oui':'Non','Créé par':nc.user||''
    })));
    ws1['!cols']=[{wch:15},{wch:12},{wch:16},{wch:12},{wch:16},{wch:24},{wch:22},{wch:10},{wch:10},{wch:50},{wch:28},{wch:6},{wch:14},{wch:14}];
    XLSX.utils.book_append_sheet(wb,ws1,'Non-Conformités');
    // Feuille 2 — KPI
    const opn=db.filter(n=>n.stat==='Ouvert').length,cls=db.filter(n=>n.stat==='Clos').length;
    const ws2=XLSX.utils.aoa_to_sheet([
      ['Indicateur','Valeur'],['Total NC',db.length],
      ['NC Ouvertes',opn],['NC En cours',db.filter(n=>n.stat==='En cours').length],
      ['NC Clôturées',cls],['Taux clôture',db.length?Math.round(cls/db.length*100)+'%':'—'],
      ['NC Critiques',db.filter(n=>n.sev==='Critique').length],
      ['NC Majeures',db.filter(n=>n.sev==='Majeure').length],
      ['NC Mineures',db.filter(n=>n.sev==='Mineure').length],
      ['Fiches imprimées',db.filter(n=>n.printed).length],
      [''],
      ...CATS.map(c=>['NC '+c,db.filter(n=>n.cat===c).length])
    ]);
    ws2['!cols']=[{wch:28},{wch:12}];
    XLSX.utils.book_append_sheet(wb,ws2,'Statistiques KPI');
    // Feuille 3 — Par OF
    const ofs=[...new Set(db.map(n=>n.of||'—'))];
    const ws3=XLSX.utils.aoa_to_sheet([
      ['N° OF','Total NC','Qtés NC total','Ouvertes','Clôturées','Critiques'],
      ...ofs.map(o=>{const sub=db.filter(n=>(n.of||'—')===o);return[o,sub.length,sub.reduce((a,n)=>a+(n.qty||1),0),sub.filter(n=>n.stat==='Ouvert').length,sub.filter(n=>n.stat==='Clos').length,sub.filter(n=>n.sev==='Critique').length];})
    ]);
    ws3['!cols']=[{wch:18},{wch:10},{wch:14},{wch:10},{wch:12},{wch:10}];
    XLSX.utils.book_append_sheet(wb,ws3,'Par Ordre de Fabrication');
    XLSX.writeFile(wb,'ECO_TRANSFO_NC_'+new Date().toISOString().slice(0,10)+'.xlsx');
    toast('📊 Excel exporté — 3 feuilles — '+db.length+' NC');
  }catch(e){toast('❌ Erreur Excel: '+e.message,'red');console.error(e);}
}
function autoExcel(){
  if(!isAdmin()||typeof XLSX==='undefined')return;
  const wb=XLSX.utils.book_new();
  const ws=XLSX.utils.json_to_sheet(db.map(nc=>({'N° NC':nc.id,'Date':nc.date,'N° OF':nc.of||'','Qté':nc.qty||1,'Opérateur':nc.op,'Localisation':nc.loc,'Catégorie':nc.cat,'Sévérité':nc.sev,'Statut':nc.stat,'Description':nc.desc})));
  XLSX.utils.book_append_sheet(wb,ws,'NC');
  XLSX.writeFile(wb,'ECO_TRANSFO_Auto_'+new Date().toISOString().slice(0,10)+'.xlsx');
}

// ═══════════════════════════════════════════════
//  RAPPORT PDF GLOBAL (ADMIN)
// ═══════════════════════════════════════════════
function exportPDFGlobal(){
  if(!isAdmin()){toast('🔒 Rapport PDF réservé à l\'administratrice Nassima','red');return;}
  if(typeof window.jspdf==='undefined'){toast('❌ jspdf.js introuvable — vérifiez le dossier','red');return;}
  try{
    const{jsPDF}=window.jspdf,doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'}),W=297,now=new Date();
    // En-tête vert ECO TRANSFO
    doc.setFillColor(27,107,47);doc.rect(0,0,W,22,'F');
    doc.setFillColor(200,150,12);doc.rect(0,20,W,2,'F');
    doc.setFont('helvetica','bold');doc.setFontSize(15);doc.setTextColor(255,255,255);
    doc.text('ECO TRANSFO — RAPPORT NON-CONFORMITÉS',14,14);
    doc.setFontSize(9);
    doc.text(`Généré le ${now.toLocaleDateString('fr-FR')} | Admin: ${me.name} | ${db.length} NC(s)`,W-14,14,{align:'right'});
    const opn=db.filter(n=>n.stat==='Ouvert').length,cls=db.filter(n=>n.stat==='Clos').length,crit=db.filter(n=>n.sev==='Critique').length;
    doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(30,30,30);
    doc.text(`Total: ${db.length}  |  Ouvertes: ${opn}  |  Clôturées: ${cls}  |  Critiques: ${crit}  |  Taux: ${db.length?Math.round(cls/db.length*100):0}%  |  Imprimées: ${db.filter(n=>n.printed).length}`,14,28);
    doc.autoTable({startY:32,
      head:[['N° NC','Date','OF','Qté','Opérateur','Localisation','Catégorie','Sévérité','Statut','Description']],
      body:db.map(nc=>[nc.id,nc.date,nc.of||'—',nc.qty||1,nc.op,nc.loc,nc.cat,nc.sev,nc.stat,nc.desc.slice(0,55)+(nc.desc.length>55?'…':'')]),
      styles:{fontSize:7.5,cellPadding:2.2,overflow:'linebreak',valign:'middle'},
      headStyles:{fillColor:[27,107,47],textColor:255,fontStyle:'bold'},
      columnStyles:{0:{cellWidth:20,fontStyle:'bold'},1:{cellWidth:18},2:{cellWidth:22},3:{cellWidth:10,halign:'center'},4:{cellWidth:22},5:{cellWidth:26},6:{cellWidth:24},7:{cellWidth:16},8:{cellWidth:16},9:{cellWidth:'auto'}},
      alternateRowStyles:{fillColor:[247,246,243]},
      didParseCell(d){
        if(d.section==='body'){
          if(d.column.index===8){const c={Ouvert:[163,45,45],'En cours':[133,79,11],Clos:[59,109,17]}[d.cell.raw];if(c){d.cell.styles.textColor=c;d.cell.styles.fontStyle='bold';}}
          if(d.column.index===7){const c={Critique:[163,45,45],Majeure:[133,79,11],Mineure:[59,109,17]}[d.cell.raw];if(c){d.cell.styles.textColor=c;d.cell.styles.fontStyle='bold';}}
        }
      }
    });
    // Page 2 stats
    doc.addPage('a4','portrait');
    doc.setFillColor(27,107,47);doc.rect(0,0,210,22,'F');
    doc.setFillColor(200,150,12);doc.rect(0,20,210,2,'F');
    doc.setFont('helvetica','bold');doc.setFontSize(14);doc.setTextColor(255,255,255);
    doc.text('STATISTIQUES & KPI — ECO TRANSFO',14,14);
    doc.setFontSize(9);doc.text(me.name+' — Admin',196,14,{align:'right'});
    doc.autoTable({startY:28,
      head:[['Indicateur','Valeur','Note']],
      body:[
        ['Total NC',db.length,''],
        ['NC Ouvertes',opn,'⚠️ À traiter en priorité'],
        ['NC En cours',db.filter(n=>n.stat==='En cours').length,'Traitement en cours'],
        ['NC Clôturées',cls,'✅ Terminées'],
        ['Taux de clôture',db.length?Math.round(cls/db.length*100)+'%':'—','Objectif ≥ 95%'],
        ['NC Critiques',crit,'🔴 Priorité absolue'],
        ['NC Majeures',db.filter(n=>n.sev==='Majeure').length,'🟠 Traitement rapide'],
        ['NC Mineures',db.filter(n=>n.sev==='Mineure').length,'🟢 Normal'],
        ['Fiches imprimées',db.filter(n=>n.printed).length,'Traçabilité physique'],
        ['Quantité totale pièces NC',db.reduce((a,n)=>a+(n.qty||1),0),'Total pièces non conformes'],
        [''],
        ...CATS.map(c=>['NC — '+c,db.filter(n=>n.cat===c).length,Math.round(db.filter(n=>n.cat===c).length/Math.max(db.length,1)*100)+'% du total'])
      ],
      styles:{fontSize:10,cellPadding:3},
      headStyles:{fillColor:[27,107,47],textColor:255,fontStyle:'bold'},
      columnStyles:{0:{cellWidth:75},1:{cellWidth:25,halign:'center',fontStyle:'bold'},2:{cellWidth:85}}
    });
    const pages=doc.internal.getNumberOfPages();
    for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(140,140,140);doc.text('ECO TRANSFO · Gestion Qualité Industrielle · Document confidentiel',14,doc.internal.pageSize.height-7);doc.text('Page '+i+'/'+pages,doc.internal.pageSize.width-14,doc.internal.pageSize.height-7,{align:'right'});}
    doc.save('ECO_TRANSFO_Rapport_NC_'+now.toISOString().slice(0,10)+'.pdf');
    toast('📄 Rapport PDF généré — ECO TRANSFO — '+db.length+' NC');
  }catch(e){toast('❌ Erreur PDF: '+e.message,'red');console.error(e);}
}

// ═══════════════════════════════════════════════
//  UTILITAIRES
// ═══════════════════════════════════════════════
const g=id=>document.getElementById(id);
const txt=(id,v)=>{const e=g(id);if(e)e.textContent=v;};
function openModal(id){g(id).classList.add('open');}
function closeModal(id){g(id).classList.remove('open');}
async function clearAll(){
  if(!isAdmin())return;
  if(!confirm('Effacer TOUTES les NC de la base commune ?'))return;
  if(!confirm('Dernière confirmation — IRRÉVERSIBLE pour tous les utilisateurs.'))return;
  try{
    if(!isConfigured()){
      db=[]; localStorage.setItem('et_nc_cache','[]');
      renderAll(); toast('🗑️ Toutes les NC effacées — Mode local','red');
      return;
    }
    const r=await apiPost({action:'clearAll'});
    if(!r.ok){toast('❌ '+r.error,'red');return;}
    db=[]; localStorage.setItem('et_nc_cache','[]');
    renderAll(); toast('🗑️ Toutes les NC effacées — Base commune vidée','red');
  } catch(e){ toast('❌ Erreur: '+e.message,'red'); }
}
function toast(msg,type='grn'){
  const t=g('toast'),bg={grn:'var(--eco-green)',red:'var(--red)',amb:'var(--amb)',blu:'var(--blue)'}[type]||type;
  t.textContent=msg;t.style.background=bg;t.classList.add('show');
  clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),3500);
}
document.querySelectorAll('.overlay').forEach(o=>o.addEventListener('click',e=>{if(e.target===o)o.classList.remove('open');}));
refreshNextId();
