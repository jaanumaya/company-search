const parse=t=>{const R=[];let r=[],f='',q=0;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c=='"'){if(t[i+1]=='"'){f+=c;i++}else q=0}else f+=c}else if(c=='"')q=1;else if(c==','){r.push(f);f=''}else if(c=='\n'){r.push(f);R.push(r);r=[];f=''}else if(c!='\r')f+=c}if(f||r.length){r.push(f);R.push(r)}return R};
const [head,...rows]=parse(CSV.replace(/^\uFEFF/,''));
const SKIP=new Set(['private','pvt','limited','ltd','llp','the']);
const words=s=>s.toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(Boolean);
const core=s=>{const w=words(s),k=w.filter(x=>!SKIP.has(x));return k.length?k:w};
// fold common spelling variants of Indian names
const fold=w=>w.replace(/ph/g,'f').replace(/w/g,'v').replace(/ee/g,'i').replace(/oo/g,'u').replace(/(.)\1+/g,'$1');
function dist(a,b){let p2,p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!=b[j-1]));if(i>1&&j>1&&a[i-1]==b[j-2]&&a[i-2]==b[j-1])c[j]=Math.min(c[j],p2[j-2]+1)}p2=p;p=c}return p[b.length]}
const C=rows.filter(r=>r.length>1).map(r=>{const o=Object.fromEntries(head.map((h,i)=>[h,r[i]]));o.raw=r;o.n=core(o.name);o.o=core(o.old_name);o.key=o.n.join(' ');return o});
function word(q,w,loose){if(q==w)return 1;const a=fold(q),b=fold(w);if(a==b)return .95;if(w.startsWith(q)||b.startsWith(a)&&a.length>1)return .85;const max=(q.length>7?2:q.length>3?1:0)+loose;if(!max)return 0;const d=Math.min(dist(a,b),dist(q,w),a.length>3?dist(a,b.slice(0,a.length))+.5:9);return d<=max?Math.max(.3,.8-d*.15):0}
function score(q,t,loose){if(!t.length)return 0;let s=0;for(const x of q){const b=Math.max(...t.map(w=>word(x,w,loose)));if(!b){s=0;break}s+=b}s/=q.length;
const j=fold(q.join('')),k=fold(t.join(''));if(j.length>4){if(k.startsWith(j))s=Math.max(s,.9);else if(dist(j,k)<=2+loose)s=Math.max(s,.6)}
return s&&s+Math.min(q.length/t.length,1)*.05}
function find(text,loose=0){const num=text.toUpperCase().replace(/[^A-Z0-9]/g,'');
if(/\d{4}/.test(num))return C.map(c=>{const n=c.company_number;let s=n==num?2:n.includes(num)?1.5:0;if(!s&&num.length>15){const d=dist(num,n);if(d<=2+loose)s=1-d*.1}return{c,s,why:s>=1.5?'Matched company number':'Close company number, please check the digits'}}).filter(x=>x.s);
const q=core(text);if(!q.length)return[];
return C.map(c=>{const a=score(q,c.n,loose),b=score(q,c.o,loose)*.97,old=b>a,s=Math.max(a,b),t=old?c.o:c.n;return{c,s,why:old?'Matched an old name: '+c.old_name:q.every(x=>t.some(w=>w.startsWith(x)))?'':'Matched despite a spelling difference'}}).filter(x=>x.s)}
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const money=v=>{v=+v;return v>=1e7?`₹${+(v/1e7).toFixed(2)} crore`:v>=1e5?`₹${+(v/1e5).toFixed(2)} lakh`:'₹'+v.toLocaleString('en-IN')};
const date=d=>new Date(d+'T00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const FIELDS=[['Company number',c=>c.company_number],['State',c=>c.state],['Status',c=>c.status],['Incorporated',c=>date(c.incorporated)],['Paid-up capital',c=>money(c.paid_up_capital_inr)],['Old name',c=>c.old_name||'None']];
const picked=new Set();let shown=[],limit=20;
const mark=(name,q)=>name.split(/(\s+)/).map(w=>{const k=words(w)[0];return k&&!SKIP.has(k)&&q.some(x=>word(x,k,0))?`<mark>${esc(w)}</mark>`:esc(w)}).join('');
function card({c,why},q){const twins=C.filter(d=>d.key==c.key).length;
return`<article class="${c.status.split(' ')[0]}"><h2>${mark(c.name,q)}</h2><p><span class="st">${esc(c.status)}</span> in ${esc(c.state)}</p>${why?`<p class="m">${esc(why)}</p>`:''}<dl>${FIELDS.filter(f=>!/State|Status|Old/.test(f[0])||f[0]=='Old name'&&c.old_name).map(([l,f])=>`<div><dt>${l}</dt><dd>${esc(f(c))}</dd></div>`).join('')}</dl>${twins>1?`<div class="twin">${twins} companies share this name. Check the number and state. <button class="small" data-twin="${c.company_number}">Compare them</button></div>`:''}<div class="row"><button class="small" data-pick="${c.company_number}" aria-pressed="${picked.has(c)}">${picked.has(c)?'Selected ✓':'Select to compare'}</button><button class="small" data-copy="${c.company_number}">Copy number</button></div></article>`}
const byNum=n=>C.find(c=>c.company_number==n);
const pass=c=>(!$('state').value||c.state==$('state').value)&&(!$('status').value||c.status==$('status').value);
function render(){const t=$('q').value.trim(),f=$('state').value||$('status').value;
let all=t?find(t):C.map(c=>({c,s:0}));all.sort((a,b)=>b.s-a.s||a.c.name.localeCompare(b.c.name));
shown=all.filter(x=>pass(x.c));
const q=core(t);let h='';
$('count').textContent=t||f?`${shown.length} ${shown.length==1?'match':'matches'}`:'';
$('dlv').hidden=!(t||f)||!shown.length;
if(!t&&!f)h=`<p>Not sure where to start? Try one of these:</p><div class="row">${['bluepeek infra','Everline Foods','Manthan Logistics',C[1].company_number].map(x=>`<button data-try="${x}">${x}</button>`).join('')}</div><p class="m">The first is misspelt, the second is an old name.</p>`;
else if(!shown.length){const near=all.length?[]:find(t,1).sort((a,b)=>b.s-a.s);const names=[...new Set(near.map(x=>x.c.name))].slice(0,4);
h=`<article><h2>No company matches${t?` “${esc(t.slice(0,60))}${t.length>60?'…':''}”`:' these filters'}</h2>`+(all.length?`<p>${all.length} found outside your filters.</p><button data-nofilter>Remove filters</button>`:(names.length?`<p>Did you mean:</p><div class="row">${names.map(n=>`<button data-try="${esc(n)}">${esc(n)}</button>`).join('')}</div>`:'')+`<p>Try one distinctive word from the name, a former name, or the 21-character company number.${t.length>60?' Shorter searches work better.':''}</p>`)+'</article>'}
else h=shown.slice(0,limit).map(x=>card(x,q)).join('')+(shown.length>limit?'<button data-more>Show more</button>':'');
$('out').innerHTML=h;
$('tray').hidden=!picked.size;$('tray').innerHTML=`<div class="row">${picked.size} of 3 selected <button data-compare ${picked.size<2?'disabled':''}>${picked.size<2?'Select one more':'Compare side by side'}</button><button data-drop>Cancel</button></div>`;
const p=new URLSearchParams();for(const k of['q','state','status'])if($(k).value)p.set(k,$(k).value);history.replaceState(null,'',p.size?'#'+p:location.pathname+location.search)}
function compare(list){$('dlg').innerHTML=`<p class="m">Highlighted rows are where they differ.</p><div class="scroll"><table><tr><th></th>${list.map(c=>`<th>${esc(c.name)}</th>`).join('')}</tr>${FIELDS.map(([l,f])=>`<tr class="${new Set(list.map(f)).size>1?'diff':''}"><th>${l}</th>${list.map(c=>`<td>${esc(f(c))}</td>`).join('')}</tr>`).join('')}</table></div><form method="dialog" class="row"><button>Close</button></form>`;$('dlg').showModal()}
function save(text,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const line=r=>r.map(v=>/[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v).join(',');
$('dla').onclick=()=>save(CSV,'companies.csv');
$('dlv').onclick=()=>save([head,...shown.map(x=>x.c.raw)].map(line).join('\n'),'company-results.csv');
for(const[id,k]of[['state','state'],['status','status']])for(const v of[...new Set(C.map(c=>c[k]))].sort())$(id).add(new Option(v,v));
$('total').textContent=C.length+' companies listed. All are made up.';
let timer;$('q').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{limit=20;render()},120)};
$('state').onchange=$('status').onchange=()=>{limit=20;render()};
$('clear').onclick=()=>{$('q').value=$('state').value=$('status').value='';render();$('q').focus()};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(d.try){$('q').value=d.try;render()}
if('nofilter'in d){$('state').value=$('status').value='';render()}
if('more'in d){limit+=20;render()}
if(d.pick){const c=byNum(d.pick);if(!picked.delete(c)&&picked.size<3)picked.add(c);render()}
if('drop'in d){picked.clear();render()}
if('compare'in d)compare([...picked]);
if(d.twin){const c=byNum(d.twin);compare(C.filter(x=>x.key==c.key))}
if(d.copy)navigator.clipboard.writeText(d.copy).then(()=>b.textContent='Copied',()=>b.textContent='Copy failed')});
const p=new URLSearchParams(location.hash.slice(1));for(const k of['q','state','status'])$(k).value=p.get(k)||'';render();
