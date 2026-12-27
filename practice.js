(() => {
'use strict';
const root=document.getElementById('quiz-root'), modes=document.getElementById('modes');
const titles={X:'习思',M:'毛概'}, kinds=['单选题','多选题','判断题'];
const menu={ordered:'顺序练习',custom:'专项练习',random:'随机刷题',exam:'模拟考试',wrong:'错题本',stars:'收藏夹',search:'搜索题目',retry:'错题重练'};
const paths={
 ordered:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
 custom:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',
 random:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q3 0 5-4M14 9q2-3 4-3h3m-3-3 3 3-3 3',
 exam:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6m-6 4h5',
 wrong:'M6 3h13v18H6q-3-1-1-4h14M4 19V5q0-2 2-2m3 5 5 5m0-5-5 5',
 stars:'m12 3 3 6 6.6 1-4.8 4.7L18 21l-6-3.2L6 21l1.2-6.3L2.4 10 9 9Z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 back:'m14 5-7 7 7 7',next:'m9 5 7 7-7 7',grid:'M4 4h5v5H4zM15 4h5v5h-5zM4 15h5v5H4zM15 15h5v5h-5z'
};
const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
const esc=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const btn=(action,label,style='',disabled=false,attrs='')=>'<button type="button" data-act="'+action+'" class="'+style+'" '+(disabled?'disabled ':'')+attrs+'>'+label+'</button>';
const letters='ABCDEFG', cache={}, records={};
let course,bank,groups,db,run,autoTimer,stale=false,view='',touch,blockClick=0;
const storage=c=>'study-mobile.quiz.v1.'+c;
function fresh(){return {counts:{},stars:{},sessions:{},recent:'',auto:true,examLog:[]}}
function save(){
  try{localStorage.setItem(storage(course),JSON.stringify(db))}
  catch{stale=true}
  const warning=root.querySelector('.qwarn');
  if(warning)warning.hidden=!stale;
}
function leave(){clearTimeout(autoTimer);view='';touch=null;root.querySelector('dialog[open]')?.close()}
async function open(hash) {
  leave();
  const [,key,page,slot]=hash.split('/');
  const c=key==='M'?'M':'X';
  if(!cache[c]){
    const response=await fetch('bank-'+c+'.json?v=1');
    if(!response.ok)throw Error('题库请求失败');
    const [labels,rows]=await response.json();
    const questions=rows.map(([group,q,opts,answer,why,p,n],id)=>({
      id,group,q,opts,answer,why,p,n,
      type:opts.length===2?(opts.join('')==='正确错误'?2:-1):answer.length>1?1:0
    }));
    cache[c]=[labels,questions];
  }
  if(location.hash!==hash)return;
  course=c;[groups,bank]=cache[c];
  if(!records[c]){
    try{records[c]=JSON.parse(localStorage.getItem(storage(c)))||fresh()}
    catch{stale=true;records[c]=fresh()}
  }
  db=records[c];run=Object.hasOwn(menu,slot)?db.sessions[slot]:null;
  document.title=titles[c]+'刷题 · 两科复习';
  document.getElementById('quiz-link').href='#quiz/'+c;
  if(page==='play'&&run){if(run.done&&!run.review)summary();else question();return}
  if(Object.hasOwn(menu,page)&&page!=='retry'&&page!=='ordered')setup(page);
  else home();
}
window.practiceApp={leave,open};
function go(page='',replace=false){
  const hash='#quiz/'+course+(page?'/'+page:'');
  if(location.hash===hash)return open(hash);
  if(replace)location.replace(hash);else location.hash=hash;
}
function paint(page,content,scroll=true){
  clearTimeout(autoTimer);view=page;
  modes.hidden=page==='play'||page==='summary';
  root.innerHTML='<p class="qwarn" role="alert" '+(stale?'':'hidden')+'>浏览器无法保存进度，请及时导出刷题记录。</p>'+content;
  if(scroll)window.scrollTo(0,0);
}
const playable=()=>bank.filter(q=>q.type>=0);
const count=(f)=>bank.filter(f).length;
const isWrong=q=>db.counts[q.id]?.[2]===1;
const accuracy=(a,b)=>b?Math.round(100*a/b)+'%':'—';
const source=q=>(course==='M'?'第'+(q.group+1)+'章 · ':'')+groups[q.group];
function home(){
  const all=playable(),total=all.length,seen=Object.values(db.counts),done=seen.length;
  const tries=seen.reduce((n,t)=>n+t[0],0),right=seen.reduce((n,t)=>n+t[1],0);
  const pct=done/total*100, last=db.sessions[db.recent],resume=last&&!last.done;
  const stats={ordered:'按题库顺序',custom:'按章节、题型',random:'自选题量',exam:'交卷后看解析',wrong:count(isWrong)+' 道待巩固',stars:Object.keys(db.stars).length+' 道已收藏'};
  const latest=db.examLog[0];
  paint('home',`
    <div class="qrow qhead"><div class="qsubjects">${Object.keys(titles).map(c=>btn('course:'+c,titles[c],'',false,'aria-pressed="'+(course===c)+'"')).join('')}</div>
    ${btn('setup:search',svg('search')+'搜题','qtext')}</div>
    <section class="qhero">
      <div class="qrow"><div><h1>${titles[course]}练习</h1>
      <p>已练 <b>${done}</b> / ${total} 题</p><p>累计正确率　${accuracy(right,tries)}</p></div>
      <div class="qring" style="--pct:${pct}%"><div><strong>${Math.floor(pct)}%</strong><small>完成度</small></div></div></div>
      ${btn(resume?'resume:'+db.recent:'ordered',(resume?'继续'+menu[db.recent]+'　'+(last.pos+1)+' / '+last.ids.length:'开始刷题')+svg('next'),'qstart')}
    </section>
    <div class="qrow qsection"><h2>练习方式</h2><label><input type="checkbox" id="qauto" ${db.auto?'checked':''}>答对自动下一题</label></div>
    <div class="qtiles">${Object.entries(stats).map(([k,h])=>btn(k==='ordered'?k:'setup:'+k,svg(k)+'<span>'+menu[k]+'<small>'+h+'</small></span>')).join('')}</div>
    ${latest?'<details class="qdetail"><summary>最近模拟考试 · '+latest.right+' / '+latest.total+' 题正确</summary>'+(db.sessions.exam?.done?btn('resume:exam','查看最近一次试卷'):'')+db.examLog.map(x=>'<p>'+new Date(x.time).toLocaleDateString()+'　'+x.right+' / '+x.total+' 题正确</p>').join('')+'</details>':''}
    <details class="qdetail"><summary>题库说明与刷题记录</summary>
      <p>鲸鲸刷题 · ${bank.length} 题。题目来自扫描整理，部分解析待补充，请以教材为准。错题答对后移入已掌握。</p>
      ${total!==bank.length?'<p>其中 '+(bank.length-total)+' 道选项残缺的题目，仅供核对，不参与练习。</p>'+btn('pending','查看待核对题目'):''}
      <p>进度保存在当前浏览器。备份包含两科刷题记录，背诵进度请在复习设置中单独备份。</p>
      <div class="qrow">${btn('export','导出刷题记录')}${btn('import','导入刷题记录')}<input type="file" accept=".json,application/json" id="qfile" hidden></div>
    </details>`);
}
function shuffle(list){
  for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
  return list;
}
const backTitle=t=>'<div class="qrow qsub">'+btn('home',svg('back')+'首页','qtext')+'<h1>'+titles[course]+' · '+t+'</h1></div>';
function setup(mode){
  const search=mode==='search',review=['wrong','stars'].includes(mode),sample=['random','exam'].includes(mode);
  const old=db.sessions[mode];
  paint(mode,backTitle(menu[mode])+`
    ${old&&!old.done?btn('resume:'+mode,'继续上次练习　'+(old.pos+1)+' / '+old.ids.length,'qwide'):''}
    <form class="qform" id="qform">
      ${search?'<input aria-label="搜索题干、选项或题号" type="search" id="qterm" placeholder="搜索题干、选项或题号" autocomplete="off">':''}
      ${mode==='wrong'?'<label>错题范围<select id="qrange"><option value="1">待巩固</option><option value="2">已掌握</option></select></label>':''}
      <label>章节或来源<select id="qgroup"><option value="">全部章节与来源</option>${groups.map((g,i)=>'<option value="'+i+'">'+source({group:i})+'</option>').join('')}</select></label>
      <fieldset><legend>题型（可多选）</legend><div class="qrow">${kinds.map((k,i)=>'<label><input type="checkbox" name="kind" value="'+i+'" checked>'+k+'</label>').join('')}</div></fieldset>
      ${sample?'<label>抽题数量<input id="qnum" type="number" min="1" max="'+bank.length+'" inputmode="numeric" value="'+(mode==='exam'?50:20)+'"></label>':''}
      ${!sample&&!search?'<label><input type="checkbox" id="qrandom">随机出题</label>':''}
      ${!search?'<label><input type="checkbox" id="qmix">打乱选择题选项</label>':''}
      ${mode==='exam'?'<p>随机组卷，每题等权，多选全对才得分。交卷前可修改答案，交卷后查看解析。</p>':''}
      <p id="qmatch" role="status"></p>
      <button id="qbegin" class="qmain">${mode==='exam'?'开始考试':review?'开始重练':'开始练习'}</button>
    </form>
    <div id="qhits"></div>`);
  const form=root.querySelector('form');
  let pool=[],amount;
  function refresh(){
    const get=id=>form.querySelector('#'+id);
    const types=new FormData(form).getAll('kind').map(Number);
    const g=get('qgroup').value,term=get('qterm')?.value.trim()||'';
    pool=bank.filter(q=>types.includes(q.type)&&(g===''||q.group===+g)
      &&(mode!=='stars'||db.stars[q.id])&&(mode!=='wrong'||db.counts[q.id]?.[2]===+get('qrange').value)
      &&(!term||String(q.id+1)===term||q.q.includes(term)||q.opts.some(x=>x.includes(term))));
    amount=sample?Math.min(Number(get('qnum').value),pool.length):pool.length;
    get('qmatch').textContent=!types.length?'请至少选择一种题型':!pool.length?'当前范围内暂无题目':'符合条件 '+pool.length+' 题'+(sample?'，本次抽取 '+amount+' 题':'');
    get('qbegin').disabled=amount<1;
    if(search||review){
      const hits=root.querySelector('#qhits');
      hits.innerHTML=pool.slice(0,80).map((q,i)=>btn('hit:'+i,'<small>'+kinds[q.type]+' · 第 '+(q.id+1)+' 题</small>'+esc(q.q),'qhit')).join('')+(pool.length>80?'<p>仅预览前 80 道，可练习全部匹配题目。</p>':'');
    }
  }
  form.oninput=refresh;
  form.onsubmit=e=>{e.preventDefault();if(amount>0)start(mode,pool,sample||form.querySelector('#qrandom')?.checked,amount,!!form.querySelector('#qmix')?.checked)};
  root.querySelector('#qhits').onclick=e=>{
    const b=e.target.closest('button');if(b)start(mode,pool,false,pool.length,!!form.querySelector('#qmix')?.checked,Number(b.dataset.act.split(':')[1]));
  };
  refresh();
}
function start(slot,pool,random=false,amount=pool.length,mix=false,pos=0){
  if(!pool.length)return;
  const old=db.sessions[slot];
  if(old&&!old.done&&!confirm('重新开始将替换本模式上次未完成的练习，保留历史统计。继续吗？'))return;
  const ids=pool.map(q=>q.id);
  if(random)shuffle(ids);
  run={slot,ids:ids.slice(0,amount),pos,mix,order:{},picks:{},graded:{},done:false,review:false};
  db.sessions[slot]=run;db.recent=slot;save();go('play/'+slot,view!=='home');
}
function record(q,a){
  const t=db.counts[q.id]||[0,0,0];
  t[0]++;
  if(a===q.answer){t[1]++;if(t[2])t[2]=2}
  else t[2]=1;
  db.counts[q.id]=t;
}
const current=()=>bank[run.ids[run.pos]];
const testing=()=>run.slot==='exam'&&!run.done;
const orderFor=q=>run.order[q.id]||(run.order[q.id]=run.mix&&q.type!==2?shuffle(q.opts.map((_,i)=>i)):q.opts.map((_,i)=>i));
// Match against the same verified cards as the study view. Build each index only on demand.
const topicIndexes = new Map();
const cleanTopic = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
function phrases(text) {
  const terms=new Set();
  for(const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]){
    for(const size of [2,3,4,6,8]){
      for(let i=0;i+size<=word.length;i++) terms.add(word.slice(i,i+size));
    }
  }
  return terms;
}
function topicIndex(key){
  if(topicIndexes.has(key))return topicIndexes.get(key);
  const cards=(key==='M'?decks.M:[...decks.K,...decks.X]).filter(c=>shortAnswers[c.id]);
  const entries=cards.map(card=>({card,text:cleanTopic(card.question+card.answer+shortAnswers[card.id].join(' '))}));
  const index=new Map();
  entries.forEach(({card},i)=>{
    const head=phrases(card.question);
    const terms=phrases(card.question+' '+card.answer+' '+shortAnswers[card.id].join(' '));
    for(const term of terms){
      if(!index.has(term))index.set(term,[]);
      index.get(term).push(head.has(term)?i+1:-i-1);
    }
  });
  const result={entries,index};
  topicIndexes.set(key,result);
  return result;
}
function relatedCards(q,pool){
  const scores=new Float64Array(pool.entries.length);
  const lengths=new Uint8Array(scores.length);
  function add(text,weight){
    for(const term of phrases(text)){
      const hits=pool.index.get(term);
      if(!hits)continue;
      const value=weight*Math.log((scores.length+1)/hits.length)*({2:.12,3:.38,4:1,6:2,8:3}[term.length]||0);
      for(const hit of hits){
        const i=Math.abs(hit)-1;
        scores[i]+=value*(hit>0?1.45:1);
        lengths[i]=Math.max(lengths[i],term.length);
      }
    }
  }
  add(q.q,1);
  const answers=q.type===2?[]:[...q.answer].flatMap(l=>(q.opts[letters.indexOf(l)]||'').split(/[、，,；]/).map(cleanTopic)).filter(a=>a.length>=3);
  const time=/时间|何时|哪年|哪一年|几月|日期|年代|年.*月/.test(q.q)||answers.some(a=>/\d{4}/.test(a));
  if(q.type!==2)for(const letter of q.answer)add(q.opts[letters.indexOf(letter)]||'',1.15);
  if(q.why&&!q.why.includes('暂缺'))add(q.why,.22);
  const ranked=pool.entries.map(({card,text},i)=>{
    const exact=answers.filter(a=>text.includes(a)).length;
    const factor=card.category==='纯时间'&&!time ? .22 : 1;
    const size=Math.pow(35+card.answer.length+card.question.length*2,.23);
    return {card,score:(scores[i]+25*exact)*factor/size,length:lengths[i]};
  })
    .filter(item=>item.length>=3&&item.score>=3.5).sort((a,b)=>b.score-a.score);
  const seen=new Set(),results=[];
  for(const {card,score} of ranked){
    if(score<ranked[0].score*.34||results.length===4)break;
    const key=cleanTopic(shortAnswers[card.id].join(''));
    if(seen.has(key)||seen.has(card.answer)||seen.has(card.question))continue;
    seen.add(card.answer);seen.add(card.question);
    seen.add(key);
    results.push(card);
  }
  return results;
}
function showTopics(){
  if(testing())return;
  const q=current(),dlg=root.querySelector('#qtopics');
  const key=course==='M'&&q.group<7?'M':'X';
  const pool=topicIndex(key),suggestions=relatedCards(q,pool);
  const input=dlg.querySelector('input'),body=dlg.querySelector('.qtresults');
  function display(){
    const term=cleanTopic(input.value);
    const cards=term?pool.entries.filter(e=>e.text.includes(term)||cleanTopic(e.card.id).includes(term)).map(e=>e.card):suggestions;
    body.innerHTML='<small>'+(key==='M'?'毛概':'习思及重点复习')+' · '+(term?'找到 '+cards.length+' 张':'按本题自动匹配')+'</small>'+
      (cards.length?cards.map((card,i)=>'<details class="qtcard" '+(i===0?'open':'')+'><summary><small>'+esc(card.id+' · '+card.chapter)+'</small><b>'+esc(card.question)+'</b></summary>'+
        '<div>'+shortAnswers[card.id].map(esc).join('<br>')+'</div><details><summary>完整答案</summary><p>'+esc(card.answer)+'</p></details></details>').join(''):
        '<p>'+(term?'没有找到，试试更短的关键词。':'暂无明确匹配，可输入考点关键词查卡。')+'</p>');
    body.scrollTop=0;
  }
  input.value='';input.oninput=display;display();dlg.showModal();
}

function question(scroll=true){
  const q=current(),i=q.id,n=run.ids.length,pos=run.pos,multi=q.type===1,selected=run.picks[i]||'';
  const reveal=run.done||!!run.graded[i],ok=selected===q.answer,exam=testing(),end=pos===n-1;
  const order=orderFor(q),show=a=>order.map((j,k)=>a.includes(letters[j])?letters[k]:'').join('')||'未作答';
  const options=order.map((j,k)=>{
    const letter=letters[j],chosen=selected.includes(letter),expected=q.answer.includes(letter);
    const mark=!reveal?'':expected?(chosen?'选对':multi&&selected?'漏选':'正确答案'):chosen?'错选':'';
    return btn('pick:'+letter,'<span class="qletter">'+letters[k]+'</span><span>'+esc(q.opts[j])+(mark?'<small>'+mark+'</small>':'')+'</span>',
      'qoption '+(multi?'multi ':'')+(reveal?(expected?'good':chosen?'bad':''):chosen?'chosen':''),reveal,'aria-pressed="'+chosen+'"');
  }).join('');
  const action=run.done&&end?'summary':!reveal&&multi&&!exam?'grade':end?'finish':'next';
  const label={grade:'提交所选答案',summary:'返回结果',finish:exam?'交卷':'查看结果',next:!exam&&!reveal?'跳过':'下一题'}[action];
  const hint=ok?'回答正确':!selected?'未作答':multi&&[...selected].every(x=>q.answer.includes(x))?'有漏选':'回答错误';
  const answered=Object.keys(exam?run.picks:run.graded).length;
  paint('play',`
    <div class="qrow qplayhead">${btn('home',svg('back')+titles[course],'qtext','', 'aria-label="返回刷题首页"')}
      <strong>${menu[run.slot]}</strong>${btn('sheet',svg('grid')+'答题卡','qtext')}</div>
    <div class="qbar"><div style="width:${100*answered/n}%"></div></div>
    <div class="qrow qprogress"><span>第 <b>${pos+1}</b> / ${n} 题</span>
      ${exam?'已答 '+answered+' 题':run.done?btn('summary','返回结果','qtext'):'<label><input type="checkbox" id="qauto" '+(db.auto?'checked':'')+'>答对自动下一题</label>'}</div>
    <article class="quizcard">
      <div class="qrow"><span class="qtag">${kinds[q.type]}</span><small>题号 ${i+1}</small>
      <div class="qtools">${exam?'':btn('topics','考点卡','qtext qtopicbtn')}${btn('star',svg('stars')+(db.stars[i]?'已收藏':'收藏'),'qtext qstar',false,'aria-pressed="'+!!db.stars[i]+'"')}</div></div>
      <h2>${esc(q.q)}</h2>
      <div class="qoptions">${options}</div>
      ${reveal?`<div class="qfeedback ${ok?'good':'bad'}" role="status"><strong>${hint}</strong>
        <p>正确答案　<b>${show(q.answer)}</b>　${ok?'':'你的答案　'+show(selected)}</p>
        <p>${esc(q.why)}</p>${order.some((j,k)=>j!==k)?'<small>选项已打乱，原题答案为 '+q.answer+'，解析字母以原题为准。</small>':''}</div>`:''}
      <small class="qsource">${source(q)} · 第 ${q.p} 页</small>
    </article>
    <div class="qdock">${btn('prev','上一题','',!pos)}
      ${exam?(end?'':btn('finish','交卷')):action==='grade'?btn(end?'finish':'next',end?'结束':'跳过'):reveal&&!run.done?btn('redo','重答'):''}
      ${btn(action,label,'qmain',action==='grade'&&!selected)}</div>
    <dialog id="qsheet"><div class="qrow"><h2>答题卡</h2>${btn('close','关闭','qtext')}</div>
      <p>${exam?'已答':'已提交'} ${answered} / ${n} 题</p>
      <div class="qpages"></div><div class="qgrid"></div>${btn(run.done?'summary':'finish',run.done?'返回结果':exam?'交卷':'结束练习','qmain')}</dialog>
    <dialog id="qtopics" aria-labelledby="qtopic-title">
      <div class="qrow"><strong id="qtopic-title">相关考点卡</strong>${btn('close','返回原题','qtext')}</div>
      <input type="search" placeholder="搜索卡片关键词或编号" aria-label="搜索考点卡">
      <div class="qtresults"></div>
    </dialog>`,scroll);
  save();
}
function grade(){
  const q=current(),a=run.picks[q.id];
  if(!a||run.done||testing()||run.graded[q.id])return;
  run.graded[q.id]=true;record(q,a);question(false);
  if(!db.auto||a!==q.answer||run.pos===run.ids.length-1){
    const feedback=root.querySelector('.qfeedback');
    if(feedback.getBoundingClientRect().bottom>innerHeight-85)feedback.scrollIntoView({block:'nearest'});
  }
  if(db.auto&&a===q.answer&&run.pos+1<run.ids.length){
    autoTimer=setTimeout(()=>move(run.pos+1),380);
  }
}
function move(pos){
  if(pos<0||pos>=run.ids.length)return;
  run.pos=pos;question();
}
function finish(){
  if(run.done){summary();return}
  const exam=testing(),remaining=run.ids.length-Object.keys(exam?run.picks:run.graded).length;
  if((exam||remaining)&&!confirm((remaining?'还有 '+remaining+' 题未提交，':'')+(exam?'确认交卷？未答题按错题计。':'确认结束本轮练习？')))return;
  if(exam){
    let right=0;
    for(const id of run.ids){
      record(bank[id],run.picks[id]);
      run.graded[id]=true;
      if(bank[id].answer===run.picks[id])right++;
    }
    db.examLog.unshift({time:Date.now(),right,total:run.ids.length});
    db.examLog.length=Math.min(db.examLog.length,20);
  }else{
    for(const id of run.ids)if(!run.graded[id])delete run.picks[id];
  }
  run.done=true;summary();
}
function summary(){
  run.review=false;save();
  const ids=run.ids,wrong=ids.filter(id=>run.graded[id]&&bank[id].answer!==run.picks[id]);
  const answered=Object.keys(run.graded).length,right=answered-wrong.length,exam=run.slot==='exam';
  paint('summary',backTitle(menu[run.slot])+`
    <section class="qhero"><p>${exam?'模拟考试成绩':'本轮正确率'}</p><h1>${exam?Math.round(right/ids.length*100)+' 分':accuracy(right,answered)}</h1>
    <p>答对 ${right}　答错 ${wrong.length}　${exam?'未答（计错）':'跳过'} ${ids.filter(id=>!run.picks[id]).length}</p></section>
    <div class="qform">${btn('review','查看答案与解析','qmain')}
    ${wrong.length?btn('retry','重练错题（'+wrong.length+'）'):''}
    ${answered<ids.length?btn('skipped','补练未答题（'+(ids.length-answered)+'）'):''}
    ${btn('home','返回刷题首页')}</div>`);
}
function sheet(page){
  const dlg=root.querySelector('dialog'),size=50,n=run.ids.length,total=Math.ceil(n/size);
  dlg.querySelector('.qpages').innerHTML=btn('page:'+(page-1),'上一页','qtext',!page)+'<span>'+(page+1)+' / '+total+'</span>'+btn('page:'+(page+1),'下一页','qtext',page+1===total);
  const grid=dlg.querySelector('.qgrid');
  grid.innerHTML=run.ids.slice(page*size,(page+1)*size).map((id,i)=>{
    const pos=page*size+i;
    const style=testing()?(run.picks[id]?'chosen':''):run.graded[id]?(run.picks[id]===bank[id].answer?'good':'bad'):'';
    return btn('jump:'+pos,pos+1,style+(pos===run.pos?' here':''));
  }).join('');
  if(!dlg.open)dlg.showModal();
  grid.scrollTop=0;
  grid.querySelector('.here')?.scrollIntoView({block:'nearest'});
}
async function exportData(){
  try{
    const payload={format:'study-mobile-quiz-1',data:{}};
    for(const c of ['X','M'])payload.data[c]=records[c]||JSON.parse(localStorage.getItem(storage(c)))||fresh();
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}));a.download='两科刷题记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }catch{alert('导出失败，请检查浏览器存储权限。')}
}
function valid(d,c){
  const max=c==='X'?455:4388;
  const obj=x=>x&&Object.getPrototypeOf(x)===Object.prototype;
  const id=i=>Number.isInteger(i)&&i>=0&&i<max;
  const map=(o,f)=>obj(o)&&Object.entries(o).every(([k,v])=>String(+k)===k&&id(+k)&&f(v,+k));
  const nat=n=>Number.isSafeInteger(n)&&n>=0;
  return obj(d)&&typeof d.auto==='boolean'&&map(d.counts,t=>Array.isArray(t)&&t.length===3&&t.every(nat)&&t[1]<=t[0]&&t[2]<3)
    &&map(d.stars,v=>v===true)&&Array.isArray(d.examLog)&&d.examLog.every(x=>obj(x)&&nat(x.right)&&nat(x.total)&&nat(x.time))
    &&obj(d.sessions)&&(d.recent===''||Object.hasOwn(d.sessions,d.recent))&&Object.entries(d.sessions).every(([s,r])=>{
      if(!Object.hasOwn(menu,s)||!obj(r)||r.slot!==s||!Array.isArray(r.ids)||!r.ids.every(id)||!nat(r.pos)||r.pos>=r.ids.length)return false;
      const ids=new Set(r.ids);
      return ids.size===r.ids.length&&[r.done,r.review,r.mix].every(v=>typeof v==='boolean')
        &&map(r.picks,(v,i)=>ids.has(i)&&typeof v==='string'&&/^[A-G]+$/.test(v))
        &&map(r.graded,(v,i)=>ids.has(i)&&v===true)
        &&map(r.order,(v,i)=>ids.has(i)&&Array.isArray(v)&&v.length<=7&&v.every(j=>nat(j)&&j<v.length)&&new Set(v).size===v.length);
    });
}
async function restore(file){
  if(!file)return;
  try{
    const {format,data}=JSON.parse(await file.text());
    if(format!=='study-mobile-quiz-1'||!valid(data.X,'X')||!valid(data.M,'M'))throw Error();
    if(!confirm('将用备份替换两科的刷题记录，背诵记录不变。确认导入？'))return;
    const prior=localStorage.getItem(storage('X'));
    localStorage.setItem(storage('X'),JSON.stringify(data.X));
    try{localStorage.setItem(storage('M'),JSON.stringify(data.M))}
    catch(e){if(prior===null)localStorage.removeItem(storage('X'));else localStorage.setItem(storage('X'),prior);throw e}
    location.reload();
  }catch{alert('无法导入，请检查备份格式或可用存储空间。')}
}
root.addEventListener('change',e=>{
  if(e.target.id==='qauto'){clearTimeout(autoTimer);db.auto=e.target.checked;save()}
  if(e.target.id==='qfile'){restore(e.target.files[0]);e.target.value=''}
});
root.addEventListener('click',e=>{
  if(e.detail&&Date.now()<blockClick)return;
  const b=e.target.closest('button[data-act]');if(!b||b.disabled)return;
  const [act,arg]=b.dataset.act.split(':');
  clearTimeout(autoTimer);
  switch(act){
    case 'course':course=arg;go();break;
    case 'home':go('',true);break;
    case 'setup':go(arg);break;
    case 'ordered':
      if(db.sessions.ordered&&!db.sessions.ordered.done){db.recent='ordered';save();go('play/ordered')}
      else start('ordered',playable());
      break;
    case 'resume':if(!db.sessions[arg].done)db.recent=arg;save();go('play/'+arg,view!=='home');break;
    case 'pending':paint('pending',backTitle('待核对')+bank.filter(q=>q.type<0).map(q=>'<article class="quizcard"><small>'+source(q)+' · 第 '+q.p+' 页 · 不计分</small><h2>'+esc(q.q)+'</h2>'+q.opts.map(t=>'<p>'+esc(t)+'</p>').join('')+'</article>').join(''));break;
    case 'export':exportData();break;
    case 'import':root.querySelector('#qfile').click();break;
    case 'star':{
      const id=current().id;
      if(db.stars[id])delete db.stars[id];else db.stars[id]=true;
      question(false);break;
    }
    case 'pick':{
      const q=current(),id=q.id,prev=run.picks[id]||'';
      if(run.done||run.graded[id])return;
      const pick=q.type===1?(prev.includes(arg)?prev.replace(arg,''):[...prev,arg].sort().join('')):arg;
      if(pick)run.picks[id]=pick;else delete run.picks[id];
      if(testing()||q.type===1)question(false);else grade();
      break;
    }
    case 'grade':grade();break;
    case 'redo':delete run.picks[current().id];delete run.graded[current().id];question();break;
    case 'prev':move(run.pos-1);break;
    case 'next':move(run.pos+1);break;
    case 'sheet':sheet(Math.floor(run.pos/50));break;
    case 'page':sheet(+arg);break;
    case 'topics':showTopics();break;
    case 'close':b.closest('dialog').close();break;
    case 'jump':move(+arg);break;
    case 'finish':finish();break;
    case 'summary':summary();break;
    case 'review':run.review=true;move(0);break;
    case 'retry':case 'skipped':start('retry',run.ids.filter(id=>act==='skipped'?!run.graded[id]:run.graded[id]&&bank[id].answer!==run.picks[id]).map(id=>bank[id]));break;
  }
});
root.addEventListener('touchstart',e=>{
  touch=view==='play'&&e.touches.length===1&&e.target.closest('.quizcard')?e.touches[0]:null;
},{passive:true});
root.addEventListener('touchend',e=>{
  if(!touch||view!=='play')return;
  const end=e.changedTouches[0],dx=end.clientX-touch.clientX,dy=end.clientY-touch.clientY;
  touch=null;
  if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*2){blockClick=Date.now()+300;move(run.pos+(dx<0?1:-1))}
},{passive:true});
root.addEventListener('touchcancel',()=>touch=null);
document.addEventListener('keydown',e=>{
  if(view!=='play'||root.hidden||root.querySelector('dialog[open]')||e.target.matches('input,select,textarea')||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')move(run.pos+(e.key==='ArrowLeft'?-1:1));
});
})();
