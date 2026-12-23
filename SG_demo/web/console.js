import {updateScheme} from './scheme.js';
const $ = id => document.getElementById(id);
const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const playback = !local || !new URLSearchParams(location.search).has('live');
const pages = {
  overview: ['总览驾驶舱','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','process trend keyStates'],
  flow: ['工艺流程仿真','M3 4h7v6H3zM14 14h7v6h-7zM10 7h7v7M7 10v7h7','process'],
  control: ['操作与干预','M3 6h8m4 0h6M3 18h4m4 0h10M13 3v6M9 15v6M3 12h13m4 0h1M18 9v6','controls trend'],
  model: ['3D 动态仿真','M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10','visual states'],
  analysis: ['趋势分析','M3 3v18h18M6 15l5-6 4 3 6-8','trend detail'],
  reports: ['实验报告','M5 2h10l5 5v15H5zM14 2v6h6M9 12h7M9 16h7','records']
};
if (playback) pages.control[0]='实验回放';
const descriptions = {
  overview: '关键指标与装置总貌',
  flow: '热工流程与水位控制',
  control: playback ? '开环、PID 与 NMPC 响应' : '工况切换与扰动设置',
  model: '管束剖视与汽水流动',
  analysis: '水位、压力与流量变化',
  reports: '采样记录与数据导出'
};
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
for (const [id,[name,path]] of Object.entries(pages)) {
  $('nav').insertAdjacentHTML('beforeend',`<a href="#${id}">${icon(path)}<span>${name}<small>${descriptions[id]}</small></span></a>`);
}
$('expand').innerHTML=icon('M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5');
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
$('menu').onclick=()=>document.body.classList.toggle('open');
$('nav').onclick=()=>document.body.classList.remove('open');
if (playback) {
  document.querySelector('.bottom').remove();
  $('dialog').remove();
} else {
  $('settings').onclick=()=>$('dialog').showModal();
  $('close').onclick=()=>$('dialog').close();
  $('offline').onclick=()=>location.search='';
}
$('source').textContent=playback?'实验回放':'在线计算';
const tick=()=>document.querySelector('time').textContent=new Date().toLocaleTimeString('zh-CN',{hour12:false});
tick();
setInterval(tick,1000);

const experiments = {
  SG_qs: ['开环','蒸汽流量阶跃',99,'蒸汽流量由 250 升至 255.2 kg/s，给水流量保持 250 kg/s。'],
  SG_level: ['开环','给水流量阶跃',99,'给水流量由 250 升至 255.2 kg/s，蒸汽流量保持 250 kg/s。'],
  SG_tem: ['开环','一次侧温度阶跃',100,'一次侧平均温度由 299.75 升至 301.738 °C，给水和蒸汽流量保持 250 kg/s。'],
  SG_run_pid_qs: ['PID','蒸汽扰动',0,'蒸汽流量由 435 升至 445 kg/s，串级 PID 调整给水流量，维持初始水位。'],
  SG_run_pid_level: ['PID','水位设定',0,'水位设定值降低 0.30 m，PID 根据水位偏差调节给水流量。'],
  SG_run_nmpc_qs: ['NMPC','蒸汽扰动',0,'蒸汽流量由 435 升至 445 kg/s。NMPC 每 5 秒优化给水流量，预测时域为 40 秒。'],
  SG_run_nmpc_level: ['NMPC','水位设定',0,'水位设定值降低 0.30 m。NMPC 每 5 秒优化给水流量，预测时域为 40 秒。']
};
const requested = new URLSearchParams(location.search).get('experiment');
const profile = Object.hasOwn(experiments,requested) ? requested : 'SG_qs';
const [family,scenario,offset,description]=experiments[profile];
const closedLoop=playback && family!=='开环';
if(playback){
  const picker=document.createElement('select');
  picker.id='experiment';
  picker.setAttribute('aria-label','切换实验');
  for(const [key,[type,label]] of Object.entries(experiments)){
    picker.add(new Option(type+' · '+label,key));
  }
  picker.value=profile;
  picker.onchange=()=>{
    const url=new URL(location.href);
    url.searchParams.set('experiment',picker.value);
    location.assign(url);
  };
  $('transportSlot').after(picker);
}
const [html,svg,data]=await Promise.all([
  fetch('./workbench.html').then(r=>r.text()),fetch('./plant.svg').then(r=>r.text()),
  playback ? fetch(profile==='SG_qs'?'./sg-run.json':'./'+profile+'.json').then(r=>r.json()) : []
]);
const inputColumn=closedLoop?(profile.endsWith('level')?15:3):({SG_qs:3,SG_level:2,SG_tem:13})[profile];
const eventTime=data.findIndex(row=>Math.abs(row[inputColumn]-data[0][inputColumn])>1e-5);
const original=new DOMParser().parseFromString(html,'text/html');
function move(selector,parent,id) {
  const node=original.querySelector(selector);
  if (id) node.id=id;
  $(parent).append(node);
  return node;
}
move('.transport','transportSlot');
const speed=$('speed');
speed.hidden=true;
const rateBar=document.createElement('div');
rateBar.className='rate-bar';
rateBar.setAttribute('role','group');
rateBar.setAttribute('aria-label','播放倍率');
$('run').before(rateBar);
rateBar.append($('run'));
rateBar.insertAdjacentHTML('beforeend','<span>倍率</span>');
for(const option of speed.options){
  const button=document.createElement('button');
  button.textContent=option.value+'×';
  button.setAttribute('aria-pressed',String(option.selected));
  button.onclick=()=>{
    speed.value=option.value;
    for(const item of rateBar.querySelectorAll('[aria-pressed]')){
      item.setAttribute('aria-pressed',String(item===button));
    }
  };
  rateBar.append(button);
}
function showPlayState(running){
  const run=$('run');
  const label=running?'暂停':playback && position===samples.length-1?'重新播放':'播放';
  if(run.title===label)return;
  run.title=label;
  run.setAttribute('aria-label',label);
  run.innerHTML=icon(running?'M7 5h3v14H7zM14 5h3v14h-3z':'M6 4l13 8-13 8z');
}
$('run').classList.remove('primary');
$('run').textContent='';
move('#status','timelineTop');
move('#error','alerts');
move('.controls-panel','layout','controls');
move('.visual-panel','layout','visual');
const tools3d = document.querySelector('#visual .view-tools');
const title3d = document.querySelector('#visual .section-title');
title3d.querySelector('.tag').replaceWith(tools3d);
tools3d.querySelector('label').remove();
tools3d.insertAdjacentHTML('afterbegin', `
  <button id="rotateScene" aria-pressed="false">开始旋转</button>
  <button id="flows" aria-pressed="true">流股</button>
  <button id="sceneValues" aria-pressed="false">数值</button>
  <button data-angle="front" aria-pressed="false">正视</button>
  <button data-angle="side" aria-pressed="false">侧视</button>
  <button data-angle="top" aria-pressed="false">俯视</button>`);
document.querySelector('#visual .legend').innerHTML = `
  <span><i class="blue"></i>给水</span><span><i class="teal"></i>主蒸汽</span>
  <span><i class="orange"></i>一次侧</span>`;
move('.state-panel','layout','states');
$('layout').insertBefore($('states'),$('visual'));
for(const unit of $('states').querySelectorAll('small')){
  unit.textContent=unit.textContent.split(' · ')[0];
}
move('#export','download');
move('.diagnostics','states');
move('.replay','scrub');
$('diagram').innerHTML=svg;
$('reset').textContent=playback?'重置':'加载 / 重置';
$('step').textContent='单步 +1s';
$('export').textContent='导出 CSV ↓';
$('controls').querySelector('h2').textContent='工况与边界条件';
const actions={qs:'蒸汽阶跃',qf:'给水阶跃',temp:'温度阶跃',restore:'恢复初始值'};
for(const button of document.querySelectorAll('[data-scenario]'))button.textContent=actions[button.dataset.scenario];
const notes=$('controls').querySelectorAll('.control-note');
notes[0].textContent='选择工况后点击“加载 / 重置”。PID 蒸汽扰动使用串级控制，NMPC 每 5 秒优化一次。';
notes[1].textContent='阶跃仅用于开环实验。点击立即施加所选扰动并推进 1 秒。恢复初始值会清空本次历史。';
$('part-description').textContent='拖动旋转，滚轮缩放。点击管束、上升通道或蒸汽出口可查看对应的传热与流动机理。';
if(playback){
  const panel=$('controls');
  const fields=document.createElement('div');
  fields.hidden=true;
  fields.append(...panel.childNodes);
  panel.append(fields);
  const peak=data.reduce((best,row,i)=>Math.abs(row[1]-data[0][1])>Math.abs(data[best][1]-data[0][1])?i:best,0);
  const stages=[[0,'初始工况'],[eventTime,scenario]];
  if(peak>eventTime && peak<data.length-1)stages.push([peak,'水位偏移最大']);
  else stages.push([Math.round((eventTime+data.length-1)/2),'响应中段']);
  stages.push([data.length-1,'实验结束']);
  panel.insertAdjacentHTML('beforeend',`
    <div class="bar"><h2>实验关键时刻</h2><span id="stageTime"></span></div>
    <div class="stages">${stages.map(([t,name])=>`<button data-time="${t}"><b>${t} s</b>${name}<span>跳转 →</span></button>`).join('')}</div>
    <div class="state-row">相对初始水位变化<b id="levelChange"></b></div>
    <div class="state-row">相对初始压力变化<b id="pressureChange"></b></div>
    ${closedLoop?'<div class="state-row">水位设定值<b id="target"></b></div><div class="state-row">实际水位 − 设定值<b id="tracking"></b></div>':''}
    <p class="control-note">第 ${eventTime} 秒起，${description}</p>`);
  panel.querySelectorAll('[data-time]').forEach(button=>{
    button.onclick=()=>window.sgDashboard.seek(Number(button.dataset.time));
  });
  $('live').textContent='跳到末尾';
  $('compute').textContent='1 s / 帧';
  document.querySelector('.diagnostics').hidden=true;
}
// The final column is the display scale shared by the seven experiments.
const signals=[
  ['系统压力','MPa',s=>s.state.P,4,'#36d6c0',8],
  ['指示水位','m',s=>s.derived.level,4,'#5da8ff',25],
  ['给水流量','kg/s',s=>s.inputs.q_f,1,'#62b9ff',560],
  ['蒸汽流量','kg/s',s=>s.inputs.q_s,1,'#40d9ae',560],
  ['换热功率','MW',s=>s.derived.heat_kw/1000,2,'#f6b55f',1000]
];
const chartSignals=[...signals,['设定值','m',s=>s.controls.setpoint,4,'#ffb867']];
const indicators=[...signals,['饱和温度','°C',s=>s.derived.temperature,2,null,350]];
$('kpis').innerHTML=indicators.map(([name,unit,,,,max])=>`
  <article>
    <div class="metric-name">${name}</div>
    <div class="metric-value"><b>—</b> ${unit}</div>
    <div class="scale"><span></span></div>
    <div class="metric-caption">量程 0–${max} ${unit}<output></output></div>
  </article>`).join('');
let selected='shell', page, sample, rows=[], position=0;
const parts={
  shell:['蒸汽发生器','一次侧经 U 形管束向二次侧传热。图中液位为结构示意，指示水位由模型压力平衡计算。'],
  feed:['二次侧给水','给水进入下降通道，汇入自然循环回路。流量和入口温度决定进入二次侧的质量和焓。'],
  steam:['饱和蒸汽出口','汽水分离后，蒸汽由顶部排出。增大蒸汽流量会改变系统压力与汽泡体积。'],
  tube:['一次侧换热','一次侧流体在 U 形管内流动，通过管壁向二次侧传热，两侧流体保持隔离。']
};
function detail(){
  const [title,description]=parts[selected];
  $('detailTitle').textContent=page==='analysis'?'采样点详情':title;
  $('explain').textContent=page==='analysis'?'拖动时间轴可查看各采样点。':description;
  if(!sample)return;
  const values=indicators.map(([name,unit,get,n])=>[name,get(sample).toFixed(n)+' '+unit]);
  values.push(['循环流量',sample.derived.circulation.toFixed(1)+' kg/s']);
  $('readings').innerHTML=values.map(([k,v])=>`<div class="state-row">${k}<b>${v}</b></div>`).join('');
}
function navigate(){
  page=Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'overview';
  document.body.dataset.page=page;
  const [name,,panels]=pages[page];
  document.title=name+' · 蒸汽发生器数字孪生';
  for(const el of $('layout').children)el.hidden=!panels.split(' ').includes(el.id);
  for(const a of $('nav').querySelectorAll('a'))a.classList.toggle('selected',a.hash==='#'+page);
  $('kpis').hidden=page==='model';
  document.querySelector('[data-go]').hidden=page==='flow';
  detail();
  draw();
  window.scrollTo(0,0);
}
document.querySelector('[data-go]').onclick=()=>location.hash='flow';
for(const el of $('diagram').querySelectorAll('[data-part]')){
  el.onclick=()=>{selected=el.dataset.part;location.hash='flow';detail();};
  el.setAttribute('tabindex','0');
  el.onkeydown=e=>{if(e.key==='Enter')el.onclick();};
}
window.onhashchange=navigate;
function plot(series){
  const width=480,height=112,left=65,right=width-14;
  const bottom=height-22,top=10;
  const values=series.flatMap(i=>rows.map(chartSignals[i][2]));
  let lo=Math.min(...values),hi=Math.max(...values);
  const pad=Math.max((hi-lo)*.1,series.includes(2) ? .1 : .0001);
  lo-=pad;hi+=pad;
  const x=i=>left+(right-left)*i/Math.max(1,rows.length-1);
  const y=v=>bottom-(bottom-top)*(v-lo)/(hi-lo);
  let content='';
  for(let i=0;i<3;i++){
      const v=lo+(hi-lo)*i/2;
      content+=`<path d="M${left} ${y(v)}H${right}" stroke="#263e52" stroke-dasharray="3 4"/><text x="0" y="${y(v)+4}">${v.toFixed(hi-lo<.1?4:1)}</text>`;
  }
  for(let i=0;i<=4;i++){
      const n=Math.round((rows.length-1)*i/4);
      if(i===0||n>Math.round((rows.length-1)*(i-1)/4))content+=`<text x="${x(n)}" y="110" text-anchor="middle">${rows[n].time}</text>`;
  }
  for(const i of series){
    const [,,get,,color]=chartSignals[i];
    const d=rows.map((r,j)=>(j?'L':'M')+x(j).toFixed(1)+' '+y(get(r)).toFixed(2)).join(' ');
    const id='g'+i;
    content+=`<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>
      <path d="${d}V${bottom}H${left}Z" fill="${i===5?'none':'url(#'+id+')'}"/><path d="${d}" stroke="${color}" stroke-dasharray="${i===5?'5 4':'none'}" stroke-width="1.9" vector-effect="non-scaling-stroke"/>
      <circle cx="${x(rows.length-1)}" cy="${y(get(rows.at(-1)))}" r="3" fill="${color}"/>`;
  }
  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${content}</svg>`;
}
const stateFields=[
  ['总水体积','Vwt','m³','二次侧水空间',3,s=>s.state.V_wt],
  ['液面下汽体积','Vsd','m³','汽水混合区',3,s=>s.state.V_sd],
  ['汽包水体积','Vwd','m³','蒸汽发生器',3,s=>s.derived.V_wd],
  ['出口质量含汽率','αr','%','上升通道出口',4,s=>s.state.alpha_r*100],
  ['平均体积含汽率','ᾱv','%','汽水混合区',4,s=>s.derived.alpha_bar_v*100],
  ['汽水混合物高度','(Vwd + Vsd) / Ad','m','液面几何估算',4,s=>s.derived.mixture_height],
  ['自然循环流量','qr','kg/s','下降通道',2,s=>s.derived.circulation],
  ['给水温度','tf','°C','给水入口',2,s=>s.inputs.t_f],
  ['一次侧平均温度','tav','°C','U 形管束',3,s=>s.inputs.t_av]
];
function drawStates(){
  $('stateTime').textContent='仿真时间  '+sample.time+' s';
  $('stateRows').innerHTML=stateFields.map(([name,symbol,unit,part,digits,get])=>{
    const now=get(sample), initial=get(all[0]);
    const delta=Number((now-initial).toFixed(digits));
    const change=(delta>0?'+':'')+delta.toFixed(digits)+(unit==='%'?' 个百分点':'');
    return `<tr><td>${name}</td><td>${symbol}</td><td>${now.toFixed(digits)}</td>
      <td>${initial.toFixed(digits)}</td><td>${change}</td><td>${unit}</td><td>${part}</td></tr>`;
  }).join('');
}
function draw(){
  if(!sample)return;
  if(page==='overview')drawStates();
  if(page==='flow')updateScheme(sample);
  rows=all.slice(Math.max(0,position+1-Number($('range').value)),position+1);
  [...$('kpis').children].forEach((el,i)=>{
    const [,,get,digits,,max]=indicators[i];
    const value=get(sample);
    const percent=value/max*100;
    el.querySelector('b').textContent=value.toFixed(digits);
    el.querySelector('.scale span').style.width=Math.min(100,Math.max(0,percent))+'%';
    el.querySelector('output').textContent=percent.toFixed(1)+'%';
  });
  const curves=[closedLoop?[1,5]:[1],[0],[2,3]];
  if(!$('trend').hidden)$('graphs').innerHTML=curves.map(ids=>`<div class="graph"><label>${ids.map(i=>`<span style="color:${chartSignals[i][4]}">●</span> ${chartSignals[i][0]}`).join('　')} <small>${signals[ids[0]][1]}</small></label>${plot(ids)}</div>`).join('');
  if(page==='reports')document.querySelector('#records tbody').innerHTML=all.slice(0,position+1).reverse().map(s=>`<tr><td>${s.time}</td>${signals.map(([,,get,n])=>`<td>${get(s).toFixed(n)}</td>`).join('')}</tr>`).join('');
}
$('range').onchange=draw;
let all=[];
const samples=data.map(([P,level,q_f,q_s,heat_kw,temperature,V_wt,V_sd,alpha_r,alpha_bar_v,circulation,V_wd,t_f,t_av,mixture_height,setpoint],time)=>({
  time,model_time:time+offset,state:{P,V_wt,V_sd,alpha_r},inputs:{q_f,q_s,t_f,t_av},
  controls:{mode:'baseline',q_f,q_s,t_f,t_av,setpoint:setpoint??data[0][1]},
  derived:{level,reference_level:data[0][1],delta_level:level-data[0][1],heat_kw,temperature,alpha_bar_v,circulation,V_wd,mixture_height},
  provenance:{profile,model:profile,duration:data.length-1,mode:'original_script_baseline'}
}));
window.sgDashboard={
  playback,samples,
  connect(form){
    if(playback)return;
    form.removeAttribute('style');
    $('connection').append(form);
    form.querySelector('button').textContent='连接实时模型';
  },
  request(path){
    if(path==='session')return {session:'replay',snapshot:samples[eventTime+60]};
    if(path==='step')return {snapshot:samples[position+1]};
    if(path==='reset')return {snapshot:samples[0]};
    throw new Error('请先连接实时模型');
  },
  sync(running){
    document.body.classList.toggle('playing',running);
    showPlayState(running);
    if(!playback)return;
    $('status').textContent=running?'回放中':'已暂停';
    $('replay').max=samples.length-1;
    $('replay').value=position;
    $('replay').disabled=running;
    $('step').disabled=running||position===samples.length-1;
    $('live').disabled=running;
  },
  render(s,history,index){
    sample=s;all=history;position=index;
    if(!playback)$('source').textContent=s.provenance.profile+' · '+(s.controls.mode==='manual'?'手动干预':'自动基准');
    $('elapsed').textContent=s.time+' / '+s.provenance.duration+' s';
    $('event').textContent=playback?eventTime+' s  '+scenario:'';
    if(playback){
      $('baseline-info').textContent=profile+' · '+scenario+'回放 · 模型时间 '+s.model_time+' s';
      if(closedLoop){
        $('target').textContent=s.controls.setpoint.toFixed(4)+' m';
        $('tracking').textContent=((s.derived.level-s.controls.setpoint)*1000).toFixed(2)+' mm';
      }
      $('stageTime').textContent=s.time+' s';
      $('levelChange').textContent=(s.derived.delta_level*1000).toFixed(2)+' mm';
      $('pressureChange').textContent=((s.state.P-samples[0].state.P)*1000).toFixed(2)+' kPa';
      document.querySelectorAll('[data-time]').forEach(button=>{
        button.classList.toggle('chosen',Number(button.dataset.time)===s.time);
      });
    }
    $('feedVal').textContent=s.inputs.q_f.toFixed(1)+' kg/s';
    $('steamVal').textContent=s.inputs.q_s.toFixed(1)+' kg/s';
    $('tempVal').textContent=s.inputs.t_av.toFixed(2)+' °C';
    $('heatVal').textContent=(s.derived.heat_kw/1000).toFixed(2)+' MW';
    detail();draw();
  },
  download(){
    const columns=closedLoop?chartSignals:signals;
    const csv=['time_s,P_MPa,level_m,qf_kg_s,qs_kg_s,heat_MW'+(closedLoop?',setpoint_m':''),...samples.map(s=>[s.time,...columns.map(([,,get])=>get(s))].join(','))];
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([csv.join('\n')],{type:'text/csv'}));
    link.download=profile+'-replay.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
};
navigate();
showPlayState(false);
await import('./app.js');
if(playback){
  $('replay').oninput=()=>window.sgDashboard.seek(Number($('replay').value));
  $('live').onclick=()=>window.sgDashboard.seek(samples.length-1);
}
