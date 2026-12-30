'use strict';
/* صندوق الكنيسة — نسخة الكنائس والفعاليات
   نحو خدمة أفضل · فكرة Samuel Samaan
   المؤسس صموئيل سمعان وحده يشارك التطبيق ويحدد اسم الكنيسة/الفعالية واسم
   المستقبِل (راعي الكنيسة/صاحب الفعالية) ورقم تعريفه ورمزه ورابطه الخاص.
   اسم الكنيسة/الفعالية لا يُغيَّر من داخل التطبيق عند المستقبِل.
   المستقبِل يدخل أسماء الأشخاص لديه (أمين صندوق/راعٍ/راعٍ مساعد) ويدير
   حساباتهم ورموزهم، ويعدّل اسم أمين الصندوق من الإعدادات.
   أمين الصندوق يسجّل ويعدّل ويحذف، والراعي والراعي المساعد اطلاع فقط.
   بيانات كل كنيسة منفصلة تمامًا: صف سجل للمؤسس وصف مستقل لكل كنيسة.
   الحماية المشدّدة: لا رمز واضح في البيانات المتزامنة (pinHash+pinSalt
   فقط)، والعميل يكلّم وسيط church-data-gateway وحده
   بلا أي وصول مباشر بمفتاح anon إلى صفوف الكنائس أو السجل، والمؤسس
   لا يدخل بيانات أي كنيسة بعد تسليمها ولا يعرف رمز مستقبِلها بعد
   إظهاره مرة واحدة في رسالة الدعوة عند الإنشاء، ولا إعادة ضبط منه. */
const KEY='amin-alsunduq-churches-v1';
const CTX_KEY='amin-alsunduq-churches-ctx';
const FOUNDER_KEY='amin-alsunduq-churches-founder';
const SESSION_KEY='amin-alsunduq-churches-session'; // جلسة المستقبِل/الحساب محفوظة على الجهاز بقرار المستخدم 2026-12-31: تبقى بعد التحديث وإعادة الفتح ولا تنتهي إلا بزر الخروج
const FOUNDER_SESSION_KEY='amin-alsunduq-churches-founder-session'; // جلسة المؤسس كذلك
const THEME_KEY='amin-alsunduq-churches-theme';
const FOUNDER_NAME='صموئيل سمعان';
const FOUNDER_PHONE='+963938092717';
const APP_NAME='صندوق الكنيسة';
const APP_VERSION=1; // بصمة الإصدار الظاهرة «الإصدار ١» بقرار المستخدم في 2026-12-30 مع الحفاظ على آخر تحديث كاملًا
const APP_MARK='نحو خدمة أفضل · فكرة Samuel Samaan';
function versionStamp(){return 'الإصدار '+String(APP_VERSION).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])+' · '+APP_MARK}
function versionFooterHTML(){return `<footer class="versionFooter">${versionStamp()}<br>طلب التطبيق يتم من الأخ صموئيل سمعان</footer>`}

/* ---------- تحديث التطبيق إلى أحدث إصدار ---------- */
const APP_BUILD=21; // رقم البناء الداخلي: يطابق ?v= في index.html ونسخة عامل الخدمة، ويُرفع مع كل نشر
const APP_UPDATE_PENDING_KEY='amin-alsunduq-churches-pending-update';
let appUpdateState={phase:'idle',message:'اضغط الزر للتحقق من وجود تحديث جديد.',remoteBuild:null,remoteStamp:'',checkedAt:null,justUpdated:false};
let appUpdatePromise=null;
let appUpdateRegistration=null;
let appUpdateReloading=false;
function appUpdateButtonLabel(){
 if(appUpdateState.phase==='checking')return 'جارٍ التحقق…';
 if(appUpdateState.phase==='updating')return 'جارٍ التحديث…';
 if(appUpdateState.phase==='available')return 'تحديث النسخة الآن';
 if(appUpdateState.phase==='error')return 'إعادة محاولة التحديث';
 return 'التحقق من التحديث';
}
function appUpdatePanelHTML(){
 const busy=appUpdateState.phase==='checking'||appUpdateState.phase==='updating';
 const checked=appUpdateState.checkedAt?`<span class="appUpdateChecked">آخر فحص: ${esc(appUpdateState.checkedAt)}</span>`:'';
 return `<section class="appUpdatePanel" aria-label="تحديث التطبيق">
  <div class="appUpdateText"><b>تحديث التطبيق</b>
  <span>النسخة الحالية: ${versionStamp()}</span>
  <span class="appUpdateStatus appUpdate-${appUpdateState.phase}" role="status" aria-live="polite">${esc(appUpdateState.message)}</span>${checked}</div>
  <button class="primary appUpdateBtn" id="appUpdateBtn" ${busy?'disabled':''}>${appUpdateButtonLabel()}</button>
 </section>`;
}
function setAppUpdateState(patch){
 appUpdateState=Object.assign({},appUpdateState,patch);
 if(typeof render==='function'&&document.getElementById('app'))render(true);
}
function bindAppUpdate(){
 const btn=document.getElementById('appUpdateBtn');
 if(!btn)return;
 btn.onclick=()=>{
  if(appUpdateState.phase==='available')applyAppUpdate();
  else checkForAppUpdate(true);
 };
}
function cleanAppUpdateUrl(){
 try{
  const url=new URL(location.href);
  if(url.searchParams.has('appUpdated')){
   url.searchParams.delete('appUpdated');
   history.replaceState(null,'',url.pathname+(url.search?url.search:'')+url.hash);
  }
 }catch(e){}
}
function restoreAppUpdateMarker(){
 cleanAppUpdateUrl();
 try{
  const raw=sessionStorage.getItem(APP_UPDATE_PENDING_KEY);
  if(!raw)return;
  sessionStorage.removeItem(APP_UPDATE_PENDING_KEY);
  const pending=JSON.parse(raw);
  if(pending&&Number(pending.targetBuild)>0&&APP_BUILD>=Number(pending.targetBuild)){
   appUpdateState={phase:'updated',message:'تم تحديث النسخة إلى آخر إصدار ✓',remoteBuild:APP_BUILD,remoteStamp:versionStamp(),checkedAt:null,justUpdated:true};
  }else if(pending&&Number(pending.targetBuild)>APP_BUILD){
   appUpdateState={phase:'available',message:'لم يكتمل التحديث بعد. اضغط «تحديث النسخة الآن» لإكماله.',remoteBuild:Number(pending.targetBuild),remoteStamp:'',checkedAt:null,justUpdated:false};
  }
 }catch(e){}
}
restoreAppUpdateMarker();
async function fetchLatestAppBuild(){
 const indexUrl=new URL('index.html',location.href);
 indexUrl.searchParams.set('app-update-check',String(Date.now()));
 const res=await fetch(indexUrl.href,{cache:'no-store',credentials:'same-origin',headers:{'Cache-Control':'no-cache'}});
 if(!res.ok)throw new Error('رد الخادم '+res.status);
 const html=await res.text();
 const match=html.match(/app\.js\?v=(\d+)/);
 if(!match)throw new Error('لم يظهر رقم بناء النسخة المنشورة');
 const build=parseInt(match[1],10);
 let stamp='';
 if(build>APP_BUILD){
  try{
   const appUrl=new URL('app.js',location.href);
   appUrl.searchParams.set('v',String(build));
   appUrl.searchParams.set('app-update-check',String(Date.now()));
   const appRes=await fetch(appUrl.href,{cache:'no-store',credentials:'same-origin',headers:{'Cache-Control':'no-cache'}});
   if(appRes.ok){
    const js=await appRes.text();
    const versionMatch=js.match(/const APP_VERSION\s*=\s*(\d+)/);
    const markMatch=js.match(/const APP_MARK\s*=\s*'([^']+)'/);
    if(versionMatch)stamp='الإصدار '+String(versionMatch[1]).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])+(markMatch?' · '+markMatch[1]:'');
   }
  }catch(e){}
 }
 return {build:build,stamp:stamp};
}
async function getAppUpdateRegistration(){
 if(!('serviceWorker' in navigator))return null;
 if(appUpdateRegistration)return appUpdateRegistration;
 const reg=await navigator.serviceWorker.register(appBasePath()+'OneSignalSDKWorker.js',{scope:appBasePath(),updateViaCache:'none'});
 appUpdateRegistration=reg;
 reg.addEventListener('updatefound',()=>{
  const worker=reg.installing;
  if(!worker)return;
  worker.addEventListener('statechange',()=>{
   if(worker.state==='installed'&&navigator.serviceWorker.controller&&appUpdateState.phase!=='updating'){
    setAppUpdateState({phase:'available',message:'يوجد تحديث جديد جاهز. اضغط «تحديث النسخة الآن» لتطبيقه.'});
   }
  });
 });
 return reg;
}
function appUpdateCheckedTime(){
 try{return new Date().toLocaleTimeString('ar',{hour:'2-digit',minute:'2-digit'})}catch(e){return ''}
}
async function checkForAppUpdate(manual){
 if(appUpdatePromise)return appUpdatePromise;
 appUpdatePromise=(async()=>{
  setAppUpdateState({phase:'checking',message:appUpdateState.justUpdated?'تم تحديث النسخة إلى آخر إصدار ✓ — جارٍ التأكد أنه لا يوجد أحدث منه…':'جارٍ التحقق من آخر إصدار…'});
  try{
   const latest=await fetchLatestAppBuild();
   let reg=null;
   try{reg=await getAppUpdateRegistration();if(reg)await reg.update()}catch(e){}
   const checkedAt=appUpdateCheckedTime();
   if(latest.build>APP_BUILD||(reg&&reg.waiting)){
    setAppUpdateState({phase:'available',remoteBuild:latest.build,remoteStamp:latest.stamp,checkedAt:checkedAt,justUpdated:false,
     message:latest.stamp?'يوجد تحديث جديد: '+latest.stamp+'. اضغط «تحديث النسخة الآن» لتطبيقه.':'يوجد تحديث جديد جاهز. اضغط «تحديث النسخة الآن» لتطبيقه.'});
   }else if(appUpdateState.justUpdated){
    setAppUpdateState({phase:'updated',remoteBuild:latest.build,remoteStamp:versionStamp(),checkedAt:checkedAt,message:'تم تحديث النسخة إلى آخر إصدار ✓'});
   }else{
    setAppUpdateState({phase:'latest',remoteBuild:latest.build,remoteStamp:versionStamp(),checkedAt:checkedAt,message:'النسخة محدثة إلى آخر إصدار ✓'});
   }
  }catch(e){
   const reason=(e&&e.message)?e.message:String(e);
   setAppUpdateState({phase:'error',checkedAt:appUpdateCheckedTime(),message:'تعذّر التحقق من التحديث الآن. تحقق من الاتصال واضغط الزر للمحاولة مجددًا. ('+reason+')'});
  }
 })().finally(()=>{appUpdatePromise=null});
 return appUpdatePromise;
}
function waitForAppWorker(reg,timeoutMs){
 return new Promise(resolve=>{
  if(!reg){resolve(false);return}
  let done=false;
  const finish=value=>{if(!done){done=true;resolve(value)}};
  const timer=setTimeout(()=>finish(false),timeoutMs||8000);
  const finishAndClear=value=>{clearTimeout(timer);finish(value)};
  const watch=worker=>{
   if(!worker)return false;
   if(worker.state==='activated'){finishAndClear(true);return true}
   worker.addEventListener('statechange',()=>{
    if(worker.state==='activated')finishAndClear(true);
    else if(worker.state==='installed'&&reg.waiting)reg.waiting.postMessage({type:'SKIP_WAITING'});
    else if(worker.state==='redundant')finishAndClear(false);
   });
   return true;
  };
  if(reg.waiting){
   reg.waiting.postMessage({type:'SKIP_WAITING'});
   watch(reg.waiting);
  }else if(reg.installing){
   watch(reg.installing);
  }else{
   finishAndClear(true);
  }
  if('serviceWorker' in navigator){
   navigator.serviceWorker.addEventListener('controllerchange',()=>finishAndClear(true),{once:true});
  }
 });
}
async function applyAppUpdate(){
 if(appUpdateState.phase==='checking'||appUpdateState.phase==='updating')return;
 setAppUpdateState({phase:'updating',message:'جارٍ تنزيل التحديث وتطبيقه… لا تغلق التطبيق.'});
 try{
  const latest=await fetchLatestAppBuild();
  let reg=null;
  try{reg=await getAppUpdateRegistration()}catch(e){}
  if(latest.build<=APP_BUILD&&!(reg&&(reg.waiting||reg.installing))){
   setAppUpdateState({phase:'latest',remoteBuild:latest.build,remoteStamp:versionStamp(),checkedAt:appUpdateCheckedTime(),message:'النسخة محدثة إلى آخر إصدار ✓'});
   return;
  }
  try{
   if(reg){await reg.update();await waitForAppWorker(reg,8000)}
  }catch(e){/* إعادة التحميل برابط جديد قد تجلب النسخة المنشورة حتى لو تأخر عامل الخدمة */}
  try{sessionStorage.setItem(APP_UPDATE_PENDING_KEY,JSON.stringify({targetBuild:Math.max(latest.build,APP_BUILD),at:Date.now()}))}catch(e){}
  appUpdateReloading=true;
  const url=new URL(location.href);
  url.searchParams.set('appUpdated',String(Date.now()));
  location.replace(url.href);
 }catch(e){
  const reason=(e&&e.message)?e.message:String(e);
  setAppUpdateState({phase:'error',checkedAt:appUpdateCheckedTime(),message:'تعذّر تطبيق التحديث الآن. تحقق من الاتصال واضغط الزر للمحاولة مجددًا. ('+reason+')'});
 }
}
function initAppUpdate(){
 if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
   if(appUpdateReloading)return;
   if(appUpdateState.phase!=='updating'&&appUpdateState.phase!=='checking')checkForAppUpdate(false);
  });
  getAppUpdateRegistration().catch(()=>{});
 }
 checkForAppUpdate(false);
}
/* المظهر: فاتح/غامق ولوحات ألوان، يُحفظ على الجهاز فقط */
const PALETTES={navy:'كحلي وذهبي',olive:'زيتوني',burgundy:'عنابي',teal:'فيروزي',plum:'بنفسجي',slate:'رمادي أزرق',blackgold:'أسود وذهبي',burgundywhite:'كرمة العهد · خمري غامق وأبيض'};
function loadTheme(){try{const t=JSON.parse(localStorage.getItem(THEME_KEY)||'null');if(t&&(t.mode==='light'||t.mode==='dark')&&PALETTES[t.palette])return t}catch(e){}return {mode:'light',palette:'navy'}}
let theme=loadTheme();
function applyTheme(){document.documentElement.dataset.theme=theme.mode;document.documentElement.dataset.palette=theme.palette;document.documentElement.style.colorScheme=theme.mode;try{const meta=document.querySelector('meta[name="theme-color"]');const brand=getComputedStyle(document.documentElement).getPropertyValue('--brand').trim();if(meta&&brand)meta.setAttribute('content',brand)}catch(e){}try{localStorage.setItem(THEME_KEY,JSON.stringify(theme))}catch(e){}}
function themeHTML(){return `<div class="card"><h3>المظهر والألوان</h3>
<p class="note">اختيارك يُحفظ على هذا الجهاز.</p>
<div class="row"><button class="small ${theme.mode==='light'?'themeSel':''}" id="themeLightBtn">☀ مظهر فاتح</button><button class="small ${theme.mode==='dark'?'themeSel':''}" id="themeDarkBtn">☾ مظهر غامق</button></div>
<h3>لوحة الألوان</h3><div class="paletteGrid">${Object.keys(PALETTES).map(k=>`<button class="paletteBtn pal-${k} ${theme.palette===k?'themeSel':''}" data-palette="${k}"><span class="palSwatch"></span>${PALETTES[k]}${theme.palette===k?' ✓':''}</button>`).join('')}</div></div>`}
function bindTheme(){
 const l=document.getElementById('themeLightBtn'),d=document.getElementById('themeDarkBtn');
 if(l)l.onclick=()=>{theme.mode='light';applyTheme();render(true);};
 if(d)d.onclick=()=>{theme.mode='dark';applyTheme();render(true);};
 document.querySelectorAll('[data-palette]').forEach(b=>b.onclick=()=>{theme.palette=b.dataset.palette;applyTheme();render(true);});
}
applyTheme();

/* ---------- المزامنة عبر وسيط church-data-gateway حصرًا ----------
   لا قراءة ولا كتابة مباشرة في app_state بمفتاح anon أبدًا، ولا رجوع
   صامت إليه إن تعذر الوسيط: كل صف كنيسة والسجل عبر الوسيط الذي يتحقق
   خادميًا من رقم التعريف والرمز داخل الصف نفسه. قبل الدخول لا تُقرأ
   بيانات أي كنيسة، فقط بيانات وصفية للرابط الخاص (link-meta).
   الاعتمادات (رقم التعريف + الرمز) تُحفظ على هذا الجهاز وحده في
   localStorage بقرار المستخدم حتى تبقى الجلسة بعد التحديث وإعادة الفتح
   ولا تنتهي إلا بزر تسجيل الخروج؛ لا تدخل البيانات المتزامنة أبدًا،
   والتحقق منها خادميًا عبر الوسيط عند كل استعادة. */
const SB_URL='https://ucswynbqdrugqgumtgrr.supabase.co';
const SB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjc3d5bmJxZHJ1Z3FndW10Z3JyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg0NjE1NzIsImV4cCI6MjExNDAzNzU3Mn0.ERFtZsNO4AD-8KttgETq3PsefvR33DeHHguaPqN3mAI';
const GATEWAY_FUNCTION='church-data-gateway';
const REGISTRY_ROW='fund-churches-registry'; // صف سجل المؤسس والكنائس
let churchCtx=null;try{churchCtx=JSON.parse(localStorage.getItem(CTX_KEY)||'null')}catch(e){}
let ROW_ID=churchCtx&&churchCtx.churchId?'fund-church-'+churchCtx.churchId:null; // صف بيانات كل كنيسة منفصل تمامًا
let registry=null; // {founder:{name,code,pinHash,pinSalt,_u},churches:[...],deletedChurches:[]} — عند المؤسس فقط بعد دخوله
let registryLoaded=false;
let founderCreds=null; // {code,pin} للمؤسس، محفوظة على الجهاز حتى زر الخروج
let sessionCreds=null; // {code,pin} للمستقبِل/الحساب، محفوظة على الجهاز حتى زر الخروج
let restoringSession=false; // أثناء استعادة الجلسة المحفوظة عند الفتح
function saveSessionCred(role){try{if(sessionCreds&&churchCtx){localStorage.setItem(SESSION_KEY,JSON.stringify({code:sessionCreds.code,pin:sessionCreds.pin,role:role||'',churchId:churchCtx.churchId,linkSlug:churchCtx.linkSlug||'',churchCode:churchCtx.churchCode||'',ownerName:churchCtx.pastorName||''}));localStorage.removeItem(FOUNDER_SESSION_KEY)}}catch(e){}}
function clearSessionCred(){try{localStorage.removeItem(SESSION_KEY)}catch(e){}}
function saveFounderCred(){try{if(founderCreds){localStorage.setItem(FOUNDER_SESSION_KEY,JSON.stringify({code:founderCreds.code,pin:founderCreds.pin}));localStorage.removeItem(SESSION_KEY)}}catch(e){}}
function clearFounderCred(){try{localStorage.removeItem(FOUNDER_SESSION_KEY)}catch(e){}}
function savedSession(){try{const v=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');return v&&v.code&&v.pin&&v.churchId?v:null}catch(e){return null}}
function savedFounderSession(){try{const v=JSON.parse(localStorage.getItem(FOUNDER_SESSION_KEY)||'null');return v&&v.code&&v.pin?v:null}catch(e){return null}}
let founderSetup=null; // null لم يُفحص | true لا حساب مؤسس بعد | false يوجد
try{localStorage.removeItem(FOUNDER_KEY)}catch(e){} // جلسة مؤسس قديمة بلا رمز لا تُستعمل
let showShareAppForm=false; // خيار «مشاركة التطبيق» عند المؤسس وحده
let editChurchId=null;
let lastInvite=null; // رسالة دعوة المستقبِل تظهر مرة واحدة بعد الإنشاء ثم تختفي، ولا تُحفظ
let lastAccountInvite=null; // رسالة دعوة حساب تظهر مرة واحدة بعد إنشائه/إعادة ضبط رمزه
let pendingRestore=null; // {payload,summary} في الذاكرة فقط حتى التأكيد الصريح
let restoreReport=null;
function normalizeChurchSlug(v){return String(v||'').trim().toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,40)}
function validChurchSlug(v){return /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/.test(v||'')}
function churchSlug(c){return normalizeChurchSlug(c&&(c.linkSlug||c.churchCode||c.id))}
let linkChurchSlug='';try{linkChurchSlug=normalizeChurchSlug(new URLSearchParams(location.search).get('church'))}catch(e){}
let linkChurch=null; // بيانات وصفية فقط قبل الدخول: id/churchName/pastorName/churchCode/linkSlug/active
let linkChurchState=linkChurchSlug?'loading':'none'; // none|loading|found|invalid|error
function appBasePath(){
 const p=location.pathname;
 return p.endsWith('/')?p:p.slice(0,p.lastIndexOf('/')+1);
}
function appLink(){return location.origin+appBasePath()}
function churchLink(c){const slug=typeof c==='string'?normalizeChurchSlug(c):churchSlug(c);return appLink()+(slug?'?church='+encodeURIComponent(slug):'')}
function currentChurchLink(){
 if(linkChurch)return churchLink(linkChurch);
 if(churchCtx&&(churchCtx.linkSlug||churchCtx.churchCode))return churchLink(churchCtx.linkSlug||churchCtx.churchCode);
 if(linkChurchSlug)return churchLink(linkChurchSlug);
 return appLink();
}
function normalizePersonName(v){return String(v||'').trim().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ')}
let dynamicManifestUrl='';
function applyChurchIdentity(c){
 const name=c&&c.churchName?c.churchName:'';
 document.title=name?APP_NAME+' — '+name:APP_NAME;
 let meta=document.querySelector('meta[name="apple-mobile-web-app-title"]');
 if(!meta){meta=document.createElement('meta');meta.name='apple-mobile-web-app-title';document.head.appendChild(meta)}
 meta.content=name||APP_NAME;
 const link=document.querySelector('link[rel="manifest"]');
 if(!link)return;
 if(!name){link.href='manifest.webmanifest';return}
 // مانيفست خاص بالكنيسة/الفعالية حتى يظهر اسمها عند التثبيت ويبدأ التطبيق من رابطها الخاص
 const base=appBasePath();
 const manifest={name:APP_NAME+' — '+name,short_name:name,lang:'ar',dir:'rtl',id:churchLink(c),start_url:churchLink(c),scope:location.origin+base,display:'standalone',background_color:'#0b2440',theme_color:'#0b2440',description:APP_MARK+' — '+name,
 icons:[96,144,192,384,512].map(n=>({src:location.origin+base+'icons/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png',purpose:'any'})).concat([{src:location.origin+base+'icons/maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}])};
 try{
  const url=URL.createObjectURL(new Blob([JSON.stringify(manifest)],{type:'application/manifest+json'}));
  if(dynamicManifestUrl)URL.revokeObjectURL(dynamicManifestUrl);
  dynamicManifestUrl=url;link.href=url;
 }catch(e){/* يبقى المانيفست العام عند تعذر إنشاء الخاص */}
}
function sbHeaders(extra){return Object.assign({'apikey':SB_KEY,'Authorization':'Bearer '+SB_KEY,'Content-Type':'application/json'},extra||{})}
function nowISO(){return new Date().toISOString()}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,10)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
/*PIN-HASH-BEGIN*/
/* تجزئة الرموز: SHA-256 بملح عشوائي لكل رمز (pinHash+pinSalt).
   WebCrypto أولًا، وبديل SHA-256 برمجي معقول عند غياب crypto.subtle
   (سياق غير آمن) حتى لا يُحفظ رمز واضح أبدًا. */
function sha256HexFallback(ascii){
 const rr=(v,a)=>(v>>>a)|(v<<(32-a));
 const mathPow=Math.pow,maxWord=mathPow(2,32);
 let result='';
 const words=[],asciiBitLength=ascii.length*8;
 let hash=sha256HexFallback.h=sha256HexFallback.h||[];
 const k=sha256HexFallback.k=sha256HexFallback.k||[];
 let primeCounter=k.length;
 const isComposite={};
 for(let candidate=2;primeCounter<64;candidate++){
  if(!isComposite[candidate]){
   for(let i=0;i<313;i+=candidate)isComposite[i]=candidate;
   hash[primeCounter]=(mathPow(candidate,.5)*maxWord)|0;
   k[primeCounter++]=(mathPow(candidate,1/3)*maxWord)|0;
  }
 }
 ascii+='\x80';
 while(ascii.length%64-56)ascii+='\x00';
 for(let i=0;i<ascii.length;i++){
  const j=ascii.charCodeAt(i);
  if(j>>8)return sha256HexFallback(unescape(encodeURIComponent(ascii)));
  words[i>>2]|=j<<((3-i)%4)*8;
 }
 words[words.length]=(asciiBitLength/maxWord)|0;
 words[words.length]=asciiBitLength;
 for(let j=0;j<words.length;){
  const w=words.slice(j,j+=16);
  const oldHash=hash;
  hash=hash.slice(0,8);
  for(let i=0;i<64;i++){
   const w15=w[i-15],w2=w[i-2];
   const a=hash[0],e=hash[4];
   const temp1=hash[7]
    +(rr(e,6)^rr(e,11)^rr(e,25))
    +((e&hash[5])^((~e)&hash[6]))
    +k[i]
    +(w[i]=(i<16)?w[i]:(w[i-16]
      +(rr(w15,7)^rr(w15,18)^(w15>>>3))
      +w[i-7]
      +(rr(w2,17)^rr(w2,19)^(w2>>>10)))|0);
   const temp2=(rr(a,2)^rr(a,13)^rr(a,22))
    +((a&hash[1])^(a&hash[2])^(hash[1]&hash[2]));
   hash=[(temp1+temp2)|0].concat(hash);
   hash[4]=(hash[4]+temp1)|0;
  }
  for(let i=0;i<8;i++)hash[i]=(hash[i]+oldHash[i])|0;
 }
 for(let i=0;i<8;i++){
  for(let j=3;j+1;j--){
   const b=(hash[i]>>(j*8))&255;
   result+=((b<16)?'0':'')+b.toString(16);
  }
 }
 return result;
}
async function sha256Hex(text){
 try{
  if(window.crypto&&crypto.subtle&&crypto.subtle.digest){
   const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
   return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
  }
 }catch(e){/* نكمل بالبديل البرمجي */}
 return sha256HexFallback(unescape(encodeURIComponent(text)));
}
function randomSaltHex(){
 try{
  const a=new Uint8Array(16);crypto.getRandomValues(a);
  return Array.from(a).map(b=>b.toString(16).padStart(2,'0')).join('');
 }catch(e){
  let out='';for(let i=0;i<32;i++)out+='0123456789abcdef'[Math.floor(Math.random()*16)];
  return out;
 }
}
async function setPinHash(holder,pin){
 holder.pinSalt=randomSaltHex();
 holder.pinHash=await sha256Hex(holder.pinSalt+':'+pin);
 delete holder.pin;
 return holder;
}
async function verifyPin(pin,holder){
 if(!holder||!pin)return false;
 if(holder.pinHash&&holder.pinSalt)return (await sha256Hex(holder.pinSalt+':'+pin))===holder.pinHash;
 if(typeof holder.pin==='string'&&holder.pin)return holder.pin===pin; // واضح قديم للترحيل فقط
 return false;
}
/* ترحيل رمز واضح قديم إلى تجزئة وحذفه؛ يعيد true إن تغيّر شيء. */
async function migrateHolderPin(holder){
 if(!holder||typeof holder!=='object')return false;
 let changed=false;
 if(typeof holder.pin==='string'&&holder.pin&&!(holder.pinHash&&holder.pinSalt)){
  await setPinHash(holder,holder.pin);changed=true;
 }
 if('pin' in holder){delete holder.pin;changed=true}
 return changed;
}
async function migrateRegistryPins(reg){
 if(!reg)return false;
 let changed=await migrateHolderPin(reg.founder);
 for(const c of (reg.churches||[])){if(await migrateHolderPin(c))changed=true}
 return changed;
}
async function migrateDbPins(database){
 if(!database)return false;
 let changed=await migrateHolderPin(database.owner);
 for(const a of (database.accounts||[])){if(await migrateHolderPin(a))changed=true}
 if(database.session&&'pin' in database.session){delete database.session.pin;changed=true}
 return changed;
}
/*PIN-HASH-END*/
/*BACKUP-CRYPTO-BEGIN*/
/* نسخة المؤسس الاحتياطية الكاملة: ملف JSON مشفّر AES-GCM بمفتاح
   مشتق PBKDF2 (SHA-256) من كلمة سر يختارها المؤسس عند التصدير ولا
   تُحفظ في أي مكان. التشفير وفكّه على جهاز المؤسس فقط؛ كلمة خاطئة
   أو ملف تالف يفشل فكّه (مصادقة AES-GCM) فلا يتغير شيء. */
function bytesToB64(bytes){
 let bin='';const chunk=0x8000;
 for(let i=0;i<bytes.length;i+=chunk)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+chunk));
 return btoa(bin);
}
function b64ToBytes(b64){
 const bin=atob(String(b64||''));
 const out=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
 return out;
}
async function backupKey(password,salt,iterations){
 if(!(window.crypto&&crypto.subtle))throw new Error('هذا المتصفح أو السياق لا يدعم التشفير الآمن (WebCrypto). افتح التطبيق من رابطه الآمن https.');
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey(
  {name:'PBKDF2',salt:salt,iterations:iterations,hash:'SHA-256'},
  material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encryptBackupFile(payload,password,stamp){
 const iterations=210000;
 const salt=new Uint8Array(16);crypto.getRandomValues(salt);
 const iv=new Uint8Array(12);crypto.getRandomValues(iv);
 const key=await backupKey(password,salt,iterations);
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},key,
  new TextEncoder().encode(JSON.stringify(payload)));
 return {
  format:'amin-alsunduq-churches-backup',
  version:1,
  exportedAt:payload.exportedAt||new Date().toISOString(),
  stamp:stamp||'',
  kdf:{name:'PBKDF2',hash:'SHA-256',iterations:iterations,salt:bytesToB64(salt)},
  cipher:{name:'AES-GCM',iv:bytesToB64(iv)},
  ciphertext:bytesToB64(new Uint8Array(cipher))
 };
}
async function decryptBackupFile(file,password){
 if(!file||file.format!=='amin-alsunduq-churches-backup'||!file.ciphertext||!file.kdf||!file.cipher)
  throw new Error('هذا الملف ليس نسخة احتياطية كاملة من تطبيق صندوق الكنيسة.');
 const key=await backupKey(password,b64ToBytes(file.kdf.salt),Number(file.kdf.iterations)||210000);
 let plain;
 try{
  plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64ToBytes(file.cipher.iv)},key,b64ToBytes(file.ciphertext));
 }catch(e){
  throw new Error('كلمة سر الملف غير صحيحة أو الملف تالف؛ لم يتغير أي شيء.');
 }
 const payload=JSON.parse(new TextDecoder().decode(plain));
 if(!payload||!payload.registry||!Array.isArray(payload.churches))
  throw new Error('محتوى الملف ناقص أو تالف؛ لم يتغير أي شيء.');
 return payload;
}
/*BACKUP-CRYPTO-END*/
/* الوسيط الوحيد للبيانات: بلا رجوع صامت لمفتاح anon عند الفشل. */
async function gateway(action,opts){
 const body=Object.assign({action:action,rowId:REGISTRY_ROW},opts||{});
 try{
  const r=await fetch(SB_URL+'/functions/v1/'+GATEWAY_FUNCTION,{method:'POST',headers:sbHeaders(),body:JSON.stringify(body)});
  const data=await r.json().catch(()=>({}));
  return Object.assign({ok:!!(r.ok&&data.ok),status:r.status},data);
 }catch(e){
  return {ok:false,status:0,reason:'network',detail:'تعذّر الوصول إلى وسيط البيانات: '+((e&&e.message)?e.message:String(e))};
 }
}
function normalizeRegistry(r){
 const out=(r&&typeof r==='object')?r:{};
 if(!out.founder||typeof out.founder!=='object')out.founder=null;
 if(!Array.isArray(out.churches))out.churches=[];
 out.churches=out.churches.filter(c=>c&&c.id&&c.code&&(c.pinHash||c.pin)).map(c=>Object.assign({churchName:'',pastorName:'',churchCode:'',linkSlug:'',active:true,createdAt:null,_u:null},c));
 const usedSlugs=new Set();
 out.churches.forEach(c=>{let slug=normalizeChurchSlug(c.linkSlug||c.churchCode||c.id);if(!validChurchSlug(slug)||usedSlugs.has(slug))slug=normalizeChurchSlug((c.churchCode||c.id)+'-'+c.id);c.linkSlug=slug;usedSlugs.add(slug)});
 if(!Array.isArray(out.deletedChurches))out.deletedChurches=[];
 return out;
}
/* سجل المؤسس للمؤسس وحده، باعتماده في الذاكرة، عبر الوسيط فقط. */
async function loadRegistry(){
 if(!founderCreds)return {ok:false,reason:'no-founder-session'};
 const res=await gateway('registry-read',{code:founderCreds.code,pin:founderCreds.pin});
 if(!res.ok)return res;
 registry=normalizeRegistry(res.data);
 registryLoaded=true;founderSetup=false;
 if(await migrateRegistryPins(registry))await saveRegistry(); // ترحيل واضح قديم وحذفه
 return {ok:true,data:registry};
}
async function saveRegistry(){
 if(!registry||!founderCreds)return false;
 await migrateRegistryPins(registry); // لا رمز واضح في أي كتابة
 const res=await gateway('registry-write',{code:founderCreds.code,pin:founderCreds.pin,data:registry});
 return res.ok;
}
async function probeFounderSetup(){
 const res=await gateway('registry-read',{});
 if(res.ok&&res.setup){founderSetup=true;return true}
 if(res.reason==='bad-credentials'){founderSetup=false;return false}
 return null; // لا اتصال/وسيط غير منشور: لا حكم
}
/* بيانات وصفية فقط للرابط الخاص قبل الدخول، بلا بيانات كنيسة. */
async function fetchLinkMeta(query){
 const res=await gateway('link-meta',query||{});
 if(res.ok&&res.meta)return res.meta;
 return null;
}
async function refreshLinkMeta(){
 if(!linkChurchSlug){linkChurchState='none';return null}
 const res=await gateway('link-meta',{slug:linkChurchSlug});
 if(res.ok&&res.meta){
  linkChurch=res.meta;
  linkChurchState=res.meta.active?'found':'invalid';
  if(res.meta.active)applyChurchIdentity(res.meta);
  return res.meta;
 }
 linkChurch=null;
 linkChurchState=res.reason==='not-found'?'invalid':'error';
 return null;
}

/* ---------- بيانات الصندوق ---------- */
const INCOME_CATS=['عطاء الأحد','تقدمات','عشور','مساعدات','تبرعات خاصة','إيجارات','غيره'];
const EXPENSE_CATS=['كهرباء وماء','صيانة','مساعدات محتاجين','ضيافة','رواتب وبدلات','قرطاسية','مواصلات','خدمات وأنشطة','غيره'];
const CURRENCIES={SYP:{label:'ليرة سورية',symbol:'ل.س'},USD:{label:'دولار',symbol:'$'},EUR:{label:'يورو',symbol:'€'}};
const ROLES={treasurer:'أمين الصندوق',pastor:'راعٍ',assistant:'راعٍ مساعد'};
const MONTHS_AR=['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول'];
function seed(){return {owner:null,accounts:[],deletedAccounts:[],transactions:[],deletedTransactions:[],debts:[],deletedDebts:[],pushRequests:[],auditLog:[],
 settings:{churchName:'',treasurerName:'',usdBuy:0,usdSell:0,eurRate:0,usdRateMode:'auto',_u:null},session:null,_rev:0}}
function todayStr(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function currentMonth(){return todayStr().slice(0,7)}
function validMonth(m){return /^\d{4}-(0[1-9]|1[0-2])$/.test(m||'')}
function validDate(d){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return false;
 const[y,m,dd]=d.split('-').map(Number);
 const dt=new Date(y,m-1,dd);
 return dt.getFullYear()===y&&dt.getMonth()===m-1&&dt.getDate()===dd;
}
function monthLabel(month){if(!validMonth(month))return month||'';const[y,m]=month.split('-').map(Number);return MONTHS_AR[m-1]+' '+y}
function dateLabel(d){if(!validDate(d))return d||'—';const[y,m,dd]=d.split('-').map(Number);return dd+' '+MONTHS_AR[m-1]+' '+y}
function fmtNum(n){
 const v=Math.round((Number(n)||0)*100)/100;
 try{return v.toLocaleString('en-US',{maximumFractionDigits:2})}catch(e){return String(v)}
}
function fmtMoney(amount,currency){
 const c=CURRENCIES[currency]||CURRENCIES.SYP;
 return fmtNum(amount)+' '+c.symbol;
}
function parseAmount(v){
 const s=String(v==null?'':v)
  .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
  .replace(/٫/g,'.').replace(/[,\s٬]/g,'');
 const n=Number(s);
 return isFinite(n)?n:NaN;
}
function normalize(d){
 const base=seed();const out=Object.assign(base,(d&&typeof d==='object')?d:{});
 if(out.owner&&typeof out.owner!=='object')out.owner=null;
 if(!Array.isArray(out.accounts))out.accounts=[];
 out.accounts=out.accounts.filter(x=>x&&x.id&&x.name&&x.code&&(x.pinHash||x.pin)).map(x=>Object.assign({role:'pastor',active:true,joinedAt:null,lastLogin:null,_u:null},x,
  {role:ROLES[x.role]?x.role:'pastor',active:x.active!==false}));
 ['deletedAccounts','deletedTransactions','deletedDebts'].forEach(k=>{if(!Array.isArray(out[k]))out[k]=[]});
 if(!Array.isArray(out.transactions))out.transactions=[];
 out.transactions=out.transactions.filter(t=>t&&t.id&&(t.type==='income'||t.type==='expense')&&isFinite(Number(t.amount)))
  .map(t=>({id:String(t.id),type:t.type,category:String(t.category||'غيره'),amount:Math.abs(Number(t.amount)),
   currency:CURRENCIES[t.currency]?t.currency:'SYP',date:validDate(t.date)?t.date:todayStr(),
   note:String(t.note||''),person:String(t.person||''),createdByName:String(t.createdByName||''),createdByCode:String(t.createdByCode||''),
   createdAt:t.createdAt||null,_u:t._u||t.createdAt||null,corrections:Array.isArray(t.corrections)?t.corrections:[],voidedAt:t.voidedAt||null,voidReason:String(t.voidReason||''),voidedBy:String(t.voidedBy||'')}));
 if(!Array.isArray(out.debts))out.debts=[];
 out.debts=out.debts.filter(x=>x&&x.id&&(x.direction==='toChurch'||x.direction==='byChurch')&&isFinite(Number(x.amount)))
  .map(x=>({id:String(x.id),direction:x.direction,person:String(x.person||''),amount:Math.abs(Number(x.amount)),
   currency:CURRENCIES[x.currency]?x.currency:'SYP',date:validDate(x.date)?x.date:todayStr(),
   dueDate:validDate(x.dueDate)?x.dueDate:'',time:/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time||'')?x.time:'',reason:String(x.reason||x.note||''),note:String(x.note||''),
   payments:(Array.isArray(x.payments)?x.payments:[]).filter(p=>p&&p.id&&isFinite(Number(p.amount)))
    .map(p=>({id:String(p.id),amount:Math.abs(Number(p.amount)),date:validDate(p.date)?p.date:todayStr(),time:/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time||'')?p.time:'',note:String(p.note||''),createdByName:String(p.createdByName||''),createdByCode:String(p.createdByCode||''),createdAt:p.createdAt||null,_u:p._u||null,voidedAt:p.voidedAt||null,voidReason:String(p.voidReason||''),voidedBy:String(p.voidedBy||'')})),
   deletedPayments:(Array.isArray(x.deletedPayments)?x.deletedPayments:[]).filter(p=>p&&p.id),
   createdByName:String(x.createdByName||''),createdByCode:String(x.createdByCode||''),
   createdAt:x.createdAt||null,_u:x._u||x.createdAt||null,corrections:Array.isArray(x.corrections)?x.corrections:[],voidedAt:x.voidedAt||null,voidReason:String(x.voidReason||''),voidedBy:String(x.voidedBy||'')}));
 out.pushRequests=normalizePushRequests(out.pushRequests);
 out.auditLog=(Array.isArray(out.auditLog)?out.auditLog:[]).filter(a=>a&&a.id&&a.at).slice(-2000);
 if(!out.settings||typeof out.settings!=='object')out.settings=base.settings;
 out.settings.churchName=out.settings.churchName||'';
 out.settings.treasurerName=out.settings.treasurerName||'';
 out.settings.usdBuy=Number(out.settings.usdBuy)||0;
 out.settings.usdSell=Number(out.settings.usdSell)||0;
 out.settings.eurRate=Number(out.settings.eurRate)||0;
 out.settings.usdRateMode=out.settings.usdRateMode==='manual'?'manual':'auto';
 if(typeof out._rev!=='number')out._rev=0;
 return out;
}
function load(){try{const raw=localStorage.getItem(KEY);return raw?normalize(JSON.parse(raw)):null}catch(e){return null}}
let db=load()||seed();
// جلسة محفوظة لا تخص رابط الكنيسة المفتوح الآن لا تُستعمل أبدًا
if(linkChurchSlug&&(!churchCtx||normalizeChurchSlug(churchCtx.linkSlug)!==linkChurchSlug)){
 churchCtx=null;ROW_ID=null;db=seed();
 try{localStorage.removeItem(CTX_KEY);localStorage.setItem(KEY,JSON.stringify(db))}catch(e){}
}
db.session=null; // تُستعاد الجلسة المحفوظة على الجهاز في restoreSavedSession() عند الفتح
let stack=[{screen:'home'}];
let installPrompt=null;
let authGate=null; // null=بوابة | 'founder' | 'owner' | 'account'
let authError='';
function setAuthError(msg){authError=msg;const e=document.getElementById('authErr');if(e)e.textContent=msg}
const busyActions=new Set();
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;render(true)});
function persist(){
 try{
  const copy=JSON.parse(JSON.stringify(db));
  if(copy.owner)delete copy.owner.pin;
  (copy.accounts||[]).forEach(a=>delete a.pin);
  if(copy.session)delete copy.session.pin;
  localStorage.setItem(KEY,JSON.stringify(copy));
 }catch(e){}
}
/* اسم الكنيسة/الفعالية من سجل المؤسس حصرًا، ولا يوجد أي حقل لتغييره عند المستقبِل */
function churchName(){
 return (linkChurch&&linkChurch.churchName)||(churchCtx&&churchCtx.churchName)||(db.settings&&db.settings.churchName)||APP_NAME;
}
function treasurerName(){
 if(db.settings&&db.settings.treasurerName)return db.settings.treasurerName;
 const t=db.accounts.find(a=>a.role==='treasurer'&&a.active);
 return t?t.name:'';
}
/* فتح كنيسة باعتماد صاحبها عبر الوسيط فقط: الوسيط يتحقق خادميًا من
   الرقم والرمز داخل صف الكنيسة نفسه ويعيد صفها وحدها. إن لم يوجد الصف
   بعد (أول دخول للمستقبِل) يُنشأ عبر الوسيط بهوية المستقبِل من السجل. */
async function openChurch(meta,code,pin,ownerName){
 const rowId='fund-church-'+meta.id;
 let res=await gateway('read',{rowId:rowId,code:code,pin:pin,name:ownerName||''});
 if(!res.ok&&res.reason==='row-not-found'){
  const seedData=seed();
  seedData.settings.churchName=meta.churchName;
  const created=await gateway('create',{rowId:rowId,code:code,pin:pin,data:seedData});
  if(created.ok&&created.data)res=created;
  else return {ok:false,reason:created.reason||res.reason,detail:created.detail};
 }
 if(!res.ok)return {ok:false,reason:res.reason,detail:res.detail};
 linkChurch=meta;linkChurchSlug=churchSlug(meta);linkChurchState='found';
 churchCtx={churchId:meta.id,churchCode:meta.churchCode,linkSlug:linkChurchSlug,churchName:meta.churchName,pastorName:meta.pastorName};
 try{localStorage.setItem(CTX_KEY,JSON.stringify(churchCtx))}catch(e){}
 try{history.replaceState(null,'',churchLink(meta))}catch(e){}
 applyChurchIdentity(meta);
 ROW_ID=rowId;
 db=normalize(res.data);
 const now=nowISO();
 // هوية الكنيسة/الفعالية والمستقبِل من سجل المؤسس وحده (بيانات وصفية)
 db.settings.churchName=meta.churchName;
 if(db.owner){db.owner.name=meta.pastorName;db.owner.code=String(db.owner.code)}
 db.session=null;
 sessionCreds={code:code,pin:pin};
 if(await migrateDbPins(db))await save(true); // ترحيل واضح قديم قبل أي كتابة وحذفه
 persist();
 return {ok:true};
}
function closeChurch(){
 if(!linkChurch&&churchCtx&&churchCtx.churchName)
  linkChurch={id:churchCtx.churchId,churchCode:churchCtx.churchCode,linkSlug:churchCtx.linkSlug,churchName:churchCtx.churchName,pastorName:churchCtx.pastorName,active:true};
 if(linkChurch){linkChurchSlug=churchSlug(linkChurch);linkChurchState='found';applyChurchIdentity(linkChurch)}
 churchCtx=null;ROW_ID=null;sessionCreds=null;clearSessionCred();
 try{localStorage.removeItem(CTX_KEY)}catch(e){}
 db=seed();db.session=null;persist();
}
/* تعديل المؤسس للبيانات الوصفية أو إيقافه أو حذفه ينعكس على الجلسة
   المفتوحة: الفحص ببيانات وصفية فقط (link-meta)، لا بسجل المؤسس. */
async function refreshChurchMeta(){
 if(!churchCtx||!churchCtx.churchId||!sessionCreds)return true;
 const meta=await fetchLinkMeta({churchId:churchCtx.churchId});
 if(!meta)return true; // بلا اتصال تبقى الجلسة كما هي حتى يعود
 if(!churchCtx)return true; // خرج المستخدم أثناء الجلب
 if(!meta.active){
  linkChurch=meta;linkChurchSlug=churchSlug(meta);linkChurchState='invalid';
  churchCtx=null;ROW_ID=null;sessionCreds=null;clearSessionCred();
  try{localStorage.removeItem(CTX_KEY)}catch(e){}
  db=seed();db.session=null;persist();
  authGate=null;stack=[{screen:'home'}];render();
  toast('أوقف الأخ صموئيل سمعان هذه الكنيسة أو الفعالية حاليًا. تواصل معه على '+FOUNDER_PHONE,'err');
  return false;
 }
 const changed=churchCtx.churchName!==meta.churchName||churchCtx.pastorName!==meta.pastorName||
  churchCtx.churchCode!==meta.churchCode||churchCtx.linkSlug!==churchSlug(meta)||
  db.settings.churchName!==meta.churchName;
 linkChurch=meta;linkChurchSlug=churchSlug(meta);linkChurchState='found';
 churchCtx={churchId:meta.id,churchCode:meta.churchCode,linkSlug:linkChurchSlug,churchName:meta.churchName,pastorName:meta.pastorName};
 try{localStorage.setItem(CTX_KEY,JSON.stringify(churchCtx))}catch(e){}
 db.settings.churchName=meta.churchName;
 if(db.owner)db.owner.name=meta.pastorName;
 persist();applyChurchIdentity(meta);
 if(changed){
  try{history.replaceState(null,'',churchLink(meta))}catch(e){}
  render(true);
 }
 return true;
}
/* ---------- الدمج والمزامنة ---------- */
async function pullRemote(){
 if(!ROW_ID||!sessionCreds)return {ok:false,data:null};
 const res=await gateway('read',{rowId:ROW_ID,code:sessionCreds.code,pin:sessionCreds.pin});
 if(!res.ok)return {ok:false,data:null,reason:res.reason};
 const remote=normalize(res.data);
 await migrateDbPins(remote); // ترحيل واضح قديم عند التحميل وحذفه قبل الدمج والكتابة
 return {ok:true,data:remote};
}
function mergeTombstones(a,b){
 const map={};
 (a||[]).concat(b||[]).forEach(t=>{if(t&&t.id&&(!map[t.id]||new Date(t.at)>new Date(map[t.id].at)))map[t.id]=t});
 return Object.values(map);
}
function mergeEntities(remoteList,localList,tombstones){
 const map={};
 (remoteList||[]).forEach(x=>map[x.id]=x);
 (localList||[]).forEach(x=>{
  const r=map[x.id];
  if(!r||new Date(x._u||0)>new Date(r._u||0))map[x.id]=x;
 });
 return Object.values(map).filter(x=>{
  const tomb=(tombstones||[]).find(t=>t.id===x.id);
  return !tomb||new Date(x._u||0)>new Date(tomb.at);
 });
}
function mergeDebts(remoteList,localList,tombstones){
 const map={};
 (remoteList||[]).forEach(x=>map[x.id]=x);
 (localList||[]).forEach(x=>{
  const r=map[x.id];
  if(!r){map[x.id]=x;return}
  const winner=(new Date(x._u||0)>new Date(r._u||0))?x:r;
  const deletedPayments=mergeTombstones(r.deletedPayments,x.deletedPayments);
  const payments=mergeEntities(r.payments,x.payments,deletedPayments);
  map[x.id]=Object.assign({},winner,{payments:payments,deletedPayments:deletedPayments});
 });
 return Object.values(map).filter(x=>{
  const tomb=(tombstones||[]).find(t=>t.id===x.id);
  return !tomb||new Date(x._u||0)>new Date(tomb.at);
 });
}
function mergeInto(remote){
 if(!remote)return;
 const session=db.session;
 const local=db;
 const out=normalize(remote);
 if(local.owner&&out.owner){
  const winner=(new Date(local.owner._u||0)>new Date(out.owner._u||0))?local.owner:out.owner;
  out.owner=Object.assign({},winner,{lastLogin:(local.owner.lastLogin&&out.owner.lastLogin)?(new Date(local.owner.lastLogin)>new Date(out.owner.lastLogin)?local.owner.lastLogin:out.owner.lastLogin):(local.owner.lastLogin||out.owner.lastLogin)});
 }else if(local.owner&&!out.owner){out.owner=local.owner}
 out.deletedAccounts=mergeTombstones(out.deletedAccounts,local.deletedAccounts);
 out.accounts=mergeEntities(out.accounts,local.accounts,out.deletedAccounts);
 out.deletedTransactions=mergeTombstones(out.deletedTransactions,local.deletedTransactions);
 out.transactions=mergeEntities(out.transactions,local.transactions,out.deletedTransactions);
 out.deletedDebts=mergeTombstones(out.deletedDebts,local.deletedDebts);
 out.debts=mergeDebts(out.debts,local.debts,out.deletedDebts);
 if(local.settings&&(!out.settings||new Date(local.settings._u||0)>new Date(out.settings._u||0)))out.settings=local.settings;
 // اسم الكنيسة/الفعالية يبقى من سجل المؤسس مهما جاء في أي نسخة
 out.settings.churchName=(linkChurch&&linkChurch.churchName)||(churchCtx&&churchCtx.churchName)||out.settings.churchName||'';
 if(out.owner&&linkChurch){out.owner.name=linkChurch.pastorName}
 out.pushRequests=mergePushRequests(out.pushRequests,local.pushRequests);
 {const m={};(out.auditLog||[]).concat(local.auditLog||[]).forEach(a=>{if(a&&a.id)m[a.id]=a});out.auditLog=Object.values(m).sort((a,b)=>String(a.at).localeCompare(String(b.at))).slice(-2000)}
 out.session=session;
 out._rev=Math.max(local._rev||0,out._rev||0);
 db=normalize(out);db.session=session;
 persist();
}
let dirty=false,pushPending=false,retryDelay=3000;
async function pushRemote(skipPull){
 if(!ROW_ID||!sessionCreds||pushPending)return false;
 pushPending=true;
 try{
  if(!skipPull){
   const pulled=await pullRemote();
   if(!pulled.ok)throw new Error('pull failed');
   if(pulled.data)mergeInto(pulled.data);
  }
  await migrateDbPins(db); // لا رمز واضح في أي كتابة أبدًا
  const data=Object.assign({},db);delete data.session;
  const res=await gateway('write',{rowId:ROW_ID,code:sessionCreds.code,pin:sessionCreds.pin,data:data});
  if(!res.ok)throw new Error('push '+(res.reason||res.status));
  dirty=false;retryDelay=3000;persist();return true;
 }catch(e){dirty=true;return false}
 finally{
  pushPending=false;
  if(dirty){const d=retryDelay;retryDelay=Math.min(retryDelay*2,30000);setTimeout(()=>{if(dirty)pushRemote()},d)}
 }
}
function save(skipPull){db._rev=(db._rev||0)+1;dirty=true;persist();return pushRemote(skipPull)}
async function syncFromRemote(){
 if(pushPending||!ROW_ID)return {ok:false};
 const pulled=await pullRemote();
 if(!pulled.ok)return pulled;
 if(pulled.data)mergeInto(pulled.data);
 else if(db.owner||db.accounts.length){dirty=true;pushRemote(true)}
 if(dirty&&!pushPending)pushRemote();
 const ae=document.activeElement;
 if(!(ae&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName)))render(true);
 return pulled;
}
/* ---------- الحسابات والصلاحيات ---------- */
function me(){
 if(!db.session||!sessionCreds)return null;
 if(db.session.type==='owner'){
  if(!db.owner||String(db.owner.code)!==String(sessionCreds.code))return null;
  return Object.assign({},db.owner,{role:'owner'});
 }
 const a=db.accounts.find(x=>x.id===db.session.id);
 if(!a||!a.active||String(a.code)!==String(sessionCreds.code))return null;
 return a;
}
function myRole(){const m=me();return m?m.role:null}
function isOwner(){return myRole()==='owner'}
function canEditFinance(){const r=myRole();return r==='owner'||r==='treasurer'}
/* سجل تدقيق: لا تعديل ولا حذف صامت. التصحيح يبقي القديم ظاهرًا، والشطب يبقي العملية مشطوبة غير محتسبة. */
function actorName(){const m=me();return m?m.name:''}
function addAudit(action,entity,entityId,summary,reason){db.auditLog=db.auditLog||[];db.auditLog.push({id:uid(),at:nowISO(),by:actorName(),action:action,entity:entity,entityId:entityId,summary:String(summary||''),reason:String(reason||'')});db.auditLog=db.auditLog.slice(-2000)}
function diffText(oldObj,newObj,labels){const out=[];Object.keys(labels).forEach(k=>{if(String(oldObj[k]==null?'':oldObj[k])!==String(newObj[k]==null?'':newObj[k]))out.push(labels[k]+': كان «'+(oldObj[k]||'—')+'» وصُحّح إلى «'+(newObj[k]||'—')+'»')});return out}
function correctionsHTML(e){const c=(e&&e.corrections)||[];if(!c.length&&!(e&&e.voidedAt))return '';return c.map(x=>`<div class="sub" style="color:#8a5a00">✏️ صُحّحت ${esc(String(x.at||'').slice(0,10))} بواسطة ${esc(x.by||'')}: ${esc((x.changes||[]).join('؛ '))}${x.reason?' — السبب: '+esc(x.reason):''}</div>`).join('')+(e.voidedAt?`<div class="sub" style="color:#b3261e"><b>مشطوبة</b> ${esc(String(e.voidedAt).slice(0,10))} بواسطة ${esc(e.voidedBy||'')}${e.voidReason?' — السبب: '+esc(e.voidReason):''} (لا تُحتسب)</div>`:'')}
function auditLogHTML(){const list=(db.auditLog||[]).slice().reverse().slice(0,100);return `<div class="card"><h3>🧾 سجل التدقيق (لا تعديل ولا شطب صامت)</h3>${list.map(a=>`<div class="sub">${esc(String(a.at).slice(0,16).replace('T',' '))} · ${esc(a.by||'')} · ${esc(a.summary)}${a.reason?' — السبب: '+esc(a.reason):''}</div>`).join('')||'<p class="empty">لا تصحيحات أو شطب بعد.</p>'}</div>`}
function askReason(what){const r=prompt(what+'\nاكتب سبب التصحيح/الشطب (يظهر في سجل التدقيق ولا يمكن إخفاؤه):','');if(r===null)return null;if(!r.trim()){toast('لازم تكتب السبب، ما في تعديل أو شطب صامت.','err');return null}return r.trim()}
function canManageAccounts(){return isOwner()}
function roleLabel(role){return role==='owner'?'المستقبِل (راعي الكنيسة/صاحب الفعالية)':(ROLES[role]||role||'')}
function nav(screen,params){hideToast();stack.push(Object.assign({screen:screen},params||{}));render()}
function back(){hideToast();if(stack.length>1)stack.pop();render()}
function goTab(screen){hideToast();stack=[{screen:screen}];syncFromRemote();render()}
/* ---------- حسابات الصندوق ---------- */
let filters={period:'month',month:currentMonth(),from:todayStr().slice(0,8)+'01',to:todayStr(),search:'',type:'all',category:'all',currency:'all'};
function inPeriod(date){
 if(filters.period==='all')return true;
 if(filters.period==='month')return validMonth(filters.month)&&String(date||'').slice(0,7)===filters.month;
 if(filters.period==='custom'){
  if(filters.from&&date<filters.from)return false;
  if(filters.to&&date>filters.to)return false;
  return true;
 }
 return true;
}
function periodLabel(){
 if(filters.period==='all')return 'كل الفترات';
 if(filters.period==='month')return monthLabel(filters.month);
 return 'من '+dateLabel(filters.from)+' إلى '+dateLabel(filters.to);
}
function filteredTransactions(){
 const q=filters.search.trim().toLowerCase();
 return db.transactions.filter(t=>{
  if(!inPeriod(t.date))return false;
  if(filters.type!=='all'&&t.type!==filters.type)return false;
  if(filters.category!=='all'&&t.category!==filters.category)return false;
  if(filters.currency!=='all'&&t.currency!==filters.currency)return false;
  if(q){
   const hay=(t.category+' '+t.note+' '+t.person+' '+t.date+' '+fmtNum(t.amount)).toLowerCase();
   if(!hay.includes(q))return false;
  }
  return true;
 }).sort((a,b)=>a.date===b.date?String(b.createdAt||'').localeCompare(String(a.createdAt||'')):b.date.localeCompare(a.date));
}
function totalsByCurrency(list){
 const out={};
 Object.keys(CURRENCIES).forEach(c=>out[c]={income:0,expense:0,net:0});
 (list||[]).forEach(t=>{if(t.voidedAt)return;
  if(!out[t.currency])out[t.currency]={income:0,expense:0,net:0};
  if(t.type==='income'){out[t.currency].income+=t.amount;out[t.currency].net+=t.amount}
  else{out[t.currency].expense+=t.amount;out[t.currency].net-=t.amount}
 });
 return out;
}
function currentTotals(){return totalsByCurrency(db.transactions)}

/* سعر الدولار التلقائي من موقع الليرة اليوم (sp-today.com)، سوريا - عام.
   يُحفظ على الجهاز فقط، والتعديل اليدوي باقٍ في الإعدادات: الوضع
   التلقائي يستعمل سعر الموقع متى توفر، وإن تعذّر الجلب يرجع لليدوي. */
const USD_AUTO_KEY='amin-alsunduq-churches-usd-auto';
let autoUsdRate=null;try{autoUsdRate=JSON.parse(localStorage.getItem(USD_AUTO_KEY)||'null')}catch(e){}
let autoUsdFetching=false,autoUsdLastTry=0,autoUsdError='';
function effectiveRates(){
 const st=db.settings||{};
 if(st.usdRateMode!=='manual'&&autoUsdRate&&autoUsdRate.buy>0&&autoUsdRate.sell>0)
  return {buy:autoUsdRate.buy,sell:autoUsdRate.sell,eur:st.eurRate||0,auto:true,at:autoUsdRate.at||null};
 return {buy:st.usdBuy||0,sell:st.usdSell||0,eur:st.eurRate||0,auto:false,at:null};
}
function rateSourceLabel(){
 const r=effectiveRates();
 if(r.auto)return 'تلقائي من موقع الليرة اليوم'+(r.at?' · آخر تحديث '+new Date(r.at).toLocaleString('ar-SY',{dateStyle:'short',timeStyle:'short'}):'');
 return (db.settings&&db.settings.usdRateMode!=='manual')?'يدوي (تعذّر جلب سعر الليرة اليوم بعد)':'يدوي';
}
function parseSpTodayUsd(html){
 const text=String(html||'').replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ')
  .replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/(\d+\.\d{2})(\d{1,3},\d{3})/g,'$1 $2').replace(/\s+/g,' ');
 const i=text.search(/\bUSD\b/);if(i<0)return null;
 const seg=text.slice(i,i+500);
 const nums=(seg.match(/[0-9][0-9,]*(?:\.[0-9]+)?/g)||[]).map(x=>Number(x.replace(/,/g,''))).filter(x=>x>0);
 const old=nums.filter(x=>x>=1000&&x<=60000);
 let buy,sell;
 if(old.length>=2){buy=old[0];sell=old[1]}
 else{const nw=nums.filter(x=>x>=50&&x<=600);if(nw.length<2)return null;buy=Math.round(nw[0]*100);sell=Math.round(nw[1]*100)}
 if(!(buy>=5000&&sell>=buy&&sell-buy<=2000))return null;
 return {buy:buy,sell:sell};
}
async function fetchTextTimeout(url,ms){
 const ctl=('AbortController' in window)?new AbortController():null;
 const timer=ctl?setTimeout(()=>ctl.abort(),ms||12000):null;
 try{const res=await fetch(url,{cache:'no-store',signal:ctl?ctl.signal:undefined});
  if(!res.ok)throw new Error('HTTP '+res.status);return await res.text()}
 finally{if(timer)clearTimeout(timer)}
}
async function refreshAutoUsd(force){
 if(autoUsdFetching)return false;
 if(!force&&Date.now()-autoUsdLastTry<5*60*1000)return false;
 if(!force&&autoUsdRate&&autoUsdRate.at&&Date.now()-new Date(autoUsdRate.at).getTime()<30*60*1000)return false;
 autoUsdFetching=true;autoUsdLastTry=Date.now();
 const target='https://sp-today.com/currencies';
 const urls=[target,'https://api.allorigins.win/raw?url='+encodeURIComponent(target),'https://test.sp-today.com/currencies'];
 const applyRate=(buy,sell)=>{
  autoUsdRate={buy:buy,sell:sell,at:new Date().toISOString(),source:'sp-today.com'};
  autoUsdError='';
  try{localStorage.setItem(USD_AUTO_KEY,JSON.stringify(autoUsdRate))}catch(e){}
  if(me()&&!(document.activeElement&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)))render(true);
  return true;
 };
 try{
  /* الوسيط الخادمي أولًا: الجلب المباشر من الهاتف يتعذر (CORS/شبكة)،
     والوسيط يجلب من الليرة اليوم خادميًا ويعيد شراء/مبيع بالقديمة. */
  try{
   const ctl=('AbortController' in window)?new AbortController():null;
   const timer=ctl?setTimeout(()=>ctl.abort(),15000):null;
   try{
    const res=await fetch(SB_URL+'/functions/v1/usd-rate',{method:'POST',headers:sbHeaders(),body:'{}',cache:'no-store',signal:ctl?ctl.signal:undefined});
    const data=await res.json().catch(()=>null);
    if(res.ok&&data&&data.ok&&data.buy>=5000&&data.sell>=data.buy&&data.sell-data.buy<=2000)
     return applyRate(Number(data.buy),Number(data.sell));
   }finally{if(timer)clearTimeout(timer)}
  }catch(e){}
  for(const url of urls){
   try{
    const parsed=parseSpTodayUsd(await fetchTextTimeout(url,12000));
    if(parsed)return applyRate(parsed.buy,parsed.sell);
   }catch(e){}
  }
  autoUsdError='تعذّر جلب سعر الدولار من موقع الليرة اليوم الآن؛ يُستعمل السعر اليدوي حتى يعود الاتصال.';
  if(me()&&!(document.activeElement&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)))render(true);
  return false;
 }finally{autoUsdFetching=false}
}
function unifiedNet(totals){
 // الصافي الموحّد بالليرة: الدولار الموجود يُقيَّم بسعر الشراء (بيع ما عندك)،
 // والعجز بالدولار يُقيَّم بسعر المبيع (شراء ما ينقصك). اليورو بسعره اليدوي.
 const s=effectiveRates();
 const usd=totals.USD?totals.USD.net:0;
 const eur=totals.EUR?totals.EUR.net:0;
 const missing=[];
 let total=totals.SYP?totals.SYP.net:0;
 if(usd>0){if(s.buy>0)total+=usd*s.buy;else missing.push('سعر شراء الدولار')}
 else if(usd<0){if(s.sell>0)total+=usd*s.sell;else missing.push('سعر مبيع الدولار')}
 if(eur!==0){if(s.eur>0)total+=eur*s.eur;else missing.push('سعر اليورو')}
 return {total:total,missing:missing,
  usdApprox:(s.sell>0&&!missing.length)?total/s.sell:null};
}
function debtPaid(d){if(d.voidedAt)return 0;return (d.payments||[]).filter(p=>!p.voidedAt).reduce((s,p)=>s+p.amount,0)}
function debtRemaining(d){return Math.round((d.amount-debtPaid(d))*100)/100}
function debtStatus(d){if(d.voidedAt)return{key:'paid',label:'مشطوب',cls:'paid'};
 const rem=debtRemaining(d);
 if(rem<=0)return {key:'paid',label:'مسدّد ✓',cls:'green'};
 if(!d.dueDate)return {key:'open',label:'قائم',cls:'gray'};
 const today=todayStr();
 if(d.dueDate<today)return {key:'overdue',label:'متأخر — استحق '+dateLabel(d.dueDate),cls:'red'};
 const days=Math.round((new Date(d.dueDate+'T12:00:00')-new Date(today+'T12:00:00'))/86400000);
 if(days===0)return {key:'soon',label:'يستحق اليوم',cls:'gold'};
 if(days<=7)return {key:'soon',label:'قرب الاستحقاق — بعد '+days+(days===1?' يوم':' أيام'),cls:'gold'};
 return {key:'open',label:'يستحق '+dateLabel(d.dueDate),cls:'gray'};
}
function debtAlerts(){
 return db.debts.filter(d=>{const s=debtStatus(d);return s.key==='overdue'||s.key==='soon'})
  .sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
}
function debtPartyLabel(d){return (d.direction==='toChurch'?'المدين للكنيسة: ':'الدائن على الكنيسة: ')+d.person}
function debtReason(d){return String(d.reason||d.note||'')}
function debtWhen(d){return dateLabel(d.date)+(d.time?' الساعة '+d.time:' (الوقت غير مسجّل في دين قديم)')}
function debtMetaHTML(d){
 return `<div class="sub"><b>${esc(debtPartyLabel(d))}</b> · عملة الاستدانة: ${esc(CURRENCIES[d.currency].label)} (${esc(CURRENCIES[d.currency].symbol)})</div>
 <div class="sub">سبب الدين: ${debtReason(d)?esc(debtReason(d)):'<b>غير مسجّل — يُستكمل عند التصحيح</b>'}</div>
 <div class="sub">تاريخ وتوقيت الاستدانة: ${esc(debtWhen(d))} · الوقت المتوقع للسداد: ${d.dueDate?esc(dateLabel(d.dueDate)):'<b>غير محدد — يُستكمل عند التصحيح</b>'}</div>
 <div class="sub">قام بالعملية وسجّلها: ${d.createdByName?esc(d.createdByName):'غير مسجّل في دين قديم'}</div>`;
}
function fundBalanceHTML(){
 const totals=currentTotals();const uni=unifiedNet(totals);
 const chips=Object.keys(CURRENCIES).map(c=>`<span class="balanceChip"><b>${esc(CURRENCIES[c].label)}: ${esc(fmtMoney(totals[c].net,c))}</b><small>وارد ${esc(fmtNum(totals[c].income))} · مصروف ${esc(fmtNum(totals[c].expense))}</small></span>`).join('');
 return `<div class="fundBalance" role="status" aria-label="رصيد الصندوق الحالي"><div class="balanceTitle">💰 رصيد الصندوق الحالي <small>(صافي المدخول والمصروف، كل الفترات، المشطوب لا يُحتسب)</small></div>
 <div class="balanceChips">${chips}</div>
 <div class="balanceUnified">${uni.missing.length?'الرصيد الموحّد بالليرة غير مكتمل، ينقص '+esc(uni.missing.join(' و')):'الرصيد الموحّد بالليرة السورية: <b>'+esc(fmtMoney(uni.total,'SYP'))+'</b> <small>('+esc(fmtNum(uni.total/100))+' ل.س جديدة · بسعر دولار الليرة اليوم '+esc(rateSourceLabel())+')</small>'}</div></div>`;
}

/* ---------- واجهة مساعدة ---------- */
function hideToast(){const t=document.getElementById('toast');if(t){clearTimeout(t._h);t.className='toast'}}
function toast(text,type){
 let t=document.getElementById('toast');
 if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');document.body.appendChild(t)}
 t.textContent=text;t.className='toast show '+(type||'ok');
 clearTimeout(t._h);t._h=setTimeout(()=>{t.className='toast'},3500);
}
function setBusy(btn,busy,label){
 if(!btn)return;
 if(busy){if(!btn.dataset.label)btn.dataset.label=btn.textContent;btn.disabled=true;btn.textContent=label||'جارٍ الحفظ…'}
 else{btn.disabled=false;if(btn.dataset.label){btn.textContent=btn.dataset.label;delete btn.dataset.label}}
}
async function saveAndReport(btn,okText){
 setBusy(btn,true);
 const ok=await save();
 setBusy(btn,false);
 toast(ok?okText:'حُفظ على الجهاز، وستتم المزامنة عند عودة الاتصال.',ok?'ok':'warn');
 return ok;
}
async function guard(key,btn,fn,label){
 if(busyActions.has(key))return;
 busyActions.add(key);setBusy(btn,true,label);
 try{await fn()}finally{busyActions.delete(key);setBusy(btn,false)}
}
async function copyText(text,okMsg){
 try{
  if(navigator.clipboard&&navigator.clipboard.writeText)await navigator.clipboard.writeText(text);
  else{const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.focus();ta.select();const ok=document.execCommand&&document.execCommand('copy');ta.remove();if(!ok)throw new Error('copy')}
  toast(okMsg);return true;
 }catch(e){toast('تعذّر النسخ التلقائي. انسخ البيانات يدويًا.','err');return false}
}
function logoHTML(size,cls){return `<img class="churchLogo ${cls||''}" src="icons/icon-512.png" width="${size}" height="${size}" alt="صليب">`}
function captureInputs(){
 const vals={};
 document.querySelectorAll('#app input[id],#app select[id],#app textarea[id]').forEach(el=>{if(el.type!=='file'&&['backupExportPw','backupExportPw2','restorePw'].indexOf(el.id)<0)vals[el.id]=el.value});
 if(vals.pCode&&!vals.loginCode)vals.loginCode=vals.pCode;
 if(vals.pPin&&!vals.loginPin)vals.loginPin=vals.pPin;
 const app=document.getElementById('app');
 const ae=document.activeElement;
 const focus=(ae&&ae.id&&app&&app.contains(ae))
  ?{id:ae.id,start:typeof ae.selectionStart==='number'?ae.selectionStart:null,end:typeof ae.selectionEnd==='number'?ae.selectionEnd:null}:null;
 return {vals:vals,focus:focus};
}
function restoreInputs(saved){
 if(!saved)return;
 const vals=saved.vals;
 document.querySelectorAll('#app input[id],#app select[id],#app textarea[id]').forEach(el=>{
  if(el.type!=='file'&&vals[el.id]!==undefined){try{el.value=vals[el.id]}catch(e){}}
 });
 if(saved.focus){
  const el=document.getElementById(saved.focus.id);
  if(el&&document.activeElement!==el){
   el.focus({preventScroll:true});
   if(saved.focus.start!==null&&el.setSelectionRange){try{el.setSelectionRange(saved.focus.start,saved.focus.end)}catch(e){}}
  }
 }
}

/* ---------- إشعارات OneSignal الفورية (استقبالًا وإرسالًا عبر وسيط خادمي) ----------
   نفس تطبيق OneSignal ونفس النطاق gadodsaid.github.io كما في «عند قدمي يسوع»،
   لكن ربط هذا التطبيق مستقل تمامًا: external_id بصيغة fund:<churchId>:<code>
   ووسوم app/church/role، فلا تختلط أجهزة التطبيقات ولا الكنائس.
   مفتاح الإرسال REST لا يوضع في الكود ولا على أي جهاز مستقبِل أبدًا ولا يلصقه
   أحد: الإرسال عبر Supabase Edge Function الوسيطة church-apps-push بالمفتاح
   سرًا على الخادم، وهي تتحقق من وجود المصدر في صف الكنيسة وتحسب المستلمين
   خادميًا من البيانات. إن تعذر الإرسال يبقى طلب منتظر متزامن في صف الكنيسة
   ويُعاد تلقائيًا أو يدويًا، ونتيجته ظاهرة دائمًا في الشريط والإعدادات. */
const ONESIGNAL_APP_ID='3ff4f560-d425-4529-8902-74e48b778537';
const PUSH_RELAY_FUNCTION='church-apps-push';
const PUSH_APP_TAG='fund';
const PUSH_APP_NAME='صندوق الكنيسة';
const PUSH_RESULT_STORAGE='amin-alsunduq-churches-last-push-result';
const PUSH_DEVICE_KEY='amin-alsunduq-churches-push-device-id';
let pushState=('Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window)?Notification.permission:'unsupported'; // default|granted|denied|subscribed|unsupported — يظهر دائمًا بحالته
let pushError='';
let pushLinkState=''; // '' لم يُتحقق بعد | 'linked' مرتبط | 'failed' فشل الربط وسببه في pushLinkError
let pushLinkError='';
let pushLinkSignature=''; // آخر ربط ناجح حتى لا نكرر الوسوم بلا داعٍ
let lastPushResult=null;try{lastPushResult=JSON.parse(localStorage.getItem(PUSH_RESULT_STORAGE)||'null')}catch(e){}
let oneSignalReady=null; // وعد التهيئة الجارية فقط؛ الفشل لا يُحفظ أبدًا حتى تنجح إعادة المحاولة
let oneSignalInstance=null;
function pushSupported(){return 'Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window}
function loadOneSignalSdk(){
 return new Promise((resolve,reject)=>{
  if(window.OneSignal&&window.OneSignal.init){resolve(window.OneSignal);return}
  window.OneSignalDeferred=window.OneSignalDeferred||[];
  let settled=false;
  const done=os=>{if(!settled){settled=true;resolve(os)}};
  const fail=e=>{if(!settled){settled=true;reject(e)}};
  window.OneSignalDeferred.push(os=>done(os));
  // إن لم يصل SDK خلال المهلة (شبكة بطيئة/محجوبة) نعيد حقن السكربت مرة عند كل محاولة
  setTimeout(()=>{
   if(settled)return;
   if(window.OneSignal&&window.OneSignal.init){done(window.OneSignal);return}
   const s=document.createElement('script');
   s.src='https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
   s.async=true;
   s.onerror=()=>fail(new Error('تعذّر تحميل مكتبة الإشعارات من خادمها (cdn.onesignal.com). تحقق من الاتصال أو مانع الإعلانات.'));
   document.head.appendChild(s);
   setTimeout(()=>{if(!settled)fail(new Error('تأخر تحميل مكتبة الإشعارات. تحقق من الاتصال وحاول مجددًا.'))},15000);
  },6000);
 });
}
async function initOneSignalOnce(){
 if(oneSignalInstance)return oneSignalInstance;
 if(!pushSupported()){pushState='unsupported';return null}
 const OneSignal=await loadOneSignalSdk();
 const base=appBasePath();
 try{
  // توثيق OneSignal الحالي: serviceWorkerPath بلا شرطة مائلة أولى، والنطاق هو مجلد التطبيق
  await OneSignal.init({
   appId:ONESIGNAL_APP_ID,
   serviceWorkerPath:base.replace(/^\//,'')+'OneSignalSDKWorker.js',
   serviceWorkerParam:{scope:base},
   allowLocalhostAsSecureOrigin:true
  });
 }catch(e){
  const msg=(e&&e.message)?e.message:String(e);
  if(/already initialized/i.test(msg)){oneSignalInstance=OneSignal;refreshPushState(OneSignal);return OneSignal}
  throw new Error('رفضت خدمة الإشعارات التهيئة: '+msg);
 }
 oneSignalInstance=OneSignal;
 pushError='';
 refreshPushState(OneSignal);
 if(OneSignal.User&&OneSignal.User.PushSubscription&&OneSignal.User.PushSubscription.addEventListener)
  OneSignal.User.PushSubscription.addEventListener('change',async()=>{refreshPushState(OneSignal);if(pushState==='subscribed'&&me())await tagPushSubscription();render(true)});
 return OneSignal;
}
function initOneSignal(){
 if(oneSignalInstance)return Promise.resolve(oneSignalInstance);
 if(oneSignalReady)return oneSignalReady;
 oneSignalReady=initOneSignalOnce()
  .catch(e=>{
   pushError=(e&&e.message)?e.message:String(e);
   console.error('[push]',e);
   // عامل التطبيق للتثبيت والعمل دون اتصال حتى لو فشلت خدمة الإشعارات
   if('serviceWorker' in navigator)navigator.serviceWorker.register('OneSignalSDKWorker.js',{scope:'./'}).catch(err=>console.error('[sw]',err));
   return null;
  })
  .finally(()=>{oneSignalReady=null});
 return oneSignalReady;
}
async function initOneSignalWithRetry(attempts){
 let OS=null;
 for(let i=0;i<(attempts||3)&&!OS;i++){
  OS=await initOneSignal();
  if(!OS&&i<(attempts||3)-1)await new Promise(r=>setTimeout(r,1200*(i+1)));
 }
 return OS;
}
function refreshPushState(OS){
 try{
  const opted=OS&&OS.User&&OS.User.PushSubscription&&OS.User.PushSubscription.optedIn;
  if(opted)pushState='subscribed';
  else if('Notification' in window)pushState=Notification.permission;
 }catch(e){}
 return pushState;
}
function pushIdentity(){const m=me();return m?{code:String(m.code),role:m.role,roleLabel:roleLabel(m.role)}:null}
function pushChurchId(){return churchCtx&&churchCtx.churchId?String(churchCtx.churchId):''}
function pushExternalId(idn){return PUSH_APP_TAG+':'+pushChurchId()+':'+idn.code}
function pushSignature(idn){return [pushExternalId(idn),idn.role].join('::')}
async function waitForPushSubscription(OS,timeoutMs){
 // الاشتراك يكتمل بشكل غير متزامن بعد optIn؛ لا نحكم بالفشل ولا نربط الوسوم قبل ظهوره فعلًا
 const deadline=Date.now()+(timeoutMs||10000);
 while(Date.now()<deadline){
  const sub=OS&&OS.User&&OS.User.PushSubscription;
  if(sub&&sub.optedIn&&(sub.id||sub.token))return true;
  await new Promise(r=>setTimeout(r,400));
 }
 const sub=OS&&OS.User&&OS.User.PushSubscription;
 return !!(sub&&sub.optedIn);
}
async function tagPushSubscription(force){
 const idn=pushIdentity();
 if(!idn||!pushChurchId())return {ok:false,reason:'no-session'};
 const OS=await initOneSignal();
 if(!OS){pushLinkState='failed';pushLinkError=pushError||'تعذّر تحميل خدمة الإشعارات.';render(true);return {ok:false,reason:'no-sdk',error:pushLinkError}}
 refreshPushState(OS);
 if(pushState!=='subscribed'){
  // لا نربط رقم التعريف والوسوم بمستخدم مجهول قبل اكتمال الاشتراك، وإلا ضاع الربط
  return {ok:false,reason:'not-subscribed'};
 }
 const sig=pushSignature(idn);
 // كل تطبيقات الكنائس على تطبيق OneSignal نفسه ونطاقه نفسه، ففتح تطبيق آخر
 // يبدّل external_id لهذا الجهاز. لا نثق بذاكرة «مرتبط» وحدها: نتحقق من
 // الهوية الفعلية عند الخدمة، وإن اختلفت نعيد الربط فورًا وإلا انقطعت
 // إشعارات الصندوق بصمت رغم ظهورها مفعّلة ومرتبطة.
 const actualExt=OS.User?OS.User.externalId:undefined;
 if(!force&&pushLinkState==='linked'&&pushLinkSignature===sig&&actualExt!==undefined&&actualExt!==null&&String(actualExt)===pushExternalId(idn))return {ok:true,cached:true};
 try{
  if(!OS.login)throw new Error('مكتبة الإشعارات لا تدعم ربط رقم التعريف (login).');
  await OS.login(pushExternalId(idn));
  const tags={app:PUSH_APP_TAG,church:pushChurchId(),role:idn.role};
  if(!OS.User||!OS.User.addTags)throw new Error('مكتبة الإشعارات لا تدعم الوسوم (addTags).');
  await OS.User.addTags(tags);
  // تحقق فعلي من الربط إن أتاحته المكتبة، بدل افتراض النجاح
  const ext=OS.User.externalId;
  if(ext!==undefined&&ext!==null&&String(ext)!==pushExternalId(idn))
   throw new Error('لم يثبت ربط رقم التعريف: المسجّل عند خدمة الإشعارات «'+ext+'» بدل «'+pushExternalId(idn)+'».');
  if(OS.User.getTags){
   const got=await OS.User.getTags();
   if(got&&((got.app!==undefined&&String(got.app)!==PUSH_APP_TAG)||(got.church!==undefined&&String(got.church)!==pushChurchId())||(got.role!==undefined&&String(got.role)!==idn.role)))
    throw new Error('لم تثبت وسوم التطبيق والكنيسة والصفة عند خدمة الإشعارات.');
  }
  pushLinkState='linked';pushLinkError='';pushLinkSignature=sig;
  render(true); // لا يبقى الشريط «جارٍ التحقق» بعد ربط مشترك سابق عند الدخول
  return {ok:true};
 }catch(e){
  pushLinkState='failed';pushLinkSignature='';
  pushLinkError=(e&&e.message)?e.message:String(e);
  console.error('[push-link]',e);
  render(true);
  return {ok:false,reason:'link',error:pushLinkError};
 }
}
async function enablePush(btn){
 if('Notification' in window&&Notification.permission==='denied'){pushState='denied';render(true);toast('الإشعارات محظورة من إعدادات المتصفح لهذا الموقع. فعّلها من إعدادات الموقع في المتصفح ثم اضغط إعادة التفعيل.','err');return}
 if(!pushSupported()){toast('هذا المتصفح لا يدعم الإشعارات الفورية. على أندرويد جرّب Chrome، وعلى آيفون ثبّت التطبيق على الشاشة الرئيسية أولًا.','err');return}
 toast('جارٍ تفعيل الإشعارات الفورية…');
 const OS=await initOneSignalWithRetry(3);
 if(!OS){toast(pushError||'تعذّر تحميل خدمة الإشعارات الآن. تحقق من الاتصال وحاول مجددًا.','err');render(true);return}
 try{
  const granted=await OS.Notifications.requestPermission();
  if(!granted&&Notification.permission!=='granted'){
   refreshPushState(OS);render(true);
   toast('لم يُسمح بالإشعارات. فعّلها من إعدادات المتصفح لهذا الموقع.','warn');return;
  }
  if(OS.User&&OS.User.PushSubscription&&OS.User.PushSubscription.optIn)await OS.User.PushSubscription.optIn();
  const opted=await waitForPushSubscription(OS,12000);
  if(!opted){refreshPushState(OS);pushError='سُمح بالإشعارات لكن لم يكتمل الاشتراك عند خدمة الإشعارات خلال المهلة.';render(true);toast(pushError+' اضغط إعادة التفعيل.','warn');return}
  const link=await tagPushSubscription(true);
  refreshPushState(OS);
  render(true);
  if(!link.ok){toast('الاشتراك تم، لكن فشل ربطه بك وبكنيستك: '+(link.error||pushLinkError||'')+' اضغط إعادة التفعيل.','err');return}
  pushError='';
  const idn=pushIdentity();
  toast('تم تفعيل الإشعارات الفورية وربطها بك'+(idn?' ('+idn.roleLabel+')':'')+' ✓');
  processPendingPushRequests(false); // أي طلب منتظر قد يصل الآن بعد التفعيل
 }catch(e){pushError=(e&&e.message)?e.message:String(e);console.error('[push]',e);toast('تعذّر تفعيل الإشعارات الفورية: '+pushError,'err');render(true)}
}
async function unlinkPush(){
 // فك ربط هذا الجهاز بصاحبه عند الخروج حتى لا تصله إشعاراته بعدها
 pushLinkState='';pushLinkError='';pushLinkSignature='';
 try{
  const OS=oneSignalInstance||await initOneSignal();
  if(OS&&OS.User&&OS.User.addTags)await OS.User.addTags({app:'',church:'',role:''});
  if(OS&&OS.logout)await OS.logout();
 }catch(e){}
}
function pushDeniedStepsHTML(){
 return '<br><span class="pushSteps">لتفعيلها: افتح التطبيق في Chrome، اضغط النقاط الثلاث ⋮، ثم «الإعدادات»، ثم «إعدادات الموقع»، ثم «الإشعارات»، واختر هذا الموقع واسمح. وإن كان التطبيق مثبّتًا: إعدادات الهاتف ← التطبيقات ← «'+PUSH_APP_NAME+'» ← الإشعارات وفعّلها. ثم ارجع واضغط إعادة التفعيل.</span>';
}
function pushResultDate(v){try{return new Date(v).toLocaleString('ar',{dateStyle:'medium',timeStyle:'short'})}catch(e){return ''}}
function recordPushResult(ok,text){
 lastPushResult={ok:!!ok,text:text,at:nowISO()};
 try{localStorage.setItem(PUSH_RESULT_STORAGE,JSON.stringify(lastPushResult))}catch(e){}
 return lastPushResult;
}
function pendingPushCount(){return (db.pushRequests||[]).filter(r=>r&&r.status==='pending').length}
function pushBannerHTML(){
 // زر الإشعارات الفورية ظاهر دائمًا بحالته الصحيحة، ولا يختفي بصمت أبدًا
 const idn=pushIdentity();if(!idn)return '';
 const states={
  subscribed:['الإشعارات الفورية مفعّلة على هذا الجهاز ✓','إعادة تفعيل الإشعارات الفورية'],
  granted:['الإشعارات مسموحة، اضغط لإتمام الاشتراك حتى تصلك حتى والتطبيق مطفي.','إتمام تفعيل الإشعارات الفورية'],
  denied:['الإشعارات الفورية محظورة من إعدادات المتصفح لهذا الموقع. فعّلها من إعدادات الموقع ثم اضغط إعادة التفعيل.','إعادة تفعيل الإشعارات الفورية'],
  unsupported:['هذا المتصفح لا يدعم الإشعارات الفورية. على أندرويد جرّب Chrome، وعلى آيفون ثبّت التطبيق على الشاشة الرئيسية أولًا.','تفعيل الإشعارات الفورية'],
  default:['فعّل الإشعارات الفورية ليصلك كل وارد ومصروف ودين جديد حتى والتطبيق مطفي.','تفعيل الإشعارات الفورية']
 };
 const st=states[pushState]||states.default;
 let main=st[0],btn=st[1];
 if(pushState==='subscribed'&&pushLinkState==='linked')main='الإشعارات الفورية مفعّلة ومرتبطة بك ('+idn.roleLabel+') على هذا الجهاز ✓';
 else if(pushState==='subscribed'&&pushLinkState==='failed'){main='الإشعارات مفعّلة على الجهاز، لكن ربطها بك وبكنيستك فشل، فلن تصلك الإشعارات الفورية.';btn='إعادة ربط الإشعارات الفورية'}
 else if(pushState==='subscribed')main='الإشعارات الفورية مفعّلة على هذا الجهاز، وجارٍ التحقق من ربطها بك وبكنيستك…';
 const errText=pushLinkState==='failed'&&pushLinkError?pushLinkError:pushError;
 const pending=pendingPushCount();
 return `<div class="pushBanner"><span>${main}${pushState==='denied'?pushDeniedStepsHTML():''}${errText?'<br><span class="pushErr">سبب الفشل: '+esc(errText)+'</span>':''}${pending?'<br><span class="pushErr">يوجد '+pending+' طلب إشعار فوري منتظر الإرسال عبر الوسيط الخادمي.</span>':''}${lastPushResult?'<br><span class="pushResult">نتيجة آخر إرسال فوري ('+esc(pushResultDate(lastPushResult.at))+'): '+esc(lastPushResult.text)+'</span>':''}</span><span class="row"><button class="primary" id="enablePushBtn">${btn}</button><button class="small" data-test-push="1">إشعار تجريبي لنفسي</button>${pending?'<button class="small" data-retry-push="1">إعادة إرسال المنتظر</button>':''}</span></div>`;
}
function pushSettingsHTML(){
 const idn=pushIdentity();if(!idn)return '';
 const labels={subscribed:'مفعّلة على هذا الجهاز ✓',granted:'مسموحة، اضغط التفعيل لإتمام الاشتراك',denied:'محظورة من المتصفح — فعّلها من إعدادات المتصفح لهذا الموقع',default:'غير مفعّلة بعد',unsupported:'هذا المتصفح لا يدعمها — جرّب Chrome',unknown:'جارٍ التحقق…'};
 const linkLabel=pushState!=='subscribed'?'غير مرتبط بعد':pushLinkState==='linked'?'مرتبط بك ('+idn.roleLabel+') وبكنيستك ✓':pushLinkState==='failed'?'فشل الربط بك وبكنيستك':'جارٍ التحقق من الربط…';
 const errText=pushLinkState==='failed'&&pushLinkError?pushLinkError:pushError;
 const pending=pendingPushCount();
 return `<div class="card"><h3>الإشعارات الفورية</h3>
 <p class="sub">الحالة: ${labels[pushState]||labels.unknown}</p>
 <p class="sub">الربط: ${linkLabel}</p>
 ${errText?`<p class="err">سبب الفشل: ${esc(errText)}</p>`:''}
 ${pending?`<p class="err">يوجد ${pending} طلب إشعار فوري منتظر الإرسال؛ يُعاد تلقائيًا، أو اضغط «إعادة إرسال المنتظر».</p>`:''}
 ${lastPushResult?`<p class="${lastPushResult.ok?'sub':'err'}">نتيجة آخر إرسال فوري (${esc(pushResultDate(lastPushResult.at))}): ${esc(lastPushResult.text)}</p>`:''}
 <p class="note">الإرسال يتم عبر وسيط خادمي يحمل مفتاح الإرسال سرًا على الخادم؛ لا مفتاح على هذا الجهاز ولا يُلصق هنا أبدًا. إن تعذر الإرسال يبقى الطلب منتظرًا متزامنًا ويُعاد تلقائيًا.</p>
 <div class="row"><button class="primary" id="enablePushBtn2" style="width:auto">${pushState==='subscribed'?(pushLinkState==='failed'?'إعادة ربط الإشعارات الفورية':'إعادة تفعيل الإشعارات الفورية'):'تفعيل الإشعارات الفورية'}</button><button class="small" data-test-push="1">إرسال إشعار تجريبي لنفسي</button>${pending?'<button class="small" data-retry-push="1">إعادة إرسال المنتظر الآن</button>':''}</div></div>`;
}
/* طلبات إشعار متزامنة في صف الكنيسة: تُحفظ مع مصدرها، والوسيط الخادمي
   يتحقق من المصدر ويحسب المستلمين، ووسم «sent» يمنع التكرار. */
function normalizePushRequests(list){
 if(!Array.isArray(list))return [];
 return list.filter(x=>x&&x.id&&x.kind&&x.sourceId)
  .map(x=>Object.assign({fromCode:'',text:'',destLabel:'',at:null,_u:null,status:'pending',claimedBy:null,claimedAt:null,attempts:0,nextAttemptAt:null,lastError:null,sentAt:null,recipients:null},x,
   {text:String(x.text||'').slice(0,300),status:(x.status==='sent'||x.status==='done')?x.status:'pending',attempts:Number(x.attempts)||0}))
  .sort((a,b)=>new Date(a.at||0)-new Date(b.at||0)).slice(-50);
}
function mergePushRequests(remoteList,localList){
 const map={};
 normalizePushRequests(remoteList).forEach(x=>map[x.id]=x);
 normalizePushRequests(localList).forEach(x=>{
  const r=map[x.id];
  if(!r){map[x.id]=x;return}
  if((r.status==='sent'||r.status==='done')&&x.status==='pending')return; // المنتهي لا يرجع منتظرًا أبدًا
  if((x.status==='sent'||x.status==='done')&&r.status==='pending'){map[x.id]=x;return}
  if(new Date(x._u||0)>new Date(r._u||0))map[x.id]=x;
 });
 return normalizePushRequests(Object.values(map));
}
function queuePushRequest(kind,sourceId,text,fromCode,destLabel){
 if(!Array.isArray(db.pushRequests))db.pushRequests=[];
 const id=kind+'-'+sourceId;
 let req=db.pushRequests.find(x=>x.id===id);
 if(req&&req.status==='sent')return req;
 const now=nowISO();
 req=Object.assign(req||{},{id:id,kind:kind,sourceId:sourceId,fromCode:String(fromCode||''),
  text:String(text||'').slice(0,300),destLabel:destLabel||'',at:(req&&req.at)||now,_u:now,
  status:'pending',claimedBy:null,claimedAt:null,attempts:(req&&req.attempts)||0,nextAttemptAt:null,lastError:null});
 if(!db.pushRequests.some(x=>x.id===id))db.pushRequests.push(req);
 db.pushRequests=db.pushRequests.slice(-50);
 return req;
}
const PUSH_RELAY_REASONS={
 'relay-not-configured':'وسيط الإشعارات غير مهيأ على الخادم بعد.',
 'relay-key-missing':'سرّ مفتاح OneSignal غير مضبوط في الوسيط الخادمي بعد.',
 'no-recipients':'لا مستلم فوري مطابق بعد: لم يُفعّل أحد الإشعارات الفورية أو لم يكتمل ربطها.',
 'no-other-recipients':'لا طرف آخر موجود بعد غير المُدخِل ليصله الإشعار.',
 'request-not-found':'طلب الإشعار غير موجود على الخادم بعد، فالمزامنة لم تكتمل.',
 'source-not-found':'مصدر الإشعار غير موجود في صف الكنيسة على الخادم.',
 'in-progress':'جارٍ الإرسال من جهاز آخر الآن.'
};
async function relayPushRequest(req){
 if(!req||!ROW_ID)return {ok:false,reason:'no-row',detail:'لا كنيسة مفتوحة الآن.'};
 try{
  const r=await fetch(SB_URL+'/functions/v1/'+PUSH_RELAY_FUNCTION,{method:'POST',headers:sbHeaders(),
   body:JSON.stringify({rowId:ROW_ID,requestId:req.id,appUrl:currentChurchLink()})});
  const data=await r.json().catch(()=>({}));
  if(r.ok&&data.ok)return {ok:true,recipients:(typeof data.recipients==='number'?data.recipients:null),duplicate:!!data.duplicate,skipped:!!data.skipped};
  let detail=data.detail||PUSH_RELAY_REASONS[data.reason]||data.error||data.message||('HTTP '+r.status);
  if(/invalid_aliases|HTTP 200/i.test(String(detail))||data.reason==='onesignal')detail=PUSH_RELAY_REASONS['no-recipients'];
  if(r.status===404&&!data.reason)detail='وسيط الإشعارات غير منشور على الخادم بعد (HTTP 404).';
  return {ok:false,reason:data.reason||('http-'+r.status),detail:detail};
 }catch(e){
  return {ok:false,reason:'network',detail:'تعذّر الوصول إلى وسيط الإشعارات: '+((e&&e.message)?e.message:String(e))};
 }
}
async function deliverPushRequest(req,destLabel){
 // إعادة ربط هوية هذا الجهاز بالصندوق قبل الإرسال: إن كان الطرف واحدًا
 // فالإشعار يصل إليه نفسه، وتبديل الهوية بتطبيق كنيسة آخر هو سبب عدم الوصول.
 if(pushState==='subscribed')await tagPushSubscription(true);
 let relay=await relayPushRequest(req);
 if(!relay.ok&&relay.reason==='request-not-found'){await save();relay=await relayPushRequest(req)}
 const cur=(db.pushRequests||[]).find(x=>x.id===req.id)||req;
 if(!relay.ok&&['no-other-recipients','source-not-found','unknown-kind','empty-text'].includes(relay.reason)){
  // طلب قديم مستحيل الإرسال (لا طرف آخر/لا مصدر): يُغلق نهائيًا ولا يبقى منتظرًا عالقًا
  cur.status='done';cur.sentAt=nowISO();cur._u=cur.sentAt;cur.claimedBy=null;cur.claimedAt=null;cur.nextAttemptAt=null;cur.lastError=relay.detail||relay.reason;
  persist();await save();
  recordPushResult(true,'أُغلق طلب إشعار قديم لا يمكن إرساله ('+(relay.detail||relay.reason)+')، فلا يبقى منتظرًا.');
  toast(lastPushResult.text,'ok');render(true);return {ok:true,skipped:true,recipients:0};
 }
 if(relay.ok){
  cur.status=relay.skipped?'done':'sent';cur.sentAt=nowISO();cur._u=cur.sentAt;cur.claimedBy=null;cur.claimedAt=null;cur.lastError=null;cur.nextAttemptAt=null;
  if(typeof relay.recipients==='number')cur.recipients=relay.recipients;
  persist();await save();
  recordPushResult(true,relay.skipped?'أُغلق طلب إشعار قديم لم يعد له مصدر، فلا يبقى منتظرًا.':'نجح الإرسال الفوري '+destLabel+(relay.duplicate?' (كان مُرسلًا من قبل، فلم يُكرر)':relay.recipients!==null?' (المستلمون: '+relay.recipients+')':'')+'.');
 }else if(relay.reason==='in-progress'){
  cur.nextAttemptAt=new Date(Date.now()+30000).toISOString();cur._u=nowISO();persist();await save();
  setTimeout(()=>processPendingPushRequests(false),31000);
  recordPushResult(false,'الإرسال الفوري '+destLabel+' جارٍ من جهاز آخر الآن، وسيُتحقق من نتيجته تلقائيًا بعد نصف دقيقة.');
 }else{
  cur.status='pending';cur.attempts=(cur.attempts||0)+1;cur.claimedBy=null;cur.claimedAt=null;
  cur.lastError=relay.detail||relay.reason||'تعذر الإرسال';
  cur.nextAttemptAt=new Date(Date.now()+Math.min(300000,15000*Math.pow(2,Math.min(cur.attempts-1,5)))).toISOString();
  cur._u=nowISO();persist();await save();
  recordPushResult(false,'فشل الإرسال الفوري '+destLabel+': '+cur.lastError+' الطلب محفوظ منتظرًا وسيُعاد تلقائيًا أو بزر «إعادة إرسال المنتظر».');
 }
 toast(lastPushResult.text,relay.ok?'ok':'warn');
 render(true);
 return relay;
}
let pendingPushProcessing=false;
async function processPendingPushRequests(manual){
 if(pendingPushProcessing||!me()||!ROW_ID)return {sent:0,kept:pendingPushCount()};
 if(manual){try{await syncFromRemote()}catch(e){}}
 if(dirty)await save(); // حتى يجد الوسيط الطلب ومصدره على الخادم
 const now=Date.now();
 const due=(db.pushRequests||[]).filter(r=>r&&r.status==='pending'&&
  (manual||(!r.nextAttemptAt||new Date(r.nextAttemptAt).getTime()<=now)));
 if(!due.length)return {sent:0,kept:pendingPushCount()};
 pendingPushProcessing=true;let sent=0,kept=0;
 try{
  for(const req of due){
   try{
    const relay=await deliverPushRequest(req,req.destLabel||'');
    if(relay.ok)sent++;else kept++;
   }catch(e){kept++;const cur=(db.pushRequests||[]).find(x=>x.id===req.id);if(cur){cur.nextAttemptAt=new Date(Date.now()+60000).toISOString();cur.lastError=String((e&&e.message)||e);cur._u=nowISO();persist()}}
  }
 }finally{pendingPushProcessing=false}
 return {sent:sent,kept:kept};
}
async function sendTestPush(){
 const idn=pushIdentity();if(!idn)return;
 // إعادة ربط هذا الجهاز بصندوق الكنيسة تحديدًا قبل التجريبي، لأن فتح تطبيق
 // كنيسة آخر على OneSignal نفسه قد بدّل هوية الجهاز فلا يصل شيء.
 if(pushState!=='subscribed')await enablePush();
 else await tagPushSubscription(true);
 if(pushState!=='subscribed'||pushLinkState!=='linked'){toast('لم يكتمل تفعيل الإشعارات وربطها بك في صندوق الكنيسة على هذا الجهاز: '+(pushLinkError||pushError||'اضغط إعادة التفعيل ثم أعد التجريبي.'),'warn');render(true);return}
 toast('جارٍ إرسال إشعار تجريبي إليك عبر الوسيط الخادمي…');
 const req=queuePushRequest('test',uid(),'إشعار تجريبي من تطبيق '+PUSH_APP_NAME+' ✓',idn.code,'التجريبي إليك');
 persist();
 const saved=await save();
 if(!saved){
  recordPushResult(false,'تعذّر حفظ طلب الإشعار التجريبي على الخادم الآن، فبقي منتظرًا وسيُرسل عند عودة الاتصال.');
  toast(lastPushResult.text,'warn');render(true);return;
 }
 await new Promise(r=>setTimeout(r,1500)); // مهلة انتشار الربط عند خدمة الإشعارات
 let relay=await deliverPushRequest(req,'التجريبي إليك');
 for(let i=0;i<2&&!relay.ok&&relay.reason==='no-recipients';i++){
  await new Promise(r=>setTimeout(r,3000*(i+1)));
  await tagPushSubscription(true);
  const cur=(db.pushRequests||[]).find(x=>x.id===req.id);
  if(cur){cur.nextAttemptAt=null;cur.status='pending'}
  relay=await deliverPushRequest(req,'التجريبي إليك');
 }
}
function bindPushButtons(){
 ['enablePushBtn','enablePushBtn2'].forEach(id=>{
  const b=document.getElementById(id);
  if(b)b.onclick=()=>guard(id,b,()=>enablePush(b),'جارٍ التفعيل…');
 });
 document.querySelectorAll('[data-test-push]').forEach(btn=>{
  btn.onclick=()=>guard('testPush',btn,()=>sendTestPush(),'جارٍ الإرسال…');
 });
 document.querySelectorAll('[data-retry-push]').forEach(btn=>{
  btn.onclick=()=>guard('retryPush',btn,async()=>{
   if(!pendingPushCount()){toast('لا طلب إشعار منتظر.');return}
   toast('جارٍ إعادة إرسال المنتظر عبر الوسيط الخادمي…');
   await processPendingPushRequests(true);
   render(true);
  },'جارٍ الإرسال…');
 });
}

/* ---------- الرسم ---------- */
/* لا إعادة رسم كاملة أثناء تفاعل المستخدم مع أي حقل أو قائمة أو منتقي
   تاريخ (تصفية الحركات والتقارير، نوع الوارد/المصروف وبنده وعملته وتاريخه):
   الاستبدال كان يُغلق القائمة/المنتقي/لوحة المفاتيح على الهاتف فتبدو
   الخيارات لا تعمل. الرسم المؤجل يُنفَّذ بعد انتهاء التفاعل. */
let lastControlInteractionAt=0,deferredRenderTimer=null,deferredRenderPending=false;
document.addEventListener('focusin',e=>{if(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))lastControlInteractionAt=Date.now()},true);
document.addEventListener('input',e=>{if(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))lastControlInteractionAt=Date.now()},true);
document.addEventListener('change',e=>{if(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))lastControlInteractionAt=Date.now()},true);
document.addEventListener('focusout',e=>{
 if(deferredRenderPending&&e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){
  clearTimeout(deferredRenderTimer);
  deferredRenderTimer=setTimeout(()=>{if(deferredRenderPending){deferredRenderPending=false;render(true)}},700);
 }
},true);
function shouldDeferRender(){
 const ae=document.activeElement;
 if(ae&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName)&&document.getElementById('app')&&document.getElementById('app').contains(ae))return true;
 return Date.now()-lastControlInteractionAt<600;
}
function render(preserve){
 if(preserve&&shouldDeferRender()){
  deferredRenderPending=true;
  clearTimeout(deferredRenderTimer);
  deferredRenderTimer=setTimeout(()=>{if(deferredRenderPending){deferredRenderPending=false;render(true)}},700);
  return;
 }
 deferredRenderPending=false;
 const savedInputs=preserve?captureInputs():null;
 const app=document.getElementById('app');const top=document.getElementById('topbar');const navEl=document.getElementById('bottomnav');
 if(!app||!top||!navEl)return;
 const m=me();
 if(founderCreds&&!m&&!linkChurchSlug){
  top.innerHTML=`<div class="brand">${logoHTML(76,'headerLogo')}<div><div class="title">${APP_NAME}</div><div class="sub">المؤسس: الأخ ${FOUNDER_NAME}</div><div class="versionStamp">${versionStamp()}</div></div></div>`;
  navEl.innerHTML='';
  app.innerHTML=appUpdatePanelHTML()+founderHTML()+versionFooterHTML();
  bindFounder();bindAppUpdate();restoreInputs(savedInputs);return;
 }
 if(!m){
  if(db.session){db.session=null;persist()}
  top.innerHTML='';navEl.innerHTML='';
  app.innerHTML=(!authGate?gateHTML():authGate==='founder'?(founderSetup===true?setupHTML():loginHTML('founder')):loginHTML(authGate))+appUpdatePanelHTML()+versionFooterHTML();
  bindAuth();bindAppUpdate();restoreInputs(savedInputs);return;
 }
 const cur=stack[stack.length-1];
 const tn=treasurerName();
 top.innerHTML=`<div class="brand">${logoHTML(76,'headerLogo')}<div><div class="title">${APP_NAME}</div><div class="sub">${esc(churchName())}${tn?' · أمين الصندوق: '+esc(tn):''}</div><div class="versionStamp">${versionStamp()}</div></div></div><div class="who"><div>${esc(m.name)}</div><span class="badge">${esc(roleLabel(m.role))}</span></div>`+fundBalanceHTML();
 const alerts=debtAlerts().length;
 const tabs=[['home','الرئيسية'],['transactions','الحركات'],['debts','الدائن والمدين'],['reports','التقارير']];
 if(canManageAccounts())tabs.push(['accounts','الحسابات']);
 tabs.push(['contact','تواصل معنا'],['settings','الإعدادات']);
 navEl.innerHTML=tabs.map(t=>`<button class="tab ${cur.screen===t[0]||(t[0]==='transactions'&&cur.screen==='txForm')||(t[0]==='debts'&&(cur.screen==='debtForm'||cur.screen==='debtDetail'))||(t[0]==='accounts'&&cur.screen==='accountForm')?'active':''}" data-tab="${t[0]}">${t[1]}${t[0]==='debts'&&alerts?' <span class="tabBadge">'+alerts+'</span>':''}</button>`).join('');
 navEl.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>goTab(b.dataset.tab));
 let html='';
 if(cur.screen==='home')html=homeHTML();
 else if(cur.screen==='transactions')html=transactionsHTML();
 else if(cur.screen==='txForm')html=canEditFinance()?txFormHTML(cur.id,cur.type):homeHTML();
 else if(cur.screen==='debts')html=debtsHTML();
 else if(cur.screen==='debtForm')html=canEditFinance()?debtFormHTML(cur.id):debtsHTML();
 else if(cur.screen==='debtDetail')html=debtDetailHTML(cur.id);
 else if(cur.screen==='reports')html=reportsHTML();
 else if(cur.screen==='accounts')html=canManageAccounts()?accountsHTML():homeHTML();
 else if(cur.screen==='accountForm')html=canManageAccounts()?accountFormHTML(cur.id):homeHTML();
 else if(cur.screen==='contact')html=contactHTML();
 else if(cur.screen==='settings')html=settingsHTML();
 else html=homeHTML();
 app.innerHTML=pushBannerHTML()+html+versionFooterHTML();
 bind(cur);bindPushButtons();bindAppUpdate();restoreInputs(savedInputs);
}
function backBtn(){return stack.length>1?`<button class="back" id="backBtn">→ رجوع</button>`:''}
/* بيان حماية ظاهر للرعاة والمستخدمين في بوابة الدخول وشاشاته، بصياغة صادقة بلا مبالغة */
function securityStatementHTML(){return '<div class="card securityStatement" role="note"><b>🔒 محمي بموجب شفرة ورموز</b><p class="note">الدخول برقم تعريف ورمز شخصي لكل مستخدم، والرموز محفوظة مجزّأة لا نصًا واضحًا، وبيانات كل كنيسة منفصلة عن غيرها ومغلقة حتى على المؤسس بعد تسليمها، ولا تُقرأ ولا تُكتب إلا بعد التحقق عبر وسيط الحماية. حافظ على رمزك ولا تشاركه مع أحد.</p></div>'}
function authHeaderHTML(){
 const specific=!!linkChurch;
 return `${logoHTML(170,'authLogo')}<h1>${APP_NAME}</h1>
 <p class="sub">${specific?esc(linkChurch.churchName):'لكل كنيسة أو فعالية صندوقها الخاص'}</p>
 <p class="versionStamp authVersion">${versionStamp()}</p>
 <p class="note">طلب التطبيق يتم من الأخ صموئيل سمعان</p>${securityStatementHTML()}`;
}
function gateHTML(){
 if(restoringSession)return `<div class="auth">${authHeaderHTML()}<h2>جارٍ استعادة جلستك…</h2><p class="note">لحظة، جلستك محفوظة على هذا الجهاز ولا تحتاج دخولًا جديدًا.</p>${themeHTML()}</div>`;
 if(linkChurchSlug&&linkChurchState==='loading')return `<div class="auth">${authHeaderHTML()}<h2>جارٍ فتح الرابط الخاص…</h2><p class="note">لحظة حتى تظهر الكنيسة أو الفعالية.</p>${themeHTML()}</div>`;
 if(linkChurchSlug&&linkChurchState==='error')return `<div class="auth">${authHeaderHTML()}<h2>تعذّر فتح الرابط الخاص</h2><p class="err">لا يوجد اتصال الآن للتحقق من الرابط. تحقق من الاتصال وحاول مجددًا.</p><button class="primary" id="retryChurchLinkBtn">إعادة المحاولة</button>${themeHTML()}</div>`;
 if(linkChurchSlug&&linkChurchState==='invalid')return `<div class="auth">${authHeaderHTML()}<h2>الرابط غير صحيح أو موقوف</h2><p class="err">هذا الرابط الخاص لا يعود لكنيسة أو فعالية مفعّلة. تأكد منه ممن أعطاك إياه، أو تواصل مع الأخ صموئيل سمعان على <span dir="ltr">${FOUNDER_PHONE}</span>.</p>${themeHTML()}</div>`;
 const specific=!!linkChurch;
 return `${restoreReport?`<div class="card inviteOnce"><b>تقرير الاستعادة</b>
 ${restoreReport.map(r=>`<div class="sub">${r.ok?'✓':'✗'} <span dir="ltr">${esc(r.rowId)}</span>${r.skipped?' — لا بيانات في النسخة، تُرك كما هو':''}</div>`).join('')}
 <button class="small" id="restoreReportDismissBtn">إغلاق التقرير</button></div>`:''}<div class="auth">${authHeaderHTML()}<h2>${specific?'صندوق '+esc(linkChurch.churchName):'صندوق الكنيسة'}</h2>
<p class="note">${specific?'هذا الرابط خاص بـ'+esc(linkChurch.churchName)+' فقط. اختر نوع الدخول:':'اختر نوع الدخول:'}</p>
<div class="gateOptions">
<button class="gateOption gatePastor" id="gateOwnerBtn"><span class="gateTitle">دخول المستقبِل</span><span class="gateSub">راعي الكنيسة أو صاحب الفعالية، باسمه ورقم تعريفه ورمزه كما حددها الأخ صموئيل سمعان</span></button>
<button class="gateOption gateMember" id="gateAccountBtn"><span class="gateTitle">دخول الحسابات</span><span class="gateSub">أمين الصندوق أو الراعي أو الراعي المساعد، برقم التعريف والرمز من المستقبِل</span></button>
${specific?'':'<button class="gateOption" id="gateFounderBtn"><span class="gateTitle">دخول المؤسس</span><span class="gateSub">الأخ صموئيل سمعان فقط</span></button>'}
</div>${themeHTML()}</div>`;
}
function contactHTML(){return `<h2>تواصل معنا</h2><div class="card">
<p>لطلب التطبيق لكنيسة أو فعالية أخرى، أو لأي استفسار، تواصل مع الأخ <b>صموئيل سمعان</b>، مؤسس التطبيق.</p>
<p class="contactPhone" dir="ltr">${FOUNDER_PHONE}</p>
<div class="row"><a class="primary contactBtn" href="tel:${FOUNDER_PHONE}">اتصال</a><a class="primary contactBtn" href="https://wa.me/${FOUNDER_PHONE.replace('+','')}" target="_blank" rel="noopener">واتساب</a></div>
<p class="note">اسم الكنيسة أو الفعالية يحدده الأخ صموئيل سمعان عند تفعيل التطبيق، ولا يُغيَّر من داخل التطبيق؛ لطلب تعديله تواصل معه على هذا الرقم.</p></div>`}
function shareFormHTML(editing){
 const c=editing?registry.churches.find(x=>x.id===editing):null;
 const v=(k)=>c?esc(c[k]||''):'';
 if(c)return `<div class="card"><h3>تعديل بيانات وصفية — ${esc(c.churchName)}</h3>
 <p class="note">تقدر تعديل اسم الكنيسة أو الفعالية واسم المستقبِل والرابط الخاص فقط. رقم تعريف المستقبِل ورمزه لا يظهران ولا يُغيَّران ولا يُعاد ضبطهما بعد التسليم، وبيانات الكنيسة مغلقة عليك تمامًا.</p>
 <label>اسم الكنيسة أو الفعالية<input id="chName" maxlength="80" value="${v('churchName')}"></label>
 <label>اسم الشخص المستقبِل (راعي الكنيسة أو صاحب الفعالية)<input id="chPastor" maxlength="60" value="${v('pastorName')}"></label>
 <label>الرابط الخاص (حروف إنجليزية وأرقام وشرطة)<input id="chSlug" maxlength="40" dir="ltr" value="${esc(churchSlug(c))}"></label>
 <p class="note">تغيير الرابط يوقف الرابط القديم.</p>
 <p class="err" id="chErr" role="alert"></p>
 <button class="primary" id="addChurchBtn">حفظ البيانات الوصفية</button>
 <button class="small" id="cancelEditChurchBtn">إلغاء التعديل</button></div>`;
 return `<div class="card"><h3>مشاركة التطبيق مع مستقبِل جديد</h3>
 <p class="note">أنت وحدك تحدد اسم الكنيسة أو الفعالية واسم الشخص المستقبِل (راعي الكنيسة أو صاحب الفعالية) ورقم تعريفه ورمزه ورابطه الخاص. اسم الكنيسة أو الفعالية يظهر عند المستقبِل كما كتبته أنت، ولا يقدر تغييره من داخل التطبيق.</p>
 <p class="note"><b>انتبه:</b> رمز المستقبِل يُجزَّأ فورًا ويظهر مرة واحدة فقط في رسالة الدعوة بعد الإنشاء لتنسخها وترسلها إليه، وبعدها لا يظهر لك ولا يقدر أحد استعادته أو إعادة ضبطه، وبيانات الكنيسة تصير مغلقة عليك تمامًا. احفظ الرسالة عند المستقبِل نفسه.</p>
 <label>اسم الكنيسة أو الفعالية<input id="chName" maxlength="80" value=""></label>
 <label>اسم الشخص المستقبِل (راعي الكنيسة أو صاحب الفعالية)<input id="chPastor" maxlength="60" value=""></label>
 <label>رقم تعريف المستقبِل<input id="chCode" inputmode="numeric" maxlength="20" value=""></label>
 <label>رمز المستقبِل<input id="chPin" type="password" maxlength="30" autocomplete="new-password" value=""></label>
 <label>الرابط الخاص (حروف إنجليزية وأرقام وشرطة)<input id="chSlug" maxlength="40" dir="ltr" placeholder="مثال: kafrbo" value=""></label>
 <p class="note">سيظهر الرابط هكذا: ${esc(appLink())}?church=<span dir="ltr">kafrbo</span>، والمشاركة تكون لهذا الرابط فقط لا للرابط العام.</p>
 <p class="err" id="chErr" role="alert"></p>
 <button class="primary" id="addChurchBtn">إنشاء الكنيسة أو الفعالية وإعطاء المستقبِل رقمه ورمزه</button></div>`;
}
function backupCardHTML(){
 const summary=pendingRestore?pendingRestore.summary:null;
 return `<div class="card backupCard"><h3>نسخة احتياطية كاملة واستعادة</h3>
 <p class="note">النسخة الكاملة ملف JSON مشفّر (AES-GCM) يضم سجل المؤسس وبيانات الكنائس كاملة، يُشفَّر على جهازك بكلمة سر تختارها عند التصدير ولا تُحفظ في أي مكان، ولا تُعرض بيانات الكنائس في الواجهة. <b>الملف وكلمة سره معًا مفتاح طوارئ كامل</b> يفتح كل شيء، فاحفظهما منفصلين ولا ترسلهما معًا لأحد.</p>
 <label>كلمة سر ملف النسخة (8 خانات على الأقل، لا تُحفظ)<input id="backupExportPw" type="password" maxlength="100" autocomplete="new-password"></label>
 <label>تأكيد كلمة سر الملف<input id="backupExportPw2" type="password" maxlength="100" autocomplete="new-password"></label>
 <p class="err" id="backupErr" role="alert"></p>
 <button class="primary" id="backupExportBtn">تنزيل نسخة احتياطية كاملة مشفّرة</button>
 <h3>استعادة من ملف</h3>
 <p class="note">عند تسجيل الخروج أو وجود ثغرة: اختر ملف النسخة الكاملة وأدخل كلمة سره، فيظهر ملخصه أولًا ولا يتغير شيء حتى تؤكد صراحة. كلمة خاطئة أو ملف تالف يُرفض بلا أي تغيير.</p>
 <label>ملف النسخة الاحتياطية الكاملة<input type="file" id="restoreFullFile" accept=".json,application/json"></label>
 <label>كلمة سر الملف<input id="restorePw" type="password" maxlength="100" autocomplete="current-password"></label>
 <p class="err" id="restoreFullErr" role="alert"></p>
 <button class="primary" id="restoreDecryptBtn">فك تشفير الملف وعرض ملخصه</button>
 ${summary?`<div class="inviteOnce"><b>ملخص النسخة قبل الاستعادة</b>
 <div class="sub">تاريخ النسخة: ${esc(summary.exportedAt||'غير مذكور')} · ${esc(summary.stamp||'')}</div>
 <div class="sub">الكنائس في النسخة (${summary.churches.length}): ${esc(summary.churches.join('، ')||'لا كنائس')}</div>
 <p class="err">الاستعادة تستبدل سجل المؤسس وبيانات هذه الكنائس الحالية بما في الملف، ويرجع رمز المؤسس كما كان وقت النسخة. هذا لا يمكن التراجع عنه إلا بنسخة أخرى.</p>
 <label class="check"><input type="checkbox" id="restoreConfirmCheck"> أؤكد صراحة استبدال البيانات الحالية ببيانات هذا الملف</label>
 <div class="row"><button class="danger" id="restoreConfirmBtn">تنفيذ الاستعادة الآن</button>
 <button class="small" id="restoreCancelBtn">إلغاء بلا تغيير</button></div></div>`:''}
 ${restoreReport?`<div class="inviteOnce"><b>تقرير الاستعادة</b>
 ${restoreReport.map(r=>`<div class="sub">${r.ok?'✓':'✗'} <span dir="ltr">${esc(r.rowId)}</span>${r.skipped?' — لا بيانات في النسخة، تُرك كما هو':''}</div>`).join('')}
 <button class="small" id="restoreReportDismissBtn">إغلاق التقرير</button></div>`:''}
 </div>`;
}
function founderHTML(){
 const churches=registry?registry.churches:[];
 return `<h2>كنائس وفعاليات التطبيق (${churches.length})</h2>
 <p class="note">أنت المؤسس، ورمزك الخاص بك وحدك لا يُعطى لأي مستقبِل. خيار «مشاركة التطبيق» يظهر عندك وحدك؛ وحين تختاره تحدد اسم الكنيسة أو الفعالية واسم الشخص المستقبِل وتعطيه رقم تعريف ورمزًا شخصيًا مربوطًا به وبكنيسته أو فعاليته ورابطها الخاص، فلا يعمل لغيره ولا لغيرها.</p>
 <p class="note"><b>بيانات كل كنيسة مغلقة عليك بعد تسليمها:</b> لا تقدر فتحها ولا رؤية رموزها ولا إعادة ضبطها؛ عندك فقط الإنشاء والبيانات الوصفية والإيقاف والحذف والنسخة الاحتياطية الكاملة المشفّرة للطوارئ.</p>
 <button class="primary" id="shareAppBtn">مشاركة التطبيق</button>
 ${showShareAppForm?shareFormHTML(null):''}
 ${editChurchId?shareFormHTML(editChurchId):''}
 ${lastInvite?`<div class="card inviteOnce"><b>رسالة دعوة المستقبِل — تظهر مرة واحدة فقط</b>
 <p class="note">انسخها الآن وأرسلها إلى ${esc(lastInvite.pastorName)}؛ بعد إغلاقها لا يظهر رمز المستقبِل لك أبدًا ولا يقدر أحد استعادته.</p>
 <div class="row"><button class="primary" id="copyLastInviteBtn" style="width:auto">نسخ رسالة المستقبِل الآن</button>
 <button class="small" id="dismissLastInviteBtn">أرسلتها، إغلاق</button></div></div>`:''}
 ${churches.map(c=>`<div class="card"><div class="row"><b>${esc(c.churchName)}</b><span class="badge ${c.active?'green':'gray'}">${c.active?'مفعّلة':'موقوفة'}</span></div>
 <div class="sub">المستقبِل: ${esc(c.pastorName)} · رقم تعريفه: ${esc(c.code)} · رمزه مغلق عليك بعد التسليم</div>
 <div class="sub">رمز الكنيسة أو الفعالية للحسابات: ${esc(c.churchCode)}</div>
 <div class="sub">الرابط الخاص: <span dir="ltr">${esc(churchLink(c))}</span></div>
 <div class="row">
 <button class="small" data-ch-link="${c.id}">نسخ الرابط الخاص</button>
 <button class="small" data-ch-edit="${c.id}">تعديل بيانات وصفية</button>
 <button class="small" data-ch-toggle="${c.id}">${c.active?'إيقاف':'تفعيل'}</button>
 <button class="danger small" data-ch-del="${c.id}">حذف</button></div></div>`).join('')||'<p class="empty">لا كنائس أو فعاليات بعد.</p>'}
 <div class="card"><h3>رمز المؤسس الخاص</h3>
 <p class="note">لصموئيل سمعان المؤسس رمز خاص به وحده، لا يظهر للمستقبِلين ولا للحسابات ولا يُرسل مع أي دعوة، ويُحفظ مجزَّأ فقط.</p>
 <div class="sub">رقم تعريف المؤسس: ${esc(registry&&registry.founder?registry.founder.code:'')}</div>
 <label>رمز المؤسس الحالي<input id="founderCurPin" type="password" maxlength="30" autocomplete="current-password"></label>
 <label>رمز المؤسس الجديد<input id="founderNewPin" type="password" maxlength="30" autocomplete="new-password"></label>
 <p class="err" id="founderPinErr" role="alert"></p>
 <button class="primary" id="changeFounderPinBtn">تغيير رمز المؤسس الخاص</button></div>
 ${backupCardHTML()}
 ${contactHTML()}${themeHTML()}
 <p class="note">جلستك كمؤسس تبقى مسجلة على هذا الجهاز بعد التحديث وإعادة فتح التطبيق، ولا تنتهي إلا بهذا الزر.</p>
 <button class="danger" id="founderLogoutBtn">تسجيل خروج المؤسس</button>`;
}
function ownerInviteText(c,pin){
 const NL=String.fromCharCode(10);
 return ['أهلًا '+c.pastorName+'،',
 'أعطيك تطبيق «صندوق الكنيسة» لصندوق '+c.churchName+'، لتسجيل الوارد والمصروف والدائن والمدين وتقارير الصندوق.','',
  'الرابط الخاص بـ'+c.churchName+':',churchLink(c),'',
  'نوع الدخول: دخول المستقبِل','الاسم كما هو: '+c.pastorName,'رقم التعريف: '+c.code,'الرمز: '+pin,
  'رمز الكنيسة أو الفعالية للحسابات: '+c.churchCode,'',
  'اسم الكنيسة أو الفعالية يظهر عندك كما هو ولا يتغير من داخل التطبيق.',
  'من داخل التطبيق تدخل أسماء الأشخاص عندك: أمين الصندوق (يسجّل ويعدّل ويحذف) والراعي والراعي المساعد (اطلاع فقط)، وترسل لكل واحد رسالة دعوته برقم تعريفه ورمزه، وتعدّل اسم أمين الصندوق من الإعدادات ليظهر في الترويسة والتقارير.',
  'شارك الرابط الخاص فقط مع أصحاب الحسابات عندك، لا الرابط العام.','',
  'فعّل الإشعارات الفورية من الشريط الظاهر أعلى التطبيق بعد الدخول، ليصلك كل وارد ومصروف ودين جديد حتى والتطبيق مطفي.',
  'احفظ رمزك جيدًا: لا يقدر المؤسس رؤيته أو استعادته أو إعادة ضبطه بعد تسليمه لك.',
  'طلب التطبيق لكنيسة أو فعالية أخرى يتم من الأخ صموئيل سمعان: '+FOUNDER_PHONE,
  'الرمز خاص بك، لا تشاركه مع أحد.'].join(NL);
}
function bindFounder(){
 bindTheme();
 const shareApp=document.getElementById('shareAppBtn');
 if(shareApp)shareApp.onclick=()=>{showShareAppForm=!showShareAppForm;editChurchId=null;render();if(showShareAppForm){const el=document.getElementById('chName');if(el)el.focus()}};
 const cancelEdit=document.getElementById('cancelEditChurchBtn');
 if(cancelEdit)cancelEdit.onclick=()=>{editChurchId=null;render()};
 const copyInvite=document.getElementById('copyLastInviteBtn');
 if(copyInvite)copyInvite.onclick=()=>{if(lastInvite)copyText(lastInvite.text,'نُسخت رسالة المستقبِل، الصقها وأرسلها إلى '+lastInvite.pastorName+' الآن؛ لن تظهر مجددًا.')};
 const dismissInvite=document.getElementById('dismissLastInviteBtn');
 if(dismissInvite)dismissInvite.onclick=()=>{lastInvite=null;render();toast('أُغلقت رسالة الدعوة، ورمز المستقبِل صار مغلقًا عليك.')};
 const changeFounderPin=document.getElementById('changeFounderPinBtn');
 if(changeFounderPin)changeFounderPin.onclick=()=>guard('changeFounderPin',changeFounderPin,async()=>{
  const cur=document.getElementById('founderCurPin').value.trim(),next=document.getElementById('founderNewPin').value.trim();
  const err=document.getElementById('founderPinErr');
  if(next.length<4){err.textContent='رمز المؤسس الجديد قصير، اختر 4 خانات على الأقل.';return}
  const loaded=await loadRegistry();
  if(!loaded.ok){render(true);const e2=document.getElementById('founderPinErr');if(e2)e2.textContent='لا يوجد اتصال الآن.';return}
  if(!registry.founder||!(await verifyPin(cur,registry.founder))){render(true);const e2=document.getElementById('founderPinErr');if(e2)e2.textContent='رمز المؤسس الحالي غير صحيح.';return}
  const backup=Object.assign({},registry.founder);
  await setPinHash(registry.founder,next);registry.founder._u=nowISO();
  const ok=await saveRegistry(); // الاعتماد الحالي ما زال بالرمز القديم عند الوسيط
  if(!ok){registry.founder=backup;render(true);const e2=document.getElementById('founderPinErr');if(e2)e2.textContent='تعذّر الحفظ، تحقق من الاتصال.';return}
  founderCreds.pin=next;saveFounderCred();
  render();toast('تم تغيير رمز المؤسس الخاص بك وحدك.');
 });
 const add=document.getElementById('addChurchBtn');
 if(add)add.onclick=()=>guard('addChurch',add,async()=>{
  const v=id=>{const el=document.getElementById(id);return el?el.value.trim():''};
  const name=v('chName'),pastor=v('chPastor'),code=v('chCode'),pin=v('chPin'),slug=normalizeChurchSlug(v('chSlug'));
  const err=document.getElementById('chErr');
  if(editChurchId){
   if(!name||!pastor||!slug){err.textContent='املأ اسم الكنيسة أو الفعالية واسم المستقبِل والرابط الخاص.';return}
  }else if(!name||!pastor||!code||!pin||!slug){err.textContent='املأ كل الحقول: اسم الكنيسة أو الفعالية واسم المستقبِل ورقم تعريفه ورمزه والرابط الخاص.';return}
  if(!validChurchSlug(slug)){err.textContent='الرابط الخاص غير صالح: 3 إلى 40 حرفًا إنجليزيًا صغيرًا أو رقمًا أو شرطة، ويبدأ وينتهي بحرف أو رقم.';return}
  if(!editChurchId&&pin.length<4){err.textContent='رمز المستقبِل قصير، اختر 4 خانات على الأقل.';return}
  const loaded=await loadRegistry();
  if(!loaded.ok){render(true);const e2=document.getElementById('chErr');if(e2)e2.textContent='لا يوجد اتصال الآن.';return}
  const others=registry.churches.filter(c=>c.id!==editChurchId);
  if(!editChurchId&&registry.founder&&code===String(registry.founder.code)){render(true);const e2=document.getElementById('chErr');if(e2)e2.textContent='رقم تعريف المستقبِل لا يكون رقم المؤسس نفسه. اختر رقمًا آخر.';return}
  if(!editChurchId&&others.some(c=>String(c.code)===code)){render(true);const e2=document.getElementById('chErr');if(e2)e2.textContent='رقم تعريف المستقبِل مستعمل لكنيسة أو فعالية أخرى. اختر رقمًا آخر.';return}
  if(others.some(c=>churchSlug(c)===slug)){render(true);const e2=document.getElementById('chErr');if(e2)e2.textContent='الرابط الخاص مستعمل لكنيسة أو فعالية أخرى. اختر رابطًا آخر.';return}
  if(editChurchId){
   const c=registry.churches.find(x=>x.id===editChurchId);
   if(!c){editChurchId=null;render();return}
   const backup=Object.assign({},c);
   c.churchName=name;c.pastorName=pastor;c.linkSlug=slug;c._u=nowISO();
   const ok=await saveRegistry();
   if(!ok){Object.assign(c,backup);toast('تعذّر الحفظ، تحقق من الاتصال.','err');render(true);return}
   editChurchId=null;render();toast('حُفظت البيانات الوصفية لـ«'+name+'». تظهر عند المستقبِل عند فحصه التالي.');
   return;
  }
  let churchCode='';do{churchCode='CH-'+Math.random().toString(36).slice(2,7).toUpperCase()}while(registry.churches.some(c=>c.churchCode===churchCode));
  const church={id:uid(),churchName:name,pastorName:pastor,code:code,churchCode:churchCode,linkSlug:slug,active:true,createdAt:nowISO(),_u:nowISO()};
  await setPinHash(church,pin); // يُجزَّأ فورًا، ولا يُحفظ واضحًا في أي مكان
  registry.churches.push(church);
  const ok=await saveRegistry();
  if(!ok){registry.churches=registry.churches.filter(c=>c.id!==church.id);toast('تعذّر الحفظ، تحقق من الاتصال.','err');render(true);return}
  // إنشاء صف الكنيسة الفارغ باعتماد المؤسس لصف غير موجود فقط؛ بعدها يُغلق عليه
  const seedData=seed();seedData.settings.churchName=name;
  const created=await gateway('create',{rowId:'fund-church-'+church.id,code:founderCreds.code,pin:founderCreds.pin,data:seedData});
  lastInvite={churchId:church.id,pastorName:pastor,text:ownerInviteText(church,pin)};
  showShareAppForm=false;render();
  toast(created.ok?'أُنشئت «'+name+'» وفُعّلت. انسخ رسالة المستقبِل الآن، فهي تظهر مرة واحدة فقط.'
   :'أُنشئت «'+name+'» في السجل، وصف بياناتها سيُنشأ عند أول دخول للمستقبِل. انسخ رسالة الدعوة الآن، فهي تظهر مرة واحدة فقط.',created.ok?'ok':'warn');
 });
 document.querySelectorAll('[data-ch-link]').forEach(el=>el.onclick=()=>{
  const c=registry.churches.find(x=>x.id===el.dataset.chLink);
  if(c)copyText(churchLink(c),'نُسخ الرابط الخاص بـ«'+c.churchName+'».');
 });
 document.querySelectorAll('[data-ch-edit]').forEach(el=>el.onclick=()=>{editChurchId=el.dataset.chEdit;showShareAppForm=false;render();const n=document.getElementById('chName');if(n)n.focus()});
 document.querySelectorAll('[data-ch-toggle]').forEach(el=>el.onclick=()=>guard('toggle'+el.dataset.chToggle,el,async()=>{
  const loaded=await loadRegistry();
  if(!loaded.ok){render(true);toast('لا يوجد اتصال الآن، لم يتغير شيء.','err');return}
  const c=registry.churches.find(x=>x.id===el.dataset.chToggle);if(!c){render();return}
  const backup=Object.assign({},c);
  c.active=!c.active;c._u=nowISO();
  const ok=await saveRegistry();
  if(!ok)Object.assign(c,backup);
  render();
  toast(ok?(c.active?'فُعّلت الكنيسة أو الفعالية.':'أُوقفت، لن يقدر المستقبِل ولا أصحاب الحسابات الدخول.'):'تعذّر الحفظ، لم يتغير شيء. تحقق من الاتصال.',ok?'ok':'err');
 }));
 document.querySelectorAll('[data-ch-del]').forEach(el=>el.onclick=()=>guard('delCh'+el.dataset.chDel,el,async()=>{
  const c0=registry.churches.find(x=>x.id===el.dataset.chDel);
  if(!confirm('حذف «'+(c0?c0.churchName:'')+'» من السجل؟ لن يقدر المستقبِل ولا أصحاب الحسابات الدخول بعدها.'))return;
  const loaded=await loadRegistry();
  if(!loaded.ok){render(true);toast('لا يوجد اتصال الآن، لم يُحذف شيء.','err');return}
  const backupChurches=registry.churches.slice();
  const backupDeleted=registry.deletedChurches.slice();
  registry.churches=registry.churches.filter(x=>x.id!==el.dataset.chDel);
  registry.deletedChurches.push({id:el.dataset.chDel,at:nowISO()});
  const ok=await saveRegistry();
  if(!ok){registry.churches=backupChurches;registry.deletedChurches=backupDeleted}
  render();
  toast(ok?'حُذفت من السجل.':'تعذّر الحفظ، لم يُحذف شيء. تحقق من الاتصال.',ok?'ok':'err');
 }));
 // النسخة الاحتياطية الكاملة المشفّرة والاستعادة
 const exportBtn=document.getElementById('backupExportBtn');
 if(exportBtn)exportBtn.onclick=()=>guard('backupExport',exportBtn,async()=>{
  const pw=document.getElementById('backupExportPw').value;
  const pw2=document.getElementById('backupExportPw2').value;
  const err=document.getElementById('backupErr');
  if(pw.length<8){err.textContent='كلمة سر الملف قصيرة، اختر 8 خانات على الأقل.';return}
  if(pw!==pw2){err.textContent='كلمتا سر الملف غير متطابقتين.';return}
  const res=await gateway('backup-export',{code:founderCreds.code,pin:founderCreds.pin});
  if(!res.ok){err.textContent='تعذّر جلب البيانات الكاملة من الوسيط الآن. تحقق من الاتصال وحاول مجددًا.';return}
  try{
   const payload={app:'amin-alsunduq-churches',exportedAt:res.exportedAt||nowISO(),stamp:versionStamp(),registry:res.registry,churches:res.churches};
   const file=await encryptBackupFile(payload,pw,versionStamp());
   downloadFile('نسخة-احتياطية-كاملة-صندوق-الكنيسة-'+todayStr()+'.json',JSON.stringify(file,null,2),'application/json');
   render();toast('نُزّلت النسخة الاحتياطية الكاملة المشفّرة. احفظ الملف وكلمة سره منفصلين، فمعًا هما مفتاح طوارئ كامل.');
  }catch(e){err.textContent=(e&&e.message)?e.message:String(e)}
 },'جارٍ التشفير…');
 const decryptBtn=document.getElementById('restoreDecryptBtn');
 if(decryptBtn)decryptBtn.onclick=()=>guard('restoreDecrypt',decryptBtn,async()=>{
  const input=document.getElementById('restoreFullFile');
  const pw=document.getElementById('restorePw').value;
  const err=document.getElementById('restoreFullErr');
  const file=input&&input.files&&input.files[0];
  if(!file){err.textContent='اختر ملف النسخة الاحتياطية الكاملة أولًا.';return}
  if(!pw){err.textContent='أدخل كلمة سر الملف.';return}
  try{
   const parsed=JSON.parse(await file.text());
   const payload=await decryptBackupFile(parsed,pw);
   const names=(payload.registry.churches||[]).map(c=>c.churchName||c.id);
   pendingRestore={payload:payload,summary:{exportedAt:payload.exportedAt,stamp:payload.stamp,churches:names}};
   restoreReport=null;render();
   toast('فُك تشفير الملف. راجع الملخص وأكّد صراحة قبل أي تغيير.');
  }catch(e){
   pendingRestore=null;
   err.textContent=(e&&e.message)?e.message:'تعذّر قراءة الملف؛ لم يتغير أي شيء.';
  }
 },'جارٍ فك التشفير…');
 const restoreCancel=document.getElementById('restoreCancelBtn');
 if(restoreCancel)restoreCancel.onclick=()=>{pendingRestore=null;render();toast('أُلغيت الاستعادة بلا أي تغيير.')};
 const restoreConfirm=document.getElementById('restoreConfirmBtn');
 if(restoreConfirm)restoreConfirm.onclick=()=>guard('restoreConfirm',restoreConfirm,async()=>{
  if(!pendingRestore)return;
  const check=document.getElementById('restoreConfirmCheck');
  if(!check||!check.checked){toast('ضع علامة التأكيد الصريح أولًا.','warn');return}
  const payload=pendingRestore.payload;
  const res=await gateway('restore',{code:founderCreds.code,pin:founderCreds.pin,
   data:{registry:payload.registry,churches:payload.churches}});
  if(!res.ok&&!res.report){toast('رُفضت الاستعادة ولم يتغير شيء: '+(res.detail||res.reason||''),'err');return}
  restoreReport=res.report||[];
  pendingRestore=null;
  const allOk=res.ok&&restoreReport.every(r=>r.ok);
  // إن اختلف رمز المؤسس في النسخة عن الحالي، تنتهي الجلسة ويُعاد الدخول برمز وقت النسخة
  const backupHash=payload.registry.founder&&payload.registry.founder.pinHash;
  const currentHash=registry&&registry.founder&&registry.founder.pinHash;
  if(backupHash!==currentHash){
   founderCreds=null;clearFounderCred();registry=null;registryLoaded=false;lastInvite=null;authGate=null;
   render();
   toast(allOk?'تمت الاستعادة كاملة. ادخل الآن برقم المؤسس ورمزه كما كانا وقت النسخة.':'تمت الاستعادة مع صفوف لم تُكتب، راجع التقرير وادخل برمز المؤسس وقت النسخة.',allOk?'ok':'warn');
   return;
  }
  await loadRegistry();render();
  toast(allOk?'تمت الاستعادة كاملة، وراجع تقرير الصفوف.':'تمت الاستعادة مع صفوف لم تُكتب، راجع التقرير.',allOk?'ok':'warn');
 },'جارٍ الاستعادة…');
 const reportDismiss=document.getElementById('restoreReportDismissBtn');
 if(reportDismiss)reportDismiss.onclick=()=>{restoreReport=null;render()};
 const out=document.getElementById('founderLogoutBtn');
 if(out)out.onclick=()=>{showShareAppForm=false;editChurchId=null;founderCreds=null;clearFounderCred();registry=null;registryLoaded=false;lastInvite=null;pendingRestore=null;restoreReport=null;authGate=null;render();toast('تم تسجيل خروج المؤسس.')};
}
function loginHTML(role){
 const titles={founder:'دخول المؤسس',owner:'دخول المستقبِل',account:'دخول الحسابات'};
 const notes={
  founder:'الأخ صموئيل سمعان فقط، برقم تعريفه ورمزه الخاص.',
  owner:'ادخل اسمك ورقم تعريفك ورمزك كما حددها الأخ صموئيل سمعان معًا لكنيستك أو فعاليتك. الرمز مربوط باسمك وبها وبرابطها الخاص، ولا يعمل لغيرك.',
  account:linkChurch?'ادخل رقم تعريفك ورمزك الشخصي في '+linkChurch.churchName+'. أمين الصندوق يسجّل ويعدّل ويحذف، والراعي والراعي المساعد اطلاع فقط.':'ادخل رمز الكنيسة أو الفعالية الذي أعطاك إياه المستقبِل، مع رقم تعريفك ورمزك الشخصي.'};
 return `<div class="auth"><button class="back gateBack" id="gateBackBtn">→ رجوع إلى بوابة الدخول</button>${authHeaderHTML()}
<h2>${titles[role]}</h2><p class="note">${notes[role]}</p>
${role==='owner'?'<label>اسم المستقبِل كما حدده الأخ صموئيل سمعان<input id="loginOwnerName" autocomplete="name" maxlength="60" placeholder="الاسم الكامل"></label>':''}
${role==='account'&&!linkChurch?'<label>رمز الكنيسة أو الفعالية<input id="loginChurchCode" autocomplete="off" maxlength="20" placeholder="مثال: CH-XXXXX"></label>':''}
<label>رقم التعريف<input id="loginCode" inputmode="numeric" autocomplete="username" maxlength="20"></label>
<label>الرمز<input id="loginPin" type="password" autocomplete="current-password" maxlength="30"></label>
<p class="err" id="authErr" role="alert">${esc(authError)}</p><button class="primary" id="loginBtn">${titles[role]}</button></div>`;
}
function setupHTML(){return `<div class="auth"><button class="back gateBack" id="gateBackBtn">→ رجوع إلى بوابة الدخول</button>${authHeaderHTML()}
<h2>أول خطوة: إنشاء حساب المؤسس</h2><p class="note">المؤسس هو الأخ صموئيل سمعان وحده، برمز خاص لا يدخله غيره. منه وحده تصدر مشاركة التطبيق لكل كنيسة أو فعالية جديدة.</p>
<label>اسم المؤسس<input id="pName" maxlength="60" value="صموئيل سمعان" readonly></label>
<label>رقم تعريف المؤسس<input id="pCode" inputmode="numeric" maxlength="20"></label>
<label>رمز المؤسس الخاص<input id="pPin" type="password" maxlength="30" autocomplete="new-password"></label>
<p class="err" id="authErr" role="alert">${esc(authError)}</p><button class="primary" id="setupBtn">إنشاء حساب المؤسس</button></div>`}
function enterKey(ids,btnId){
 ids.forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const b=document.getElementById(btnId);if(b)b.click()}})});
}
function bindAuth(){
 bindTheme();
 const retryChurchLink=document.getElementById('retryChurchLinkBtn');
 if(retryChurchLink)retryChurchLink.onclick=async()=>{linkChurchState='loading';render();await refreshLinkMeta();render(true)};
 const gateOwner=document.getElementById('gateOwnerBtn');
 if(gateOwner)gateOwner.onclick=()=>{authGate='owner';authError='';render()};
 const gateAccount=document.getElementById('gateAccountBtn');
 if(gateAccount)gateAccount.onclick=()=>{authGate='account';authError='';render()};
 const gateFounder=document.getElementById('gateFounderBtn');
 if(gateFounder)gateFounder.onclick=async()=>{authGate='founder';authError='';render();await probeFounderSetup();render(true)};
 const reportDismiss=document.getElementById('restoreReportDismissBtn');
 if(reportDismiss)reportDismiss.onclick=()=>{restoreReport=null;render()};
 const gateBack=document.getElementById('gateBackBtn');
 if(gateBack)gateBack.onclick=()=>{authGate=null;authError='';render()};
 enterKey(['loginOwnerName','loginChurchCode','loginCode','loginPin'],'loginBtn');
 enterKey(['pCode','pPin'],'setupBtn');
 const login=document.getElementById('loginBtn');
 if(login)login.onclick=()=>guard('login',login,async()=>{
  const role=authGate;
  const code=document.getElementById('loginCode').value.trim(),pin=document.getElementById('loginPin').value.trim();
  const churchCodeEl=document.getElementById('loginChurchCode');
  const churchCode=linkChurch?linkChurch.churchCode:(churchCodeEl?churchCodeEl.value.trim().toUpperCase():'');
  const ownerNameEl=document.getElementById('loginOwnerName');
  const ownerName=ownerNameEl?ownerNameEl.value.trim():'';
  if(!code||!pin||(role==='account'&&!churchCode)||(role==='owner'&&!ownerName)){
   setAuthError(role==='account'?'أدخل رمز الكنيسة أو الفعالية ورقم التعريف والرمز.':role==='owner'?'أدخل اسم المستقبِل ورقم التعريف والرمز كما حددها الأخ صموئيل سمعان.':'أدخل رقم التعريف والرمز.');return}
  setAuthError('');
  const now=nowISO();
  if(role==='founder'){
   const res=await gateway('registry-read',{code:code,pin:pin});
   if(res.ok&&res.setup){founderSetup=true;render(true);toast('لا يوجد حساب مؤسس بعد، أنشئه أولًا.','warn');return}
   if(!res.ok){setAuthError(res.reason==='network'?'لا يوجد اتصال الآن. تحقق من الاتصال وحاول مجددًا.':'رقم التعريف أو الرمز غير صحيح.');return}
   founderCreds={code:code,pin:pin};saveFounderCred();
   registry=normalizeRegistry(res.data);registryLoaded=true;founderSetup=false;
   if(await migrateRegistryPins(registry))await saveRegistry();
   authGate=null;authError='';render();toast('أهلًا بك أيها المؤسس.');return;
  }
  if(role==='owner'){
   let meta=(linkChurch&&linkChurch.active)?linkChurch:null;
   if(linkChurchSlug&&linkChurch&&!linkChurch.active){setAuthError('هذه الكنيسة أو الفعالية موقوفة حاليًا. تواصل مع الأخ صموئيل سمعان.');return}
   if(!meta){
    const located=await gateway('locate',{code:code,pin:pin,name:ownerName});
    if(!located.ok||!located.meta){setAuthError('رقم التعريف أو الرمز أو الاسم غير صحيح، أو لم يفعّل الأخ صموئيل سمعان كنيستك أو فعاليتك بعد. طلب التطبيق يتم من الأخ صموئيل سمعان.');return}
    meta=located.meta;
   }
   if(normalizePersonName(ownerName)!==normalizePersonName(meta.pastorName)){setAuthError('اسم المستقبِل لا يطابق الاسم الذي حدده الأخ صموئيل سمعان لهذا الرمز.');return}
   if(!meta.active){setAuthError('هذه الكنيسة أو الفعالية موقوفة حاليًا. تواصل مع الأخ صموئيل سمعان.');return}
   const opened=await openChurch(meta,code,pin,ownerName);
   if(!opened.ok){setAuthError(opened.reason==='church-inactive'?'هذه الكنيسة أو الفعالية موقوفة حاليًا. تواصل مع الأخ صموئيل سمعان.':opened.reason==='network'?'لا يوجد اتصال الآن. تحقق من الاتصال وحاول مجددًا.':'رقم التعريف أو الرمز غير صحيح لهذه الكنيسة أو الفعالية.');return}
   if(!db.owner||String(db.owner.code)!==code){closeChurch();setAuthError('هذه بيانات حساب، لا بيانات المستقبِل. ارجع واختر «دخول الحسابات».');render(true);return}
   if(!db.owner.joinedAt)db.owner.joinedAt=now;
   db.owner.lastLogin=now;db.owner._u=now;
   db.session={type:'owner'};saveSessionCred('owner');
   await save();authGate=null;authError='';stack=[{screen:'home'}];render();
   toast('أهلًا بك، تم دخول المستقبِل إلى صندوق '+meta.churchName+'.');tagPushSubscription();processPendingPushRequests(false);return;
  }
  // حساب: أمين صندوق / راعٍ / راعٍ مساعد
  let meta=(linkChurch&&linkChurch.active)?linkChurch:null;
  if(linkChurchSlug&&linkChurch&&!linkChurch.active){setAuthError('هذه الكنيسة أو الفعالية موقوفة حاليًا. تواصل مع المستقبِل.');return}
  if(!meta){
   meta=await fetchLinkMeta({churchCode:churchCode});
   if(!meta){setAuthError('رمز الكنيسة أو الفعالية غير صحيح. تأكد منه من المستقبِل.');return}
  }
  if(!meta.active){setAuthError('هذه الكنيسة أو الفعالية موقوفة حاليًا. تواصل مع المستقبِل.');return}
  const opened=await openChurch(meta,code,pin,'');
  if(!opened.ok){setAuthError(opened.reason==='account-inactive'?'هذا الحساب موقوف حاليًا. تواصل مع المستقبِل.':opened.reason==='church-inactive'?'هذه الكنيسة أو الفعالية موقوفة حاليًا. تواصل مع المستقبِل.':opened.reason==='network'?'لا يوجد اتصال الآن. تحقق من الاتصال وحاول مجددًا.':'رقم التعريف أو الرمز غير صحيح في هذه الكنيسة أو الفعالية.');return}
  const acc=db.accounts.find(x=>String(x.code)===code);
  if(!acc){
   if(db.owner&&String(db.owner.code)===code){closeChurch();setAuthError('هذه بيانات المستقبِل، لا بيانات حساب. ارجع واختر «دخول المستقبِل».');render(true);return}
   closeChurch();setAuthError('رقم التعريف أو الرمز غير صحيح في هذه الكنيسة أو الفعالية.');render(true);return;
  }
  if(!acc.active){closeChurch();setAuthError('هذا الحساب موقوف حاليًا. تواصل مع المستقبِل.');render(true);return}
  if(!acc.joinedAt)acc.joinedAt=now;
  acc.lastLogin=now;acc._u=now;
  db.session={type:'account',id:acc.id};saveSessionCred('account');
  await save();authGate=null;authError='';stack=[{screen:'home'}];render();
  toast('أهلًا بك، تم الدخول بصفة '+ROLES[acc.role]+'.');tagPushSubscription();processPendingPushRequests(false);
 });
 const setup=document.getElementById('setupBtn');
 if(setup)setup.onclick=()=>guard('setup',setup,async()=>{
  const code=document.getElementById('pCode').value.trim(),pin=document.getElementById('pPin').value.trim();
  if(!code||!pin){setAuthError('املأ رقم التعريف والرمز.');return}
  if(pin.length<4){setAuthError('الرمز قصير، اختر 4 خانات على الأقل.');return}
  const founder={name:FOUNDER_NAME,code:code,_u:nowISO()};
  await setPinHash(founder,pin); // مجزَّأ فورًا، لا واضح أبدًا
  const newRegistry={founder:founder,churches:[],deletedChurches:[]};
  const res=await gateway('registry-write',{code:code,pin:pin,data:newRegistry});
  if(!res.ok){setAuthError(res.reason==='network'?'لا يوجد اتصال الآن، فلا يمكن إنشاء حساب المؤسس. تحقق من الاتصال وحاول مجددًا.':'تعذّر إنشاء حساب المؤسس؛ ربما أُنشئ من قبل. ارجع وادخل برقمك ورمزك.');return}
  founderCreds={code:code,pin:pin};saveFounderCred();registry=newRegistry;registryLoaded=true;founderSetup=false;
  authGate=null;authError='';render();toast('تم إنشاء حساب المؤسس. شارك التطبيق مع أول كنيسة أو فعالية من هنا، وخذ نسخة احتياطية كاملة مشفّرة بعد إنشائها.');
 });
}

/* ---------- شاشات الصندوق ---------- */
function filtersHTML(showTypeCategory,periodOnly){
 const cats=(filters.type==='income'?INCOME_CATS:filters.type==='expense'?EXPENSE_CATS:INCOME_CATS.concat(EXPENSE_CATS.filter(c=>!INCOME_CATS.includes(c)))).slice();
 db.transactions.forEach(t=>{if((filters.type==='all'||t.type===filters.type)&&t.category&&!cats.includes(t.category))cats.push(t.category)});
 return `<div class="card"><h3>الفترة والبحث والتصفية</h3>
 <div class="periodRow">
  <button type="button" class="small ${filters.period==='month'?'themeSel':''}" data-period="month">شهر</button>
  <button type="button" class="small ${filters.period==='all'?'themeSel':''}" data-period="all">كل الفترات</button>
  <button type="button" class="small ${filters.period==='custom'?'themeSel':''}" data-period="custom">فترة محددة</button>
 </div>
 ${filters.period==='month'?`<label>الشهر<input type="month" id="filterMonth" value="${esc(filters.month)}"></label>`:''}
 ${filters.period==='custom'?`<div class="filterGrid"><label>من تاريخ<input type="date" id="filterFrom" value="${esc(filters.from)}"></label><label>إلى تاريخ<input type="date" id="filterTo" value="${esc(filters.to)}"></label></div>`:''}
 ${periodOnly?'':`<div class="filterGrid">
  <label>بحث<input type="search" autocomplete="off" id="filterSearch" maxlength="60" placeholder="بند أو ملاحظة أو اسم أو مبلغ" value="${esc(filters.search)}"></label>
  ${showTypeCategory?`<label>النوع<select id="filterType">
    <option value="all" ${filters.type==='all'?'selected':''}>وارد ومصروف</option>
    <option value="income" ${filters.type==='income'?'selected':''}>وارد فقط</option>
    <option value="expense" ${filters.type==='expense'?'selected':''}>مصروف فقط</option></select></label>
  <label>البند<select id="filterCategory"><option value="all">كل البنود</option>
    ${cats.map(c=>`<option value="${esc(c)}" ${filters.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label>`:''}
  <label>العملة<select id="filterCurrency"><option value="all">كل العملات</option>
    ${Object.keys(CURRENCIES).map(c=>`<option value="${c}" ${filters.currency===c?'selected':''}>${CURRENCIES[c].label} (${CURRENCIES[c].symbol})</option>`).join('')}</select></label>
 </div>`}
 <p class="note" id="filterStatus">الفترة الحالية: ${esc(periodLabel())}</p>
 <div class="row"><button class="primary small" id="applyFiltersBtn" type="button">تطبيق التصفية</button><button class="small" id="resetFiltersBtn" type="button">مسح التصفية</button></div></div>`;
}
let filterSearchTimer=null;
function filterCats(){
 const cats=(filters.type==='income'?INCOME_CATS:filters.type==='expense'?EXPENSE_CATS:INCOME_CATS.concat(EXPENSE_CATS.filter(c=>!INCOME_CATS.includes(c)))).slice();
 db.transactions.forEach(t=>{if((filters.type==='all'||t.type===filters.type)&&t.category&&!cats.includes(t.category))cats.push(t.category)});
 return cats;
}
function readFilterControls(){
 const month=document.getElementById('filterMonth');
 if(month&&validMonth(month.value))filters.month=month.value;
 const from=document.getElementById('filterFrom'),to=document.getElementById('filterTo');
 if(from)filters.from=from.value;
 if(to)filters.to=to.value;
 if(filters.from&&filters.to&&filters.from>filters.to){const tmp=filters.from;filters.from=filters.to;filters.to=tmp;if(from)from.value=filters.from;if(to)to.value=filters.to}
 const search=document.getElementById('filterSearch');
 if(search)filters.search=search.value;
 const type=document.getElementById('filterType');
 if(type)filters.type=type.value;
 const cat=document.getElementById('filterCategory');
 if(cat)filters.category=cat.value;
 const cur=document.getElementById('filterCurrency');
 if(cur)filters.currency=cur.value;
}
/* تحديث النتائج فقط دون استبدال عناصر التصفية نفسها:
   إعادة رسم الشاشة كاملة كانت تُغلق منتقي التاريخ/القائمة ولوحة
   مفاتيح البحث على الهاتف فتبدو الخيارات لا تعمل. */
function refreshFilterResults(){
 readFilterControls();
 const status=document.getElementById('filterStatus');
 if(status)status.textContent='الفترة الحالية: '+periodLabel()+' · المعروض الآن: '+filteredTransactions().length+' حركة';
 const el=document.getElementById('filterResults');
 const cur=stack[stack.length-1];
 if(!el||!cur){render(true);return}
 if(cur.screen==='reports')el.innerHTML=reportsResultsHTML();
 else if(cur.screen==='transactions')el.innerHTML=transactionsResultsHTML();
 else if(cur.screen==='home')el.innerHTML=homeResultsHTML();
 else{render(true);return}
 bind(cur);bindPushButtons();
}
function bindFilters(){
 document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{readFilterControls();filters.period=b.dataset.period;render(true)});
 const month=document.getElementById('filterMonth');
 if(month){month.onchange=()=>refreshFilterResults();month.oninput=()=>refreshFilterResults()}
 const from=document.getElementById('filterFrom'),to=document.getElementById('filterTo');
 if(from){from.onchange=()=>refreshFilterResults();from.oninput=()=>refreshFilterResults()}
 if(to){to.onchange=()=>refreshFilterResults();to.oninput=()=>refreshFilterResults()}
 const search=document.getElementById('filterSearch');
 if(search){search.oninput=()=>{filters.search=search.value;clearTimeout(filterSearchTimer);filterSearchTimer=setTimeout(refreshFilterResults,250)};search.onchange=()=>refreshFilterResults()}
 const type=document.getElementById('filterType');
 if(type){const onType=()=>{
  if(type.dataset.lastValue===type.value&&filters.type===type.value){refreshFilterResults();return}
  type.dataset.lastValue=type.value;
  filters.type=type.value;filters.category='all';
  const cat=document.getElementById('filterCategory');
  if(cat){cat.innerHTML='<option value="all">كل البنود</option>'+filterCats().map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');cat.value='all'}
  refreshFilterResults();
 };type.onchange=onType;type.oninput=onType}
 const cat=document.getElementById('filterCategory');
 if(cat){cat.onchange=()=>refreshFilterResults();cat.oninput=()=>refreshFilterResults()}
 const cur=document.getElementById('filterCurrency');
 if(cur){cur.onchange=()=>refreshFilterResults();cur.oninput=()=>refreshFilterResults()}
 const apply=document.getElementById('applyFiltersBtn');
 if(apply)apply.onclick=()=>{refreshFilterResults();toast('طُبّقت التصفية: '+filteredTransactions().length+' حركة في '+periodLabel()+'.')};
 const reset=document.getElementById('resetFiltersBtn');
 if(reset)reset.onclick=()=>{filters={period:'month',month:currentMonth(),from:todayStr().slice(0,8)+'01',to:todayStr(),search:'',type:'all',category:'all',currency:'all'};render(true);toast('مُسحت التصفية ورجع العرض للشهر الحالي.')};
}

function usdCardHTML(){
 const r=effectiveRates();
 const has=r.buy>0&&r.sell>0;
 const newBuy=has?fmtNum(r.buy/100):'—', newSell=has?fmtNum(r.sell/100):'—';
 return `<div class="card" style="border:2px solid var(--gold,#c9a227)">
 <h3>💵 سعر الدولار — الليرة اليوم</h3>
 ${has?`<div class="stats">
  <div class="card stat"><b>${esc(newBuy)} ل.س جديدة</b><span>شراء · ${esc(fmtNum(r.buy))} ل.س قديمة</span></div>
  <div class="card stat"><b>${esc(newSell)} ل.س جديدة</b><span>مبيع · ${esc(fmtNum(r.sell))} ل.س قديمة</span></div>
 </div>
 <div class="filterGrid">
  <label>دولار $<input id="usdConvInput" inputmode="decimal" value="100"></label>
  <label>ليرة سورية جديدة<input id="usdConvOut" readonly value="${esc(fmtNum(100*r.buy/100))}"></label>
  <label>ليرة سورية قديمة<input id="usdConvOutOld" readonly value="${esc(fmtNum(100*r.buy))}"></label>
 </div>
 <div class="sub">الليرة السورية الجديدة = 100 ليرة سورية قديمة.</div>`
 :`<p class="err">سعر الدولار غير محدد بعد. اضغط «تحديث السعر» ليأتي من موقع الليرة اليوم، أو أدخله يدويًا من الإعدادات.</p>`}
 <div class="sub">المصدر: <a href="https://sp-today.com/currencies" target="_blank" rel="noopener">الليرة اليوم — sp-today.com</a> (سوريا - عام) · ${esc(rateSourceLabel())}. التحويلات في التطبيق تقريبية بهذا السعر.</div>
 ${autoUsdError?`<p class="err">${esc(autoUsdError)}</p>`:''}
 <div class="row"><button class="primary small" data-refresh-usd="1">🔄 تحديث السعر</button><button class="small" data-usd-manual="1">✏️ إدخال يدوي</button></div>
 </div>`;
}
function totalsCardsHTML(totals,title){
 const uni=unifiedNet(totals);
 return `<h3>${esc(title)}</h3><div class="stats">
 ${Object.keys(CURRENCIES).map(c=>`<div class="card stat"><b class="${totals[c].net<0?'amountOut':'amountIn'}">${esc(fmtMoney(totals[c].net,c))}</b><span>الصافي الحالي — ${CURRENCIES[c].label}</span><span>وارد ${esc(fmtNum(totals[c].income))} · مصروف ${esc(fmtNum(totals[c].expense))}</span></div>`).join('')}
 </div>
 <div class="card"><div class="sub">الصافي الموحّد بالليرة السورية بسعر الدولار ${esc(rateSourceLabel())}</div>
 ${uni.missing.length?`<p class="note">حدّد ${esc(uni.missing.join(' و'))} من الإعدادات ليظهر الصافي الموحّد بدقة.</p>`
  :`<div class="bigNet ${uni.total<0?'amountOut':'amountIn'}">${esc(fmtMoney(uni.total,'SYP'))}</div>
    ${uni.usdApprox!==null?`<div class="sub">يعادل تقريبًا ${esc(fmtMoney(uni.usdApprox,'USD'))} بسعر مبيع الدولار</div>`:''}`}
 <div class="sub">سعر الدولار: شراء ${effectiveRates().buy?esc(fmtNum(effectiveRates().buy)):'غير محدد'} · مبيع ${effectiveRates().sell?esc(fmtNum(effectiveRates().sell)):'غير محدد'} ل.س${db.settings.eurRate?' · اليورو '+esc(fmtNum(db.settings.eurRate))+' ل.س':''}</div></div>`;
}
function txCardHTML(t,showActions){
 const inc=t.type==='income';
 return `<div class="card" ${t.voidedAt?'style="opacity:.65"':''}><div class="row"><b ${t.voidedAt?'style="text-decoration:line-through"':''}>${inc?'وارد':'مصروف'} — ${esc(t.category)}${t.voidedAt?' (مشطوبة)':''}</b>
 <span class="txAmount ${inc?'amountIn':'amountOut'}" ${t.voidedAt?'style="text-decoration:line-through"':''}>${inc?'+':'−'} ${esc(fmtMoney(t.amount,t.currency))}</span></div>
 <div class="sub">${esc(dateLabel(t.date))}${t.person?' · '+esc(t.person):''}${t.note?' · '+esc(t.note):''}</div>
 ${t.createdByName?`<div class="sub">سجّلها: ${esc(t.createdByName)}</div>`:''}${correctionsHTML(t)}
 ${showActions&&canEditFinance()&&!t.voidedAt?`<div class="row"><button type="button" class="small" data-edit-tx="${t.id}">تعديل</button><button type="button" class="danger small" data-del-tx="${t.id}">شطب</button></div>`:''}
 </div>`;
}
function debtAlertHTML(){
 const alerts=debtAlerts();
 if(!alerts.length)return '';
 return `<h3>تنبيهات الاستحقاق (${alerts.length})</h3>`+alerts.map(d=>{
  const st=debtStatus(d);
  return `<div class="card alertCard ${st.key==='overdue'?'overdue':''}"><div class="row"><b>${d.direction==='toChurch'?'للكنيسة عند':'على الكنيسة لـ'} ${esc(d.person)}</b><span class="badge ${st.cls}">${esc(st.label)}</span></div>
  <div class="sub">المتبقي ${esc(fmtMoney(debtRemaining(d),d.currency))} من ${esc(fmtMoney(d.amount,d.currency))}</div>
  ${debtMetaHTML(d)}
  <button class="small" data-open-debt="${d.id}">فتح الدين</button></div>`;
 }).join('');
}
function homeHTML(){
 const periodList=db.transactions.filter(t=>inPeriod(t.date));
 const periodTotals=totalsByCurrency(periodList);
 const recent=db.transactions.slice().sort((a,b)=>a.date===b.date?String(b.createdAt||'').localeCompare(String(a.createdAt||'')):b.date.localeCompare(a.date)).slice(0,5);
 return `${appUpdatePanelHTML()}
 <h2>صندوق ${esc(churchName())}</h2>
 ${treasurerName()?`<p class="note">أمين الصندوق: <b>${esc(treasurerName())}</b></p>`:''}
 ${canEditFinance()?`<div class="row"><button type="button" class="primary" id="addIncomeBtn" style="flex:1">+ تسجيل وارد</button><button type="button" class="primary" id="addExpenseBtn" style="flex:1">+ تسجيل مصروف</button></div>`
  :`<p class="note">صفتك اطلاع فقط: ترى الصندوق وتقاريره دون تسجيل أو تعديل أو حذف.</p>`}
 ${usdCardHTML()}
 ${debtAlertHTML()}
 ${totalsCardsHTML(currentTotals(),'الصافي الحالي لكل عملة (كل الفترات)')}
 ${filtersHTML(false,true)}
 <div id="filterResults">${homeResultsHTML()}</div>
 <h3>آخر الحركات</h3>
 ${recent.map(t=>txCardHTML(t,false)).join('')||'<p class="empty">لا حركات بعد.</p>'}`;
}
function homeResultsHTML(){
 const periodList=db.transactions.filter(t=>inPeriod(t.date));
 const periodTotals=totalsByCurrency(periodList);
 return `<div class="card"><h3>ملخص الفترة: ${esc(periodLabel())}</h3>
 <div class="tableWrap"><table class="report"><thead><tr><th>العملة</th><th>الوارد</th><th>المصروف</th><th>الصافي</th></tr></thead><tbody>
 ${Object.keys(CURRENCIES).map(c=>`<tr><td>${CURRENCIES[c].label}</td><td class="amountIn">${esc(fmtNum(periodTotals[c].income))}</td><td class="amountOut">${esc(fmtNum(periodTotals[c].expense))}</td><td class="${periodTotals[c].net<0?'amountOut':'amountIn'}">${esc(fmtNum(periodTotals[c].net))}</td></tr>`).join('')}
 </tbody></table></div></div>`;
}
function transactionsHTML(){
 const list=filteredTransactions();
 const totals=totalsByCurrency(list);
 return `<h2>الحركات — وارد ومصروف</h2>
 ${usdCardHTML()}
 ${canEditFinance()?`<div class="row"><button type="button" class="primary" id="addIncomeBtn" style="flex:1">+ تسجيل وارد</button><button type="button" class="primary" id="addExpenseBtn" style="flex:1">+ تسجيل مصروف</button></div>`
  :`<p class="note">اطلاع فقط، بلا تسجيل أو تعديل أو حذف.</p>`}
 ${filtersHTML(true)}
 <div id="filterResults">${transactionsResultsHTML()}</div>`;
}
function transactionsResultsHTML(){
 const list=filteredTransactions();
 const totals=totalsByCurrency(list);
 return `<div class="card"><b>المعروض الآن (${list.length} حركة) — ${esc(periodLabel())}</b>
 <div class="sub">${Object.keys(CURRENCIES).map(c=>CURRENCIES[c].label+': وارد '+fmtNum(totals[c].income)+' · مصروف '+fmtNum(totals[c].expense)+' · صافي '+fmtNum(totals[c].net)).join(' | ')}</div></div>
 ${list.map(t=>txCardHTML(t,true)).join('')||'<p class="empty">لا حركات مطابقة للفترة والبحث والتصفية.</p>'}`;
}
function txFormHTML(id,type){
 const t=id?db.transactions.find(x=>x.id===id):null;
 if(id&&!t)return `<h2>حركة غير موجودة</h2><p class="empty">هذه الحركة لم تعد موجودة.</p>`;
 const txType=t?t.type:(type==='expense'?'expense':'income');
 const cats=(txType==='income'?INCOME_CATS:EXPENSE_CATS).slice();
 if(t&&t.category&&!cats.includes(t.category))cats.push(t.category);
 return `${backBtn()}<h2>${t?'تصحيح حركة':'تسجيل '+(txType==='income'?'وارد':'مصروف')}</h2>
 <div class="card">
 <label>النوع<select id="txType">
  <option value="income" ${txType==='income'?'selected':''}>وارد</option>
  <option value="expense" ${txType==='expense'?'selected':''}>مصروف</option></select></label>
 <label>البند<select id="txCategory">${cats.map(c=>`<option value="${esc(c)}" ${t&&t.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
 <label>المبلغ<input id="txAmount" inputmode="decimal" value="${t?esc(t.amount):''}" placeholder="مثال: 500000"></label>
 <label>العملة<select id="txCurrency">${Object.keys(CURRENCIES).map(c=>`<option value="${c}" ${t&&t.currency===c?'selected':''}>${CURRENCIES[c].label} (${CURRENCIES[c].symbol})</option>`).join('')}</select></label>
 <label>التاريخ<input type="date" id="txDate" value="${t?esc(t.date):todayStr()}"></label>
 <label>الاسم (اختياري)<input id="txPerson" maxlength="80" value="${t?esc(t.person):''}" placeholder="من أعطى أو لمن صُرف"></label>
 <label>ملاحظة (اختياري)<textarea id="txNote" maxlength="300" rows="2">${t?esc(t.note):''}</textarea></label>
 <p class="err" id="txErr" role="alert"></p>
 <button class="primary" id="saveTxBtn">${t?'حفظ التصحيح':'تسجيل الحركة'}</button>
 ${t?'<button class="danger" id="delTxBtn">شطب هذه الحركة</button>':''}
 </div>`;
}

/* ---------- الدائن والمدين ---------- */
let debtFilter='all'; // all|toChurch|byChurch|alerts|paid
function debtCardHTML(d){
 const st=debtStatus(d);
 return `<div class="card ${st.key==='overdue'?'alertCard overdue':st.key==='soon'?'alertCard':''}" ${d.voidedAt?'style="opacity:.65"':''}>
 <div class="row"><b ${d.voidedAt?'style="text-decoration:line-through"':''}>${d.direction==='toChurch'?'للكنيسة عند الناس':'على الكنيسة'} — ${esc(d.person)}</b><span class="badge ${st.cls}">${esc(st.label)}</span></div>
 <div class="sub">الأصل ${esc(fmtMoney(d.amount,d.currency))} · المدفوع ${esc(fmtMoney(debtPaid(d),d.currency))} · <b>المتبقي ${esc(fmtMoney(debtRemaining(d),d.currency))}</b></div>
 ${debtMetaHTML(d)}
 ${correctionsHTML(d)}<button class="small" data-open-debt="${d.id}">الدفعات والتفاصيل</button></div>`;
}
function debtsHTML(){
 let list=db.debts.slice().sort((a,b)=>{
  const sa=debtStatus(a).key,sb=debtStatus(b).key;
  const rank={overdue:0,soon:1,open:2,paid:3};
  if(rank[sa]!==rank[sb])return rank[sa]-rank[sb];
  return (a.dueDate||'9999-12-31').localeCompare(b.dueDate||'9999-12-31');
 });
 if(debtFilter==='toChurch'||debtFilter==='byChurch')list=list.filter(d=>d.direction===debtFilter);
 else if(debtFilter==='alerts')list=list.filter(d=>['overdue','soon'].includes(debtStatus(d).key));
 else if(debtFilter==='paid')list=list.filter(d=>debtStatus(d).key==='paid');
 const openTo={},openBy={};
 db.debts.forEach(d=>{
  const rem=debtRemaining(d);if(rem<=0)return;
  const target=d.direction==='toChurch'?openTo:openBy;
  target[d.currency]=(target[d.currency]||0)+rem;
 });
 const sumText=obj=>Object.keys(CURRENCIES).filter(c=>obj[c]).map(c=>fmtMoney(obj[c],c)).join(' · ')||'لا شيء';
 return `<h2>الدائن والمدين</h2>
 <p class="note">كل دين يظهر فيه اسم الدائن أو المدين والسبب ومن قام بالعملية وتاريخ وتوقيت الاستدانة والوقت المتوقع للسداد وعملة الاستدانة. سجل متابعة للديون ودفعاتها واستحقاقها، منفصل عن حركات الصندوق؛ الدفعة هنا لا تغيّر صافي الصندوق حتى تُسجَّل حركة وارد أو مصروف.</p>
 ${canEditFinance()?`<button class="primary" id="addDebtBtn">+ تسجيل دين جديد</button>`:`<p class="note">اطلاع فقط، بلا تسجيل أو تعديل أو حذف.</p>`}
 ${debtAlertHTML()}
 <div class="stats">
  <div class="card stat"><b>${esc(sumText(openTo))}</b><span>المتبقي للكنيسة عند الناس</span></div>
  <div class="card stat"><b>${esc(sumText(openBy))}</b><span>المتبقي على الكنيسة</span></div>
 </div>
 <div class="periodRow">
  ${[['all','الكل'],['toChurch','للكنيسة عند الناس'],['byChurch','على الكنيسة'],['alerts','قرب الاستحقاق والمتأخر'],['paid','المسدّد']].map(x=>`<button class="small ${debtFilter===x[0]?'themeSel':''}" data-debt-filter="${x[0]}">${x[1]}</button>`).join('')}
 </div>
 ${list.map(debtCardHTML).join('')||'<p class="empty">لا ديون في هذا العرض.</p>'}`;
}
function debtFormHTML(id){
 const d=id?db.debts.find(x=>x.id===id):null;
 if(id&&!d)return `<h2>دين غير موجود</h2><p class="empty">هذا الدين لم يعد موجودًا.</p>`;
 return `${backBtn()}<h2>${d?'تصحيح دين':'تسجيل دين جديد'}</h2><div class="card">
 <label>الاتجاه<select id="debtDirection">
  <option value="toChurch" ${d&&d.direction==='toChurch'?'selected':''}>للكنيسة عند الناس (مدين للكنيسة)</option>
  <option value="byChurch" ${d&&d.direction==='byChurch'?'selected':''}>على الكنيسة (الكنيسة مدينة)</option></select></label>
 <label>اسم الدائن أو المدين (الشخص أو الجهة) *<input id="debtPerson" maxlength="80" value="${d?esc(d.person):''}" placeholder="إن كانت للكنيسة عند الناس فهو المدين، وإن كانت على الكنيسة فهو الدائن"></label>
 <label>سبب الدين / الاستدانة *<textarea id="debtReason" maxlength="300" rows="2" placeholder="لماذا نشأ هذا الدين؟">${d?esc(debtReason(d)):''}</textarea></label>
 <label>المبلغ الأصلي<input id="debtAmount" inputmode="decimal" value="${d?esc(d.amount):''}"></label>
 <label>عملة الاستدانة *<select id="debtCurrency">${Object.keys(CURRENCIES).map(c=>`<option value="${c}" ${d&&d.currency===c?'selected':''}>${CURRENCIES[c].label} (${CURRENCIES[c].symbol})</option>`).join('')}</select></label>
 <div class="filterGrid">
 <label>تاريخ الاستدانة *<input type="date" id="debtDate" value="${d?esc(d.date):todayStr()}"></label>
 <label>توقيت الاستدانة (الساعة) *<input type="time" id="debtTime" value="${d&&d.time?esc(d.time):''}"></label>
 </div>
 <label>الوقت المتوقع لسداد الدين (تاريخ السداد المتوقع) *<input type="date" id="debtDue" value="${d?esc(d.dueDate):''}"></label>
 <label>ملاحظة إضافية (اختياري)<textarea id="debtNote" maxlength="300" rows="2">${d?esc(d.note):''}</textarea></label>
 <p class="note">قام بالعملية: ${d&&d.createdByName?esc(d.createdByName)+' (مسجّل تلقائيًا عند إنشاء الدين)':'أنت، ويُسجَّل اسمك تلقائيًا عند الحفظ'}.</p>
 <p class="err" id="debtErr" role="alert"></p>
 <button class="primary" id="saveDebtBtn">${d?'حفظ التصحيح':'تسجيل الدين'}</button>
 ${d?'<button class="danger" id="delDebtBtn">شطب هذا الدين</button>':''}
 </div>`;
}
function debtDetailHTML(id){
 const d=db.debts.find(x=>x.id===id);
 if(!d)return `${backBtn()}<h2>دين غير موجود</h2><p class="empty">هذا الدين لم يعد موجودًا.</p>`;
 const st=debtStatus(d);
 const payments=(d.payments||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
 return `${backBtn()}<h2>${d.direction==='toChurch'?'للكنيسة عند':'على الكنيسة لـ'} ${esc(d.person)}</h2>
 <div class="card"><div class="row"><b>المتبقي ${esc(fmtMoney(debtRemaining(d),d.currency))}</b><span class="badge ${st.cls}">${esc(st.label)}</span></div>
 <div class="sub">الأصل ${esc(fmtMoney(d.amount,d.currency))} · المدفوع ${esc(fmtMoney(debtPaid(d),d.currency))}</div>
 ${debtMetaHTML(d)}${d.note&&d.note!==debtReason(d)?`<div class="sub">ملاحظة: ${esc(d.note)}</div>`:''}
 ${correctionsHTML(d)}${canEditFinance()&&!d.voidedAt?`<div class="row"><button class="small" id="editDebtBtn">تصحيح الدين</button><button class="danger small" id="delDebtBtn2">شطب الدين</button></div>`:''}
 </div>
 ${canEditFinance()&&debtRemaining(d)>0?`<div class="card"><h3>تسجيل دفعة</h3>
 <label>مبلغ الدفعة (${CURRENCIES[d.currency].symbol})<input id="payAmount" inputmode="decimal" placeholder="المتبقي ${esc(fmtNum(debtRemaining(d)))}"></label>
 <div class="filterGrid"><label>تاريخ الدفعة<input type="date" id="payDate" value="${todayStr()}"></label>
 <label>توقيت الدفعة (الساعة)<input type="time" id="payTime" value=""></label></div>
 <label>ملاحظة (اختياري)<input id="payNote" maxlength="200"></label>
 <p class="err" id="payErr" role="alert"></p>
 <button class="primary" id="addPayBtn">تسجيل الدفعة</button></div>`:''}
 <h3>الدفعات (${payments.length})</h3>
 ${payments.map(p=>`<div class="card" ${p.voidedAt?'style="opacity:.65"':''}><div class="row"><b ${p.voidedAt?'style="text-decoration:line-through"':''}>${esc(fmtMoney(p.amount,d.currency))}${p.voidedAt?' (مشطوبة)':''}</b><span class="sub">${esc(dateLabel(p.date))}${p.time?' الساعة '+esc(p.time):''}</span></div>
 ${p.note?`<div class="sub">${esc(p.note)}</div>`:''}
 <div class="sub">سجّل الدفعة: ${p.createdByName?esc(p.createdByName):'غير مسجّل في دفعة قديمة'} · عملة الدفعة: ${esc(CURRENCIES[d.currency].label)}</div>
 ${correctionsHTML(p)}${canEditFinance()&&!p.voidedAt&&!d.voidedAt?`<button class="danger small" data-del-pay="${p.id}">شطب الدفعة</button>`:''}</div>`).join('')||'<p class="empty">لا دفعات بعد.</p>'}`;
}

/* ---------- الحسابات (يديرها المستقبِل) ---------- */
function accountsHTML(){
 return `<h2>الحسابات</h2>
 <p class="note">أنت المستقبِل، تدخل أسماء الأشخاص عندك وتدير حساباتهم ورموزهم: أمين الصندوق يسجّل ويعدّل ويحذف، والراعي والراعي المساعد اطلاع فقط. شارك معهم الرابط الخاص فقط.</p>
 <div class="card"><div class="sub">الرابط الخاص بـ${esc(churchName())}: <span dir="ltr">${esc(currentChurchLink())}</span></div>
 <div class="sub">رمز الكنيسة أو الفعالية للحسابات: ${esc(churchCtx?churchCtx.churchCode:'')}</div>
 <div class="row"><button class="small" id="copyChurchLinkBtn">نسخ الرابط الخاص</button><button class="small" id="shareChurchLinkBtn">مشاركة الرابط الخاص</button></div></div>
 <button class="primary" id="addAccountBtn">+ إضافة حساب جديد</button>
 ${lastAccountInvite?`<div class="card inviteOnce"><b>رسالة دعوة ${esc(lastAccountInvite.name)} — تظهر مرة واحدة فقط</b>
 <p class="note">انسخها الآن وأرسلها إليه؛ رمز الحساب يُحفظ مجزَّأ ولا يظهر بعدها، وإن نسيه صاحب الحساب تعيد ضبطه من تعديل الحساب.</p>
 <div class="row"><button class="primary" id="copyAccountInviteBtn" style="width:auto">نسخ رسالة الدعوة الآن</button>
 <button class="small" id="dismissAccountInviteBtn">أرسلتها، إغلاق</button></div></div>`:''}
 <div class="card"><div class="row"><b>${esc(db.owner?db.owner.name:'')}</b><span class="badge gold">المستقبِل</span></div>
 <div class="sub">رقم التعريف: ${esc(db.owner?db.owner.code:'')} · الرمز من الأخ صموئيل سمعان، مغلق ولا يُغيَّر ولا يُستعاد من هنا</div></div>
 ${db.accounts.map(a=>`<div class="card"><div class="row"><b>${esc(a.name)}</b><span class="badge ${a.active?'green':'gray'}">${esc(ROLES[a.role])}${a.active?'':' — موقوف'}</span></div>
 <div class="sub">رقم التعريف: ${esc(a.code)} · الرمز مجزَّأ ولا يظهر؛ إعادة ضبطه من «تعديل» وتظهر رسالته مرة واحدة</div>
 <div class="sub">${a.joinedAt?'دخل فعليًا، آخر دخول: '+esc(dateLabel(String(a.lastLogin||a.joinedAt).slice(0,10))):'لم يدخل بعد'}</div>
 <div class="row"><button class="small" data-edit-acc="${a.id}">تعديل</button>
 <button class="small" data-toggle-acc="${a.id}">${a.active?'إيقاف':'تفعيل'}</button>
 <button class="danger small" data-del-acc="${a.id}">حذف</button></div></div>`).join('')||'<p class="empty">لا حسابات بعد. أضف أمين الصندوق والراعي والراعي المساعد من هنا.</p>'}`;
}
function accountFormHTML(id){
 const a=id?db.accounts.find(x=>x.id===id):null;
 if(id&&!a)return `<h2>حساب غير موجود</h2><p class="empty">هذا الحساب لم يعد موجودًا.</p>`;
 return `${backBtn()}<h2>${a?'تعديل حساب':'إضافة حساب جديد'}</h2><div class="card">
 <label>اسم الشخص<input id="accName" maxlength="60" value="${a?esc(a.name):''}"></label>
 <label>الصفة<select id="accRole">
  <option value="treasurer" ${a&&a.role==='treasurer'?'selected':''}>أمين الصندوق — يسجّل ويعدّل ويحذف</option>
  <option value="pastor" ${a&&a.role==='pastor'?'selected':''}>راعٍ — اطلاع فقط</option>
  <option value="assistant" ${a&&a.role==='assistant'?'selected':''}>راعٍ مساعد — اطلاع فقط</option></select></label>
 <label>رقم التعريف<input id="accCode" inputmode="numeric" maxlength="20" value="${a?esc(a.code):''}"></label>
 <label>${a?'رمز جديد (اتركه فارغًا لإبقاء الرمز الحالي)':'الرمز'}<input id="accPin" type="password" maxlength="30" autocomplete="new-password" value=""></label>
 <p class="note">الرمز يُجزَّأ فورًا ويظهر مرة واحدة فقط في رسالة الدعوة بعد الحفظ.</p>
 <button class="small" id="genAccBtn">توليد رقم تعريف ورمز</button>
 <p class="err" id="accErr" role="alert"></p>
 <button class="primary" id="saveAccBtn">${a?'حفظ التصحيح':'إضافة الحساب'}</button>
 </div>`;
}
function accountInviteText(a,pin){
 const NL=String.fromCharCode(10);
 return ['أهلًا '+a.name+'،',
 'أعطيك حسابًا في تطبيق «صندوق الكنيسة» لصندوق '+churchName()+' بصفة '+ROLES[a.role]+(a.role==='treasurer'?' (تسجّل وتعدّل وتحذف).':' (اطلاع فقط).'),'',
  'الرابط الخاص:',currentChurchLink(),'',
  'نوع الدخول: دخول الحسابات','رقم التعريف: '+a.code,'الرمز: '+pin,
  'رمز الكنيسة أو الفعالية: '+(churchCtx?churchCtx.churchCode:''),'',
  'فعّل الإشعارات الفورية من الشريط الظاهر أعلى التطبيق بعد الدخول، ليصلك كل وارد ومصروف ودين جديد حتى والتطبيق مطفي.',
  'الرمز خاص بك، لا تشاركه مع أحد.'].join(NL);
}
/* ---------- التقارير والتصدير والنسخ الاحتياطي ---------- */
function categoryBreakdown(list,type){
 const map={};
 list.filter(t=>t.type===type&&!t.voidedAt).forEach(t=>{
  const k=t.category+'|'+t.currency;
  map[k]=(map[k]||0)+t.amount;
 });
 return Object.keys(map).sort().map(k=>{
  const[category,currency]=k.split('|');
  return {category:category,currency:currency,total:map[k]};
 });
}
function reportsHTML(){
 const list=filteredTransactions();
 const totals=totalsByCurrency(list);
 const uni=unifiedNet(currentTotals());
 return `<h2>تقارير الصندوق</h2>
 <p class="note">${esc(churchName())}${treasurerName()?' · أمين الصندوق: '+esc(treasurerName()):''}</p>
 ${usdCardHTML()}
 ${filtersHTML(true)}
 <div id="filterResults">${reportsResultsHTML()}</div>`;
}
function reportsResultsHTML(){
 const list=filteredTransactions();
 const totals=totalsByCurrency(list);
 const uni=unifiedNet(currentTotals());
 return `<div class="card"><h3>ملخص ${esc(periodLabel())} (${list.length} حركة معروضة)</h3>
 <div class="tableWrap"><table class="report"><thead><tr><th>العملة</th><th>الوارد</th><th>المصروف</th><th>الصافي</th></tr></thead><tbody>
 ${Object.keys(CURRENCIES).map(c=>`<tr><td>${CURRENCIES[c].label}</td><td class="amountIn">${esc(fmtNum(totals[c].income))}</td><td class="amountOut">${esc(fmtNum(totals[c].expense))}</td><td class="${totals[c].net<0?'amountOut':'amountIn'}">${esc(fmtNum(totals[c].net))}</td></tr>`).join('')}
 </tbody></table></div>
 <div class="sub">الصافي الحالي الموحّد بالليرة (كل الفترات): ${uni.missing.length?'حدّد '+esc(uni.missing.join(' و'))+' من الإعدادات':esc(fmtMoney(uni.total,'SYP'))}</div></div>
 <div class="card"><h3>الوارد بحسب البند</h3>
 ${categoryBreakdown(list,'income').map(r=>`<div class="row"><span>${esc(r.category)}</span><b class="amountIn">${esc(fmtMoney(r.total,r.currency))}</b></div>`).join('')||'<p class="empty">لا وارد في هذا العرض.</p>'}
 <h3>المصروف بحسب البند</h3>
 ${categoryBreakdown(list,'expense').map(r=>`<div class="row"><span>${esc(r.category)}</span><b class="amountOut">${esc(fmtMoney(r.total,r.currency))}</b></div>`).join('')||'<p class="empty">لا مصروف في هذا العرض.</p>'}
 </div>
 ${auditLogHTML()}<div class="card"><h3>التصدير والنسخ الاحتياطي</h3>
 <button class="primary" id="exportPdfBtn">تصدير تقرير PDF</button>
 <button class="primary" id="exportCsvBtn">تصدير الحركات المعروضة CSV</button>
 ${canEditFinance()?`<button class="primary" id="backupBtn">تنزيل نسخة احتياطية JSON</button>
 <label>استعادة نسخة احتياطية (تستبدل الحركات والديون والحسابات والإعدادات، وتبقى هوية الكنيسة أو الفعالية والمستقبِل كما هي)
 <input type="file" id="restoreFile" accept=".json,application/json"></label>
 <p class="err" id="restoreErr" role="alert"></p>`:''}
 </div>`;
}
function downloadFile(name,content,type){
 name=String(name).replace(/[\\/:*?"<>|]/g,'-');
 const blob=new Blob([content],{type:type});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function exportCSV(){
 const list=filteredTransactions();
 const cell=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
 const rows=[['التاريخ','النوع','البند','المبلغ','العملة','الاسم','ملاحظة','سجّلها'].map(cell).join(',')];
 list.slice().reverse().forEach(t=>rows.push([t.date,t.type==='income'?'وارد':'مصروف',t.category,t.amount,CURRENCIES[t.currency].label,t.person,t.note,t.createdByName].map(cell).join(',')));
 downloadFile('صندوق-'+churchName()+'-الحركات.csv','\ufeff'+rows.join('\n'),'text/csv;charset=utf-8');
 toast('نُزّلت الحركات المعروضة ملف CSV.');
}
function backupJSON(){
 const data=JSON.parse(JSON.stringify(db));delete data.session;
 if(data.owner)delete data.owner.pin;
 (data.accounts||[]).forEach(a=>delete a.pin);
 const payload={app:'amin-alsunduq-churches',version:1,exportedAt:nowISO(),churchName:churchName(),data:data};
 downloadFile('نسخة-احتياطية-صندوق-'+churchName()+'-'+todayStr()+'.json',JSON.stringify(payload,null,2),'application/json');
 toast('نُزّلت النسخة الاحتياطية. احفظها في مكان آمن.');
}
function reportPdfHTML(){
 const list=filteredTransactions();
 const totals=totalsByCurrency(list);
 const current=currentTotals();
 const uni=unifiedNet(current);
 const debts=db.debts.slice().sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
 return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير صندوق ${esc(churchName())}</title>
 <style>body{font-family:system-ui,Tahoma,sans-serif;color:#16233a;margin:32px}h1,h2{text-align:center}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #999;padding:8px;text-align:right}th{background:#0b2440;color:#fff}.sub{text-align:center;color:#555}.in{color:#1e7a46;font-weight:700}.out{color:#b3261e;font-weight:700}@media print{body{margin:12px}}</style></head>
 <body><h1>صندوق الكنيسة</h1><p class="sub">${esc(churchName())}</p>
 <p class="sub">${treasurerName()?'أمين الصندوق: '+esc(treasurerName())+' · ':''}الفترة: ${esc(periodLabel())} · تاريخ التقرير: ${esc(dateLabel(todayStr()))}</p>
 <p class="sub">${versionStamp()}</p>
 <h2>ملخص الفترة</h2>
 <table><thead><tr><th>العملة</th><th>الوارد</th><th>المصروف</th><th>الصافي</th></tr></thead><tbody>
 ${Object.keys(CURRENCIES).map(c=>`<tr><td>${CURRENCIES[c].label}</td><td class="in">${esc(fmtNum(totals[c].income))}</td><td class="out">${esc(fmtNum(totals[c].expense))}</td><td>${esc(fmtNum(totals[c].net))}</td></tr>`).join('')}
 </tbody></table>
 <h2>رصيد الصندوق الحالي (كل الفترات)</h2>
 <table><thead><tr><th>العملة</th><th>الوارد</th><th>المصروف</th><th>الصافي الحالي</th></tr></thead><tbody>
 ${Object.keys(CURRENCIES).map(c=>`<tr><td>${CURRENCIES[c].label}</td><td class="in">${esc(fmtNum(current[c].income))}</td><td class="out">${esc(fmtNum(current[c].expense))}</td><td>${esc(fmtNum(current[c].net))}</td></tr>`).join('')}
 </tbody></table>
 <p class="sub">الصافي الموحّد بالليرة بسعر الدولار ${esc(rateSourceLabel())} (شراء ${effectiveRates().buy?esc(fmtNum(effectiveRates().buy)):'—'} · مبيع ${effectiveRates().sell?esc(fmtNum(effectiveRates().sell)):'—'}): ${uni.missing.length?'غير مكتمل، ينقص '+esc(uni.missing.join(' و')):esc(fmtMoney(uni.total,'SYP'))}</p>
 <h2>الوارد بحسب البند</h2>
 <table><thead><tr><th>البند</th><th>المجموع</th></tr></thead><tbody>
 ${categoryBreakdown(list,'income').map(r=>`<tr><td>${esc(r.category)}</td><td class="in">${esc(fmtMoney(r.total,r.currency))}</td></tr>`).join('')||'<tr><td colspan="2">لا وارد</td></tr>'}
 </tbody></table>
 <h2>المصروف بحسب البند</h2>
 <table><thead><tr><th>البند</th><th>المجموع</th></tr></thead><tbody>
 ${categoryBreakdown(list,'expense').map(r=>`<tr><td>${esc(r.category)}</td><td class="out">${esc(fmtMoney(r.total,r.currency))}</td></tr>`).join('')||'<tr><td colspan="2">لا مصروف</td></tr>'}
 </tbody></table>
 <h2>الحركات (${list.length})</h2>
 <table><thead><tr><th>التاريخ</th><th>النوع</th><th>البند</th><th>المبلغ</th><th>الاسم / ملاحظة</th></tr></thead><tbody>
 ${list.slice().reverse().map(t=>`<tr><td>${esc(dateLabel(t.date))}</td><td>${t.type==='income'?'وارد':'مصروف'}</td><td>${esc(t.category)}</td><td class="${t.type==='income'?'in':'out'}">${esc(fmtMoney(t.amount,t.currency))}</td><td>${esc([t.person,t.note].filter(Boolean).join(' · '))}</td></tr>`).join('')||'<tr><td colspan="5">لا حركات</td></tr>'}
 </tbody></table>
 <h2>الدائن والمدين</h2>
 <table><thead><tr><th>الدائن / المدين</th><th>السبب</th><th>قام بالعملية</th><th>تاريخ وتوقيت الاستدانة</th><th>العملة</th><th>الأصل</th><th>المدفوع</th><th>المتبقي</th><th>السداد المتوقع</th><th>الحالة</th></tr></thead><tbody>
 ${debts.map(d=>`<tr><td>${esc(debtPartyLabel(d))}</td><td>${esc(debtReason(d)||'غير مسجّل')}</td><td>${esc(d.createdByName||'غير مسجّل')}</td><td>${esc(debtWhen(d))}</td><td>${esc(CURRENCIES[d.currency].label)}</td><td>${esc(fmtMoney(d.amount,d.currency))}</td><td>${esc(fmtMoney(debtPaid(d),d.currency))}</td><td>${esc(fmtMoney(debtRemaining(d),d.currency))}</td><td>${d.dueDate?esc(dateLabel(d.dueDate)):'غير محدد'}</td><td>${esc(debtStatus(d).label)}</td></tr>`).join('')||'<tr><td colspan="10">لا ديون</td></tr>'}
 </tbody></table>
 <p class="sub">طلب التطبيق يتم من الأخ صموئيل سمعان — ${FOUNDER_PHONE}</p></body></html>`;
}
function exportPDF(){
 const w=window.open('','_blank');
 if(!w){toast('حجب المتصفح نافذة التصدير. اسمح بالنوافذ المنبثقة لهذا الموقع وحاول مجددًا.','err');return}
 w.document.open();w.document.write(reportPdfHTML());w.document.close();
 w.focus();setTimeout(()=>{try{w.print()}catch(e){}},400);
 toast('فُتح التقرير؛ اختر «حفظ كـ PDF» من الطباعة.');
}
/* ---------- الإعدادات ---------- */
function settingsHTML(){
 const m=me();
 const standalone=window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches;
 return `<h2>الإعدادات</h2>
 <div class="card"><b>${esc(m.name)}</b><div class="sub">الصفة: ${esc(roleLabel(m.role))} · رقم التعريف: ${esc(m.code)}</div></div>
 ${pushSettingsHTML()}
 <div class="card"><h3>الكنيسة أو الفعالية وأمين الصندوق</h3>
 <div class="sub">اسم الكنيسة أو الفعالية (يحدده الأخ صموئيل سمعان ولا يُغيَّر من هنا)</div>
 <div class="readonlyBox">${esc(churchName())}</div>
 ${isOwner()?`<label>اسم أمين الصندوق (يظهر في الترويسة والتقارير)<input id="treasurerNameInput" maxlength="60" value="${esc(db.settings.treasurerName||treasurerName())}"></label>
 <button class="primary" id="saveTreasurerNameBtn">حفظ اسم أمين الصندوق</button>`
 :`<div class="sub">أمين الصندوق: ${esc(treasurerName()||'غير محدد بعد')} (يعدّله المستقبِل من إعداداته)</div>`}
 <div class="sub">الرابط الخاص: <span dir="ltr">${esc(currentChurchLink())}</span></div>
 <div class="row"><button class="small" id="copyChurchLinkBtn">نسخ الرابط الخاص</button><button class="small" id="shareChurchLinkBtn">مشاركة الرابط الخاص</button></div>
 </div>
 <div class="card"><h3>سعر الدولار (ليرة لكل دولار)</h3>
 <div class="sub">المستعمل الآن: شراء ${effectiveRates().buy?esc(fmtNum(effectiveRates().buy)):'غير محدد'} · مبيع ${effectiveRates().sell?esc(fmtNum(effectiveRates().sell)):'غير محدد'} ل.س — ${esc(rateSourceLabel())}</div>
 ${autoUsdError?`<p class="err">${esc(autoUsdError)}</p>`:''}
 <div class="row"><button class="small" id="refreshUsdBtn">تحديث سعر الدولار الآن من الليرة اليوم</button></div>
 ${canEditFinance()?`<div class="filterGrid">
 <label>مصدر سعر الدولار<select id="usdRateModeInput"><option value="auto" ${db.settings.usdRateMode!=='manual'?'selected':''}>تلقائي من موقع الليرة اليوم</option><option value="manual" ${db.settings.usdRateMode==='manual'?'selected':''}>يدوي</option></select></label>
 <label>سعر الشراء<input id="usdBuyInput" inputmode="decimal" value="${db.settings.usdBuy?esc(db.settings.usdBuy):''}" placeholder="مثال: 11000"></label>
 <label>سعر المبيع<input id="usdSellInput" inputmode="decimal" value="${db.settings.usdSell?esc(db.settings.usdSell):''}" placeholder="مثال: 11100"></label>
 <label>سعر اليورو (ليرة لكل يورو)<input id="eurRateInput" inputmode="decimal" value="${db.settings.eurRate?esc(db.settings.eurRate):''}" placeholder="اختياري"></label>
 </div>
 <p class="note">التلقائي يأتي من موقع الليرة اليوم (sp-today.com، سوريا - عام) ويتحدث عند فتح التطبيق وكل نصف ساعة، والقيمة بالليرة القديمة. اليدوي يبقى محفوظًا ويُستعمل عند اختيار «يدوي» أو تعذّر جلب السعر التلقائي. الصافي الموحّد: الدولار الموجود عندك يُقيَّم بسعر الشراء، والعجز بالدولار بسعر المبيع.</p>
 <p class="err" id="rateErr" role="alert"></p>
 <button class="primary" id="saveRatesBtn">حفظ الأسعار</button>`
 :`<div class="sub">يدويًا شراء: ${db.settings.usdBuy?esc(fmtNum(db.settings.usdBuy)):'غير محدد'} · مبيع: ${db.settings.usdSell?esc(fmtNum(db.settings.usdSell)):'غير محدد'}${db.settings.eurRate?' · يورو: '+esc(fmtNum(db.settings.eurRate)):''} ل.س (يعدّلها المستقبِل أو أمين الصندوق)</div>`}
 </div>
 ${themeHTML()}
 <div class="card"><h3>تغيير الرمز الشخصي</h3>
 ${isOwner()?`<p class="note">رمز المستقبِل حدّده الأخ صموئيل سمعان عند التسليم، وهو مغلق عليه وعليك في التطبيق: لا يُغيَّر ولا يُستعاد ولا يُعاد ضبطه من هنا ولا عند المؤسس، فاحفظه جيدًا.</p>`
 :`<label>الرمز الحالي<input id="curPin" type="password" maxlength="30" autocomplete="current-password"></label>
 <label>الرمز الجديد<input id="newPin" type="password" maxlength="30" autocomplete="new-password"></label>
 <p class="err" id="pinErr" role="alert"></p>
 <button class="primary" id="changePinBtn">تغيير الرمز</button>`}
 </div>
 ${standalone?'<p class="note">التطبيق مثبّت على هذا الجهاز.</p>':`<button class="primary" id="installBtn">تثبيت التطبيق على الشاشة الرئيسية</button><p class="note" id="installNote"></p>`}
 <p class="note">جلستك تبقى مسجلة على هذا الجهاز بعد التحديث وإعادة فتح التطبيق، ولا تنتهي إلا بهذا الزر.</p>
 <button class="danger" id="logoutBtn">تسجيل خروج</button>`;
}

/* ---------- ربط الشاشات ---------- */
function bind(cur){
 const backEl=document.getElementById('backBtn');
 if(backEl)backEl.onclick=()=>back();
 bindFilters();

 document.querySelectorAll('[data-refresh-usd]').forEach(el=>el.onclick=()=>guard('refreshUsdCard',el,async()=>{
  const ok=await refreshAutoUsd(true);
  toast(ok?'تم تحديث السعر الآن من «الليرة اليوم» ✓ شراء '+fmtNum(autoUsdRate.buy/100)+' · مبيع '+fmtNum(autoUsdRate.sell/100)+' ل.س جديدة':'تعذّر جلب سعر الدولار من موقع الليرة اليوم الآن؛ بقي السعر السابق أو اليدوي.',ok?'ok':'err');
  render(true);
 }));
 document.querySelectorAll('[data-usd-manual]').forEach(el=>el.onclick=()=>goTab('settings'));
 const convIn=document.getElementById('usdConvInput'),convOut=document.getElementById('usdConvOut'),convOutOld=document.getElementById('usdConvOutOld');
 if(convIn&&convOut)convIn.oninput=()=>{const v=parseAmount(convIn.value||'0');const r=effectiveRates();convOut.value=(v>0&&r.buy>0)?fmtNum(v*r.buy/100):'';if(convOutOld)convOutOld.value=(v>0&&r.buy>0)?fmtNum(v*r.buy):''};
 const addIncome=document.getElementById('addIncomeBtn');
 if(addIncome)addIncome.onclick=()=>nav('txForm',{type:'income'});
 const addExpense=document.getElementById('addExpenseBtn');
 if(addExpense)addExpense.onclick=()=>nav('txForm',{type:'expense'});
 document.querySelectorAll('[data-edit-tx]').forEach(el=>el.onclick=()=>nav('txForm',{id:el.dataset.editTx}));
 document.querySelectorAll('[data-del-tx]').forEach(el=>el.onclick=()=>guard('delTx'+el.dataset.delTx,el,async()=>{
  if(!canEditFinance()){toast('اطلاع فقط، لا حذف.','err');return}
  const t=db.transactions.find(x=>x.id===el.dataset.delTx);
  if(!t){render(true);return}
  const reason=askReason('شطب حركة '+(t.type==='income'?'الوارد':'المصروف')+' «'+t.category+'» بمبلغ '+fmtMoney(t.amount,t.currency)+'؟ ستبقى ظاهرة مشطوبة ولا تُحتسب.');if(!reason)return;
  await syncFromRemote();
  const tt=db.transactions.find(x=>x.id===t.id);if(!tt||tt.voidedAt){render(true);return}
  tt.voidedAt=nowISO();tt.voidReason=reason;tt.voidedBy=actorName();tt._u=tt.voidedAt;
  addAudit('void','transaction',tt.id,'شطب حركة '+(tt.type==='income'?'وارد':'مصروف')+' '+tt.category+' '+fmtMoney(tt.amount,tt.currency),reason);
  await saveAndReport(el,'شُطبت الحركة وبقيت ظاهرة مشطوبة ولا تُحتسب.');render(true);
 }));
 document.querySelectorAll('[data-open-debt]').forEach(el=>el.onclick=()=>nav('debtDetail',{id:el.dataset.openDebt}));
 // نموذج حركة
 const txType=document.getElementById('txType');
 if(txType){const onTxType=()=>{
  if(txType.dataset.lastValue===txType.value)return;
  txType.dataset.lastValue=txType.value;
  const cats=txType.value==='income'?INCOME_CATS:EXPENSE_CATS;
  const sel=document.getElementById('txCategory');
  if(sel){const prev=sel.value;sel.innerHTML=cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');sel.value=cats.includes(prev)?prev:cats[0]}
 };txType.dataset.lastValue=txType.value;txType.onchange=onTxType;txType.oninput=onTxType}
 const saveTx=document.getElementById('saveTxBtn');
 if(saveTx)saveTx.onclick=()=>guard('saveTx',saveTx,async()=>{
  if(!canEditFinance()){toast('اطلاع فقط، لا تسجيل.','err');return}
  const err=document.getElementById('txErr');
  const type=document.getElementById('txType').value;
  const category=document.getElementById('txCategory').value;
  const amount=parseAmount(document.getElementById('txAmount').value);
  const currency=document.getElementById('txCurrency').value;
  const date=document.getElementById('txDate').value;
  const person=document.getElementById('txPerson').value.trim();
  const note=document.getElementById('txNote').value.trim();
  if(!(amount>0)){err.textContent='اكتب مبلغًا صحيحًا أكبر من صفر.';return}
  if(!validDate(date)){err.textContent='اختر تاريخًا صحيحًا.';return}
  const existingTx=cur.id?db.transactions.find(x=>x.id===cur.id):null;
  if(!(type==='income'?INCOME_CATS:EXPENSE_CATS).includes(category)&&!(existingTx&&existingTx.category===category)){err.textContent='اختر بندًا صحيحًا.';return}
  await syncFromRemote();
  const now=nowISO();
  if(cur.id){
   const t=db.transactions.find(x=>x.id===cur.id);
   if(!t){toast('هذه الحركة لم تعد موجودة.','warn');stack=[{screen:'transactions'}];render();return}
   const changes=diffText(t,{type:type==='income'?'وارد':'مصروف',category:category,amount:fmtMoney(amount,currency),date:date,person:person,note:note},{type:'النوع',category:'البند',amount:'المبلغ',date:'التاريخ',person:'الاسم',note:'الملاحظة'});
   // مقارنة النوع والمبلغ بصيغتهما المعروضة
   const realChanges=changes.filter(c=>!c.startsWith('النوع')||t.type!==type);
   if(realChanges.length){const reason=askReason('تصحيح حركة: '+realChanges.join('؛ '));if(!reason)return;
    t.corrections=t.corrections||[];t.corrections.push({at:now,by:actorName(),changes:realChanges,reason:reason});
    addAudit('correct','transaction',t.id,'تصحيح حركة '+t.category+': '+realChanges.join('؛ '),reason);}
   Object.assign(t,{type:type,category:category,amount:amount,currency:currency,date:date,person:person,note:note,_u:now});
  }
  let pushReq=null;
  if(!cur.id){
   const txId=uid();
   db.transactions.push({id:txId,type:type,category:category,amount:amount,currency:currency,date:date,
    person:person,note:note,createdByName:me()?me().name:'',createdByCode:me()?me().code:'',createdAt:now,_u:now});
   // حركة جديدة: طلب إشعار فوري متزامن لبقية الأطراف يُحفظ معها ويُرسل عبر الوسيط
   pushReq=queuePushRequest('transaction',txId,((type==='income'?'وارد':'مصروف')+' '+category+' '+fmtMoney(amount,currency)+(person?' · '+person:'')).slice(0,300),me()?me().code:'','لبقية الأطراف');
  }
  const savedOk=await saveAndReport(saveTx,cur.id?'تم حفظ تعديل الحركة.':'تم تسجيل الحركة.');
  stack=[{screen:'transactions'}];render();
  if(pushReq){
   if(savedOk)await deliverPushRequest(pushReq,'لبقية الأطراف');
   else{recordPushResult(false,'حُفظت الحركة على الجهاز، لكن تعذّر إشعار بقية الأطراف فوريًا الآن لأن المزامنة لم تكتمل؛ الطلب منتظر وسيُرسل عند عودة الاتصال.');toast(lastPushResult.text,'warn');render(true)}
  }
 });
 const delTx=document.getElementById('delTxBtn');
 if(delTx)delTx.onclick=()=>guard('delTxForm',delTx,async()=>{
  if(!canEditFinance()||!cur.id)return;
  const reason=askReason('شطب هذه الحركة؟ ستبقى ظاهرة مشطوبة ولا تُحتسب.');if(!reason)return;
  await syncFromRemote();
  const tt=db.transactions.find(x=>x.id===cur.id);if(tt&&!tt.voidedAt){tt.voidedAt=nowISO();tt.voidReason=reason;tt.voidedBy=actorName();tt._u=tt.voidedAt;addAudit('void','transaction',tt.id,'شطب حركة '+tt.category+' '+fmtMoney(tt.amount,tt.currency),reason)}
  await saveAndReport(delTx,'شُطبت الحركة وبقيت ظاهرة مشطوبة.');
  stack=[{screen:'transactions'}];render();
 });
 // الديون
 const addDebt=document.getElementById('addDebtBtn');
 if(addDebt)addDebt.onclick=()=>nav('debtForm',{});
 document.querySelectorAll('[data-debt-filter]').forEach(b=>b.onclick=()=>{debtFilter=b.dataset.debtFilter;render(true)});
 const saveDebt=document.getElementById('saveDebtBtn');
 if(saveDebt)saveDebt.onclick=()=>guard('saveDebt',saveDebt,async()=>{
  if(!canEditFinance()){toast('اطلاع فقط، لا تسجيل.','err');return}
  const err=document.getElementById('debtErr');
  const direction=document.getElementById('debtDirection').value;
  const person=document.getElementById('debtPerson').value.trim();
  const reasonText=document.getElementById('debtReason').value.trim();
  const amount=parseAmount(document.getElementById('debtAmount').value);
  const currency=document.getElementById('debtCurrency').value;
  const date=document.getElementById('debtDate').value;
  const time=document.getElementById('debtTime').value;
  const dueDate=document.getElementById('debtDue').value;
  const note=document.getElementById('debtNote').value.trim();
  if(!person){err.textContent='اكتب اسم الدائن أو المدين.';return}
  if(!reasonText){err.textContent='اكتب سبب الدين، فهو إلزامي لمنع التلاعب.';return}
  if(!(amount>0)){err.textContent='اكتب مبلغًا صحيحًا أكبر من صفر.';return}
  if(!validDate(date)){err.textContent='اختر تاريخ الاستدانة.';return}
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){err.textContent='حدّد توقيت الاستدانة بالساعة، فالتوقيت مهم.';return}
  if(!validDate(dueDate)){err.textContent='حدّد الوقت المتوقع لسداد الدين.';return}
  if(dueDate<date){err.textContent='الوقت المتوقع للسداد لا يكون قبل تاريخ الاستدانة.';return}
  await syncFromRemote();
  const now=nowISO();
  let debtId=cur.id;
  if(cur.id){
   const d=db.debts.find(x=>x.id===cur.id);
   if(!d){toast('هذا الدين لم يعد موجودًا.','warn');stack=[{screen:'debts'}];render();return}
   if(amount<debtPaid(d)){err.textContent='المبلغ الأصلي أقل من مجموع الدفعات المسجلة ('+fmtMoney(debtPaid(d),d.currency)+'). صحّح المبلغ أو احذف دفعة أولًا.';render(true);const e2=document.getElementById('debtErr');if(e2)e2.textContent=err.textContent;return}
   if(currency!==d.currency&&(d.payments||[]).length){const msg='لا تتغير عملة دين له دفعات مسجلة، حتى لا تُقرأ الدفعات بعملة غير عملتها. احذف الدفعات أولًا أو سجّل دينًا جديدًا بالعملة الصحيحة.';render(true);const e2=document.getElementById('debtErr');if(e2)e2.textContent=msg;toast(msg,'err');return}
   const changes=diffText({direction:d.direction==='toChurch'?'للكنيسة عند الناس':'على الكنيسة',person:d.person,reason:debtReason(d),amount:fmtMoney(d.amount,d.currency),currency:CURRENCIES[d.currency].label,date:d.date,time:d.time||'',dueDate:d.dueDate,note:d.note},{direction:direction==='toChurch'?'للكنيسة عند الناس':'على الكنيسة',person:person,reason:reasonText,amount:fmtMoney(amount,currency),currency:CURRENCIES[currency].label,date:date,time:time,dueDate:dueDate,note:note},{direction:'الاتجاه',person:'الدائن/المدين',reason:'السبب',amount:'المبلغ',currency:'عملة الاستدانة',date:'تاريخ الاستدانة',time:'توقيت الاستدانة',dueDate:'السداد المتوقع',note:'الملاحظة'});
   if(changes.length){const reason=askReason('تصحيح دين: '+changes.join('؛ '));if(!reason)return;
    d.corrections=d.corrections||[];d.corrections.push({at:now,by:actorName(),changes:changes,reason:reason});
    addAudit('correct','debt',d.id,'تصحيح دين '+d.person+': '+changes.join('؛ '),reason);}
   Object.assign(d,{direction:direction,person:person,reason:reasonText,amount:amount,currency:currency,date:date,time:time,dueDate:dueDate,note:note,_u:now});if(!d.createdByName){d.createdByName=me()?me().name:'';d.createdByCode=me()?me().code:''}
  }
  let pushReq=null;
  if(!cur.id){
   debtId=uid();
   db.debts.push({id:debtId,direction:direction,person:person,reason:reasonText,amount:amount,currency:currency,date:date,time:time,
    dueDate:dueDate,note:note,payments:[],deletedPayments:[],
    createdByName:me()?me().name:'',createdByCode:me()?me().code:'',createdAt:now,_u:now});
   // دين جديد: طلب إشعار فوري متزامن لبقية الأطراف يُحفظ معه ويُرسل عبر الوسيط
   pushReq=queuePushRequest('debt',debtId,((direction==='toChurch'?'للكنيسة عند':'على الكنيسة لـ')+' '+person+' '+fmtMoney(amount,currency)).slice(0,300),me()?me().code:'','لبقية الأطراف');
  }
  const savedOk=await saveAndReport(saveDebt,cur.id?'تم حفظ تصحيح الدين.':'تم تسجيل الدين.');
  stack=[{screen:'debts'},{screen:'debtDetail',id:debtId}];render();
  if(pushReq){
   if(savedOk)await deliverPushRequest(pushReq,'لبقية الأطراف');
   else{recordPushResult(false,'حُفظ الدين على الجهاز، لكن تعذّر إشعار بقية الأطراف فوريًا الآن لأن المزامنة لم تكتمل؛ الطلب منتظر وسيُرسل عند عودة الاتصال.');toast(lastPushResult.text,'warn');render(true)}
  }
 });
 async function deleteDebt(id,btn){
  if(!canEditFinance()){toast('اطلاع فقط، لا حذف.','err');return}
  const d=db.debts.find(x=>x.id===id);
  if(!d){render(true);return}
  const reason=askReason('شطب دين «'+d.person+'»؟ سيبقى ظاهرًا مشطوبًا ولا يُحتسب.');if(!reason)return;
  await syncFromRemote();
  const dd=db.debts.find(x=>x.id===id);if(dd&&!dd.voidedAt){dd.voidedAt=nowISO();dd.voidReason=reason;dd.voidedBy=actorName();dd._u=dd.voidedAt;addAudit('void','debt',dd.id,'شطب دين '+dd.person+' '+fmtMoney(dd.amount,dd.currency),reason)}
  await saveAndReport(btn,'شُطب الدين وبقي ظاهرًا مشطوبًا.');
  stack=[{screen:'debts'}];render();
 }
 const delDebt=document.getElementById('delDebtBtn');
 if(delDebt)delDebt.onclick=()=>guard('delDebt',delDebt,()=>deleteDebt(cur.id,delDebt));
 const delDebt2=document.getElementById('delDebtBtn2');
 if(delDebt2)delDebt2.onclick=()=>guard('delDebt2',delDebt2,()=>deleteDebt(cur.id,delDebt2));
 const editDebt=document.getElementById('editDebtBtn');
 if(editDebt)editDebt.onclick=()=>nav('debtForm',{id:cur.id});
 const addPay=document.getElementById('addPayBtn');
 if(addPay)addPay.onclick=()=>guard('addPay',addPay,async()=>{
  if(!canEditFinance()){toast('اطلاع فقط، لا تسجيل.','err');return}
  const err=document.getElementById('payErr');
  const amount=parseAmount(document.getElementById('payAmount').value);
  const date=document.getElementById('payDate').value;
  const time=document.getElementById('payTime')?document.getElementById('payTime').value:'';
  const note=document.getElementById('payNote').value.trim();
  if(!(amount>0)){err.textContent='اكتب مبلغ دفعة صحيحًا أكبر من صفر.';return}
  if(!validDate(date)){err.textContent='اختر تاريخ الدفعة.';return}
  await syncFromRemote();
  const d=db.debts.find(x=>x.id===cur.id);
  if(!d){toast('هذا الدين لم يعد موجودًا.','warn');stack=[{screen:'debts'}];render();return}
  if(amount>debtRemaining(d)+0.001){
   const msg='الدفعة أكبر من المتبقي ('+fmtMoney(debtRemaining(d),d.currency)+'). صحّح المبلغ.';
   render(true);const e2=document.getElementById('payErr');if(e2)e2.textContent=msg;toast(msg,'err');return;
  }
  const now=nowISO();
  d.payments.push({id:uid(),amount:amount,date:date,time:/^([01]\d|2[0-3]):[0-5]\d$/.test(time)?time:'',note:note,createdByName:me()?me().name:'',createdByCode:me()?me().code:'',createdAt:now,_u:now});
  d._u=now;
  await saveAndReport(addPay,debtRemaining(d)<=0?'تم تسجيل الدفعة، وسُدّد الدين كاملًا ✓':'تم تسجيل الدفعة.');
  render(true);
 });
 document.querySelectorAll('[data-del-pay]').forEach(el=>el.onclick=()=>guard('delPay'+el.dataset.delPay,el,async()=>{
  if(!canEditFinance()){toast('اطلاع فقط، لا حذف.','err');return}
  const reason=askReason('شطب هذه الدفعة؟ ستبقى ظاهرة مشطوبة ولا تُحتسب.');if(!reason)return;
  await syncFromRemote();
  const d=db.debts.find(x=>x.id===cur.id);
  if(!d){stack=[{screen:'debts'}];render();return}
  const pay=(d.payments||[]).find(p=>p.id===el.dataset.delPay);
  if(pay&&!pay.voidedAt){pay.voidedAt=nowISO();pay.voidReason=reason;pay.voidedBy=actorName();pay._u=pay.voidedAt;addAudit('void','payment',pay.id,'شطب دفعة '+fmtMoney(pay.amount,d.currency)+' من دين '+d.person,reason)}
  d._u=nowISO();
  await saveAndReport(el,'شُطبت الدفعة وبقيت ظاهرة مشطوبة.');render(true);
 }));
 // الحسابات
 const addAcc=document.getElementById('addAccountBtn');
 if(addAcc)addAcc.onclick=()=>nav('accountForm',{});
 document.querySelectorAll('[data-edit-acc]').forEach(el=>el.onclick=()=>nav('accountForm',{id:el.dataset.editAcc}));
 const copyAccInvite=document.getElementById('copyAccountInviteBtn');
 if(copyAccInvite)copyAccInvite.onclick=()=>{if(lastAccountInvite)copyText(lastAccountInvite.text,'نُسخت رسالة دعوة '+lastAccountInvite.name+'، الصقها وأرسلها إليه الآن؛ لن تظهر مجددًا.')};
 const dismissAccInvite=document.getElementById('dismissAccountInviteBtn');
 if(dismissAccInvite)dismissAccInvite.onclick=()=>{lastAccountInvite=null;render(true)};
 document.querySelectorAll('[data-toggle-acc]').forEach(el=>el.onclick=()=>guard('toggleAcc'+el.dataset.toggleAcc,el,async()=>{
  if(!canManageAccounts())return;
  await syncFromRemote();
  const a=db.accounts.find(x=>x.id===el.dataset.toggleAcc);if(!a){render(true);return}
  a.active=!a.active;a._u=nowISO();
  await saveAndReport(el,a.active?'فُعّل حساب '+a.name+'.':'أُوقف حساب '+a.name+'، لن يقدر الدخول.');
  render(true);
 }));
 document.querySelectorAll('[data-del-acc]').forEach(el=>el.onclick=()=>guard('delAcc'+el.dataset.delAcc,el,async()=>{
  if(!canManageAccounts())return;
  const a=db.accounts.find(x=>x.id===el.dataset.delAcc);
  if(!a){render(true);return}
  if(!confirm('حذف حساب '+a.name+' ('+ROLES[a.role]+') نهائيًا؟'))return;
  await syncFromRemote();
  db.accounts=db.accounts.filter(x=>x.id!==a.id);
  db.deletedAccounts.push({id:a.id,at:nowISO()});
  await saveAndReport(el,'تم حذف الحساب.');render(true);
 }));
 const genAcc=document.getElementById('genAccBtn');
 if(genAcc)genAcc.onclick=()=>{
  let code='';do{code=String(Math.floor(1000+Math.random()*9000))}while(db.accounts.some(a=>a.code===code)||(db.owner&&db.owner.code===code));
  document.getElementById('accCode').value=code;
  document.getElementById('accPin').value=String(Math.floor(1000+Math.random()*9000));
  toast('وُلّد رقم تعريف ورمز، احفظهما لترسلهما لصاحب الحساب.');
 };
 const saveAcc=document.getElementById('saveAccBtn');
 if(saveAcc)saveAcc.onclick=()=>guard('saveAcc',saveAcc,async()=>{
  if(!canManageAccounts()){toast('إدارة الحسابات للمستقبِل فقط.','err');return}
  const err=document.getElementById('accErr');
  const name=document.getElementById('accName').value.trim();
  const role=document.getElementById('accRole').value;
  const code=document.getElementById('accCode').value.trim();
  const pin=document.getElementById('accPin').value.trim();
  if(!name||!code||(!cur.id&&!pin)){err.textContent=cur.id?'املأ الاسم ورقم التعريف، واترك الرمز فارغًا لإبقائه.':'املأ الاسم ورقم التعريف والرمز.';return}
  if(!ROLES[role]){err.textContent='اختر صفة صحيحة.';return}
  if(pin&&pin.length<4){err.textContent='الرمز قصير، اختر 4 خانات على الأقل.';return}
  await syncFromRemote();
  if(db.owner&&String(db.owner.code)===code){render(true);const e2=document.getElementById('accErr');if(e2)e2.textContent='رقم التعريف هذا للمستقبِل، اختر رقمًا آخر.';return}
  if(db.accounts.some(a=>a.id!==cur.id&&String(a.code)===code)){render(true);const e2=document.getElementById('accErr');if(e2)e2.textContent='رقم التعريف مستعمل لحساب آخر.';return}
  const now=nowISO();
  let savedAccount=null;
  if(cur.id){
   const a=db.accounts.find(x=>x.id===cur.id);
   if(!a){toast('هذا الحساب لم يعد موجودًا.','warn');stack=[{screen:'accounts'}];render();return}
   const oldName=a.name;
   Object.assign(a,{name:name,role:role,code:code,_u:now});
   if(pin)await setPinHash(a,pin); // إعادة ضبط من المستقبِل، تُجزَّأ فورًا وتظهر مرة واحدة
   if(role==='treasurer'&&db.settings.treasurerName===oldName){db.settings.treasurerName=name;db.settings._u=now}
   savedAccount=a;
  }else{
   savedAccount={id:uid(),name:name,role:role,code:code,active:true,joinedAt:null,lastLogin:null,_u:now};
   await setPinHash(savedAccount,pin);
   db.accounts.push(savedAccount);
  }
  // أول أمين صندوق يُدخله المستقبِل يصير اسمه اسم أمين الصندوق الظاهر، ما لم يكن حدّده من الإعدادات
  if(role==='treasurer'&&!db.settings.treasurerName){db.settings.treasurerName=name;db.settings._u=now}
  if(pin)lastAccountInvite={name:name,text:accountInviteText(savedAccount,pin)};
  await saveAndReport(saveAcc,cur.id?(pin?'تم حفظ تعديل الحساب وإعادة ضبط رمزه. انسخ رسالة الدعوة الآن، فهي تظهر مرة واحدة فقط.':'تم حفظ تعديل الحساب.')
   :'تمت إضافة حساب '+name+' بصفة '+ROLES[role]+'. انسخ رسالة دعوته الآن، فهي تظهر مرة واحدة فقط.');
  stack=[{screen:'accounts'}];render();
 });
 // التقارير والتصدير
 const pdf=document.getElementById('exportPdfBtn');
 if(pdf)pdf.onclick=()=>exportPDF();
 const csv=document.getElementById('exportCsvBtn');
 if(csv)csv.onclick=()=>exportCSV();
 const backup=document.getElementById('backupBtn');
 if(backup)backup.onclick=()=>backupJSON();
 const restore=document.getElementById('restoreFile');
 if(restore)restore.onchange=()=>{
  const file=restore.files&&restore.files[0];
  if(!file)return;
  if(!canEditFinance()){toast('الاستعادة للمستقبِل أو أمين الصندوق فقط.','err');return}
  const reader=new FileReader();
  reader.onload=async()=>{
   const err=document.getElementById('restoreErr');
   try{
    const payload=JSON.parse(String(reader.result||''));
    const data=payload&&payload.data?payload.data:payload;
    if(!data||typeof data!=='object'||!Array.isArray(data.transactions))throw new Error('bad');
    if(!confirm('استعادة هذه النسخة؟ ستستبدل الحركات والديون والحسابات والإعدادات الحالية، وتبقى هوية الكنيسة أو الفعالية والمستقبِل كما هي.'))return;
    await syncFromRemote();
    const session=db.session,owner=db.owner,church=db.settings.churchName;
    const restored=normalize(data);
    restored.owner=owner;
    if(owner)restored.accounts=restored.accounts.filter(a=>a.code!==owner.code);
    restored.settings.churchName=church||churchName();
    restored.session=session;
    restored.pushRequests=[]; // لا تُعاد إشعارات قديمة من نسخة احتياطية
    restored._rev=(db._rev||0)+1;
    await migrateDbPins(restored); // أي رمز واضح في نسخة قديمة يُجزَّأ ويُحذف قبل الحفظ
    db=restored;persist();
    const ok=await save(true);
    toast(ok?'تمت استعادة النسخة الاحتياطية ومزامنتها.':'استُعيدت على الجهاز، وستتم المزامنة عند عودة الاتصال.',ok?'ok':'warn');
    stack=[{screen:'home'}];render();
   }catch(e){
    if(err)err.textContent='هذا الملف ليس نسخة احتياطية صحيحة من تطبيق صندوق الكنيسة.';
    toast('تعذّرت الاستعادة: الملف غير صحيح.','err');
   }
  };
  reader.readAsText(file);
 };
 // الإعدادات
 const copyLink=document.getElementById('copyChurchLinkBtn');
 if(copyLink)copyLink.onclick=()=>copyText(currentChurchLink(),'نُسخ الرابط الخاص بـ'+churchName()+'.');
 const shareLink=document.getElementById('shareChurchLinkBtn');
 if(shareLink)shareLink.onclick=async()=>{
  const url=currentChurchLink();
  if(navigator.share){try{await navigator.share({title:APP_NAME+' — '+churchName(),text:'تطبيق '+APP_NAME+' لصندوق '+churchName(),url:url});return}catch(e){if(e&&e.name==='AbortError')return}}
  await copyText(url,'نُسخ الرابط الخاص، الصقه وأرسله لأصحاب الحسابات عندك.');
 };
 const saveTreasurer=document.getElementById('saveTreasurerNameBtn');
 if(saveTreasurer)saveTreasurer.onclick=()=>guard('saveTreasurer',saveTreasurer,async()=>{
  if(!isOwner()){toast('اسم أمين الصندوق يعدّله المستقبِل فقط.','err');return}
  const name=document.getElementById('treasurerNameInput').value.trim();
  await syncFromRemote();
  const fallback=db.accounts.find(a=>a.role==='treasurer'&&a.active);
  db.settings.treasurerName=name||(fallback?fallback.name:'');db.settings._u=nowISO();
  await saveAndReport(saveTreasurer,db.settings.treasurerName?'حُفظ اسم أمين الصندوق: '+db.settings.treasurerName+'، ويظهر في الترويسة والتقارير.':'لا اسم أمين صندوق ظاهر بعد؛ أضف حساب أمين صندوق أو اكتب اسمه هنا.');
  render(true);
 });
 const refreshUsd=document.getElementById('refreshUsdBtn');
 if(refreshUsd)refreshUsd.onclick=()=>guard('refreshUsd',refreshUsd,async()=>{
  const ok=await refreshAutoUsd(true);
  toast(ok?'حُدّث سعر الدولار من موقع الليرة اليوم: شراء '+fmtNum(autoUsdRate.buy)+' · مبيع '+fmtNum(autoUsdRate.sell)+' ل.س':'تعذّر جلب سعر الدولار من موقع الليرة اليوم الآن؛ بقي السعر السابق أو اليدوي.',ok?'ok':'err');
  render(true);
 });
 const saveRates=document.getElementById('saveRatesBtn');
 if(saveRates)saveRates.onclick=()=>guard('saveRates',saveRates,async()=>{
  if(!canEditFinance()){toast('الأسعار يعدّلها المستقبِل أو أمين الصندوق فقط.','err');return}
  const err=document.getElementById('rateErr');
  const buy=parseAmount(document.getElementById('usdBuyInput').value||'0');
  const sell=parseAmount(document.getElementById('usdSellInput').value||'0');
  const eur=parseAmount(document.getElementById('eurRateInput').value||'0');
  if(!(buy>=0)||!(sell>=0)||!(eur>=0)){err.textContent='اكتب أسعارًا صحيحة، أو اتركها فارغة.';return}
  if(buy>0&&sell>0&&sell<buy){err.textContent='سعر المبيع عادة أعلى من سعر الشراء. راجع الرقمين.';return}
  await syncFromRemote();
  db.settings.usdBuy=buy||0;db.settings.usdSell=sell||0;db.settings.eurRate=eur||0;
  const modeEl=document.getElementById('usdRateModeInput');db.settings.usdRateMode=(modeEl&&modeEl.value==='manual')?'manual':'auto';db.settings._u=nowISO();
  await saveAndReport(saveRates,db.settings.usdRateMode==='auto'?'حُفظت الأسعار اليدوية، وسعر الدولار المستعمل تلقائي من موقع الليرة اليوم.':'حُفظت أسعار الدولار واليورو اليدوية، وهي المستعملة الآن.');
  if(db.settings.usdRateMode==='auto')refreshAutoUsd(true);
  render(true);
 });
 bindTheme();
 const changePin=document.getElementById('changePinBtn');
 if(changePin)changePin.onclick=()=>guard('changePin',changePin,async()=>{
  const curPin=document.getElementById('curPin').value.trim(),newPin=document.getElementById('newPin').value.trim();
  const perr=document.getElementById('pinErr');const m=me();
  if(!m)return;
  if(isOwner()){perr.textContent='رمز المستقبِل من الأخ صموئيل سمعان وحده، ولا يُغيَّر ولا يُستعاد من هنا.';return}
  if(!(await verifyPin(curPin,m))){perr.textContent='الرمز الحالي غير صحيح.';toast('الرمز الحالي غير صحيح.','err');return}
  if(newPin.length<4){perr.textContent='الرمز الجديد قصير، اختر 4 خانات على الأقل.';toast('الرمز الجديد قصير.','err');return}
  await syncFromRemote();
  const acc=db.accounts.find(a=>a.id===db.session.id);
  if(!acc){render();return}
  await setPinHash(acc,newPin);acc._u=nowISO();
  // الكتابة الأولى باعتماد الرمز الحالي مقابل صف الخادم، وبعد نجاحها
  // يصير الرمز الجديد اعتماد الجلسة؛ الوسيط لا يقبل الجديد قبلها
  const pinSaved=await saveAndReport(changePin,'تم تغيير الرمز بنجاح.');
  if(pinSaved&&sessionCreds){sessionCreds.pin=newPin;saveSessionCred(db.session?db.session.type:'account')}
  render(true);
 });
 const inst=document.getElementById('installBtn');
 if(inst)inst.onclick=async()=>{
  if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;render(true)}
  else document.getElementById('installNote').textContent='من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';
 };
 const out=document.getElementById('logoutBtn');
 if(out)out.onclick=()=>guard('logout',out,async()=>{
  db.session=null;persist();
  await unlinkPush();
  authGate=null;authError='';stack=[{screen:'home'}];
  closeChurch();render();
  toast('تم تسجيل الخروج.');
 });
}

/* استعادة الجلسة المحفوظة على الجهاز عند الفتح وبعد التحديث: تحقق خادمي
   عبر الوسيط، ودخول محلي من نسخة الجهاز عند انقطاع الاتصال، ولا تنتهي
   الجلسة إلا بزر الخروج أو تغيّر الرمز أو إيقاف الكنيسة/الحساب. */
async function tryOfflineLocalLogin(saved){
 if(!churchCtx||String(churchCtx.churchId)!==String(saved.churchId))return false;
 if(db.owner&&String(db.owner.code)===String(saved.code)){
  if(!(await verifyPin(saved.pin,db.owner)))return false;
  sessionCreds={code:saved.code,pin:saved.pin};ROW_ID='fund-church-'+saved.churchId;
  db.session={type:'owner'};persist();return true;
 }
 const acc=db.accounts.find(x=>String(x.code)===String(saved.code)&&x.active);
 if(!acc||!(await verifyPin(saved.pin,acc)))return false;
 sessionCreds={code:saved.code,pin:saved.pin};ROW_ID='fund-church-'+saved.churchId;
 db.session={type:'account',id:acc.id};persist();return true;
}
async function restoreSavedSession(){
 const saved=savedSession();
 const founderSaved=!linkChurchSlug?savedFounderSession():null;
 const useChurch=saved&&(!linkChurchSlug||normalizeChurchSlug(saved.linkSlug)===linkChurchSlug);
 if(!useChurch&&!founderSaved)return;
 restoringSession=true;render(true);
 try{
  if(useChurch){
   const meta=await fetchLinkMeta({churchId:saved.churchId});
   if(meta&&String(meta.id)===String(saved.churchId)){
    if(!meta.active){clearSessionCred();sessionCreds=null;db.session=null;persist();return}
    const opened=await openChurch(meta,saved.code,saved.pin,saved.ownerName||meta.pastorName);
    if(opened.ok){
     if(db.owner&&String(db.owner.code)===String(saved.code))db.session={type:'owner'};
     else{const acc=db.accounts.find(x=>String(x.code)===String(saved.code)&&x.active);db.session=acc?{type:'account',id:acc.id}:null}
     if(db.session){saveSessionCred(db.session.type);authGate=null;stack=[{screen:'home'}];persist();tagPushSubscription();processPendingPushRequests(false);return}
     clearSessionCred();sessionCreds=null;db.session=null;persist();return;
    }
    if(opened.reason!=='network'){clearSessionCred();sessionCreds=null;db.session=null;persist();return}
   }
   // لا اتصال: دخول محلي من نسخة الجهاز إن طابق الرمز المحفوظ
   if(await tryOfflineLocalLogin(saved)){authGate=null;stack=[{screen:'home'}];return}
   return; // تبقى الجلسة محفوظة للمحاولة عند عودة الاتصال، بلا مسح
  }
  if(founderSaved){
   const res=await gateway('registry-read',{code:founderSaved.code,pin:founderSaved.pin});
   if(res.ok&&!res.setup){
    founderCreds={code:founderSaved.code,pin:founderSaved.pin};
    registry=normalizeRegistry(res.data);registryLoaded=true;founderSetup=false;
    if(await migrateRegistryPins(registry))await saveRegistry();
    authGate=null;return;
   }
   if(res.ok&&res.setup)clearFounderCred();
   else if(res.reason&&res.reason!=='network')clearFounderCred();
   // عند انقطاع الاتصال تبقى جلسة المؤسس محفوظة ولا تُمسح
  }
 }finally{restoringSession=false;render(true)}
}
/* ---------- التهيئة ---------- */
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshAutoUsd(false)}if(!document.hidden&&me()){refreshChurchMeta();syncFromRemote().then(()=>processPendingPushRequests(false))}});
window.addEventListener('online',()=>{refreshAutoUsd(true);if(me()){refreshChurchMeta();syncFromRemote().then(()=>processPendingPushRequests(false))}else if(!founderCreds&&!restoringSession)restoreSavedSession()});
render();
restoreSavedSession();
refreshAutoUsd(false);
initAppUpdate();
initOneSignalWithRetry(2).then(async OS=>{if(OS){refreshPushState(OS);if(pushState==='subscribed'&&me())await tagPushSubscription()}render(true)});
if(churchCtx&&churchCtx.churchName)applyChurchIdentity(churchCtx);
// قبل الدخول: بيانات وصفية للرابط الخاص فقط، لا بيانات كنيسة ولا سجل مؤسس
if(linkChurchSlug)refreshLinkMeta().then(()=>{if(!me()&&!founderCreds)render(true)});
// ترحيل أي رمز واضح قديم في نسخة الجهاز المحلية وحذفه، دون عرضه
migrateDbPins(db).then(changed=>{if(changed)persist()});
setInterval(()=>{
 refreshAutoUsd(false);
 if(pushState!=='subscribed'&&'Notification' in window&&pushSupported()){const p=Notification.permission;if(p!==pushState){pushState=p;render(true)}}
 const cur=stack[stack.length-1];
 if(ROW_ID&&me()&&cur.screen!=='txForm'&&cur.screen!=='debtForm'&&cur.screen!=='accountForm'){refreshChurchMeta();syncFromRemote().then(()=>processPendingPushRequests(false))}
 if(pushState==='subscribed'&&me())tagPushSubscription();
},15000);
