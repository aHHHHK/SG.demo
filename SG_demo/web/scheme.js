const host=document.getElementById('scheme');
const note=document.getElementById('nodeInfo');
const tabs=document.querySelectorAll('#schemeTabs button');
const colors={water:'#55acff',steam:'#42dac4',heat:'#ffad61',signal:'#c1a1ff',measure:'#92b3d1'};
let view=sessionStorage.getItem('sg-scheme')==='loop'?'loop':'plant';
let snapshot, drawn='';
const hints=new Map();

function box(x,y,w,h,tag,label,reading,kind,explanation){
  hints.set(tag,explanation);
  return `<g class="unit" tabindex="0" role="button" aria-label="${label}" data-tag="${tag}" transform="translate(${x} ${y})" style="--ink:${colors[kind]}">
    <rect width="${w}" height="${h}" rx="5"/>
    <path d="M10 1H40" stroke="var(--ink)" stroke-width="2"/>
    <text x="12" y="19" class="code">${tag}</text>
    <text x="${w/2}" y="${h/2+4}" class="unitTitle">${label}</text>
    <text x="${w/2}" y="${h-13}" class="reading" ${reading.startsWith('@')?'data-read="'+reading.slice(1)+'"':''}>${reading.startsWith('@')?'':reading}</text>
  </g>`;
}
function line(d,kind){
  const dashed=kind==='signal'||kind==='measure';
  return `<path d="${d}" stroke="${colors[kind]}" stroke-width="${dashed?1.6:2.6}" stroke-dasharray="${dashed?'6 5':'none'}" marker-end="url(#arr-${kind})"/>
    <path class="stream" d="${d}" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 30"/>`;
}
function group(x,y,w,h,label){
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" class="boundary"/>
    <text x="${x+16}" y="${y+24}" class="groupTitle">${label}</text>`;
}
function caption(x,y,text,kind='measure'){
  return `<text x="${x}" y="${y}" fill="${colors[kind]}" class="caption">${text}</text>`;
}
function plant(){
  return [
    group(18,28,360,260,'二次侧  /  给水系统'),
    group(414,28,372,462,'SG-01  /  蒸汽发生器'),
    group(822,28,360,260,'二次侧  /  主蒸汽系统'),
    group(18,318,360,172,'一次侧  /  热源边界'),
    group(822,318,360,172,'一次侧  /  冷却剂回流'),
    line('M184 123H214','water'),line('M284 166V231H444','water'),
    line('M478 274V323','water'),line('M560 323V314H713V274','steam'),
    line('M678 188V165','steam'),line('M605 122H519V188','water'),
    line('M756 122H846','steam'),line('M986 122H1015','steam'),
    line('M1086 166V231H1158','steam'),
    line('M519 410V458H678V410','heat'),
    line('M186 411H218','heat'),line('M354 411H395V367H444','heat'),
    line('M756 367H805V411H846','heat'),line('M986 411H1015','heat'),
    line('M1149 411H1170','heat'),
    caption(46,222,'给水入口温度'),'<text x="46" y="247" data-read="tf" class="inlineValue"/>',
    caption(301,216,'给水','water'),caption(460,108,'分离水回流','water'),
    caption(552,303,'汽水上升','steam'),caption(854,223,'主蒸汽出口 → 汽轮机','steam'),
    '<text x="854" y="248" data-read="pressure" class="inlineValue"/>',
    caption(547,480,'一次侧管内流动','heat'),
    box(44,80,140,86,'FW-01','给水入口','@feed','water','给水是二次侧的质量输入，入口温度决定给水焓。'),
    box(214,80,140,86,'FV-01','给水调节','@feed','water','模型以给水流量作为边界输入，阀门位置仅表示调节环节。'),
    box(444,188,150,86,'DC-01','下降通道','@circulation','water','分离水与给水汇合后进入下降通道。数值为模型自然循环流量。'),
    box(605,188,151,86,'RS-01','汽水上升区','@quality','steam','汽水混合物沿管束外侧上升，出口含汽率为蒸汽质量占比。'),
    box(605,80,151,85,'SEP-01','汽水分离','@temp','steam','分离后的饱和蒸汽流向主蒸汽管线，分离水返回下降通道。'),
    box(846,80,140,86,'MS-01','蒸汽出口','@steam','steam','蒸汽流出带走质量和能量，流量变化会影响压力及指示水位。'),
    box(1015,80,141,86,'SV-01','主汽调节','负荷边界','steam','主蒸汽调节表示外部负荷对蒸汽流量的影响。'),
    box(44,370,142,82,'PR-01','一次侧热源','@primary','heat','模型采用一次侧平均温度作为换热边界。'),
    box(218,370,136,82,'HL-01','热段入口','热流输入','heat','一次侧冷却剂沿热段进入蒸汽发生器。'),
    box(444,323,150,87,'HX-01','管束换热','@heat','heat','热量经管壁传给二次侧，图中上行支路表示汽水混合物流动。'),
    box(605,323,151,87,'HX-02','U 形管回程','一次侧出口','heat','一次侧冷却剂在管内折返，与二次侧流体隔离。'),
    box(846,370,140,82,'CL-01','冷段回流','冷却剂回流','heat','一次侧冷却剂完成放热后沿冷段回流。'),
    box(1015,370,134,82,'RCP-01','主循环泵','返回热源','heat','主循环泵为系统示意节点，模型未单独求解其转速和功率。')
  ].join('');
}

function controller(mode){
  const cascade=mode==='cascade', predictive=mode==='nmpc', open=mode==='open';
  const nodes=[
    group(18,22,1164,144,'输入与测量'),
    group(18,184,1164,158,open?'开环边界  /  给水与蒸汽独立输入':'水位调节'),
    group(18,361,1164,139,'过程响应  /  蒸汽发生器'),
    line('M220 270H268','signal'),line('M448 270H500','signal'),
    line('M680 270H732','signal'),line('M912 270H981','signal'),
    line('M1071 311V432H912','water'),line('M732 432H680','measure'),
    line('M500 432H448','measure'),line('M268 432H220','measure'),
    line('M1110 141V172H951V345H868V391','steam'),
    caption(878,378,'蒸汽流量','steam'),
    box(981,59,178,82,'FT-S','蒸汽流量','@steam','steam','蒸汽流量作为负荷扰动进入蒸汽发生器模型。'),
    box(981,229,178,82,'FT-F','给水流量','@feed','water','当前实际施加到模型的给水边界。'),
    box(732,391,180,82,'SG-01','蒸汽发生器','@pressure','water','给水、蒸汽与换热边界共同决定压力和汽水状态。'),
    box(500,391,180,82,'ST-01','汽水状态','@volume','water','模型逐步更新总水体积、液面下汽体积、压力及出口含汽率。'),
    box(268,391,180,82,'LT-01','指示水位','@level','measure','压力平衡方程给出的模型水位。'),
    box(40,391,180,82,'ΔL','水位变化','@delta','measure','当前指示水位相对初始值的变化量。')
  ];
  if(open){
    nodes.push(
      box(40,59,180,82,'TT-F','给水温度','@tf','water','二次侧入口温度。'),
      box(268,59,180,82,'TT-P','一次侧平均温度','@primary','heat','一次侧平均温度影响换热功率。'),
      box(500,59,180,82,'QT-01','换热功率','@heat','heat','由模型换热方程计算。'),
      box(732,59,180,82,'TT-S','饱和温度','@temp','steam','由当前压力决定的饱和温度。'),
      line('M448 100H500','heat'),line('M732 100H680','measure'),
      box(40,229,180,82,'IN-01','给水初值','@initialFeed','signal','当前工况的初始给水流量。'),
      box(268,229,180,82,'Δqf','给水变化','@feedDelta','signal','当前给水流量减去初始流量。'),
      box(500,229,180,82,'Σ','给水指令','@feed','signal','初始值与给水变化量之和。'),
      box(732,229,180,82,'FV-01','给水边界','开环输入','signal','开环实验直接指定给水流量，水位只作为输出。')
    );
  }else{
    nodes.push(
      line('M130 141V229','signal'),line('M358 391V352H241V100H268','measure'),
      line('M290 141V173H202V229','measure'),
      box(40,59,180,82,'SP-L','水位设定值','@target','signal','当前时刻的目标水位。'),
      box(268,59,180,82,'PV-L','水位反馈','@level','measure','当前采样水位供下一次控制更新使用。'),
      box(500,59,180,82,'FT-F','给水测量','@feed','water','当前给水流量，作为控制更新的参考。'),
      box(732,59,180,82,'Δq','蒸汽 − 给水','@balance','measure','蒸汽与给水流量之差，正值表示流出大于流入。'),
      line('M680 100H732','measure'),line('M981 100H912','measure'),
      box(40,229,180,82,'Σ','水位偏差','@error','signal','设定值减去当前指示水位。'),
      box(268,229,180,82,predictive?'MPC-01':'LIC-01',predictive?'NMPC 状态预测':'水位控制器',predictive?'预测时域 40 s':cascade?'串级 PID 外环':'增量式 PID','signal',predictive?'利用模型状态和当前负荷预测未来水位。':'根据水位偏差及历史状态计算控制增量。'),
      box(500,229,180,82,predictive?'OPT-01':'Σ-F',predictive?'滚动优化':cascade?'蒸汽流量前馈':'给水基准叠加',predictive?'每 5 s 更新':cascade?'负荷 + 水位修正':'435 kg/s + 修正','signal','控制结构按当前实验的控制器配置显示。'),
      box(732,229,180,82,cascade?'FIC-01':'MV-F',cascade?'给水流量内环':'给水操纵量',cascade?'比例调节':predictive?'首步控制保持':'指令限幅','signal','调节给水流量以跟踪水位设定值。')
    );
    if(cascade||predictive)nodes.push(line(`M1030 141V151H${predictive?358:590}V229`,'signal'));
    if(cascade)nodes.push(line('M590 141V157H822V229','measure'));
  }
  return nodes.join('');
}

function switchNode(node){
  for(const other of host.querySelectorAll('.unit'))other.classList.toggle('picked',other===node);
  note.textContent=hints.get(node.dataset.tag);
}
function mount(mode){
  hints.clear();
  const markers=Object.entries(colors).map(([key,color])=>
    `<marker id="arr-${key}" markerWidth="8" markerHeight="8" orient="auto" refX="7" refY="4"><path fill="${color}" d="M0 0L8 4 0 8Z"/></marker>`).join('');
  const thermal=view==='plant';
  host.innerHTML=`<svg viewBox="0 0 1200 520" fill="none" aria-label="${thermal?'蒸汽发生器热工流程':'水位调节信号流程'}">
    <defs>${markers}</defs>${thermal?plant():controller(mode)}</svg>`;
  const legend=thermal?{water:'给水与回流',steam:'汽水与蒸汽',heat:'一次侧冷却剂'}:
    {signal:'控制信号',measure:'测量与反馈',water:'给水',steam:'蒸汽'};
  document.getElementById('lineKey').innerHTML=Object.entries(legend).map(([k,name])=>
    `<span style="--ink:${colors[k]}">${name}</span>`).join('');
  note.textContent=thermal?'选择设备查看机理。泵阀为流程示意，读数来自模型。':
    mode==='open'?'当前为开环或手动输入。选择 PID 或 NMPC 实验可查看闭环路径。':'选择控制环节，查看信号含义与调节方式。';
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.view===view));
  for(const node of host.querySelectorAll('.unit')){
    node.onclick=()=>switchNode(node);
    node.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();switchNode(node);}
    };
  }
}
for(const tab of tabs)tab.onclick=()=>{
  view=tab.dataset.view;
  sessionStorage.setItem('sg-scheme',view);
  if(snapshot)updateScheme(snapshot);
};

export function updateScheme(s){
  snapshot=s;
  const {inputs:i,derived:d,state,controls:c,provenance:p}=s;
  let mode='open';
  if(c.mode==='baseline'){
    if(p.profile.includes('nmpc'))mode='nmpc';
    else if(p.profile.includes('pid'))mode=p.profile.endsWith('qs')?'cascade':'pid';
  }
  if(drawn!==view+mode){
    mount(mode);
    drawn=view+mode;
  }
  const flow=v=>v.toFixed(2)+' kg/s';
  const initial=p.profile.startsWith('SG_run')?435:250;
  const values={
    feed:flow(i.q_f),steam:flow(i.q_s),initialFeed:flow(initial),feedDelta:flow(i.q_f-initial),
    balance:flow(i.q_s-i.q_f),primary:i.t_av.toFixed(2)+' °C',tf:i.t_f.toFixed(2)+' °C',
    circulation:flow(d.circulation),quality:'αr  '+(state.alpha_r*100).toFixed(3)+' %',
    heat:(d.heat_kw/1000).toFixed(2)+' MW',temp:d.temperature.toFixed(2)+' °C',
    level:d.level.toFixed(4)+' m',target:c.setpoint.toFixed(4)+' m',
    pressure:state.P.toFixed(4)+' MPa',volume:'Vwt  '+state.V_wt.toFixed(2)+' m³',
    delta:(d.delta_level*1000).toFixed(2)+' mm',error:((c.setpoint-d.level)*1000).toFixed(2)+' mm'
  };
  for(const text of host.querySelectorAll('[data-read]'))text.textContent=values[text.dataset.read];
}
