'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R6=[0,1,2,3,4,5], GR=R6.map(i=>`${i+1}학년`);
const TAGS=['육아시간','휴직·휴가','대학원·연수','자녀','건강 배려','전담·학년 요청','기타'];
const E='초등',K='유치원';
const BASE=`3|교무부|교무기획|교무부장|부장
4|교무부|교육회복||일반
5|교무부|학적체험학습||일반
6|교무부|체육교육||일반
7|교무부|체육교실||일반
8|교무부|계기교육||일반
10|연구부|연구기획|연구부장|부장
11|연구부|평가||일반
12|연구부|교육과정지원||일반
13|연구부|교원연구||일반
14|연구부|특수교육1||직위
15|연구부|특수교육2||직위
17|생활안전교육부|생활안전교육|생활안전교육부장|부장
18|생활안전교육부|학교안전||일반
19|생활안전교육부|교통안전||일반
20|생활안전교육부|상담교육||직위
21|생활안전교육부|건강교육||직위
22|진로교육부|진로교육|진로교육부장|부장
23|진로교육부|학생자치||일반
24|진로교육부|문화예술교육||일반
25|정보과학교육부|정보과학교육|정보과학교육부장|부장
26|정보과학교육부|과학||일반
27|정보과학교육부|학교방송||일반
28|학력향상교육부|학력향상교육|학력향상교육부장|부장
29|학력향상교육부|창의인성||일반
30|학력향상교육부|독서||일반`;
// 부장 업무는 '교무부장'처럼 보직명을 업무명으로 쓰고, 원래 업무명은 alt로 남겨 함께 찾는다
const headFirst=d=>d.title?{...d,name:d.title,alt:d.name===d.title?'':d.name}:{...d,alt:d.alt||''};
const baseDuties=()=>BASE.split('\n').map(l=>{const[no,dept,name,title,type]=l.split('|');return headFirst({no,dept,name,title,type,kind:E})});
// 경합(같은 희망 순위에 여러 명) 조정 기준: 위에서부터 차례로 비교
const RULE={cur:['본교 경력','본교(현임교) 근무 경력이 긴 사람'],grade:['올해 담당 학년','올해 맡은 학년이 아래 순서에서 앞선 사람'],city:['본시·군 경력','본시·군 근무 경력이 긴 사람'],car:['총교육경력','총교육경력이 긴 사람']};
function ruleInit(){return{con:true,rule:['cur','grade','city','car'].map(k=>({k,on:true})),gorder:'6학년 > 1학년 > 그 외 학년 > 교과전담'}}
const S={school:'',year:new Date().getFullYear()+1,quota:[3,3,3,3,3,3],duties:baseDuties(),dutySrc:'기본 목록',roster:[],people:[],alias:{},fail:[],...ruleInit()};
let seq=0;

/* ---------- 한글(.hwpx) 읽기 ---------- */
const kids=(e,n)=>[...e.children].filter(x=>x.localName===n);
const ptext=c=>[...c.getElementsByTagName('*')].filter(x=>x.localName==='p').map(p=>[...p.getElementsByTagName('*')].filter(x=>x.localName==='t').map(t=>t.textContent).join('').trim()).filter(Boolean);
const nx=s=>String(s??'').replace(/\s/g,'');
const blank=s=>/^[\s.,·‧\-–—]*$/.test(s)||/^해당\s*(사항)?\s*없음$/.test(String(s).trim());
const val=s=>blank(s)?'':String(s).trim();
async function sections(buf){
  const z=await JSZip.loadAsync(buf);
  const names=Object.keys(z.files).filter(n=>/^Contents\/section\d+\.xml$/.test(n)).sort((a,b)=>parseInt(a.match(/\d+/)[0])-parseInt(b.match(/\d+/)[0]));
  if(!names.length)throw Error('한글(.hwpx) 문서가 아닙니다');
  const docs=[];for(const n of names)docs.push(new DOMParser().parseFromString(await z.file(n).async('string'),'application/xml'));
  return{z,names,docs};
}
function tables(doc){
  return[...doc.getElementsByTagName('*')].filter(x=>x.localName==='tbl').map(t=>{
    const g=[];
    for(const tr of kids(t,'tr'))for(const tc of kids(tr,'tc')){
      const a=kids(tc,'cellAddr')[0],s=kids(tc,'cellSpan')[0];if(!a)continue;
      const r=+a.getAttribute('rowAddr'),c=+a.getAttribute('colAddr'),rs=+(s?.getAttribute('rowSpan')||1),cs=+(s?.getAttribute('colSpan')||1);
      const ps=ptext(tc),cell={r,c,rs,cs,ps,t:ps.join(' '),el:tc};
      for(let i=r;i<r+rs;i++)for(let j=c;j<c+cs;j++)(g[i]=g[i]||[])[j]=cell;
    }
    return g.filter(Boolean);
  });
}
// 한 행에서 라벨 칸 뒤에 오는 서로 다른 칸들
const after=(row,lab)=>{const o=[];for(const c of row||[])if(c&&c!==lab&&!o.includes(c))o.push(c);return o};
const gradeOf=(s,kind)=>{s=val(s);if(!s)return'';if(kind===K){return s.replace(/^만\s*/,'').replace(/\s+/g,' ')}
  if(/전담/.test(s))return'전담';if(/특수|도움/.test(s))return'특수학급';const m=s.match(/[1-6]/);return m?m[0]+'학년':s};
const yn=s=>{s=nx(s);if(/[○OoＯ◯][,\/·][×xXＸ]/.test(s))return'미기재';if(/[○OＯ◯oV✓]/.test(s.replace(/희망여부/,'')))return'○';if(/[×XxＸ]/.test(s))return'×';return'미기재'};
const people=()=>S.people.filter(p=>p.use);
function newPerson(o){return Object.assign({id:++seq,file:'',time:0,name:'',kind:E,hist:{},g:R6.map(()=>''),d:R6.map(()=>''),boYn:'미기재',bo:[],jeYn:'미기재',je:[],grad:'',note:'',car:'',cur:'',city:'',recent:'',tags:new Set(),tagText:'',neg:false,use:true},o)}
const splitBo=s=>val(s.replace(/부장명\s*:?/g,'').replace(/^[○×OX]$/,'')).split(/[,\/·、]|\s및\s/).map(x=>x.trim()).filter(x=>!blank(x));
const subj=s=>val(s.replace(/[()]/g,' ').replace(/교과/g,' ').replace(/\s*-\s*/g,' ').trim());
function parseForm(docs){
  const p=newPerson({});let ok=false;
  for(const doc of docs)for(const g of tables(doc)){
    for(let r=0;r<g.length;r++){
      const row=g[r]||[],lab=row[0];if(!lab)continue;
      const k=nx(lab.t),top=lab.r===undefined||g[r-1]?.[0]!==lab;
      // 이름표 → 바로 다음 칸
      const cells=after(row,null);
      cells.forEach((c,i)=>{const t=nx(c.t),v=cells[i+1]?.t||'';
        if(t==='성명'&&!p.name)p.name=nx(v).replace(/\(.*$/,'').replace(/[^가-힣A-Za-z]/g,'');
        if(t==='총교육경력')p.car=val(v);if(t==='현임교경력')p.cur=val(v);if(/^본(시|군|시군)경력$/.test(t))p.city=val(v)});
      let m=k.match(/^(20\d\d)학년도$/);
      if(m&&cells.length>=3)p.hist[m[1]]=[val(cells[1].t),val(cells[2].t)];
      if(!top)continue;
      if(/^(희망)?학년(담임|희망)?$|^희망담임$/.test(k)&&cells.length>=4){p.g=R6.map(i=>gradeOf(cells[i+1]?.t||'',E));ok=true}
      else if(/^희망연령$|^연령희망$/.test(k)){p.kind=K;p.g=R6.map(i=>gradeOf(cells[i+1]?.t||'',K));ok=true}
      else if(/^(희망|담당)?업무(희망)?$/.test(k)&&cells.length>=2){
        const src=/^1희망$/.test(nx(cells[1].t))?after(g[r+1],lab):cells.slice(1);
        p.d=R6.map(i=>val(src[i]?.t||''));ok=true}
      else if(/^보직(교사|희망)/.test(k)){p.boYn=yn(cells[1]?.t||'');p.bo=cells.slice(2).flatMap(c=>splitBo(c.t))}
      else if(/^(교과)?전담(교사|희망)?$/.test(k)){p.jeYn=yn(cells[1]?.t||'');p.je=cells.slice(2).map(c=>subj(c.t)).filter(Boolean)}
      else if(/^인사참고|^참고사항|^특이사항/.test(k)){p.note=cells.slice(1).flatMap(c=>c.ps).join('\n').trim();if(blank(p.note))p.note=''}
      if(cells.some(c=>/^대학원재학/.test(nx(c.t)))){const i=row.findIndex(c=>c&&/^대학원재학/.test(nx(c.t)));p.grad=val(g[r+1]?.[i]?.t||'')}
    }
  }
  if(!p.name)throw Error('성명 칸이 없거나 비어 있습니다');
  if(!ok)throw Error('학년·업무 희망 칸을 찾지 못했습니다');
  return p;
}
function parseDuties(docs){
  const out=[];let map=null;
  for(const doc of docs)for(const g of tables(doc)){
    let start=0;
    const hr=g.findIndex(r=>r.some(c=>c&&nx(c.t)==='업무명'));
    if(hr>=0){const h=g[hr],i=h.findIndex(c=>c&&nx(c.t)==='업무명'),no=h.findIndex(c=>c&&/^(순|연번|번호)$/.test(nx(c.t)));map={no,a:i,b:i+h[i].cs-1};start=hr+1}
    else if(!map||map.no<0||!/^\d+$/.test(nx(g[0]?.[map.no]?.t||'')))continue;
    for(let r=start;r<g.length;r++){
      const row=g[r]||[],n=row[map.b],no=map.no>=0?nx(row[map.no]?.t||''):'';if(!n||(map.no>=0&&!/^\d+$/.test(no)))continue;
      const dept=map.a!==map.b&&row[map.a]!==n?nx(row[map.a].t):'',full=n.ps.join('').replace(/\s+/g,''),pm=full.match(/\(([^)]*부장)\)/)||full.match(/^([^()]*부장)(?:\(.*\))?$/);
      const plain=full.replace(/\([^)]*\)/g,'').replace(/[,\s]+$/,''),name=pm?pm[1]:plain,area=row[0]===n?'':nx(row[0]?.t||'');
      const kind=/유치원/.test(area+dept)?K:E;let type='일반';
      if(pm)type='부장';
      else if(/행정실|행\/?정|운영/.test(area)||/교?\(?원?\)?장$|교\(?원?\)?감|실무사|전담사|실장|행정|시설|영양사|조리|당직|청소|소장|돌봄/.test(name)||/교.*장$/.test(full))type='제외';
      else if(/특수|상담|건강|보건교육/.test(name)&&kind===E)type='직위';
      if(!name||out.some(d=>d.name===name&&d.kind===kind))continue;
      out.push({no,dept,name,alt:plain!==name?plain:'',title:pm?pm[1]:'',type,kind});
    }
  }
  return out.filter(d=>d.type!=='제외');
}

/* ---------- 업무명 맞추기 ---------- */
const nk=s=>String(s).replace(/[^가-힣A-Za-z0-9]/g,'');
const dutiesOf=(kind,...types)=>S.duties.filter(d=>d.name&&d.kind===kind&&(!types.length||types.includes(d.type)));
function guess(raw,kind){
  const list=dutiesOf(kind),r=nk(raw);const both=d=>[d.name,d.alt].filter(Boolean).map(nk);let h=list.find(d=>both(d).includes(r));if(h)return{to:h.name,exact:true};
  const cut=r.replace(/(부장|업무|담당)$/,'').replace(/부$/,'');
  h=list.filter(d=>cut&&both(d).some(n=>n===cut||n.startsWith(cut)||cut.startsWith(n)));
  const eq=h.filter(d=>both(d).includes(cut));if(eq.length)h=eq;
  return h.length===1?{to:h[0].name}:{to:''};
}
const ak=(raw,kind)=>kind+'|'+nk(raw);
function duty(raw,kind){if(!raw)return'';const a=S.alias[ak(raw,kind)];if(a!==undefined)return a==='__own'?raw:a==='__skip'?'':a||raw;return guess(raw,kind).to||raw}
const short=s=>nk(s).replace(/(교육)?(부장|부)$/,'').replace(/교육$/,'');
function headOf(raw,kind){const a=S.alias['B|'+ak(raw,kind)];if(a!==undefined)return a.startsWith('__')?'':a;return headGuess(raw,kind)}
function headGuess(raw,kind){const r=short(raw);const h=dutiesOf(kind,'부장').filter(d=>{const n=short(d.title||d.name);return n&&r&&(n===r||n.startsWith(r)||r.startsWith(n))});return h.length===1?h[0].name:''}

/* ---------- 참고사항 분류 ---------- */
const FAMILY=/부모|어머니|아버지|아버님|친정|시댁|시부|가족|배우자|남편|아내/;
function classify(p){
  const t=new Set(),w=[];let neg=false,hit=false;
  const add=(k,s)=>{t.add(k);hit=true;if(s&&!w.includes(s))w.push(s)};
  for(const s of p.note.split(/\n|[.;。]|(?:,|-)\s+|(?<=[다음함])\s*\n/).map(x=>x.trim()).filter(Boolean)){
    const no=/계획\s*(이|은)?\s*없|예정\s*(이|은)?\s*없|해당\s*(사항)?\s*없|사용하지|안\s*함|아님|미사용|없음$/.test(s);
    const m=(re,k,l)=>{if(re.test(s)){if(no){neg=true;hit=true}else add(k,l)}};
    m(/육아\s*시간|하원/,'육아시간','육아시간');
    if(/배우자.*출산|출산.*배우자/.test(s))m(/출산/,'휴직·휴가','배우자 출산휴가');
    else if(/출산/.test(s)){const mo=s.match(/(\d{1,2})\s*월/);m(/출산/,'휴직·휴가',mo?`출산(${mo[1]}월)`:'출산')}
    m(/육아\s*휴직/,'휴직·휴가','육아휴직');m(/간병\s*휴직/,'휴직·휴가','간병휴직');m(/병가|(?<!간)병\s*휴직/,'휴직·휴가','병가·병휴직');
    if(/휴직/.test(s)&&!/육아\s*휴직|간병\s*휴직|병\s*휴직/.test(s))m(/휴직/,'휴직·휴가','휴직');
    m(/대학원/,'대학원·연수','대학원');m(/1\s*정\s*연수|1급\s*정교사/,'대학원·연수','1정연수');m(/파견/,'대학원·연수','파견');
    if(/자녀|아이|아들|딸|본교.*학년/.test(s)){if(/본교|본교자/.test(s))m(/./,'자녀','자녀 본교 재학');else if(/입학/.test(s))m(/./,'자녀','자녀 입학');else if(/고\s*3|수시|수능|입시/.test(s))m(/./,'자녀','자녀 입시')}
    else if(/본교\s*(재학|자료|자녀)/.test(s))m(/./,'자녀','자녀 본교 재학');
    if(!FAMILY.test(s))m(/치료|진료|재활|질환|질병(?!\s*휴직)|건강|병원|수술|통증|디스크|복용|불면|실신|체육\s*활동.*어[려렵]/,'건강 배려','건강 배려');
    if(/전담/.test(s))m(/전담.*희망|희망.*전담/,'전담·학년 요청','전담 희망');
    m(/[1-6]\s*학년.*(희망|한\s*해)|한\s*해\s*(더|만)/,'전담·학년 요청','학년 요청');
    if(/임신/.test(s)&&!/출산/.test(s))add('기타','원본 확인');
  }
  if(p.grad)add('대학원·연수','대학원 재학');
  if(p.note&&!t.size&&!neg)add('기타','원본 확인');
  p.tags=t;p.neg=neg;p.tagText=w.join(', ');
}

/* ---------- 파일 받기 ---------- */
async function addForms(files){
  S.fail=[];
  for(const f of files){
    try{
      if(/\.(pdf|jpe?g|png)$/i.test(f.name)){$('#pdfh').open=true;throw Error('스캔한 희망서는 글자를 읽을 수 없습니다. 아래 안내에 따라 엑셀 입력표에 적어 올려 주세요')}
      if(/\.hwp$/i.test(f.name))throw Error('구형 한글(.hwp)입니다. 한글에서 다른 이름으로 저장 → HWPX로 바꾸어 올려 주세요');
      const buf=await f.arrayBuffer();let ps;
      if(/\.xlsx$/i.test(f.name))ps=await readXlsx(buf);
      else if(/\.hwpx$/i.test(f.name))ps=[parseForm((await sections(buf)).docs)];
      else throw Error('.hwpx 또는 .xlsx 파일만 읽을 수 있습니다');
      for(const p of ps){p.file=f.name;p.time=f.lastModified||0;p.id=p.id||++seq;classify(p);
        const same=S.people.filter(x=>x.name===p.name&&x.kind===p.kind);
        const again=same.find(x=>x.file===p.file);if(again){S.people.splice(S.people.indexOf(again),1);same.splice(same.indexOf(again),1)}
        const cur=same.find(x=>x.use);if(cur){if(cur.time<=p.time)cur.use=false;else p.use=false}
        S.people.push(p)}
    }catch(e){S.fail.push([f.name,/zip|central/i.test(e.message)?'파일이 손상되었거나 암호가 걸려 있습니다':e.message])}
  }
  sortPeople();render();
}
function sortPeople(){const i=n=>{const k=S.roster.findIndex(r=>r.name===n);return k<0?999:k};S.people.sort((a,b)=>(a.kind===K)-(b.kind===K)||i(a.name)-i(b.name)||a.name.localeCompare(b.name,'ko'))}
const XH=['성명','구분','학년 1희망','학년 2희망','학년 3희망','학년 4희망','학년 5희망','학년 6희망','업무 1희망','업무 2희망','업무 3희망','업무 4희망','업무 5희망','업무 6희망','보직 희망','희망 부장','전담 희망','희망 교과','대학원 재학','인사 참고사항','총교육경력','현임교경력','본시경력','올해 담당 학년'];
async function readXlsx(buf){
  const wb=new ExcelJS.Workbook();await wb.xlsx.load(buf);const ws=wb.worksheets[0];let hr=0,col={};
  const tx=c=>{const v=c.value;return v==null?'':typeof v==='object'?(v.richText?v.richText.map(x=>x.text).join(''):String(v.result??v.text??'')):String(v)};
  ws.eachRow((r,i)=>{if(!hr&&r.values.some(v=>nx(v)==='성명')){hr=i;r.eachCell((c,j)=>col[nx(tx(c))]=j)}});
  if(!hr)throw Error('성명 열을 찾지 못했습니다. 엑셀 입력표를 내려받아 써 주세요');
  if(!col['학년1희망']&&!col['업무1희망'])throw Error('희망 열을 찾지 못했습니다. 엑셀 입력표를 내려받아 써 주세요');
  const out=[];
  ws.eachRow((r,i)=>{if(i<=hr)return;const g=h=>col[nx(h)]?tx(r.getCell(col[nx(h)])).trim():'';const name=nx(g('성명'));if(!name||/^\(?예시/.test(name))return;
    if(!XH.slice(2,20).some(h=>val(g(h))))return; // 이름만 있고 비어 있는 줄은 미제출
    const kind=/유치/.test(g('구분'))?K:E,y=s=>s?yn(s):'미기재';
    out.push(newPerson({name,kind,g:R6.map(k=>gradeOf(g(`학년 ${k+1}희망`),kind)),d:R6.map(k=>val(g(`업무 ${k+1}희망`))),boYn:y(g('보직 희망')),bo:splitBo(g('희망 부장')),jeYn:y(g('전담 희망')),je:g('희망 교과').split(',').map(x=>x.trim()).filter(Boolean),grad:val(g('대학원 재학')),note:val(g('인사 참고사항')),car:g('총교육경력'),cur:g('현임교경력'),city:g('본시경력'),recent:g('올해 담당 학년')}))});
  if(!out.length)throw Error('입력된 사람이 없습니다');return out;
}

/* ---------- 경합 조정 ---------- */
const mon=v=>{const m=String(v||'').match(/(\d+)\s*(?:[.년]\s*(\d+))?/);if(!m)return 0;const a=+(m[2]||0);return +m[1]*12+(a<12?a:Math.floor(a/10))};
const oddCar=v=>{const m=String(v||'').match(/^\s*\d+\s*(?:[.년]\s*(\d+)\s*(?:개월|월)?)?\s*년?\s*$/);return !!v&&(!m||+(m[1]||0)>11)};
function recentOf(p){ // 올해 담당: 명단의 담당 → 엑셀 입력표 → 희망서 경력란 순으로 찾는다
  for(const t of[S.roster.find(r=>r.name===p.name)?.pos,p.recent,p.hist[S.year-1]?.[0]]){if(!t)continue;
    if(/전담|특수|도움/.test(t))return'교과전담';const c=t.match(/^\s*([1-6])\s*-\s*\d/);if(c)return c[1]+'학년';
    const d=[...new Set(t.match(/[1-6]/g)||[])];if(d.length===1)return d[0]+'학년';if(d.length>1)return'교과전담'}
  return''}
const gtok=()=>S.gorder.split(/[>,]/).map(x=>x.trim()).filter(Boolean);
function gradeOrd(p){const g=recentOf(p),T=gtok();let i=g==='교과전담'?T.findIndex(t=>/전담/.test(t)):g?T.findIndex(t=>!/전담|외/.test(t)&&t.match(/[1-6]/)?.[0]===g[0]):-1;if(i<0&&g&&g!=='교과전담')i=T.findIndex(t=>/외/.test(t));return i<0?T.length+1:i+1}
const onRules=()=>S.rule.filter(r=>r.on);
const rkey=p=>onRules().map(r=>r.k==='grade'?gradeOrd(p):-mon(p[r.k]));
const kcmp=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0};
function pick(L,seat){ // L: [{p,key}] 정렬됨 → 우선 대상 / 동순위 / 다음 희망
  if(L.length<=seat)return{win:L,tie:[],out:[],left:0,why:''};if(seat<=0)return{win:[],tie:[],out:L,left:0,why:''};
  const a=L[seat-1].key,b=L[seat].key,i=a.findIndex((x,k)=>x!==b[k]);
  if(i>=0)return{win:L.slice(0,seat),tie:[],out:L.slice(seat),left:0,why:RULE[onRules()[i].k][0]};
  const win=L.filter(x=>kcmp(x.key,a)<0);return{win,tie:L.filter(x=>!kcmp(x.key,a)),out:L.filter(x=>kcmp(x.key,a)>0),left:seat-win.length,why:''}}
function contest(el,known){
  const all=el.filter(p=>p.g[0]!=='특수학급').map(p=>({p,n:p.name,key:rkey(p)})).sort((a,b)=>kcmp(a.key,b.key)||a.n.localeCompare(b.n,'ko'));
  all.forEach(x=>{x.rank=1+all.filter(y=>kcmp(y.key,x.key)<0).length;x.same=all.filter(y=>y!==x&&!kcmp(y.key,x.key)).map(y=>y.n)});
  const grades=GR.map((g,i)=>{const L=all.filter(x=>x.p.g[0]===g);return{name:g,seat:S.quota[i],k:0,L,...pick(L,S.quota[i])}});
  const duties=known.filter(d=>d.type==='일반').map(d=>{const k=R6.find(k=>d.n[k]);if(k===undefined)return{name:d.name,seat:1,k:-1,L:[],win:[],tie:[],out:[],left:0,why:''};const L=all.filter(x=>duty(x.p.d[k],E)===d.name);return{name:d.name,seat:1,k,L,...pick(L,1)}});
  // 1희망부터 6희망까지 차례로 적용한 예시. 동순위는 자리만 비워 두고 협의로 남긴다
  const seat=[...S.quota],put=GR.map(()=>[]),hold=[];let un=[...all];
  for(const k of R6)GR.forEach((g,i)=>{if(!seat[i])return;const L=un.filter(x=>x.p.g[k]===g);if(!L.length)return;const r=pick(L,seat[i]);r.win.forEach(x=>put[i].push(`${x.n}(${k+1}희망)`));seat[i]-=r.win.length;const gone=new Set(r.win);if(r.tie.length){hold.push({g,k,names:r.tie.map(x=>x.n),n:r.left});seat[i]-=r.left;r.tie.forEach(x=>gone.add(x))}un=un.filter(x=>!gone.has(x))});
  return{all,grades,duties,step:{seat,put,hold,un:un.map(x=>x.n)}}}

/* ---------- 통계 ---------- */
function stats(){
  const el=people().filter(p=>p.kind===E),ki=people().filter(p=>p.kind===K);
  const wants=el.filter(p=>p.g.some(x=>x&&x!=='특수학급'));
  const extra=[...new Set(el.flatMap(p=>p.g).filter(x=>x&&!GR.includes(x)&&x!=='특수학급'))];
  const grades=[...GR,...extra].map((g,i)=>({g,q:i<6?S.quota[i]:null,who:R6.map(k=>el.filter(p=>p.g[k]===g).map(p=>p.name))}));
  const mk=(d,ppl)=>{const who=R6.map(k=>ppl.filter(p=>duty(p.d[k],p.kind)===d.name).map(p=>p.name)),n=who.map(w=>w.length);
    const only=d.type==='부장'&&dutiesOf(d.kind,'부장').length===1;
    const bo=d.type==='부장'?ppl.filter(p=>p.boYn==='○'&&(only||p.bo.some(b=>headOf(b,p.kind)===d.name))).map(p=>p.name):[];
    const tot=n.reduce((a,b)=>a+b,0),t3=n[0]+n[1]+n[2];
    const st=!tot?(bo.length?'보직 희망만':'신청 없음'):!t3?'4희망 이하만':!n[0]?'1희망 없음':n[0]===1?'1희망 1명':`1희망 ${n[0]}명 경합`;
    return{...d,who,n,bo,tot,t3,st}};
  const known=dutiesOf(E,'부장','일반').map(d=>mk(d,el)),fixed=dutiesOf(E,'직위').map(d=>mk(d,el));
  const names=new Set(dutiesOf(E).map(d=>d.name));
  const other=[...new Set(el.flatMap(p=>p.d.map(x=>duty(x,E))).filter(x=>x&&!names.has(x)))].map(name=>mk({no:'',dept:'목록에 없음',name,title:'',type:'일반',kind:E},el));
  const kd=dutiesOf(K).map(d=>mk(d,ki));
  const miss=S.roster.filter(r=>!people().some(p=>p.name===r.name));
  const heads=[...known,...kd].filter(d=>d.type==='부장'),noHead=[...el,...ki].filter(p=>p.boYn==='○'&&!heads.some(d=>d.bo.includes(p.name))).map(p=>p.name);
  return{heads,noHead,con:S.con?contest(el,known):null,el,ki,wants,grades,duties:[...known,...other],known,fixed,kd,miss};
}

/* ---------- 화면 ---------- */
const stc=s=>s==='신청 없음'?'red':/만$|없음/.test(s)?'org':'';
function renderDuties(){
  const n=dutiesOf(E,'부장','일반').length,f=dutiesOf(E,'직위').length,k=dutiesOf(K).length;
  $('#dsum').textContent=`${S.dutySrc} · 초등 업무 ${n}개, 직위 지정 ${f}개${k?`, 유치원 ${k}개`:''} 보기·고치기`;
  $('#duties').innerHTML='<div class="duty sm"><span class="x">순</span><span class="x">부서</span><span>업무명</span><span class="x">다른 이름</span><span>구분</span><span></span></div>'+S.duties.map((d,i)=>`<div class="duty" data-i="${i}"><input class="x" data-k="no" value="${esc(d.no)}" aria-label="순"><input class="x" data-k="dept" value="${esc(d.dept)}" aria-label="부서"><input data-k="name" value="${esc(d.name)}" aria-label="업무명"><input class="x" data-k="alt" value="${esc(d.alt)}" aria-label="다른 이름"><select data-k="type" aria-label="구분">${['일반','부장','직위'].map(x=>`<option${x===d.type?' selected':''}>${x}</option>`).join('')}</select><button data-del aria-label="${esc(d.name)} 삭제">✕</button></div>`).join('');
}
function aliasRows(){const m=new Map();for(const p of people())for(const r of p.d)if(r){const k=ak(r,p.kind);if(!m.has(k)){const g=guess(r,p.kind);if(g.exact)continue;m.set(k,{k,raw:r,kind:p.kind,to:g.to,n:0,L:dutiesOf(p.kind)})}m.get(k).n++}
  for(const p of people())if(p.boYn==='○')for(const b of p.bo){const k='B|'+ak(b,p.kind);if(!nk(b)||headGuess(b,p.kind))continue;if(!m.has(k))m.set(k,{k,raw:b,kind:p.kind,to:'',n:0,bo:1,L:dutiesOf(p.kind,'부장')});m.get(k).n++}
  return[...m.values()].sort((a,b)=>!!(S.alias[a.k]??a.to)-!!(S.alias[b.k]??b.to))}
function render(){
  $('#fmsg').innerHTML=(S.people.length?`<div class="msg">희망서 <b>${S.people.length}건</b>을 읽었습니다.</div>`:'')+S.fail.map(([f,m])=>`<div class="msg red"><b>${esc(f)}</b><br>${esc(m)}</div>`).join('');
  const has=S.people.length>0;$('#s3').hidden=$('#s4').hidden=!has;if(!has)return;
  // 중복
  const du=S.people.filter(p=>S.people.some(q=>q!==p&&q.name===p.name&&q.kind===p.kind));
  let h=du.length?`<div class="card"><h3>같은 이름이 두 번 이상 있습니다</h3><p>나중에 저장된 파일만 켜 두었습니다. 동명이인이면 둘 다 켜 주세요.</p>${du.map(p=>`<div class="msg"><div class="row"><span><b>${esc(p.name)}</b> <span class="sm">${esc(p.file)}</span></span><label class="sw"><input type="checkbox" data-use="${p.id}"${p.use?' checked':''} aria-label="${esc(p.name)} 사용"></label></div></div>`).join('')}</div>`:'';
  const bl=people().filter(p=>p.boYn==='미기재'||(p.kind===E&&p.jeYn==='미기재')).map(p=>p.name);
  const eg=people().filter(p=>!p.g.some(Boolean)||!p.d.some(Boolean)).map(p=>`${p.name}(${!p.g.some(Boolean)?'학년':''}${!p.g.some(Boolean)&&!p.d.some(Boolean)?'·':''}${!p.d.some(Boolean)?'업무':''})`);
  if(eg.length)h+=`<div class="msg org">희망을 적지 않은 칸이 있습니다: ${esc(eg.join(', '))}</div>`;
  if(bl.length)h+=`<div class="msg org">보직 또는 전담 희망 여부를 표시하지 않았습니다: ${esc(bl.join(', '))}</div>`;
  $('#issues').innerHTML=h;
  // 업무명
  const ar=aliasRows();$('#aliasC').hidden=!ar.length;
  $('#alias').innerHTML='<div class="sc"><table><tr><th class="l">적은 이름</th><th>횟수</th><th class="l">업무 목록에서</th><th></th></tr>'+ar.map(a=>{const c=S.alias[a.k]??a.to,L=a.L;return`<tr><td class="l nm">${esc(a.raw)}${a.bo?' <span class="sm">보직</span>':a.kind===K?' <span class="sm">유치원</span>':''}</td><td>${a.n}</td><td class="l"><select data-al="${esc(a.k)}" aria-label="${esc(a.raw)}에 맞는 업무"><option value="">골라 주세요</option>${L.map(d=>`<option${d.name===c?' selected':''}>${esc(d.name)}</option>`).join('')}${a.bo?'':`<option value="__own"${c==='__own'?' selected':''}>목록에 없는 업무로 두기</option>`}<option value="__skip"${c==='__skip'?' selected':''}>통계에서 빼기</option></select></td><td>${!c?'<span class="pill red">선택 필요</span>':S.alias[a.k]===undefined?'<span class="pill">자동</span>':'<span class="pill">확인</span>'}</td></tr>`}).join('')+'</table></div>';
  renderNotes();
  $('#edit').innerHTML=`<table><tr><th>성명</th>${R6.map(i=>`<th>학년 ${i+1}</th>`).join('')}${R6.map(i=>`<th>업무 ${i+1}</th>`).join('')}<th>보직</th><th>전담</th></tr>${people().map(p=>`<tr><td class="nm">${esc(p.name)}</td>${p.g.map((x,i)=>`<td><input data-e="${p.id},g,${i}" value="${esc(x)}" aria-label="${esc(p.name)} 학년 ${i+1}희망"></td>`).join('')}${p.d.map((x,i)=>`<td><input class="w" data-e="${p.id},d,${i}" value="${esc(x)}" aria-label="${esc(p.name)} 업무 ${i+1}희망"></td>`).join('')}${['boYn','jeYn'].map(k=>`<td><select data-e="${p.id},${k}">${['○','×','미기재'].map(o=>`<option${o===p[k]?' selected':''}>${o}</option>`).join('')}</select></td>`).join('')}</tr>`).join('')}</table>`;
  renderResult();
}
function renderNotes(){
  const L=people().filter(p=>p.note||p.grad);$('#noteC').hidden=!L.length;
  $('#notes').innerHTML=L.map(p=>`<div class="note"><div class="o"><b>${esc(p.name)}</b>${esc(p.note)}${p.grad?`${p.note?'\n':''}<span class="sm">대학원 재학 중 칸: ${esc(p.grad)}</span>`:''}</div><div><div class="chips">${TAGS.map(t=>`<button data-tag="${p.id},${t}" aria-pressed="${p.tags.has(t)}">${t}</button>`).join('')}</div><input data-tt="${p.id}" value="${esc(p.tagText)}" placeholder="엑셀에 넣을 표시 문구" aria-label="${esc(p.name)} 표시 문구">${p.neg?'<div class="sm org" style="margin-top:6px">"없음" 같은 표현이 있어 분류하지 않은 내용이 있습니다. 원문을 확인하세요.</div>':''}</div></div>`).join('');
}
function renderResult(){
  const s=stats(),no=s.known.filter(d=>d.st==='신청 없음'),z=s.grades.slice(0,6).filter(g=>g.q>0&&!g.who[0].length);
  $('#rlead').textContent=`초등 ${s.el.length}명, 유치원 ${s.ki.length}명 기준입니다.`+(s.miss.length?` 미제출: ${s.miss.map(m=>m.name).join(', ')}`:'');
  $('#stats').innerHTML=[[people().length,'제출한 희망서'],[S.roster.length?s.miss.length:'–',S.roster.length?'미제출':'미제출 (명단을 넣으면 표시)'],[z.length,z.length?`1희망자가 없는 학년: ${z.map(g=>g.g).join(', ')}`:'1희망자가 없는 학년'],[no.length,no.length?`신청 없는 업무: ${no.slice(0,3).map(d=>d.name).join(', ')}${no.length>3?' 외':''}`:'신청 없는 업무']].map(([a,b])=>`<div class="stat"><b>${a}</b><span>${esc(b)}</span></div>`).join('');
  const heat=(n,mx)=>n?`style="background:rgba(var(--heat),${(.08+.42*n/mx).toFixed(2)})"`:'';
  const mg=Math.max(1,...s.grades.flatMap(g=>g.who.map(w=>w.length)));
  $('#rg').innerHTML=`<table><tr><th>학년</th><th>학급 수</th>${R6.map(i=>`<th>${i+1}희망</th>`).join('')}<th>차이</th></tr>${s.grades.map(g=>{const x=g.q==null?null:g.who[0].length-g.q;return`<tr><td class="nm">${esc(g.g)}</td><td>${g.q??'–'}</td>${g.who.map(w=>`<td class="h" ${heat(w.length,mg)} title="${esc(w.join(', '))}">${w.length}</td>`).join('')}<td class="${x>0?'red':x<0?'org':''}">${x==null?'–':x>0?'+'+x:x}</td></tr>`}).join('')}</table>`;
  $('#rgn').innerHTML=`<table><tr><th>학년</th>${R6.map(i=>`<th class="l">${i+1}희망</th>`).join('')}</tr>${s.grades.map(g=>`<tr><td class="nm">${esc(g.g)}</td>${g.who.map(w=>`<td class="l">${esc(w.join(', '))}</td>`).join('')}</tr>`).join('')}</table>`;
  $('#rd').innerHTML=`<table><tr><th class="l">업무</th>${R6.map(i=>`<th>${i+1}</th>`).join('')}<th class="l">희망자 (순위)</th><th class="l">보직 희망</th><th>상태</th></tr>${s.duties.map(d=>`<tr><td class="l nm">${esc(d.name)}${d.alt?` <span class="sm">${esc(d.alt)}</span>`:''}</td>${d.n.map(n=>`<td class="h" ${heat(n,6)}>${n||'<span class="sm">0</span>'}</td>`).join('')}<td class="l sm">${esc(d.who.flatMap((w,k)=>w.map(n=>`${n}(${k+1})`)).join(', '))}</td><td class="l">${esc(d.bo.join(', '))}</td><td><span class="pill ${stc(d.st)}">${d.st}</span></td></tr>`).join('')}</table>`;
  const bo=people().filter(p=>p.boYn==='○'),je=people().filter(p=>p.jeYn==='○');
  $('#rb').innerHTML=`<table><tr><th>구분</th><th>성명</th><th class="l">희망</th><th>학년 1희망</th></tr>${[...bo.map(p=>['보직',p,p.bo]),...je.map(p=>['전담',p,p.je])].map(([a,p,l])=>`<tr><td>${a}</td><td class="nm">${esc(p.name)}</td><td class="l">${esc(l.join(', ')||'(적지 않음)')}</td><td>${esc(p.g[0])}</td></tr>`).join('')||'<tr><td colspan="4">희망자가 없습니다</td></tr>'}</table>`;
  $('#rhc').hidden=!s.heads.length;const wr=(d,a,b)=>d.who.slice(a,b).flatMap((w,k)=>w.map(n=>`${n}(${a+k+1})`)).join(', ');
  $('#rh').innerHTML=`<table><tr><th class="l">부장</th><th class="l">보직 희망란</th><th class="l">업무 희망란 (순위)</th></tr>${s.heads.map(d=>`<tr><td class="l nm">${esc(d.name)}${d.alt?` <span class="sm">${esc(d.alt)}</span>`:''}</td><td class="l">${esc(d.bo.join(', '))||'<span class="sm">없음</span>'}</td><td class="l">${esc(wr(d,0,6))||'<span class="sm">없음</span>'}</td></tr>`).join('')}</table>${s.noHead.length?`<p class="sm" style="margin:12px 0 0">보직을 희망했지만 어느 부장인지 알 수 없는 사람: ${esc(s.noHead.join(', '))}</p>`:''}`;
  renderCon(s.con);
  $('#rkc').hidden=!s.ki.length;
  $('#rk').innerHTML=`<table><tr><th>성명</th><th>구분</th>${R6.map(i=>`<th>${i+1}희망</th>`).join('')}</tr>${s.ki.map(p=>`<tr><td class="nm" rowspan="2">${esc(p.name)}</td><td>연령</td>${p.g.map(x=>`<td>${esc(x)}</td>`).join('')}</tr><tr><td>업무</td>${p.d.map(x=>`<td>${esc(duty(x,K))}</td>`).join('')}</tr>`).join('')}</table>`;
  renderTags();
}
function renderRule(){
  $('#conOn').checked=S.con;$('#conB').hidden=!S.con;
  $('#rules').innerHTML=S.rule.map((r,i)=>`<div class="rule" data-r="${i}"><b>${r.on?S.rule.slice(0,i+1).filter(x=>x.on).length:'–'}</b><span>${RULE[r.k][1]}${r.k==='grade'?`<input data-go value="${esc(S.gorder)}" aria-label="학년 순서">`:''}</span><button data-up aria-label="${RULE[r.k][0]} 위로"${i?'':' disabled'}>↑</button><button data-dn aria-label="${RULE[r.k][0]} 아래로"${i<S.rule.length-1?'':' disabled'}>↓</button><label class="sw"><input type="checkbox" data-on${r.on?' checked':''} aria-label="${RULE[r.k][0]} 사용"></label></div>`).join('')}
function renderCon(c){if(!c)return;const nm=L=>L.map(x=>x.n).join(', '),R=[...c.grades.map(x=>({...x,t:'학년'})),...c.duties.map(x=>({...x,t:'업무'}))].filter(x=>x.L.length>x.seat);
  const odd=c.all.filter(x=>onRules().some(r=>r.k==='grade'?!recentOf(x.p):!x.p[r.k]||oddCar(x.p[r.k]))).map(x=>x.n);
  $('#conR').innerHTML=(odd.length?`<div class="msg org">경력이나 올해 담당 학년이 비어 있거나 표기가 특이합니다. 희망서를 확인하세요: ${esc(odd.join(', '))}</div>`:'')+(R.length?`<div class="sc"><table><tr><th class="l">경합</th><th>희망 / 자리</th><th class="l">우선 대상</th><th class="l">동순위 협의</th><th>가른 기준</th></tr>${R.map(x=>`<tr><td class="l nm">${esc(x.name)} <span class="sm">${x.k+1}희망</span></td><td class="h">${x.L.length} / ${x.seat}</td><td class="l">${esc(nm(x.win))}</td><td class="l org">${x.tie.length?esc(nm(x.tie))+` 중 ${x.left}명`:''}</td><td>${esc(x.why)}</td></tr>`).join('')}</table></div>`:'<p class="sm">자리보다 희망자가 많은 곳이 없습니다.</p>')}
function renderTags(){$('#rt').innerHTML=`<table><tr><th class="l">분류</th><th>인원</th><th class="l">해당 교사</th></tr>${TAGS.map(t=>{const w=people().filter(p=>p.tags.has(t)).map(p=>p.name);return`<tr><td class="l nm">${t}</td><td class="h">${w.length}</td><td class="l">${esc(w.join(', '))}</td></tr>`}).join('')}</table>`}

/* ---------- 엑셀 ---------- */
const CL=n=>{let s='';for(;n;n=(n-1-(n-1)%26)/26)s=String.fromCharCode(65+(n-1)%26)+s;return s};
async function save(wb,name){const b=await wb.xlsx.writeBuffer();dl(new Blob([b],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),name)}
function dl(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20000)}
const FN='맑은 고딕',NAVY='FF1F3864',th={style:'thin',color:{argb:'FFBFBFBF'}},BD={top:th,left:th,bottom:th,right:th},fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}}),bgf=c=>({type:'pattern',pattern:'solid',bgColor:{argb:c}});
function buildXlsx(inc){
  const s=stats(),wb=new ExcelJS.Workbook();wb.calcProperties.fullCalcOnLoad=true;const Y=S.year,by='업무희망서 '+people().length+'건 기준 · 초등 '+s.el.length+'명, 유치원 '+s.ki.length+'명';
  const sheet=(n,t,sub,w)=>{const ws=wb.addWorksheet(n,{views:[{showGridLines:false}],pageSetup:{orientation:'landscape',paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0}});ws.getCell('A1').value=t;ws.getCell('A1').font={name:FN,size:15,bold:true,color:{argb:NAVY}};ws.getCell('A2').value=sub;ws.getCell('A2').font={name:FN,size:10,color:{argb:'FF595959'}};ws.getRow(1).height=26;w.forEach((x,i)=>ws.getColumn(i+1).width=x);return ws};
  const put=(ws,r,c,v,o={})=>{const x=ws.getCell(r,c);x.value=v===''?null:v;x.border=BD;x.font={name:FN,size:10,bold:!!(o.h||o.b),color:{argb:o.h?'FFFFFFFF':o.col||'FF000000'}};x.alignment={horizontal:o.l?'left':'center',vertical:'middle',wrapText:true};if(o.h)x.fill=fill(NAVY);else if(o.f)x.fill=fill(o.f);if(o.nf)x.numFmt=o.nf;return x};
  const head=(ws,r,hs,c0=1)=>{hs.forEach((h,i)=>put(ws,r,c0+i,h,{h:1}));ws.getRow(r).height=32};
  const sec=(ws,r,t,c=1)=>{const x=ws.getCell(r,c);x.value=t;x.font={name:FN,size:12,bold:true,color:{argb:NAVY}};ws.getRow(r).height=24};
  const memo=(ws,r,t)=>{const x=ws.getCell(r,1);x.value=t;x.font={name:FN,size:10,color:{argb:'FF595959'}}};
  const F=(f,v)=>({formula:f,result:v}),rk=R6.map(i=>`${i+1}희망`),sum=a=>a.reduce((x,y)=>x+y,0);
  const heat=(ws,ref)=>ws.addConditionalFormatting({ref,rules:[{type:'colorScale',priority:9,cfvo:[{type:'num',value:0},{type:'max'}],color:[{argb:'FFFFFFFF'},{argb:'FF6FA8DC'}]}]});
  const cf=(ws,ref,...L)=>ws.addConditionalFormatting({ref,rules:L.map(([f,c],i)=>({type:'expression',priority:i+1,formulae:[f],style:{fill:bgf(c)}}))});
  const nmH=(w,per)=>Math.max(20,16*Math.max(1,...w.map(x=>Math.ceil(x.length/per)))+4);
  const S0=sheet('요약',`${Y}학년도 학년·업무 희망 요약`,by,[16,12,12,12,12,12,12,42]);
  const SU=sheet('업무별 신청 현황','업무별 신청 현황','업무분장표에서 담당자를 정해야 하는 업무 기준. 보직 희망란에 적은 것도 함께 표시',[6,17,20,9,7,7,7,7,7,7,9,8,20,44,17]);
  const SX=s.con?sheet('경합 조정','경합 조정 기준과 적용 결과','같은 희망 순위에 여러 명이 몰렸을 때 적용. 특수학급, 부장, 유치원에는 적용하지 않았습니다',[16,14,13,14,13,13,46,22,24]):null;
  const SG=sheet('학년 희망','학년 희망 순위별 통계','특수학급 희망은 뺐습니다. 인원수는 [개인별 희망] 시트에서 자동 계산',[12,17,17,17,17,17,17,11,12,12]);
  const SD=sheet('업무 희망','업무 희망 순위별 통계','업무 희망란에 적은 것만 셉니다. 인원수는 [개인별 희망] 시트에서 자동 계산',[17,18,18,18,18,18,18,12,12]);
  const SB=sheet('보직·전담 희망','보직교사 및 교과전담 희망','희망 여부에 ○ 표시한 사람',[20,16,36,24,20]);
  const SK=s.ki.length?sheet('유치원','유치원 희망',`교사 ${s.ki.length}명`,[14,18,18,18,18,18,18,14]):null;
  const SW=sheet('편성 작업표','편성 작업표','노란 칸에 배정 학년과 업무를 고르면 몇 희망인지, 남은 자리와 담당자가 없는 업무가 자동 표시됩니다. 예) 본인 1희망 학년을 고르면 "1희망"',[5,10,12,8,8,8,8,8,8,12,10,15,15,15,15,15,15,17,10,24,3,10,8,8,10]);
  const SP=sheet('개인별 희망','개인별 희망 원자료','업무명은 업무 목록 기준으로 통일했습니다',[5,10,13,...R6.map(()=>9),...R6.map(()=>15),9,24,9,20,9,9]);
  const SN=inc?sheet('참고사항 분류','인사 참고사항 분류 (관리자용)','개인 사정이 담긴 시트입니다. 다른 사람과 파일을 나눌 때는 이 시트와 [편성 작업표]의 참고 열을 지우세요.',[14,...TAGS.map(()=>13),44]):null;
  // 개인별
  const n=s.el.length,e=4+Math.max(n,1),pos=nm=>S.roster.find(r=>r.name===nm)?.pos||'';
  head(SP,4,['순','성명','담당',...rk.map(x=>'학년\n'+x),...rk.map(x=>'업무\n'+x),'보직\n희망','희망 부장','전담\n희망','희망 교과','총교육\n경력','현임교\n경력']);
  s.el.forEach((p,i)=>{[i+1,p.name,pos(p.name),...p.g,...p.d.map(x=>duty(x,E)),p.boYn,p.bo.join(', '),p.jeYn,p.je.join(', '),p.car,p.cur].forEach((v,c)=>put(SP,5+i,c+1,v,{b:c===1,f:c===3||c===9?'FFEAF1FB':0}));SP.getRow(5+i).height=30});
  SP.views=[{state:'frozen',xSplit:2,ySplit:4,showGridLines:false}];memo(SP,e+2,'"미기재"는 희망 여부 표시를 확인하지 못한 경우입니다. 빈칸은 희망서에 적지 않은 순위입니다.');
  const RG=k=>`'개인별 희망'!$${CL(4+k)}$5:$${CL(4+k)}$${e}`,RD=k=>`'개인별 희망'!$${CL(10+k)}$5:$${CL(10+k)}$${e}`;
  // 학년
  sec(SG,4,'1. 인원수');head(SG,5,['학년',...rk,'학급 수','1희망-학급 수','1~2희망 합계']);const gN=s.grades.length,gT=6+gN;
  s.grades.forEach((g,i)=>{const r=6+i,c=g.who.map(w=>w.length);put(SG,r,1,g.g,{b:1});R6.forEach(k=>put(SG,r,2+k,F(`COUNTIF(${RG(k)},$A${r})`,c[k])));put(SG,r,8,g.q??'-');put(SG,r,9,g.q==null?'-':F(`B${r}-H${r}`,c[0]-g.q),{b:1,nf:'+0;-0;0'});put(SG,r,10,F(`B${r}+C${r}`,c[0]+c[1]));SG.getRow(r).height=20});
  put(SG,gT,1,'계',{b:1,f:'FFF2F2F2'});for(let c=2;c<11;c++){const v=c<8?sum(s.grades.map(g=>g.who[c-2].length)):c===8?sum(S.quota):sum(s.grades.map(g=>g.who[0].length+g.who[1].length));put(SG,gT,c,c===9?'-':F(`SUM(${CL(c)}6:${CL(c)}${gT-1})`,v),{b:1,f:'FFF2F2F2'})}
  heat(SG,`B6:G${gT-1}`);sec(SG,gT+2,'2. 순위별 희망자 명단');head(SG,gT+3,['학년',...rk]);
  s.grades.forEach((g,i)=>{const r=gT+4+i;put(SG,r,1,g.g,{b:1});g.who.forEach((w,k)=>put(SG,r,2+k,w.join(', '),{l:1,f:k?0:'FFEAF1FB'}));SG.getRow(r).height=nmH(g.who,2)});
  memo(SG,gT+5+gN,'명단은 고정된 글자라 원자료를 고쳐도 자동으로 바뀌지 않습니다.');
  // 업무 희망
  const D=[...s.duties].sort((a,b)=>{for(const k of R6)if(a.n[k]!==b.n[k])return b.n[k]-a.n[k];return 0}),dN=D.length,dT=6+dN;
  sec(SD,4,'1. 인원수');head(SD,5,['업무',...rk,'1~3희망 합계','전체 합계']);
  D.forEach((d,i)=>{const r=6+i;put(SD,r,1,d.name,{b:1});R6.forEach(k=>put(SD,r,2+k,F(`COUNTIF(${RD(k)},$A${r})`,d.n[k])));put(SD,r,8,F(`SUM(B${r}:D${r})`,d.t3),{b:1});put(SD,r,9,F(`SUM(B${r}:G${r})`,d.tot));SD.getRow(r).height=20});
  put(SD,dT,1,'계',{b:1,f:'FFF2F2F2'});for(let c=2;c<10;c++)put(SD,dT,c,F(`SUM(${CL(c)}6:${CL(c)}${dT-1})`,sum(D.map(d=>c<8?d.n[c-2]:c===8?d.t3:d.tot))),{b:1,f:'FFF2F2F2'});
  heat(SD,`B6:G${dT-1}`);sec(SD,dT+2,'2. 순위별 희망자 명단');head(SD,dT+3,['업무',...rk]);
  D.forEach((d,i)=>{const r=dT+4+i;put(SD,r,1,d.name,{b:1});d.who.forEach((w,k)=>put(SD,r,2+k,w.join(', '),{l:1,f:k?0:'FFEAF1FB'}));SD.getRow(r).height=nmH(d.who,2)});
  // 신청 현황
  const U=s.duties,u=5+U.length;sec(SU,4,`1. 초등 업무 ${U.length}개`);head(SU,5,['순','부서','업무명','구분',...rk,'1~3희망\n합계','전체\n합계','보직 희망자','업무 희망자 (희망 순위)','신청 상태']);
  U.forEach((d,i)=>{const r=6+i,w=d.who.flatMap((x,k)=>x.map(m=>`${m}(${k+1})`)).join(', ');[isNaN(+d.no)||!d.no?d.no:+d.no,d.dept,d.name,d.type].forEach((v,c)=>put(SU,r,c+1,v,{b:c===2}));R6.forEach(k=>put(SU,r,5+k,F(`COUNTIF(${RD(k)},$C${r})`,d.n[k])));put(SU,r,11,F(`SUM(E${r}:G${r})`,d.t3),{b:1});put(SU,r,12,F(`SUM(E${r}:J${r})`,d.tot),{b:1});put(SU,r,13,d.bo.join(', '),{l:1});put(SU,r,14,w,{l:1});
    put(SU,r,15,F(`IF(L${r}=0,IF(M${r}="","신청 없음","보직 희망만"),IF(K${r}=0,"4희망 이하만",IF(E${r}=0,"1희망 없음",IF(E${r}=1,"1희망 1명","1희망 "&E${r}&"명 경합"))))`,d.st),{b:1});SU.getRow(r).height=Math.max(22,16*Math.ceil(w.length/30)+6)});
  cf(SU,`O6:O${u}`,...[['신청 없음','FFF4B6B6'],['보직 희망만','FFFCE4D6'],['4희망 이하만','FFFCE4D6'],['1희망 없음','FFFFF2CC']].map(([v,c])=>[`$O6="${v}"`,c]));heat(SU,`E6:J${u}`);SU.views=[{state:'frozen',xSplit:3,ySplit:5,showGridLines:false}];
  const wide=(ws,r,a,b,v,o)=>{for(let c=a;c<=b;c++)put(ws,r,c,'',o);ws.mergeCells(r,a,r,b);ws.getCell(r,a).value=v===''?null:v};
  let q=u+2;sec(SU,q,'2. 신청 상태별 업무');wide(SU,q+1,1,2,'신청 상태',{h:1});put(SU,q+1,3,'업무 수',{h:1});wide(SU,q+1,4,15,'해당 업무',{h:1});
  ['신청 없음','보직 희망만','4희망 이하만','1희망 없음','1희망 1명','1희망 경합'].forEach((v,i)=>{const r=q+2+i,x=/경합/.test(v),L=U.filter(d=>x?/경합/.test(d.st):d.st===v);wide(SU,r,1,2,v,{});put(SU,r,3,F(`COUNTIF($O$6:$O$${u},"${x?'*경합':v}")`,L.length),{b:1});wide(SU,r,4,15,L.map(d=>d.name).join(', '),{l:1});SU.getRow(r).height=Math.max(22,16*Math.ceil(L.map(d=>d.name).join(', ').length/85)+6)});q+=9;
  const list=(t,arr)=>{if(!arr.length)return;sec(SU,q,t);head(SU,q+1,['순','부서','업무명','구분']);wide(SU,q+1,5,15,'희망자 (희망 순위)',{h:1});arr.forEach((d,i)=>{const r=q+2+i;[d.no,d.dept,d.name,d.type].forEach((v,c)=>put(SU,r,c+1,v));wide(SU,r,5,15,d.who.flatMap((x,k)=>x.map(m=>`${m}(${k+1})`)).join(', ')+(d.bo.length?` / 보직: ${d.bo.join(', ')}`:''),{l:1});SU.getRow(r).height=30});q+=arr.length+3};
  list('3. 담당 직위가 정해진 업무',s.fixed);if(s.ki.length)list('4. 유치원 업무',s.kd);
  // 보직 전담
  let r=4;if(s.heads.length){sec(SB,r,`1. ${s.heads.length}부장별 희망자`);head(SB,r+1,['부장','분장표 업무','보직 희망란에 적은 사람','업무 희망란\n1~3희망','업무 희망란\n4~6희망']);r+=2;const w=(d,a,b)=>d.who.slice(a,b).flatMap((x,k)=>x.map(n=>`${n}(${a+k+1})`)).join(', ');s.heads.forEach(d=>{[d.name,d.alt||'',d.bo.join(', '),w(d,0,3),w(d,3,6)].forEach((v,c)=>put(SB,r,c+1,v,{b:!c}));SB.getRow(r++).height=30});memo(SB,r,'괄호 안은 희망 순위입니다.'+(s.noHead.length?' 어느 부장인지 알 수 없는 사람: '+s.noHead.join(', '):''));r+=2}
  [['2. 보직교사 희망','희망 부장',people().filter(p=>p.boYn==='○'),'bo'],['3. 교과전담 희망','희망 교과 (적은 순서)',s.el.filter(p=>p.jeYn==='○'),'je']].forEach(([t,h,L,k])=>{sec(SB,r,t);head(SB,r+1,['성명','담당',h,'학년 1희망','업무 1희망']);r+=2;L.forEach(p=>{[p.name,pos(p.name)||p.kind,p[k].join(', ')||'(적지 않음)',p.g[0],duty(p.d[0],p.kind)].forEach((v,c)=>put(SB,r,c+1,v,{b:!c}));SB.getRow(r++).height=22});r++});
  const bl=people().filter(p=>p.boYn==='미기재'||(p.kind===E&&p.jeYn==='미기재')).map(p=>p.name);if(bl.length)memo(SB,r,'희망 여부 미기재(보직 또는 전담): '+bl.join(', '));
  if(SK){sec(SK,4,'1. 연령 희망');head(SK,5,['성명',...rk]);s.ki.forEach((p,i)=>[p.name,...p.g].forEach((v,c)=>put(SK,6+i,c+1,v,{b:!c})));const a=8+s.ki.length;sec(SK,a,'2. 업무 희망');head(SK,a+1,['성명',...rk,'보직 희망']);s.ki.forEach((p,i)=>{[p.name,...p.d.map(x=>duty(x,K)),p.boYn].forEach((v,c)=>put(SK,a+2+i,c+1,v,{b:!c}));SK.getRow(a+2+i).height=30})}
  // 작업표
  const isK=x=>/유치|세반|원장/.test(x.pos||''),noDuty=x=>/교장|교감|상담|보건|영양|행정|실무|주무|조리|돌봄|전담사/.test(x.pos||'');
  const W=[...s.el.map((p,i)=>({name:p.name,pos:pos(p.name),p,q:5+i})),...s.miss.filter(x=>!isK(x)&&!noDuty(x)).map(x=>({name:x.name,pos:x.pos}))],z=4+Math.max(W.length,1);
  head(SW,4,['순','성명','담당',...rk.map(x=>'학년\n'+x),'배정 학년','학년\n희망순위',...rk.map(x=>'업무\n'+x),'배정 업무','업무\n희망순위',inc?'참고':'비고']);
  W.forEach((w,i)=>{const r=5+i;put(SW,r,1,i+1);put(SW,r,2,w.name,{b:1});put(SW,r,3,w.pos);R6.forEach(k=>{put(SW,r,4+k,w.p?F(`'개인별 희망'!${CL(4+k)}${w.q}&""`,w.p.g[k]):k?'':'미제출',{col:w.p?0:'FFC00000'});put(SW,r,12+k,w.p?F(`'개인별 희망'!${CL(10+k)}${w.q}&""`,duty(w.p.d[k],E)):k?'':'미제출',{col:w.p?0:'FFC00000'})});
    put(SW,r,10,'',{f:'FFFFF2CC'});put(SW,r,18,'',{f:'FFFFF2CC'});[['J',`D${r}:I${r}`,11],['R',`L${r}:Q${r}`,19]].forEach(([a,b,c])=>put(SW,r,c,F(`IF(${a}${r}="","",IF(D${r}="미제출","미제출",IFERROR(MATCH(${a}${r},${b},0)&"희망","희망 외")))`,''),{b:1}));put(SW,r,20,inc&&w.p?w.p.tagText||[...w.p.tags].join(', '):'',{l:1});SW.getRow(r).height=inc&&w.p&&w.p.tagText.length>16?32:22;
    });
  SW.dataValidations.add(`J5:J${z}`,{type:'list',allowBlank:true,showErrorMessage:false,formulae:['"1학년,2학년,3학년,4학년,5학년,6학년,전담,특수학급"']});if(U.length)SW.dataValidations.add(`R5:R${z}`,{type:'list',allowBlank:true,showErrorMessage:false,formulae:[`$V$15:$V$${14+U.length}`]});
  SW.views=[{state:'frozen',xSplit:3,ySplit:4,showGridLines:false}];head(SW,4,['학년','학급 수','배정','남은 자리'],22);
  GR.forEach((g,i)=>{const r=5+i;put(SW,r,22,g,{b:1});put(SW,r,23,S.quota[i]);put(SW,r,24,F(`COUNTIF($J$5:$J$${z},V${r})`,0));put(SW,r,25,F(`W${r}-X${r}`,S.quota[i]),{b:1})});put(SW,11,22,'계',{b:1,f:'FFF2F2F2'});['W','X','Y'].forEach((c,i)=>put(SW,11,23+i,F(`SUM(${c}5:${c}10)`,i===1?0:sum(S.quota)),{b:1,f:'FFF2F2F2'}));
  sec(SW,13,'업무별 배정 확인',22);wide(SW,14,22,24,'업무',{h:1});put(SW,14,25,'배정 인원',{h:1});
  U.forEach((d,i)=>{const r=15+i;wide(SW,r,22,24,d.name,{});put(SW,r,25,F(`COUNTIF($R$5:$R$${z},V${r})`,0));if(!SW.getRow(r).height)SW.getRow(r).height=22});
  cf(SW,'Y5:Y10',['Y5<0','FFF4B6B6']);if(U.length)cf(SW,`Y15:Y${14+U.length}`,['Y15=0','FFFFF2CC']);cf(SW,`K5:K${z}`,['K5="희망 외"','FFF4B6B6']);cf(SW,`S5:S${z}`,['S5="희망 외"','FFF4B6B6']);
  if(SX){const c=s.con,on=onRules(),nm=L=>L.map(x=>x.n).join(', '),ord=L=>L.map(x=>`${x.n}(${x.rank})`).join(', ');
    sec(SX,4,'1. 배정 기준');put(SX,5,1,'순위',{h:1});wide(SX,5,2,7,'기준',{h:1});
    [['먼저','희망 순위가 높은 사람 (1희망자가 2희망자보다 우선)'],...on.map((x,i)=>[`${i+1}순위`,RULE[x.k][x.k==='grade'?0:1]+(x.k==='grade'?`: ${gtok().join(' > ')}`:'')]),['같으면','동순위로 표시. 협의가 필요합니다']].forEach(([a,b],i)=>{put(SX,6+i,1,a,{b:1});wide(SX,6+i,2,7,b,{l:1});SX.getRow(6+i).height=22});
    let q=9+on.length;sec(SX,q,'2. 교사별 우선순위');head(SX,q+1,['성명','담당','본교 경력\n(개월)','올해 담당','담당 순서','본시·군 경력\n(개월)','희망서에 적힌 경력 (년.월)','우선순위','총교육경력\n(개월)']);
    const f0=q+2,f1=f0+Math.max(c.all.length,1)-1,COL={cur:['C','>'],grade:['E','<'],city:['F','>'],car:['I','>']},rg=x=>`$${x}$${f0}:$${x}$${f1}`;
    c.all.forEach((x,i)=>{const w=f0+i,p=x.p,eq=[],T=on.map(o=>{const[a,op]=COL[o.k],t=`COUNTIFS(${[...eq,`${rg(a)},"${op}"&${a}${w}`].join(',')})`;eq.push(`${rg(a)},${a}${w}`);return t});
      [x.n,pos(x.n),mon(p.cur),recentOf(p)||'확인 필요',gradeOrd(p),mon(p.city),`본교 ${p.cur||'미기재'} · 본시 ${p.city||'미기재'} · 총 ${p.car||'미기재'}`,F(['1',...T].join('+'),x.rank),mon(p.car)].forEach((v,k)=>put(SX,w,k+1,v,{b:!k||k===7}));SX.getRow(w).height=22});
    memo(SX,f1+1,'경력은 희망서에 본인이 적은 값입니다. 결정에 쓰기 전에 인사기록과 맞춰 보세요. 미기재는 0개월로 계산했습니다.');
    const tbl=(t,L,h)=>{sec(SX,q,t);['학년·업무',h,'희망 인원'].forEach((v,i)=>put(SX,q+1,i+1,v,{h:1}));wide(SX,q+1,4,6,'우선 대상',{h:1});['기준 순서 (괄호는 우선순위)','동순위 협의','순서를 가른 기준'].forEach((v,i)=>put(SX,q+1,7+i,v,{h:1}));q+=2;L.forEach(x=>{put(SX,q,1,x.name,{b:1});put(SX,q,2,h==='학급 수'?x.seat:x.k<0?'-':`${x.k+1}희망`);put(SX,q,3,x.L.length);wide(SX,q,4,6,nm(x.win)||(x.L.length?'협의 필요':'없음'),{l:1,b:1});put(SX,q,7,ord(x.L),{l:1});put(SX,q,8,x.tie.length?`${nm(x.tie)} 중 ${x.left}명`:'',{l:1,f:x.tie.length?'FFFFF2CC':0});put(SX,q,9,x.why);SX.getRow(q).height=Math.max(24,16*Math.ceil(ord(x.L).length/30)+6);q++});q++};
    q=f1+3;tbl('3. 학년 1희망 경합',c.grades,'학급 수');tbl('4. 업무 경합 (부장 제외, 가장 높은 희망 순위끼리 비교)',c.duties,'희망 순위');
    memo(SX,q-1,'한 사람이 여러 업무의 우선 대상이 될 수 있습니다. 본인 희망 순위가 높은 업무를 먼저 보고, 나머지는 다음 사람에게 넘깁니다.');q++;
    sec(SX,q,'5. 학년 희망에 기준을 차례로 적용한 예시 (참고용)');['학년','학급 수','배정'].forEach((v,i)=>put(SX,q+1,i+1,v,{h:1}));wide(SX,q+1,4,7,'배정 예시 (괄호는 몇 희망인지)',{h:1});put(SX,q+1,8,'남은 자리',{h:1});q+=2;
    GR.forEach((g,i)=>{const h=c.step.hold.filter(x=>x.g===g).map(x=>`[협의] ${x.names.join(', ')} 중 ${x.n}명(${x.k+1}희망)`);put(SX,q,1,g,{b:1});put(SX,q,2,S.quota[i]);put(SX,q,3,c.step.put[i].length);wide(SX,q,4,7,[...c.step.put[i],...h].join(', '),{l:1});put(SX,q,8,c.step.seat[i]);SX.getRow(q).height=24;q++});
    memo(SX,q++,'배정되지 않은 사람: '+(c.step.un.join(', ')||'없음'));memo(SX,q,'희망 학년만 본 계산입니다. 교과전담, 부장, 개인 사정, 미제출자는 반영하지 않았습니다. 그대로 배정하지 말고 출발점으로만 쓰세요.')}
  if(SN){head(SN,4,['성명',...TAGS,'표시 문구']);const L=people().filter(p=>p.tags.size);L.forEach((p,i)=>{const r=5+i;put(SN,r,1,p.name,{b:1});TAGS.forEach((t,k)=>put(SN,r,2+k,p.tags.has(t)?'○':''));put(SN,r,9,p.tagText,{l:1});SN.getRow(r).height=24});const r=5+L.length;put(SN,r,1,'계',{b:1,f:'FFF2F2F2'});TAGS.forEach((t,k)=>put(SN,r,2+k,L.length?F(`COUNTIF(${CL(2+k)}5:${CL(2+k)}${r-1},"○")`,L.filter(p=>p.tags.has(t)).length):0,{b:1,f:'FFF2F2F2'}));put(SN,r,9,'',{f:'FFF2F2F2'});memo(SN,r+2,'원문은 옮기지 않았습니다. 자세한 내용은 희망서 원본에서 확인하세요.')}
  // 요약
  sec(S0,4,'1. 학년별 1희망과 학급 수');head(S0,5,['학년','학급 수','1희망','차이','2희망','3희망','1~2희망','1희망자']);
  s.grades.slice(0,6).forEach((g,i)=>{const r=6+i,c=g.who.map(w=>w.length);[g.g,F(`'학년 희망'!H${r}`,g.q),F(`'학년 희망'!B${r}`,c[0]),F(`C${r}-B${r}`,c[0]-g.q),F(`'학년 희망'!C${r}`,c[1]),F(`'학년 희망'!D${r}`,c[2]),F(`C${r}+E${r}`,c[0]+c[1]),g.who[0].join(', ')||'없음'].forEach((v,k)=>put(S0,r,k+1,v,{b:!k||k===3,l:k===7,nf:k===3?'+0;-0;0':0}));S0.getRow(r).height=nmH([g.who[0]],7)});
  cf(S0,'D6:D11',['D6>0','FFF4B6B6'],['D6<0','FFCFE2F3']);S0.pageSetup.fitToHeight=1;
  sec(S0,13,'2. 1희망이 두 명 이상인 업무');head(S0,14,['업무','1희망','2희망','3희망']);wide(S0,14,5,7,'1~3희망',{h:1});put(S0,14,8,'1희망자',{h:1});
  const tp=D.filter(d=>d.n[0]>1);tp.forEach((d,i)=>{const r=15+i,x=6+D.indexOf(d);[d.name,...[0,1,2].map(k=>F(`'업무 희망'!${CL(2+k)}${x}`,d.n[k]))].forEach((v,k)=>put(S0,r,k+1,v,{b:!k}));wide(S0,r,5,7,F(`'업무 희망'!H${x}`,d.t3),{});put(S0,r,8,d.who[0].join(', '),{l:1});S0.getRow(r).height=nmH([d.who[0]],7)});
  r=16+tp.length;sec(S0,r,'3. 편성 전 확인할 점');const pick=st=>U.filter(d=>d.st===st).map(d=>d.name).join(', '),gz=s.grades.slice(0,6).filter(g=>g.q>0&&!g.who[0].length).map(g=>g.g);
  [pick('신청 없음')&&'신청이 없는 업무: '+pick('신청 없음'),pick('보직 희망만')&&'업무란에는 없고 보직 희망만 있는 업무: '+pick('보직 희망만'),pick('4희망 이하만')&&'4희망 이하로만 적힌 업무: '+pick('4희망 이하만'),gz.length&&'1희망자가 없는 학년: '+gz.join(', '),s.miss.length&&`희망서 미제출 ${s.miss.length}명: `+s.miss.map(m=>m.name+(m.pos?`(${m.pos})`:'')).join(', '),bl.length&&'보직 또는 전담 희망 여부 미기재: '+bl.join(', ')].filter(Boolean).forEach((t,i)=>{const x=r+1+i;S0.mergeCells(x,1,x,8);const c=S0.getCell(x,1);c.value='• '+t;c.font={name:FN,size:10};c.alignment={wrapText:true,vertical:'middle'};S0.getRow(x).height=Math.max(22,16*Math.ceil(t.length/75)+6)});
  return wb;
}
async function formXlsx(){
  const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('입력표');ws.addRow(XH);ws.addRow(['(예시)김하늘','초등','4학년','3학년','2학년','','','','창의인성','독서','','','','','○','정보과학교육부장','×','','','육아시간 사용 예정','7.00','1.00','4.00','2학년']);
  XH.forEach((h,i)=>{ws.getColumn(i+1).width=i===19?36:/업무|부장|교과|성명/.test(h)?16:11;const c=ws.getCell(1,i+1);c.fill=fill(NAVY);c.font={name:FN,size:10,bold:true,color:{argb:'FFFFFFFF'}};c.alignment={horizontal:'center',vertical:'middle'};ws.getCell(2,i+1).font={name:FN,size:10,italic:true,color:{argb:'FF808080'}}});ws.getRow(1).height=26;ws.views=[{state:'frozen',ySplit:1,xSplit:1}];
  // 명단이 있으면 아직 희망서를 올리지 않은 사람을 미리 채움
  S.roster.filter(r=>!people().some(p=>p.name===r.name)&&!/교장|원장|교감|원감|행정|실무|주무|조리|영양|전담사/.test(r.pos)).forEach((r,i)=>{ws.getCell(3+i,1).value=r.name;ws.getCell(3+i,2).value=/유치|세반|잎반/.test(r.pos)?'유치원':'초등'});
  const wl=wb.addWorksheet('업무 목록'),dn=[...new Set(S.duties.map(d=>d.name).filter(Boolean))];wl.addRow(['업무명']);dn.forEach(n=>wl.addRow([n]));wl.getColumn(1).width=30;
  const dv=(ref,f)=>ws.dataValidations.add(ref,{type:'list',allowBlank:true,showErrorMessage:false,formulae:[f]});
  dv('B3:B62','"초등,유치원"');dv('C3:H62','"1학년,2학년,3학년,4학년,5학년,6학년,전담,특수학급,3세,4세,5세"');if(dn.length)dv('I3:N62',`'업무 목록'!$A$2:$A$${dn.length+1}`);dv('O3:O62','"○,×"');dv('Q3:Q62','"○,×"');
  const g=wb.addWorksheet('안내');['3행부터 한 줄에 한 명씩 적어 주세요. 2행 예시는 지우지 않아도 됩니다.','학년과 업무는 칸을 눌러 목록에서 고르거나 직접 적습니다. 학년은 4처럼 숫자만 적어도 됩니다.','이름만 있고 희망이 빈 줄은 미제출로 봅니다. 지우지 않아도 됩니다.','부장이나 교과가 여러 개면 쉼표로 나눕니다.','인사 참고사항은 분류에만 쓰이고, 결과 엑셀에 원문은 들어가지 않습니다.'].forEach(t=>g.addRow([t]).font={name:FN,size:11});g.getColumn(1).width=80;
  await save(wb,'업무희망서 엑셀 입력표.xlsx');
}

/* ---------- 양식·예시 ---------- */
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function setCell(cell,v){const p=[...cell.el.getElementsByTagName('*')].find(x=>x.localName==='p'),run=kids(p,'run')[0];while(run.firstChild)run.firstChild.remove();const t=run.ownerDocument.createElementNS(run.namespaceURI,'hp:t');t.textContent=v;run.append(t)}
async function makeForm(kind,person){
  const{z,names,docs}=await sections(b64(kind===K?TPL.k:TPL.e)),d=docs[0],off=S.year-2027;
  for(const t of[...d.getElementsByTagName('*')].filter(x=>x.localName==='t'&&!x.children.length)){let s=t.textContent;if(off)s=s.replace(/20(2[4-7])/g,(m,a)=>+('20'+a)+off);if(S.school)s=s.replace('○○초등학교',S.school);if(s!==t.textContent)t.textContent=s}
  if(person)for(const g of tables(d))for(let r=0;r<g.length;r++){const lab=g[r][0],k=nx(lab.t),c=after(g[r],lab),top=g[r-1]?.[0]!==lab;
    if(k==='성명')setCell(c[0],person.name);if(k==='총교육경력'){setCell(c[0],person.car);const i=c.findIndex(x=>nx(x.t)==='현임교경력'),j=c.findIndex(x=>nx(x.t)==='본시경력');setCell(c[i+1],person.cur);if(j>=0)setCell(c[j+1],person.city)}
    if(!top)continue;
    if(k==='학년담임'||k==='희망연령')person.g.forEach((v,i)=>v&&setCell(c[i],v));
    if(k==='업무')person.d.forEach((v,i)=>v&&setCell(c[i],v));if(k==='희망업무'){const n=after(g[r+1],lab);person.d.forEach((v,i)=>v&&n[i]&&setCell(n[i],v))}
    if(k==='보직교사'){setCell(c[0],`희망 여부(${person.boYn})`);person.bo.forEach((v,i)=>c[i+1]&&setCell(c[i+1],kind===K?v:'부장명: '+v))}
    if(k==='교과전담'){setCell(c[0],`희망 여부(${person.jeYn})`);person.je.forEach((v,i)=>setCell(c[i+1],`(${v} 교과)`))}
    if(k.startsWith('인사참고')&&person.note)setCell(c[0],person.note);
    if(person.grad){const i=g[r].findIndex(x=>x&&/^대학원재학/.test(nx(x.t)));if(i>=0)setCell(g[r+1][i],person.grad)}}
  z.file(names[0],new XMLSerializer().serializeToString(d));
  return z.generateAsync({type:'blob',mimeType:'application/hwp+zip',compression:'DEFLATE'});
}
const DEMO=`김하늘|1-1|1 2 3 4 5 6|계기교육,교원연구,교육회복,창의인성|×||×||육아시간 사용 예정입니다.|
이바다|1-2|4 3 1 6 5 2|창의인성,독서교육,학생자치|미||미||9월 출산 예정|
박나무|2-1|2 1 4 3 5 6|계기교육,창의인성,교육회복,문화예술|○|학력향상교육부|×|||
최구름|2-2|2 1 6 5 4 3|창의인성|○|정보과학|○|영어||
정별|2-3|2 1 4 3 6 5|창의인성,계기교육,평가,학적|×||×||육아시간 사용 예정. 친정 어머니 건강이 안 좋으셔서 간병 휴직을 쓸 수 있습니다.|
강노을|3-1|6 4 2 3 1 5|교육회복,교원연구,교육과정지원|○|연구,기초학력|○|영어,체육||
조이슬|3-2|2 4 1 6 3 5|교원연구,교통안전,창의인성,체육교실|×||○|체육,영어|건강 관리로 정기 진료가 있어 전담을 희망합니다. 자녀 초등 입학 예정|
윤단비|3-3|4 2 3 6 1 5|교원연구,창의인성,안전|×||×|||○○대학교 교육대학원 3학기
임솔|4-1|4 3 2|교육회복,계기교육,창의인성|미||미|||
한여울|4-2|2 4 6 3 1 5|평가,학적/체험학습,교육회복|×||×||휴직 계획 없음|
오름|4-3|2 6 4 3 1|창의인성,독서,계기교육,과학|×||×||무릎 재활 중으로 병원에 다닙니다.|
신마루|5-1|2 3 4 1 5 6|교육회복,계기교육,독서|×||×|||○○대학교 대학원 상담교육
권샘|5-2|4 6 2 3 1 5|평가,창의인성,독서|×||×||체육활동이 어렵습니다.|
황들|6-1|6 5 4 3 2 1|계기교육,교육과정지원,체육교육|×||×|||
안가람|6-2|6 4 3 5 2 1|과학,학교방송,학생자치,학교안전|○|진로교육|×||연말 배우자 출산휴가 사용 가능성|
송한결|교과전담|2 4 6 1 3 5|계기교육,교육과정지원,창의인성|○|학력향상, 생활안전교육부장|○|과학,영어|전담을 희망합니다.|
류아라|꽃잎반|5세,4세,3세|원무,연구,안전|○||||육아시간 주 2회 사용, 자녀 본교 재학|
서보라|잎새반|4세,5세,3세|안전,방과후|×|||||`;
async function demo(){
  S.year=S.year||2027;S.school='한빛초등학교';S.quota=[3,3,3,3,2,2];
  S.duties=baseDuties().concat([['35','원무기획','원무부장','부장'],['36','연구,정보,방과후과정','','일반'],['37','안전,보건,유아학비','','일반']].map(([no,name,title,type])=>headFirst({no,dept:'유치원',name,title,type,kind:K})));
  S.dutySrc='예시 목록';S.people=[];S.alias={};
  const P=DEMO.split('\n').map(l=>{const[name,pos,g,d,by,bo,jy,je,note,grad]=l.split('|'),k=/세/.test(g)?K:E,Y=x=>x==='미'||!x?'○, ×':x;return{pos,kind:k,person:newPerson({name,g:k===K?g.split(','):g.split(' ').map(x=>x+'학년'),d:d.split(','),boYn:Y(by),bo:bo?[bo]:[],jeYn:Y(jy),je:je?je.split(','):[],note,grad})}});
  P.forEach((p,i)=>Object.assign(p.person,{cur:['3.00','1.00','2.00','2.00','1.00','3.00'][i%6],city:['5.00','4.00','7.00','3.00','6.00'][i%5],car:['12.00','8.00','15.06','6.00'][i%4]}));
  S.roster=P.map(p=>({name:p.person.name,pos:p.pos})).concat([{name:'문새벽',pos:'1-3'},{name:'배달래',pos:'4-4'},{name:'백송이',pos:'보건교사'}]);
  const files=[];for(const p of P)files.push(new File([await makeForm(p.kind,p.person)],`업무희망서(${p.person.name}).hwpx`));
  setup();await addForms(files);$('#s3').scrollIntoView();
}
function setup(){
  $('#school').value=S.school;$('#year').value=S.year;$('#roster').value=S.roster.map(r=>r.name+(r.pos?', '+r.pos:'')).join('\n');
  $('#quota').innerHTML=GR.map((g,i)=>`<label class="f">${g}<input type="number" min="0" max="20" data-q="${i}" value="${S.quota[i]}"></label>`).join('');renderDuties();
}

/* ---------- 이벤트 ---------- */
const busy=async(b,f)=>{const t=b.textContent;b.disabled=true;b.textContent='처리 중…';try{await f();b.textContent='완료 ✓'}catch(e){console.error(e);b.textContent='실패: 다시 눌러 주세요'}b.disabled=false;setTimeout(()=>b.textContent=t,1800)};
const drop=(box,inp,fn)=>{const d=$(box),f=$(inp);f.addEventListener('change',()=>{const a=[...f.files];f.value='';if(a.length)fn(a)});['dragover','dragenter'].forEach(e=>d.addEventListener(e,x=>{x.preventDefault();d.classList.add('on')}));['dragleave','drop'].forEach(e=>d.addEventListener(e,x=>{x.preventDefault();d.classList.remove('on')}));d.addEventListener('drop',e=>{const a=[...e.dataTransfer.files];if(a.length)fn(a)});d.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f.click()}})};
['dragover','drop'].forEach(e=>addEventListener(e,x=>x.preventDefault()));
drop('#d1','#f1',async fs=>{try{if(!/\.hwpx$/i.test(fs[0].name))throw Error('한글에서 HWPX로 저장해 올려 주세요');const L=parseDuties((await sections(await fs[0].arrayBuffer())).docs);if(!L.length)throw Error('업무가 적힌 표의 제목 칸을 "업무명"으로 바꾼 뒤 다시 올려 주세요');S.duties=L;S.dutySrc=fs[0].name;$('#d1t').textContent=`업무 ${L.length}개를 읽었습니다. 아래에서 확인해 주세요.`;$('#dd').open=true;renderDuties();render()}catch(e){$('#d1t').textContent='읽지 못했습니다: '+(/zip|central/i.test(e.message)?'.hwpx 파일이 맞는지 확인해 주세요':e.message)}});
drop('#d2','#f2',addForms);
$('#go').onclick=()=>$('#s1').scrollIntoView();$('#demo').onclick=e=>busy(e.target,demo);
$('#school').oninput=e=>S.school=e.target.value.trim();$('#year').oninput=e=>S.year=+e.target.value||S.year;
$('#quota').oninput=e=>{S.quota[+e.target.dataset.q]=Math.max(0,+e.target.value||0);if(S.people.length)renderResult()};
$('#roster').onchange=e=>{S.roster=e.target.value.split('\n').map(l=>l.split(/[,\t]/).map(x=>x.trim())).filter(a=>a[0]).map(([name,pos])=>({name:nx(name),pos:pos||''}));sortPeople();render()};
$('#duties').onchange=e=>{const r=e.target.closest('[data-i]');if(r){const d=S.duties[+r.dataset.i],k=e.target.dataset.k;d[k]=e.target.value.trim();if(k==='name')d.title=/부장$/.test(d.name)?d.name:'';render()}};
$('#duties').onclick=e=>{if(e.target.dataset.del!==undefined){S.duties.splice(+e.target.closest('[data-i]').dataset.i,1);renderDuties();render()}};
$('#addD').onclick=()=>{S.duties.push({no:'',dept:'',name:'',title:'',type:'일반',kind:E});renderDuties();$('#duties').lastElementChild.querySelector('[data-k=name]').focus()};
$('#s3').addEventListener('change',e=>{const d=e.target.dataset,P=i=>S.people.find(p=>p.id===+i);
  if(d.use){P(d.use).use=e.target.checked;render()}
  if(d.al!==undefined){if(e.target.value)S.alias[d.al]=e.target.value;else S.alias[d.al]='';render()}
  if(d.tt){P(d.tt).tagText=e.target.value.trim()}
  if(d.e){const[i,k,n]=d.e.split(','),p=P(i),v=e.target.value.trim();if(k==='g')p.g[n]=e.target.value=gradeOf(v,p.kind);else if(k==='d')p.d[n]=v;else p[k]=v;renderResult()}});
$('#notes').onclick=e=>{const d=e.target.dataset.tag;if(!d)return;const[i,t]=d.split(','),p=S.people.find(p=>p.id===+i),on=!p.tags.has(t);on?p.tags.add(t):p.tags.delete(t);e.target.setAttribute('aria-pressed',on);
  const W={'육아시간':/^육아시간$/,'휴직·휴가':/출산|휴직|병가/,'대학원·연수':/대학원|연수|파견/,'자녀':/^자녀/,'건강 배려':/^건강 배려$/,'전담·학년 요청':/전담|학년 요청/,'기타':/원본 확인|^기타$/}[t];
  let a=p.tagText.split(',').map(x=>x.trim()).filter(Boolean);a=on?(a.some(x=>W.test(x))?a:[...a,t==='기타'?'원본 확인':t]):a.filter(x=>!W.test(x)&&x!==t);p.tagText=a.join(', ');document.querySelector(`[data-tt="${i}"]`).value=p.tagText;renderTags()};
document.addEventListener('click',e=>{const k=e.target.dataset?.form;if(k)busy(e.target,async()=>k==='x'?formXlsx():dl(await makeForm(k==='k'?K:E),`${S.year}학년도 업무희망서 ${k==='k'?'유치원':'초등'}.hwpx`))});
$('#xls').onclick=e=>busy(e.target,()=>save(buildXlsx($('#inc').checked),`${S.year}학년도 업무희망서 통계.xlsx`));
$('#reset').onclick=()=>{S.people=[];S.roster=[];S.alias={};S.fail=[];S.school='';S.quota=[3,3,3,3,3,3];S.duties=baseDuties();S.dutySrc='기본 목록';Object.assign(S,ruleInit());setup();renderRule();render();scrollTo(0,0)};
const reRule=()=>{renderRule();if(S.people.length)renderResult()};
$('#conOn').onchange=e=>{S.con=e.target.checked;reRule()};
$('#rules').onchange=e=>{const i=+e.target.closest('[data-r]').dataset.r;if(e.target.dataset.on!==undefined)S.rule[i].on=e.target.checked;else S.gorder=e.target.value.trim()||ruleInit().gorder;reRule()};
$('#rules').onclick=e=>{const d=e.target.dataset,up=d.up!==undefined;if(!up&&d.dn===undefined)return;const i=+e.target.closest('[data-r]').dataset.r,j=i+(up?-1:1);[S.rule[i],S.rule[j]]=[S.rule[j],S.rule[i]];reRule()};
setup();renderRule();
