/* Fury - simple offline photo and notes app */
const DB_NAME='fury_simple_v1',DB_VERSION=1;
let db,allPhotos=[],allNotes=[];
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('photos'))d.createObjectStore('photos',{keyPath:'id'});if(!d.objectStoreNames.contains('notes'))d.createObjectStore('notes',{keyPath:'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function req(p){return new Promise((resolve,reject)=>{p.onsuccess=()=>resolve(p.result);p.onerror=()=>reject(p.error)})}
const getAll=store=>req(db.transaction(store,'readonly').objectStore(store).getAll());
const put=(store,v)=>req(db.transaction(store,'readwrite').objectStore(store).put(v));
const del=(store,id)=>req(db.transaction(store,'readwrite').objectStore(store).delete(id));
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2400)}
function emptyState(){ $('#emptyPhotos').hidden=allPhotos.length>0;$('#emptyNotes').hidden=allNotes.length>0}
async function refresh(){[allPhotos,allNotes]=await Promise.all([getAll('photos'),getAll('notes')]);allPhotos.sort((a,b)=>b.createdAt-a.createdAt);allNotes.sort((a,b)=>b.updatedAt-a.updatedAt);renderPhotos();renderNotes();emptyState()}
function renderPhotos(){$('#photoCount').textContent=allPhotos.length+' صورة';$('#photoGallery').innerHTML=allPhotos.map(p=>'<article class="photo-card"><img src="'+p.data+'" alt="صورة محفوظة"><button class="delete-photo" data-delete-photo="'+p.id+'" aria-label="حذف الصورة">✕ حذف</button>'+(p.noteId?'<small>مرفقة بملاحظة</small>':'')+'</article>').join('')}
function renderNotes(){$('#notesList').innerHTML=allNotes.map(n=>{const pics=allPhotos.filter(p=>p.noteId===n.id);return '<article class="note-card"><div class="note-date">'+new Date(n.updatedAt).toLocaleString('ar-IQ')+'</div><p>'+esc(n.text).replace(/\n/g,'<br>')+'</p>'+(pics.length?'<div class="note-photos">'+pics.map(p=>'<img src="'+p.data+'" alt="مرفق بالملاحظة">').join('')+'</div>':'')+'<div class="note-actions"><button data-edit-note="'+n.id+'">✎ تعديل</button><button class="delete-note" data-delete-note="'+n.id+'">حذف الملاحظة</button></div></article>'}).join('')}
function resizeImage(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{const im=new Image();im.onload=()=>{const scale=Math.min(1,1600/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*scale);c.height=Math.round(im.height*scale);c.getContext('2d').drawImage(im,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.84))};im.onerror=reject;im.src=reader.result};reader.onerror=reject;reader.readAsDataURL(file)})}
async function addPhotos(files,noteId=null){for(const f of files){if(!f.type.startsWith('image/'))continue;try{const data=await resizeImage(f);await put('photos',{id:uid(),data,noteId,createdAt:Date.now(),name:f.name})}catch(e){console.error(e);toast('تعذر إضافة إحدى الصور')}}await refresh();toast('تم حفظ الصور')}
function openNote(note={}){const existing=allPhotos.filter(p=>p.noteId===note.id);let selected=existing.map(p=>({...p}));const isEdit=!!note.id;
$('#modalRoot').innerHTML='<div class="modal-backdrop"><section class="modal"><div class="modal-head"><h2>'+(isEdit?'تعديل الملاحظة':'ملاحظة جديدة')+'</h2><button class="close" id="closeModal">✕</button></div><form id="noteForm"><label class="field-label" for="noteText">نص الملاحظة</label><textarea id="noteText" placeholder="اكتب ملاحظتك هنا..." required>'+esc(note.text||'')+'</textarea><div class="attach-head"><b>الصور المرفقة</b><span id="attachCount">'+selected.length+' صورة</span></div><div class="attach-actions"><label>📷 تصوير<input id="noteCamera" type="file" accept="image/*" capture="environment"></label><label>▧ الاستوديو<input id="noteStudio" type="file" accept="image/*" multiple></label></div><div id="selectedPhotos" class="selected-photos"></div><button class="primary full" type="submit">حفظ الملاحظة</button></form></section></div>';
const draw=()=>{$('#selectedPhotos').innerHTML=selected.map((p,i)=>'<div class="selected-photo"><img src="'+p.data+'" alt="مرفق"><button type="button" data-remove-selected="'+i+'">✕</button></div>').join('');$('#attachCount').textContent=selected.length+' صورة'};
const add=async files=>{for(const f of files){if(f.type.startsWith('image/'))selected.push({id:furyTempId(),data:await resizeImage(f),createdAt:Date.now(),noteId:note.id||null})}draw()};
function furyTempId(){return uid()}
$('#closeModal').onclick=()=>$('#modalRoot').innerHTML='';
$('#noteCamera').onchange=async e=>{await add([...e.target.files]);e.target.value=''};
$('#noteStudio').onchange=async e=>{await add([...e.target.files]);e.target.value=''};
$('#selectedPhotos').onclick=e=>{const b=e.target.closest('[data-remove-selected]');if(b){selected.splice(Number(b.dataset.removeSelected),1);draw()}};
draw();
$('#noteForm').onsubmit=async e=>{e.preventDefault();const text=$('#noteText').value.trim();if(!text&&!selected.length){toast('اكتب ملاحظة أو أرفق صورة');return}const id=note.id||uid(),now=Date.now();const obj={id,text,createdAt:note.createdAt||now,updatedAt:now};await put('notes',obj);for(const p of selected){await put('photos',{id:p.id,data:p.data,noteId:id,createdAt:p.createdAt||now,name:p.name||'مرفق'})}for(const p of existing){if(!selected.some(x=>x.id===p.id))await del('photos',p.id)}$('#modalRoot').innerHTML='';await refresh();toast('تم حفظ الملاحظة')};
}
$('#newNoteBtn').onclick=()=>openNote();
$('#cameraInput').onchange=async e=>{await addPhotos([...e.target.files]);e.target.value=''};
$('#studioInput').onchange=async e=>{await addPhotos([...e.target.files]);e.target.value=''};
document.addEventListener('click',async e=>{
const pd=e.target.closest('[data-delete-photo]');if(pd){if(!confirm('هل تريد حذف هذه الصورة نهائياً؟'))return;await del('photos',pd.dataset.deletePhoto);await refresh();toast('تم حذف الصورة');return}
const ed=e.target.closest('[data-edit-note]');if(ed){openNote(allNotes.find(n=>n.id===ed.dataset.editNote));return}
const nd=e.target.closest('[data-delete-note]');if(nd){if(!confirm('سيتم حذف الملاحظة والصور المرفقة بها. هل تريد المتابعة؟'))return;for(const p of allPhotos.filter(p=>p.noteId===nd.dataset.deleteNote))await del('photos',p.id);await del('notes',nd.dataset.deleteNote);await refresh();toast('تم حذف الملاحظة ومرفقاتها');return}
const rm=e.target.closest('[data-scroll]');if(rm){$$('.nav-link').forEach(x=>x.classList.toggle('active',x===rm));}
});
$('#modalRoot').addEventListener('click',e=>{if(e.target.classList.contains('modal-backdrop'))$('#modalRoot').innerHTML=''});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.error));
(async()=>{try{db=await openDB();await refresh();$('#connection').textContent=navigator.onLine?'● محفوظ محلياً':'● دون إنترنت';window.addEventListener('online',()=>$('#connection').textContent='● محفوظ محلياً');window.addEventListener('offline',()=>$('#connection').textContent='● دون إنترنت')}catch(e){console.error(e);toast('تعذر فتح مساحة التخزين')}})();

// Entry screen: reveal the local photo and notes workspace after the welcome animation.
document.addEventListener('DOMContentLoaded',()=>{const enter=document.getElementById('enterApp');const screen=document.getElementById('welcomeScreen');if(enter&&screen){enter.addEventListener('click',()=>{document.body.classList.remove('app-locked');screen.classList.add('leaving');setTimeout(()=>screen.remove(),600)})}});

/* Visual theme, gallery lightbox and smooth interactions */
(()=>{
const body=document.body,themeBtn=document.getElementById('themeToggle'),styleBtn=document.getElementById('styleToggle'),stylePanel=document.getElementById('stylePanel');
const savedTheme=localStorage.getItem('fury-theme');
const initialTheme=savedTheme||((matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light');
const savedStyle=localStorage.getItem('fury-style');
const initialStyle=savedStyle||'luxury';
function setTheme(t){body.dataset.theme=t;localStorage.setItem('fury-theme',t);themeBtn.textContent=t==='dark'?'☀':'☾';themeBtn.setAttribute('aria-label',t==='dark'?'تفعيل الوضع الفاتح':'تفعيل الوضع الداكن')}
function setStyle(s){body.dataset.style=s;localStorage.setItem('fury-style',s);document.querySelectorAll('[data-style-choice]').forEach(b=>b.classList.toggle('selected',b.dataset.styleChoice===s))}
setTheme(initialTheme);setStyle(initialStyle);
themeBtn?.addEventListener('click',()=>setTheme(body.dataset.theme==='dark'?'light':'dark'));
styleBtn?.addEventListener('click',()=>{stylePanel.hidden=!stylePanel.hidden});
stylePanel?.addEventListener('click',e=>{const b=e.target.closest('[data-style-choice]');if(b){setStyle(b.dataset.styleChoice);stylePanel.hidden=true}});
document.addEventListener('click',e=>{if(stylePanel&&!stylePanel.hidden&&!stylePanel.contains(e.target)&&!styleBtn.contains(e.target))stylePanel.hidden=true});
const lightbox=document.getElementById('lightbox'),lbImage=document.getElementById('lightboxImage');
function closeLightbox(){lightbox.classList.remove('open');lightbox.setAttribute('aria-hidden','true');lbImage.src=''}
document.addEventListener('click',e=>{
const img=e.target.closest('#photoGallery .photo-card img, #notesList .note-photos img');
if(img){lbImage.src=img.src;lightbox.classList.add('open');lightbox.setAttribute('aria-hidden','false')}
});
document.getElementById('closeLightbox')?.addEventListener('click',closeLightbox);
lightbox?.addEventListener('click',e=>{if(e.target===lightbox)closeLightbox()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeLightbox()});
})();
