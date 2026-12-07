'use strict';
const $=id=>document.getElementById(id);
const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
const svg=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const palette={0:'#677b88',1:'#006d62',2:'#335c9d',4:'#a2443b',8:'#996000'};
const labels={0:'Not coded',1:'Speech or writing',2:'Crowd mobilization',4:'Direct mob action',8:'Protective response'};
const bands=['#e0eaed','#c2dce8','#9dc3d3','#649db6','#356f8e','#245677','#183f59'];
const caption=['0','1','2–3','4–5','6–7','8–11','12+'];
const bits=[1,2,4,8];
const band=n=>n===0?0:n===1?1:n<4?2:n<6?3:n<8?4:n<12?5:6;
const lo=1866,hi=1955,years=Array.from({length:hi-lo+1},(_,i)=>lo+i);
const decades=Array.from({length:10},(_,i)=>1860+10*i);
const num=new Intl.NumberFormat('en-US');
const list=(a,k)=>a.reduce((v,r)=>v+r[k],0);
const totals=a=>Object.fromEntries(['episodes','targets','state','mob'].map(k=>[k,list(a,k)]));
const highest=n=>[4,2,8,1].find(k=>n&k)??0;
const periodLabel=(a,b)=>a===b?String(a):a+'–'+b;
const period=(end,w)=>[Math.max(1866,end-w+1),end];
const within=(r,a,b)=>r.year>=a&&r.year<=b;
let D, timer=null, mode='markers', all=true, windowYears=10, selected=null, geoIndex={}, featureNodes={}, previousRows=[];
let chartCache='',yearBars=[],annualVals=[],annualMean=[],annualOverlay,annualCursor,matrixCells=[];
const cumulative=()=>!!$('cumulative').checked;
const shaded=()=>mode==='heat'||mode==='both';
const townOnly=r=>r.precision==='Town/city center';
const hasMarker=r=>!!(r.marker&&r.xy)&&(mode!=='both'||townOnly(r));
const markerKey=r=>mode==='both'&&r.xy?'town|'+r.label+'|'+r.xy.join(','):r.marker;
function bindAction(n,fn){
 n.addEventListener('click',fn);
 n.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}});
}
function filterFull(){
 const kind=$('kind').value,county=$('county').value;
 return D.base.filter(r=>{
   return (!county||county===r.county)&&(kind==='all'||(kind==='0'?r.kind===0:(r.kind&Number(kind))>0));
 });
}
function legend(){
 const p=$('legend');p.replaceChildren();
 const group=(title,ranges)=>{
   const box=el('div');box.className='legend-group';
   if(mode==='both'){const head=el('strong',title);head.className='legend-group-title';box.append(head);}
   for(const [color,txt,klass] of ranges){
     const n=el('span'),dot=el('i');dot.style.background=color;dot.className=klass;
     n.append(dot,document.createTextNode(txt));box.append(n);
   }
   p.append(box);
 };
 if(shaded())group('County totals',bands.map((c,i)=>[c,caption[i],'heatkey']));
 if(mode!=='heat'){
   const ranges=[1,2,4,8,0].map(i=>[palette[i],labels[i],'']);
   if(mode==='markers')ranges.push(['#fff','County-only marker','anchor']);
   group('Town marker colors',ranges);
 }
}
function setupGeos(){
 const map=$('land');map.replaceChildren();const choices=$('county');
 for(const c of D.counties){
   geoIndex[c.id]=c;
   const p=svg('path',{d:c.path,'fill-rule':'evenodd',class:'boundary',tabindex:'0',role:'button','aria-label':c.name});
   const title=svg('title',{});title.textContent=c.name;p.append(title);
   bindAction(p,()=>{selected={type:'county',key:c.id,label:c.name};drawDetail();drawOutline();});
   featureNodes[c.id]=p;map.append(p);
   const opt=el('option',c.name);opt.value=c.id;choices.append(opt);
 }
}
function drawOutline(){
 for(const [k,n] of Object.entries(featureNodes))n.classList.toggle('active',selected&&selected.type==='county'&&selected.key===k);
}
function mapDraw(rows){
 const cCount={},mCount={};
 rows.forEach(r=>{
   if(r.county)cCount[r.county]=(cCount[r.county]||0)+r.episodes;
   if(!hasMarker(r))return;
   const key=markerKey(r);
   const a=mCount[key]??={key,label:r.label,xy:r.xy,kind:0,n:0,precision:r.precision};
   a.kind|=r.kind;a.n+=r.episodes;
 });
 for(const [k,path] of Object.entries(featureNodes)){
   const count=cCount[k]||0, name=geoIndex[k].name;
   path.style.fill=shaded()?bands[band(count)]:'#e0eaed';
   path.setAttribute('aria-label',name+', '+count+' documented episodes in the selected period');
   path.firstChild.textContent=name+' · '+count+' episodes';
 }
 const pts=$('points');pts.replaceChildren();
 if(mode!=='heat')for(const v of Object.values(mCount).sort((a,b)=>b.n-a.n)){
   const kind=highest(v.kind), color=palette[kind],p=v.precision==='County anchor';
   const r=Math.min(13,4+Math.sqrt(v.n)*1.85);
   const g=svg('g',{class:'marker',tabindex:0,role:'button',transform:'translate('+v.xy.join(' ')+')','aria-label':v.label+', '+v.n+' episodes, '+v.precision});
   const tt=svg('title',{});tt.textContent=v.label+' · '+v.n+' episodes · '+v.precision;
   g.append(tt,svg('circle',{class:'halo',r:Math.max(r+6,13)}));
   if(p)g.append(svg('rect',{x:-r,y:-r,width:2*r,height:2*r,rx:3,fill:'#f9fcfd',stroke:color,'stroke-width':2.4}));
   else g.append(svg('circle',{r,fill:color,stroke:'#fff','stroke-width':mode==='both'?2.25:1.7,opacity:0.96}));
   if(v.n>1){const tx=svg('text',{y:0,'text-anchor':'middle','dominant-baseline':'central','font-size':v.n>=10?9:10,'font-weight':760,fill:p?color:'#fff','pointer-events':'none'});tx.textContent=v.n;g.append(tx);}
   bindAction(g,()=>{selected={type:'marker',key:v.key,label:v.label,precision:v.precision};drawDetail();drawOutline();});
   pts.append(g);
 }
 $('mapheading').textContent=mode==='both'
   ?(all?'County shading + town markers · all years':cumulative()?'Cumulative county shading + town markers':'County shading + town markers')
   :mode==='heat'?(all?'Episodes by county or city · all years':cumulative()?'Cumulative episodes by county or city':'Episodes by county or city'):(all?'Locations across all years':cumulative()?'Locations through the selected year':'Locations in this window');
 const visible=rows.filter(r=>mode==='both'?r.county||hasMarker(r):mode==='heat'?r.county:hasMarker(r));
 $('mapcount').textContent=num.format(list(visible,'episodes'))+' episodes on map';
 $('geonote').textContent=mode==='both'
   ?'Shading counts all episodes assigned to a county or city, including those shown by town markers. County-only episodes have no marker here. Circles mark approximate town centers, not incident addresses.'
   :mode==='heat'?'Present-day boundaries for orientation. The scale is fixed; historically ambiguous locations may be excluded from shading.':'Circles are approximate town centers, not incident addresses. Hollow squares stand for county-only records. Color shows the most salient documented signal at a marker; see the detail for all signals.';
 drawOutline();
}
function drawDetail(){
 const p=$('detailcounts');p.replaceChildren();
 const rows=selected?previousRows.filter(r=>selected.type==='county'?r.county===selected.key:hasMarker(r)&&markerKey(r)===selected.key):previousRows;
 const c=totals(rows);
 $('detailhead').textContent=selected?.label||($('county').value?geoIndex[$('county').value].name:'Virginia');
 $('detailtext').textContent=selected
   ?(selected.precision==='County anchor'?'County-only placement, not an incident location.':selected.type==='marker'?'Approximate town center, not an incident address.':'Present-day jurisdiction used for orientation.')
   :'Select a marker or county for its counts and location precision.';
 for(const [k,v] of [['Episodes',c.episodes],['People targeted',c.targets],['Speech or writing',list(rows.filter(r=>r.kind&1),'episodes')],['Direct mob action',list(rows.filter(r=>r.kind&4),'episodes')]]){
   const d=el('div');d.append(el('dt',k),el('dd',num.format(v)));p.append(d);
 }
 $('clear').hidden=!selected;
}
function metrics(a){
 const c=totals(a),mapped=list(a.filter(r=>r.xy),'episodes');
 const t=$('totals');t.replaceChildren();
 for(const [label,value] of [['Documented episodes',c.episodes],['People targeted',c.targets],['Mappable locations',mapped],['No mapped location',c.episodes-mapped]]){const box=el('div');box.append(el('b',num.format(value)),el('span',label));t.append(box);}
 const tr=(id,list)=>{const z=$(id);z.replaceChildren();for(const [k,v] of list){const row=el('tr'),h=el('th',k);h.scope='row';row.append(h,el('td',num.format(v)));z.append(row);}};
 const sources=['Dot','Muse','Claude','Direct primary-source review'];
 tr('discovery-counts',sources.map(k=>[k,a.reduce((n,r)=>n+(r.discovery?.[k]||0),0)]));
 tr('signals',[...bits,0].map(k=>[labels[k],list(a.filter(x=>k?x.kind&k:x.kind===0),'episodes')]));
 tr('outcomes',[['Lynched by a mob',c.mob],['Executed by the state',c.state],['No matched fatal outcome',c.targets-c.mob-c.state]]);
}
function trend(a,start,end){
 const vals=decades.map(d=>list(a.filter(x=>within(x,d,d+9)),'episodes'));
 const max=Math.max(...vals,1),root=$('bars');root.replaceChildren();
 for(const [i,d] of decades.entries()){
   const b=el('button'), bar=el('span');bar.style.height=Math.max(2,Math.round(61*vals[i]/max))+'px';
   b.setAttribute('aria-label',d+'s, '+vals[i]+' documented episodes');
   b.title=d+'s · '+vals[i]+' episodes';
   if(d<=end&&d+9>=start)b.classList.add('chosen');
   b.append(bar,el('strong',String(d)));
   b.addEventListener('click',()=>jump(Math.min(hi,d+9),10));root.append(b);
 }
}
const plot={x:45,w:860,top:14,base:206};
const yearX=y=>plot.x+(y-lo)*plot.w/years.length;
function jump(y,width){
 pause();all=false;if(width&&!cumulative())windowYears=width;$('year').value=String(y);draw();
}
function showAll(){pause();all=true;draw();}
function chartBuild(full){
 const root=$('annual');root.replaceChildren();yearBars=[];
 annualVals=Array(years.length).fill(0);
 for(const r of full)if(r.year>=lo&&r.year<=hi)annualVals[r.year-lo]+=r.episodes;
 annualMean=annualVals.map((_,i)=>i<4?null:annualVals.slice(i-4,i+1).reduce((a,b)=>a+b,0)/5);
 const step=Math.max(1,Math.ceil(Math.max(...annualVals)/4)),max=step*4,yOf=n=>plot.base-(plot.base-plot.top)*n/max;
 annualOverlay=svg('rect',{class:'window-ink',y:plot.top,height:plot.base-plot.top});root.append(annualOverlay);
 for(let y=0;y<=max;y+=step){
   root.append(svg('line',{class:'grid',x1:plot.x,y1:yOf(y),x2:plot.x+plot.w,y2:yOf(y)}));
   const t=svg('text',{x:plot.x-7,y:yOf(y)+5,'text-anchor':'end'});t.textContent=y;root.append(t);
 }
 const sw=plot.w/years.length;
 for(const [i,y] of years.entries()){
   const x=yearX(y),n=annualVals[i],barY=yOf(n),g=svg('g',{class:'year-bin'});
   const title=svg('title',{});title.textContent=y+' · '+n+' documented episode'+(n===1?'':'s');
   g.append(title,svg('rect',{class:'count',x:x+1.2,width:sw-2.4,y:barY,height:Math.max(0,plot.base-barY)}),
       svg('rect',{class:'year-hit',x,width:sw,y:plot.top,height:plot.base-plot.top}));
   g.addEventListener('click',()=>jump(y));root.append(g);yearBars.push(g);
   if(y%10===0||y===lo||y===hi){
      if(y===1870)continue;
      const t=svg('text',{x:x+sw/2,y:230,'text-anchor':'middle'});t.textContent=y;root.append(t);
   }
 }
 const line=annualMean.flatMap((n,i)=>n===null?[]:[(yearX(years[i])+sw/2).toFixed(2)+','+yOf(n).toFixed(2)]);
 root.append(svg('polyline',{class:'rolling',points:line.join(' ')}));
 annualCursor=svg('line',{class:'end-ink',y1:plot.top,y2:plot.base,'pointer-events':'none'});root.append(annualCursor);
 const matrix=$('matrix');matrix.replaceChildren();matrixCells=[];
 const heading=el('thead'),h=el('tr'),topic=el('th','Signal');topic.scope='col';h.append(topic);
 for(const d of decades){const t=el('th',String(d)+'s');t.scope='col';h.append(t);matrixCells.push([d,t]);}
 heading.append(h);matrix.append(heading);
 const body=el('tbody');
 for(const kind of [...bits,0]){
   const row=el('tr'),name=el('th',labels[kind]);name.scope='row';row.append(name);
   for(const d of decades){
     const n=list(full.filter(r=>within(r,d,d+9)&&(kind?(r.kind&kind)>0:r.kind===0)),'episodes');
     const t=el('td'),b=el('button',String(n)),k=band(n);
     b.style.background=bands[k];b.style.color=k>=4?'#fff':'#172b3b';
     b.setAttribute('aria-label',labels[kind]+', '+d+'s: '+n+' documented episodes. Move timeline to '+Math.min(hi,d+9)+'.');
     b.addEventListener('click',()=>jump(Math.min(hi,d+9),10));
     t.append(b);row.append(t);matrixCells.push([d,b]);
   }
   body.append(row);
 }
 matrix.append(body);
}
function chartUpdate(full,start,end){
 const key=[$('kind').value,$('county').value].join('/');
 if(chartCache!==key){chartCache=key;chartBuild(full);}
 const sw=plot.w/years.length;
 annualOverlay.setAttribute('x',yearX(start));
 annualOverlay.setAttribute('width',sw*(end-start+1));
 for(const x of ['x1','x2'])annualCursor.setAttribute(x,yearX(end)+sw/2);
 annualCursor.setAttribute('visibility',all?'hidden':'visible');
 $('chartyear').value=all?'all':String(end);
 const i=end-lo,n=annualVals[i],avg=annualMean[i];
 $('annualread').textContent=all?'All years shown on the map and in the counts: '+periodLabel(lo,hi)+'.':end+': '+n+' documented episode'+(n===1?'':'s')+(avg===null?'. Five-year average not yet available.':'; five-year average '+avg.toFixed(1)+' per year.');
 for(const [d,cell] of matrixCells)cell.classList.toggle('chosen',d<=end&&d+9>=start);
}
function draw(){
 const full=filterFull(),end=all?hi:Number($('year').value),cum=cumulative(),start=all||cum?lo:period(end,windowYears)[0];
 if(all)$('year').value=String(hi);
 $('period').value=periodLabel(start,end);
 $('all').setAttribute('aria-pressed',String(all));
 $('year').setAttribute('aria-valuetext',all?'All years: '+periodLabel(start,end):periodLabel(start,end));
 $('yearlabel').textContent=all?'All years':cum?'Through year':'Year window';
 $('width').value=all?'all':String(windowYears);
 $('width').disabled=cum;
 $('timemode').textContent=all?'Showing the full period. Move the slider, choose a year, or play to return to the timeline.':cum?'Cumulative from 1866: markers stay on the map and county counts only grow as you play forward.':'The map shows only episodes inside the selected window.';
 $('statstitle').textContent=all?'Totals across all years':cum?'What’s documented so far':'What’s in this window';
 previousRows=all?full:full.filter(x=>within(x,start,end));
 mapDraw(previousRows);drawDetail();metrics(previousRows);trend(full,start,end);chartUpdate(full,start,end);
}
function pause(){
 if(timer!==null)clearInterval(timer);timer=null;$('play').textContent='Play timeline';$('play').setAttribute('aria-pressed','false');
}
function play(){
 if(timer!==null){pause();return;}
 if(all||Number($('year').value)>=hi)$('year').value=String(cumulative()?lo:lo+windowYears-1);
 all=false;draw();$('play').textContent='Pause timeline';$('play').setAttribute('aria-pressed','true');
 timer=setInterval(()=>{const n=Number($('year').value);if(n>=1955){pause();return;}$('year').value=String(n+1);draw();},620);
}
function loadSnapshot(next) {
   const validRow=r=>r&&Number.isInteger(r.kind)&&r.kind>=0&&r.kind<=15&&
     (r.year===null||(Number.isInteger(r.year)&&r.year>=lo&&r.year<=hi))&&
     ['episodes','targets','state','mob'].every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&
     r.state+r.mob<=r.targets;
   if(next?.schema!=='virginia-threats-dashboard-v1'||!Array.isArray(next.base)||!Array.isArray(next.wide)||
       !Array.isArray(next.counties)||![...next.base,...next.wide].every(validRow))
      throw Error('The chart data is not ready. Try refreshing this page.');
   D=next;
   pause();selected=null;all=true;geoIndex={};featureNodes={};chartCache='';
   for(const id of ['county','chartyear'])while($(id).children.length>1)$(id).lastElementChild.remove();
   for(const y of years){const o=el('option',String(y));o.value=String(y);$('chartyear').append(o);}
   setupGeos();legend();$('load').hidden=true;$('dash').hidden=false;draw();
   $('play').onclick=play;$('all').onclick=()=>{if(all){all=false;draw();}else showAll();};
   $('year').oninput=()=>{pause();all=false;draw();};
   $('width').onchange=()=>{const val=$('width').value;if(val==='all'){showAll();return;}pause();windowYears=Number(val);all=false;draw();};
   $('cumulative').onchange=()=>draw();
   $('chartyear').onchange=()=>{const val=$('chartyear').value;if(val==='all')showAll();else jump(Number(val));};
   for(const id of ['kind','county'])$(id).onchange=()=>{selected=null;draw();};
   for(const id of ['markers','heat','both'])$(id).onclick=()=>{mode=id;selected=null;for(const k of ['markers','heat','both'])$(k).setAttribute('aria-pressed',String(k===id));legend();draw();};
   $('clear').onclick=()=>{selected=null;drawDetail();drawOutline();};
}
document.addEventListener('visibilitychange',()=>{if(D&&document.hidden)pause();});
async function start() {
  try {
    const response=await fetch('./data.json',{credentials:'omit'});
    if(!response.ok)throw Error('Chart data could not be loaded. Try refreshing this page.');
    loadSnapshot(await response.json());
  } catch (e) {
    $('load').textContent=e.message;
  }
}
start();

let publicRecords=[],recordPage=0;
const recordCap=24;
let articleIndex=new Map(),activeArticles=[],articlePosition=0,articleTrigger,articleTab='scan';
const eventDate=record=>record.event_date||record.year+'-00-00';

function articleRows(csv){
 const rows=[];
 let row=[],field='',quoted=false;
 for(let i=0;i<csv.length;i++){
   const char=csv[i];
   if(quoted){
     if(char!=='"')field+=char;
     else if(csv[i+1]==='"'){field+='"';i++;}
     else quoted=false;
   }else if(char==='"'){
     if(field)throw Error('Unexpected quote in the article catalog.');
     quoted=true;
   }else if(char===','){
     row.push(field);field='';
   }else if(char==='\n'||char==='\r'){
     if(char==='\r'&&csv[i+1]==='\n')i++;
     if(row.length||field)rows.push([...row,field]);
     row=[];field='';
   }else{
     field+=char;
   }
 }
 if(quoted)throw Error('Incomplete CSV field in the article catalog.');
 if(row.length||field)rows.push([...row,field]);
 const fields=rows.shift()?.map(value=>value.replace(/^\uFEFF/,''));
 if(!fields?.includes('episode_id')||!fields.includes('publication')||!fields.includes('link')){
   throw Error('The article catalog is missing its citation columns.');
 }
 return rows.map(values=>{
   if(values.length!==fields.length)throw Error('An article citation has an unexpected number of fields.');
   return Object.fromEntries(fields.map((name,i)=>[name,values[i]]));
 });
}

async function loadArticleIndex(){
 const response=await fetch('./newspaper-articles.csv',{credentials:'omit'});
 if(!response.ok)throw Error('The article catalog could not be loaded.');
 const index=new Map();
 for(const article of articleRows(await response.text())){
   if(!article.episode_id||!article.publication)continue;
   if(!index.has(article.episode_id))index.set(article.episode_id,[]);
   index.get(article.episode_id).push(article);
 }
 return index;
}

function articlesFor(record){
 const articles=articleIndex.get(record.episode_id);
 if(articles?.length)return articles;
 if(!record.article)return [];
 return [{
   publication:record.publication||'Newspaper source',
   publication_date:record.citation?.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0],
   link:record.article
 }];
}

function sourceLink(value,label){
 if(!value)return;
 let url;
 try{url=new URL(value);}catch{return;}
 if(url.protocol!=='https:'&&url.protocol!=='http:')return;
 const link=el('a',label);
 link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';
 return link;
}

function selectArticleTab(name,focus=false){
 articleTab=name;
 for(const kind of ['scan','text']){
   const tab=$('article-tab-'+kind),selected=kind===name;
   tab.setAttribute('aria-selected',String(selected));
   tab.tabIndex=selected?0:-1;
   $('article-panel-'+kind).hidden=!selected;
   if(selected&&focus)tab.focus();
 }
}

function appendArticleClippings(panel,article){
 const paths=(article.clipping_paths||'').split(' | ').filter(path=>/^clippings\/ART-[a-f0-9]{16}(?:-\d+)?\.(?:png|jpe?g)$/i.test(path));
 for(const [index,path] of paths.entries()){
   const label=paths.length===1?'Open clipping':'Open clipping '+(index+1);
   const link=sourceLink(new URL(path,document.baseURI).href,label);
   const image=el('img');
   image.alt=(article.article_title||article.publication)+' newspaper clipping'+(paths.length>1?' '+(index+1):'');
   image.loading='lazy';image.decoding='async';image.src=link.href;
   image.addEventListener('error',()=>{image.hidden=true;});
   const frame=el('figure');frame.className='article-clipping';
   const caption=el('figcaption');caption.append(link);
   frame.append(image,caption);panel.append(frame);
 }
}

function showArticleCard(){
 const article=activeArticles[articlePosition],card=$('article-citation');
 const scan=$('article-panel-scan'),transcript=$('article-panel-text');
 const title=el('h4',article.article_title||article.publication);
 title.id='article-title';
 card.replaceChildren(title);
 const metadata=el('dl');
 const details=[
   ['Publication',article.article_title?article.publication:''],
   ['Issue date',article.publication_date],
   ['Printed page',article.page_number],
   ['Digital scan',article.page_sequence&&article.page_sequence!==article.page_number?article.page_sequence:''],
 ];
 for(const [name,value] of details){
   if(!value)continue;
   const row=el('div');row.append(el('dt',name),el('dd',value));metadata.append(row);
 }
 if(metadata.childElementCount)card.append(metadata);
 const review={
   episode_match_questioned:'Check whether this source describes the episode.',
   issue_date_questioned:'The issue date needs confirmation.'
 }[article.citation_status];
 if(review){
   const note=el('p',review);note.className='article-review';card.append(note);
 }
 const links=el('div');links.className='article-links';
 const mainLink=sourceLink(article.link||article.source_link,'Open newspaper source');
 if(mainLink){
   mainLink.className='primary';links.append(mainLink);
 }
 if(article.link&&article.source_link!==article.link){
   const archiveLink=sourceLink(article.source_link,'Open archive scan');
   if(archiveLink)links.append(archiveLink);
 }
 const alternates=article.alternate_links?.split(' | ')||[];
 alternates.forEach((value,i)=>{
   const link=sourceLink(value,alternates.length===1?'Alternate copy':'Alternate copy '+(i+1));
   if(link)links.append(link);
 });
 scan.replaceChildren();
 if(links.childElementCount)scan.append(links);
 appendArticleClippings(scan,article);
 if(!scan.childElementCount)scan.append(el('p','An article image or source link is unavailable.'));
 const hasTranscript=!!article.transcript?.trim();
 const text=el('p',hasTranscript?article.transcript:'This article’s transcript is queued.');
 text.className=hasTranscript?'article-transcript':'article-empty';
 transcript.replaceChildren(text);
 $('article-queued-label').hidden=hasTranscript;
 scan.scrollTop=0;transcript.scrollTop=0;
 $('article-navigation').hidden=activeArticles.length<2;
 $('article-prev').disabled=articlePosition===0;
 $('article-next').disabled=articlePosition===activeArticles.length-1;
 $('article-position').textContent=(articlePosition+1)+' of '+activeArticles.length;
}

function openArticleCards(record,articles,trigger){
 activeArticles=articles;articlePosition=0;articleTrigger=trigger;
 $('article-episode').textContent=[record.names.join('; '),record.area,eventDate(record)].filter(Boolean).join(' · ');
 selectArticleTab('scan');
 showArticleCard();
 $('article-dialog').showModal();
}

function moveArticle(direction){
 const next=articlePosition+direction;
 if(next<0||next>=activeArticles.length)return;
 const focused=document.activeElement;
 articlePosition=next;
 showArticleCard();
 if(focused===$('article-prev')&&focused.disabled)$('article-next').focus();
 if(focused===$('article-next')&&focused.disabled)$('article-prev').focus();
 if(focused?.tagName==='A'&&!focused.isConnected)$('article-close').focus();
}

function episodeArticleCell(record){
 const cell=el('td');
 const articles=articlesFor(record);
 if(!articles.length){cell.textContent='No article listed';return cell;}
 const label=articles.length+(articles.length===1?' article':' articles');
 const button=el('button',label);
 button.className='episode-articles';button.type='button';
 button.setAttribute('aria-haspopup','dialog');
 button.setAttribute('aria-label',label+' for '+(record.names.join('; ')||record.area));
 button.onclick=()=>openArticleCards(record,articles,button);
 cell.append(button);
 return cell;
}

function recordMatch(){
 const needle=$('record-query').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const by=$('record-discovery').value, paper=$('record-paper').value;
 const order=$('record-sort').value;
 const filtered=publicRecords.filter(r=>{
   if(by&&!r.discovery.includes(by)||paper&&!r.publications.includes(paper))return false;
   const hay=[eventDate(r),...r.names,r.area,...r.signals,r.status,...r.discovery,...r.publications].join(' ').toLowerCase();
   return needle.every(w=>hay.includes(w));
 });
 const area=(a,b)=>a.area.localeCompare(b.area);
 const date=(a,b)=>eventDate(a).localeCompare(eventDate(b));
 return filtered.sort((a,b)=>order==='area'?area(a,b)||date(a,b):order==='desc'?date(b,a)||area(a,b):date(a,b)||area(a,b));
}
function drawRecords(){
 const rows=recordMatch(), total=rows.length, body=$('record-body');
 recordPage=Math.min(recordPage,Math.max(0,Math.ceil(total/recordCap)-1));
 const start=recordPage*recordCap;
 body.replaceChildren();
 for(const r of rows.slice(start,start+recordCap)){
   const tr=el('tr'),head=el('th',eventDate(r));
   head.scope='row';
   const nameCell=el('td',r.names.join('; '));
   const verified=r.name_verified===true;
   const verification=el('span',verified?'Name verified':'Name not verified');
   verification.className=verified?'name-verification is-verified':'name-verification';
   nameCell.append(verification);
   tr.append(head,nameCell,episodeArticleCell(r));
   for(const v of [r.area,r.signals.join('; '),String(r.peopleTargeted),r.status,r.discovery.join('; '),r.publication||'Not identified']){
     tr.append(el('td',v));
   }
   body.append(tr);
 }
 $('record-summary').textContent=total?'Showing '+num.format(start+1)+'–'+num.format(Math.min(start+recordCap,total))+' of '+num.format(total)+' episodes':'No episodes match those filters.';
 $('record-prev').disabled=recordPage===0;
 $('record-next').disabled=start+recordCap>=total;
}
function drawPapers(){
 const counts=new Map();
 for(const r of publicRecords)for(const paper of new Set(r.publications))counts.set(paper,(counts.get(paper)||0)+1);
 const ranked=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const showing=ranked.slice(0,Number($('paper-limit').value||10));
 const chart=$('paper-chart');chart.replaceChildren();
 for(const [name,n] of showing){
   const item=el('div');item.setAttribute('role','listitem');
   const button=el('button');button.type='button';button.className='paper-row';
   button.setAttribute('aria-label',name+': '+n+' cited episodes. Filter the episode table.');
   const span=el('span',name),track=el('span');track.className='paper-track';
   const bar=el('i');bar.style.width=(100*n/ranked[0][1])+'%';track.append(bar);
   button.append(span,track,el('strong',num.format(n)));item.append(button);chart.append(item);
   button.onclick=()=>{
     $('record-paper').value=name;$('record-query').value='';$('record-discovery').value='';recordPage=0;drawRecords();
     $('records-title').focus();
   };
 }
 const covered=publicRecords.filter(r=>r.publications.length).length;
 $('paper-summary').textContent='Showing '+showing.length+' of '+ranked.length+' identified newspapers, across '+covered+' of '+publicRecords.length+' episodes.';
}
async function startRecords(){
 try{
   const [a,catalog]=await Promise.all([
     fetch('./episodes.json',{credentials:'omit'}),
     loadArticleIndex().catch(()=>null)
   ]);
   if(!a.ok)throw Error('The episode table could not be loaded. Try refreshing this page.');
   publicRecords=await a.json();
   if(!Array.isArray(publicRecords))throw Error('The episode table is not ready.');
   if(catalog)articleIndex=catalog;
   else $('article-catalog-status').hidden=false;
   const names=[...new Set(publicRecords.flatMap(r=>r.publications))].sort((a,b)=>a.localeCompare(b));
   for(const name of names){const opt=el('option',name);opt.value=name;$('record-paper').append(opt);}
   $('paper-limit').onchange=drawPapers;drawPapers();
   $('record-query').oninput=()=>{recordPage=0;drawRecords();};
   for(const id of ['record-sort','record-discovery','record-paper'])$(id).onchange=()=>{recordPage=0;drawRecords();};
   $('record-prev').onclick=()=>{recordPage--;drawRecords();};
   $('record-next').onclick=()=>{recordPage++;drawRecords();};
   const dialog=$('article-dialog');
   $('article-close').onclick=()=>dialog.close();
   $('article-prev').onclick=()=>moveArticle(-1);
   $('article-next').onclick=()=>moveArticle(1);
   $('article-tab-scan').onclick=()=>selectArticleTab('scan');
   $('article-tab-text').onclick=()=>selectArticleTab('text');
   $('article-tabs').addEventListener('keydown',event=>{
     if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
     const key=event.key;
     if(key!=='ArrowLeft'&&key!=='ArrowRight'&&key!=='Home'&&key!=='End')return;
     event.preventDefault();
     event.stopPropagation();
     selectArticleTab(key==='Home'?'scan':key==='End'?'text':articleTab==='scan'?'text':'scan',true);
   });
   dialog.addEventListener('close',()=>{if(articleTrigger?.isConnected)articleTrigger.focus();});
   dialog.addEventListener('keydown',event=>{
     if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
     if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
     if(activeArticles.length<2)return;
     event.preventDefault();
     moveArticle(event.key==='ArrowLeft'?-1:1);
   });
   drawRecords();
 }catch(e){$('record-summary').textContent=e.message;}
}
startRecords();
