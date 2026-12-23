import * as THREE from './vendor/three.module.js';

// External equipment illustrates the boundary conditions of the lumped SG model.
export function buildPlant({mesh, materials, info, viewport}) {
  Object.assign(info, {
    feed: ['给水系统 / 给水泵与调节阀', '给水经调节阀进入下降通道。给水流量取自当前工况的 qf，泵与阀门用于示意给水路径。'],
    separator: ['汽水分离器 / 干燥器', '上升的汽水混合物在上部进行分离，液相返回下降通道，蒸汽经干燥后进入主蒸汽管线。'],
    mainValve: ['主蒸汽管线 / 隔离阀', '主蒸汽从顶部引出，沿管线送往二回路下游。流股表示输送方向，流量取自模型边界 qs。']
  });
  const steel = materials.metal;
  const finish = color => new THREE.MeshStandardMaterial({color, metalness:.38, roughness:.35});
  const blue = finish(0x2878c8), teal = finish(0x219e98), bronze = finish(0xc07239);
  const dark = finish(0x354f6c), silver = finish(0xa6c6da), gold = finish(0xf0aa41);
  const axis = new THREE.Vector3(0,1,0);
  function drum(pos, radius, length, mat, part, direction='y') {
    const object = mesh(new THREE.CylinderGeometry(radius,radius,length,32),mat,pos,part);
    if(direction==='x') object.rotation.z=Math.PI/2;
    if(direction==='z') object.rotation.x=Math.PI/2;
    return object;
  }
  function box(pos, size, mat, part) {
    return mesh(new THREE.BoxGeometry(...size),mat,pos,part);
  }
  function flange(x,y,z,r,part) {
    for(const dx of [-.05,.05]) drum([x+dx,y,z],r,.074,silver,part,'x');
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      drum([x,y+r*.81*Math.sin(a),z+r*.81*Math.cos(a)],.024,.22,dark,part,'x');
    }
  }
  function valve(x,y,z,mat,part) {
    mesh(new THREE.SphereGeometry(.29,24,16),mat,[x,y,z],part);
    for(const dx of [-.44,.44]) flange(x+dx,y,z,.26,part);
    drum([x,y+.39,z],.085,.55,silver,part);
    drum([x,y+.67,z],.23,.29,dark,part);
    drum([x,y+.82,z],.25,.07,gold,part);
    drum([x,y+.87,z],.09,.06,silver,part);
  }
  const streams=[];
  function line(points,radius,mat,part,color) {
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'catmullrom',.32);
    mesh(new THREE.TubeGeometry(path,100,radius,16),mat,[0,0,0],part);
    const count=Math.ceil(path.getLength()/.94);
    const markers=mesh(new THREE.ConeGeometry(radius*1.42,.26,12),new THREE.MeshBasicMaterial({color}),[0,0,0]);
    const arrows=Array.from({length:count},(_,i)=>{
      if(!i) return markers;
      const copy=markers.clone();
      markers.parent.add(copy);
      return copy;
    });
    streams.push({path,arrows});
  }
  // Pump, motor, coupling, base and discharge line.
  box([-5.12,-.95,0],[3.4,.28,1.56],dark,'feed');
  for(const x of [-6,-5.22,-4.38]) box([x,-.63,0],[.28,.43,.82],steel,'feed');
  drum([-5.65,0,0],.48,1.45,blue,'feed','x');
  for(let i=0;i<10;i++) drum([-6.29+i*.13,0,0],.515,.048,steel,'feed','x');
  drum([-4.72,0,0],.2,.58,silver,'feed','x');
  drum([-4.21,0,0],.6,.59,blue,'feed','x');
  drum([-4.21,0,0],.64,.13,silver,'feed','x');
  line([[-4.21,0,2.65],[-4.21,0,.48],[-4.21,0,0],[-4.21,.5,0],[-4.21,3.18,0],[-4.1,3.49,0],[-3.8,3.6,0],[-2.1,3.6,0]],.125,blue,'feed',0x80d6ff);
  for(const y of [.85,1,2.96]) drum([-4.21,y,0],.2,.08,silver,'feed');
  valve(-3.04,3.6,0,blue,'feed');
  flange(-1.58,3.92,0,.21,'feed');
  line([[1.7,7.2,0],[3.86,7.2,0],[4.22,7.07,0],[4.36,6.7,0],[4.36,2.65,0],[4.5,2.32,0],[4.8,2.2,0],[6.24,2.2,0],[6.55,2.2,-.12],[6.68,2.2,-.45],[6.68,2.2,-2.7]],.16,teal,'mainValve',0x74ffe2);
  valve(2.75,7.2,0,teal,'mainValve');
  flange(5.64,2.2,0,.28,'mainValve');
  for(const y of [3,3.15,6.38]) drum([4.36,y,0],.25,.09,silver,'mainValve');
  for(const x of [4.98,6.21]){
    box([x,-.98,.46],[.58,.23,.84],dark);
    box([x,.53,.46],[.14,2.86,.24],steel);
    box([x,1.98,.22],[.45,.14,.94],silver);
  }
  for(const sign of [-1,1]){
    const y=sign<0?-.7:-.95;
    const route=[
      [1.7*sign,y,0],[2.32*sign,y,0],[2.56*sign,y+.13,0],[2.7*sign,y+.45,0],
      [2.7*sign,.52,0],[2.83*sign,.8,0],[3.16*sign,.92,0],[3.6*sign,.92,0],
      [3.8*sign,.92,-.22],[3.8*sign,.92,-.85],[4.05*sign,.92,-1.1],
      [5.6*sign,.92,-1.1],[6*sign,.92,-1.46],[6*sign,.92,-2.7]
    ];
    if(sign<0) route.reverse();
    line(route,.17,bronze,'tubes',0xffc47b);
    flange(1.94*sign,y,0,.27,'tubes');
    flange(3.36*sign,.92,0,.28,'tubes');
    drum([6*sign,.92,-2.68],.29,.14,silver,'tubes','z');
  }
  // Dryer plates and tube support rings.
  for(const y of [5.74,5.87,6,6.13]) drum([0,y,0],.89,.052,silver,'separator');
  for(const y of [1.1,2.25,3.4,4.84]){
    const ring=mesh(new THREE.TorusGeometry(.9,.04,8,48),silver,[0,y,0],'riser');
    ring.rotation.x=Math.PI/2;
  }
  const labels=[];
  function label(name,point,color,read) {
    const el=document.createElement('div');
    el.className='scene-label';
    el.style.setProperty('--accent',color);
    const value=document.createElement('b');
    el.append(name,value);
    viewport.append(el);
    labels.push({el,value,read,point:new THREE.Vector3(...point)});
  }
  label('蒸汽发生器',[0,7.5,0],'#fff',s=>s.state.P.toFixed(3)+' MPa');
  label('给水调节阀',[-3.04,4.5,0],'#80d6ff',s=>s.inputs.q_f.toFixed(1)+' kg/s');
  label('主蒸汽管线',[4.36,5.4,0],'#74ffe2',s=>s.inputs.q_s.toFixed(1)+' kg/s');
  label('给水泵',[-5.55,.52,0],'#80d6ff',s=>s.inputs.t_f.toFixed(1)+' °C');
  label('一次侧回路',[3.4,1.16,0],'#ffc47b',s=>'平均 '+s.inputs.t_av.toFixed(2)+' °C');
  label('汽水分离器',[0,5.37,1.2],'#74ffe2',s=>s.derived.temperature.toFixed(1)+' °C');
  label('U 形管束',[0,2,1.25],'#ffc47b',s=>(s.derived.heat_kw/1000).toFixed(1)+' MW');
  const projected=new THREE.Vector3();
  let lastSample, lastValues;
  function draw(camera,time,flows,sample,values) {
    for(const {path,arrows} of streams){
      arrows.forEach((arrow,i)=>{
        arrow.visible=flows;
        if(!flows)return;
        const t=((time*.8+i)/arrows.length)%1;
        path.getPointAt(t,arrow.position);
        arrow.quaternion.setFromUnitVectors(axis,path.getTangentAt(t));
      });
    }
    const width=viewport.clientWidth, height=viewport.clientHeight;
    const occupied=[];
    for(const {el,value,read,point} of labels){
      if(sample!==lastSample || values!==lastValues) value.textContent=values&&sample?read(sample):'';
      projected.copy(point).project(camera);
      const x=(1+projected.x)*width/2, y=(1-projected.y)*height/2-8;
      const w=el.offsetWidth/2,h=el.offsetHeight;
      const hide=projected.z>1 || x<w || x>width-w || y<h || y>height-35 ||
        occupied.some(b=>Math.abs(b.x-x)<b.w+w+4 && Math.abs(b.y-y)<h+5);
      el.style.visibility=hide?'hidden':'visible';
      if(hide)continue;
      occupied.push({x,y,w});
      el.style.transform=`translate(${Math.round(x-w)}px,${Math.round(y-h)}px)`;
    }
    lastSample=sample;
    lastValues=values;
  }
  return draw;
}
