const scene = {
  canvas: null, ctx: null, mini: null, width: 0, height: 0, pixelRatio: 1,
  x: 54, y: 48, zoom: 1, snap: true,
  terrain: new Map(), hitboxes: [], geometry: null, miniGeometry: null, sprites: new Image()
};
scene.sprites.src = 'heroes.webp';
const motionAtlases = [
  'cecil', 'karuos', 'liliarde', 'lavian', 'zero',
  'riola', 'ai', 'zorau', 'noir', 'mii'
].map(name => {
  const atlas = new Image();
  atlas.src = name + '-motions.webp';
  return atlas;
});
const ISO_SLOPE = .5;

function projectPoint(x, y, g) {
  return { x: g.ox + (x-y)*g.z, y: g.oy + (x+y)*g.sy };
}

function unprojectPoint(x, y, g) {
  const difference = (x-g.ox)/g.z;
  const sum = (y-g.oy)/g.sy;
  return { x: (sum+difference)*.5, y: (sum-difference)*.5 };
}

function polygon(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function seedFor(id) {
  let value = 2166136261;
  for (const c of id) value = Math.imul(value ^ c.charCodeAt(0), 16777619);
  return value;
}

function terrainRng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvasLayer(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

const groundPalettes = {
  meadow: { base: '#344b31', light: '#6a7950', dark: '#192f26', road: '#8d7950', edge: '#574f34', tuft: '#9aa56b', tree: ['#172e25','#31533c','#607449'], water: '#2c6262' },
  snow: { base: '#62777d', light: '#b9c9c4', dark: '#364f60', road: '#9d9e8a', edge: '#69716b', tuft: '#c8d7d5', tree: ['#23393c','#537174','#afc3bc'], water: '#3f7189' },
  sand: { base: '#695138', light: '#b69a63', dark: '#3b3631', road: '#b09a6d', edge: '#756241', tuft: '#c0ab72', tree: ['#45382a','#76633f','#a89658'], water: '#406e69' },
  ruins: { base: '#49483e', light: '#77745a', dark: '#222c2b', road: '#857c61', edge: '#525145', tuft: '#9d9b78', tree: ['#222d26','#4a5642','#6d7958'], water: '#365e64' }
};

function paletteFor(id, map) {
  if (id.startsWith('R')) return groundPalettes.snow;
  if (/砂漠|乾燥/.test(map.name)) return groundPalettes.sand;
  if (map.hub || /鉱|地下|古代|試練/.test(map.name)) return groundPalettes.ruins;
  return groundPalettes.meadow;
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI*2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function paintTree(ctx, palette, rng, scale = 1) {
  ctx.save();
  ctx.scale(scale, scale);
  ellipse(ctx, 4, 0, 11, 3.5, '#101c1388');
  ctx.fillStyle = '#38352a';
  ctx.fillRect(-1.1, -16, 2.8, 16);
  const snow = palette === groundPalettes.snow;
  if (snow) {
    for (const [height, breadth] of [[-7,9],[-13,7.8],[-19,5.8],[-23,4.1]]) {
      ctx.beginPath();
      ctx.moveTo(0,height-11);
      ctx.lineTo(-breadth,height+3);
      ctx.quadraticCurveTo(0,height+7,breadth,height+3);
      ctx.closePath();
      ctx.fillStyle = palette.tree[1];
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0,height-10);
      ctx.lineTo(-breadth * .7,height+1.2);
      ctx.quadraticCurveTo(-1,height-1,breadth*.65,height+1);
      ctx.closePath();
      ctx.fillStyle = palette.tree[2];
      ctx.fill();
    }
  } else {
    ellipse(ctx, 0, -15, 12, 11, palette.tree[0]);
    for (let i=0;i<15;i++) {
      const angle = rng()*Math.PI*2, radius = rng()*8;
      const x = Math.cos(angle)*radius, y = -18+Math.sin(angle)*radius*.85;
      const size = 2.7+rng()*3.5;
      ellipse(ctx, x, y, size, size*.86, palette.tree[i < 8 ? 1 : 2]);
      ellipse(ctx, x-1, y-1.2, size*.55, size*.4, '#c2d19024');
    }
  }
  ctx.restore();
}

function terrainArt(id) {
  if (scene.terrain.has(id)) return scene.terrain.get(id);
  const map = FIELD_MAPS[id];
  const size = map.size;
  const palette = paletteFor(id, map);
  const rng = terrainRng(seedFor(id));
  const density = 4;
  const canvas = canvasLayer(size*density, size*density);
  const ctx = canvas.getContext('2d');
  ctx.scale(density, density);
  ctx.fillStyle = palette.base;
  ctx.fillRect(0,0,size,size);
  for (let i=0;i<165;i++) {
    const x=rng()*size, y=rng()*size, radius=9+rng()*25;
    const mix=ctx.createRadialGradient(x,y,0,x,y,radius);
    mix.addColorStop(0,(i%3 ? palette.light : palette.dark)+'52');
    mix.addColorStop(1,(i%3 ? palette.light : palette.dark)+'00');
    ellipse(ctx,x,y,radius,radius,mix);
  }

  if (!map.hub && !id.startsWith('trial-')) {
    // The waterline stays near the eastern edge of the field.
    ctx.beginPath();
    ctx.moveTo(size-6,0);
    ctx.bezierCurveTo(size-45,62,size-7,87,size-17,133);
    ctx.bezierCurveTo(size-36,199,size-9,220,size-29,size);
    ctx.lineTo(size,size);
    ctx.lineTo(size,0);
    ctx.closePath();
    ctx.strokeStyle=palette.edge;
    ctx.lineWidth=5;
    ctx.stroke();
    ctx.fillStyle=palette.water;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for(let i=0;i<280;i++) {
      const x=size-42+rng()*43,y=rng()*size;
      ellipse(ctx,x,y,1+rng()*5,.17+rng()*.38,i%3===0?'#c6dbc34c':'#163e4d60');
    }
    ctx.restore();
  }

  ctx.beginPath();
  ctx.moveTo(-5,18);
  ctx.bezierCurveTo(26,22,41,20,53,37);
  ctx.bezierCurveTo(68,65,49,85,78,110);
  ctx.bezierCurveTo(105,136,110,151,142,143);
  ctx.bezierCurveTo(181,130,198,144,size+5,148);
  ctx.lineCap='round';
  ctx.strokeStyle=palette.edge;
  ctx.lineWidth=12;
  ctx.stroke();
  ctx.strokeStyle=palette.road;
  ctx.lineWidth=8.4;
  ctx.stroke();
  ctx.strokeStyle='#e7cc8b1a';
  ctx.lineWidth=5.2;
  ctx.stroke();
  if (map.hub) {
    for (let y=26;y<size;y+=32) {
      ctx.fillStyle=palette.road;
      ctx.fillRect(0,y,size,5);
    }
    for (let x=24;x<size;x+=40) {
      ctx.fillStyle=palette.road;
      ctx.fillRect(x,0,6,size);
    }
  }
  ctx.beginPath();
  for (let i=16;i<size;i+=16) {
    ctx.moveTo(i,0);
    ctx.lineTo(i,size);
    ctx.moveTo(0,i);
    ctx.lineTo(size,i);
  }
  ctx.lineWidth=.27;
  ctx.strokeStyle='#d9e0ad24';
  ctx.stroke();
  for (let i=0;i<11000;i++) {
    const x=rng()*size,y=rng()*size;
    const onWater=x>size-27 && !map.hub && !id.startsWith('trial-');
    ctx.fillStyle=i%4===0?'#192a2445':onWater?'#c5d7bd2b':palette.tuft+'4b';
    const w=rng()*.85+.12;
    ctx.fillRect(x,y,w,w*.7);
    if(i%9===0 && !onWater) {
      ctx.fillStyle=i%45===0?'#dcc68b92':palette.dark+'70';
      ctx.fillRect(x-.7,y-.4,.38,.8);
      ctx.fillRect(x+.65,y-.5,.38,1);
    }
  }

  const props=[];
  for (const [x,y,w,h] of map.walls) {
    ctx.fillStyle=palette.dark+'55';
    ctx.beginPath();
    ctx.roundRect(x-1,y-1,w+2,h+2,5);
    ctx.fill();
    for(let py=y+4;py<y+h;py+=8) for(let px=x+4;px<x+w;px+=8) {
      props.push({x:px+(rng()-.5)*6,y:py+(rng()-.5)*5, scale:.75+rng()*.55, seed:rng()*2**32});
    }
  }
  for(let i=0;i<40;i++) {
    const edge = i%4;
    const x=edge<2 ? (edge===0?2:6)+rng()*6 : 9+rng()*(size-22);
    const y=edge>=2 ? (edge===2?3:size-4)+rng()*4 : rng()*size;
    if (y<25&&y>13&&x<12) continue;
    props.push({x,y,scale:.56+rng()*.53, seed:rng()*2**32});
  }
  for(let i=0;i<26;i++) {
    const x=14+rng()*(size-40), y=36+rng()*(size-55);
    if (map.walls.some(([a,b,w,h])=>x>=a-1&&x<=a+w+1&&y>=b-1&&y<=b+h+1)) continue;
    if (map.hub) {
      props.push({x,y,building:true,scale:1,seed:rng()*2**32});
    } else {
      props.push({x,y,rock:true,scale:.65+rng()*.65,seed:rng()*2**32});
    }
  }
  const art = { canvas, props, palette };
  scene.terrain.set(id,art);
  if (scene.terrain.size > 9) scene.terrain.delete(scene.terrain.keys().next().value);
  return art;
}

const propCache = new Map();
function treeSprite(prop, palette) {
  const key = palette.base + Math.floor(prop.seed/100000000);
  if (!propCache.has(key)) {
    const canvas = canvasLayer(120,150);
    const ctx = canvas.getContext('2d');
    ctx.translate(57,128);
    ctx.scale(4,4);
    paintTree(ctx,palette,terrainRng(prop.seed));
    propCache.set(key,canvas);
  }
  return propCache.get(key);
}

function drawProp(ctx, prop, palette, x, y, scale) {
  if (prop.building) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    polygon(ctx,[[-11,0],[-1,-6],[12,0],[2,7]],'#18231e77');
    polygon(ctx,[[-8,-10],[0,-6],[0,4],[-8,0]],'#a68b68');
    polygon(ctx,[[0,-6],[8,-10],[8,0],[0,4]],'#846b52');
    polygon(ctx,[[2,-1],[5,-2.5],[5,1.5],[2,3]],'#47362b');
    polygon(ctx,[[-9,-10],[-4,-20],[5,-15],[0,-5]],'#93634e');
    polygon(ctx,[[-4,-20],[5,-24],[10,-14],[5,-15]],'#704a42');
    polygon(ctx,[[5,-15],[10,-14],[0,-5]],'#5c4038');
    polygon(ctx,[[-5,-5],[-3,-4],[-3,-2],[-5,-3]],'#e3be78');
    ctx.restore();
    return;
  }
  if (prop.rock) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale*prop.scale,scale*prop.scale);
    polygon(ctx,[[-3,0],[0,-1.6],[3.5,0],[0,2]],'#1a2b2380');
    polygon(ctx,[[-2.5,-1.2],[0,.1],[0,1.5],[-2,-.1]],'#898b72');
    polygon(ctx,[[0,.1],[2,-1.1],[2.1,.4],[0,1.5]],'#666c5d');
    polygon(ctx,[[-2.5,-1.2],[-.35,-2.6],[2,-1.1],[0,.1]],'#acaa89');
    ctx.restore();
    return;
  }
  const size = scale*prop.scale/4;
  ctx.drawImage(treeSprite(prop,palette),x-57*size,y-128*size,120*size,150*size);
}

function drawEnemy(ctx, m, x, y, scale, now) {
  const type = m.t[0];
  const guardian = type === 'ガーディアン';
  const boss = guardian || ['boss','elite','story'].includes(m.t[6]);
  const wolf = /狼|ウルフ/.test(type);
  const spirit = type.includes('精霊');
  const bounce = Math.sin(now* .004 + m.phase)*.8;
  ctx.save();
  ctx.translate(x,y);
  const s = scale * (boss?1.34:1);
  ctx.scale(s,s);
  ellipse(ctx,0,0,3.8,1.45,'#12241f99');
  ctx.translate(0,bounce*.5);
  if (guardian) {
    polygon(ctx,[[-4,-8],[0,-10],[4,-8],[3,-3],[-3,-3]],'#696b76');
    polygon(ctx,[[-4,-8],[0,-6],[0,-3],[-3,-3]],'#464d56');
    polygon(ctx,[[-5,-7],[-3,-6],[-3,-2],[-5,-1],[-6,-4]],'#788087');
    polygon(ctx,[[5,-7],[6,-4],[5,-1],[3,-2],[3,-6]],'#565c68');
    polygon(ctx,[[-3,-3],[-1,-3],[-1,0],[-4,0]],'#85878b');
    polygon(ctx,[[1,-3],[3,-3],[4,0],[1,0]],'#59606a');
    polygon(ctx,[[-2,-11],[0,-12],[2,-11],[2,-8],[-2,-8]],'#8e9096');
    ellipse(ctx,.5,-9.5,.95,.45,'#eacb81');
  } else if (wolf) {
    ctx.fillStyle = '#8a8169';
    ctx.beginPath();
    ctx.moveTo(-5,-3);ctx.lineTo(-3,-6);ctx.lineTo(-1,-4.8);ctx.lineTo(2,-5.2);
    ctx.lineTo(3,-7.4);ctx.lineTo(4,-5.1);ctx.lineTo(5,-4.5);ctx.lineTo(4.7,-2.2);
    ctx.lineTo(3,-2);ctx.lineTo(2.6,-.5);ctx.lineTo(1.8,-.5);ctx.lineTo(1,-2);
    ctx.lineTo(-2,-2);ctx.lineTo(-2.8,-.4);ctx.lineTo(-3.6,-.4);ctx.lineTo(-3.8,-2);
    ctx.fill();
    ellipse(ctx,3.7,-4.25,.26,.23,'#ecbd69');
  } else if (spirit || boss) {
    ellipse(ctx,0,-5,5.3,5.4,boss?'#ed895039':'#cfe88938');
    ellipse(ctx,0,-5,2.8,3.5,boss?'#bc7652':'#9db88b');
    ellipse(ctx,-.65,-6,1.2,1.5,boss?'#f2bf82':'#e2ebbc');
    ellipse(ctx,1.1,-4.4,.3,.35,'#3a433d');
  } else {
    const slime=ctx.createLinearGradient(0,-6,0,0);
    slime.addColorStop(0,'#bee199');slime.addColorStop(1,'#4d9064');
    ellipse(ctx,0,-2.8,3.7,2.9,slime);
    ellipse(ctx,-1.15,-4.15,1.3,.7,'#e8f4b38f');
    ellipse(ctx,-.6,-2.2,.23,.32,'#243f40');ellipse(ctx,1.15,-2.2,.23,.32,'#243f40');
  }
  ctx.restore();
  if (m.hp<m.t[2] || m.victim || boss) {
    const width = boss ? 24 : 16;
    ctx.fillStyle='#1b211d';
    ctx.fillRect(x-width/2,y-8*s-2,width,3);
    ctx.fillStyle=boss?'#efaa67':'#da8173';
    ctx.fillRect(x-width/2,y-8*s-2,width*m.hp/m.t[2],2);
  }
}

function motionFrame(actor) {
  if (actor.hp <= 0) return 15;
  // ミィは召喚の次の、放出の構えでダメージが入る。
  const impactFrame=actor.profile.hero===9 ? 4 : 3;
  if (actor.motion) {
    const start=actor.attackStarted ?? actor.clock;
    const fraction=clamp((actor.clock-start)/Math.max(.1,actor.motion.until-start),0,1);
    return 3+Math.min(impactFrame-1,Math.floor(fraction*impactFrame));
  }
  const sinceHit=actor.clock-(actor.attackImpact ?? -Infinity);
  if (sinceHit >= 0 && sinceHit < .3) {
    return Math.min(8,3+impactFrame+Math.floor(sinceHit*10+1e-5));
  }
  if (actor.cast162) return 3;
  if (actor.moving) return 9+Math.floor(actor.clock*12)%6;
  if (actor.task?.kind==='town' || actor.aiState==='再出現待ち') return 2;
  return actor.clock-(actor.lastFight169 ?? -Infinity)<5 ? 0 : 1;
}

function directionForAngle(angle) {
  // World axes become diagonals on screen, while the character stays upright.
  const x=Math.cos(angle), y=Math.sin(angle);
  const projectedAngle=Math.atan2((x+y)*ISO_SLOPE,x-y);
  return (Math.round((projectedAngle-Math.PI/2)/(Math.PI/4))+8)%8;
}

function drawActor(ctx, actor, x, y, scale, focused, label) {
  const color = CAST[actor.profile.hero][4];
  const size = clamp(13*scale,18,86);
  const pose=motionFrame(actor);
  const direction = directionForAngle(pose>=3 && pose<=8 ? (actor.attackAngle ?? actor.angle ?? 0) : (actor.angle ?? 0));
  const frame = actor.moving ? Math.floor(actor.clock*12+actor.profile.accountIndex)%4 : 0;
  const bob = [0,-1.4,0,-.9][frame];
  const falling = actor.hp <= 0;
  ellipse(ctx,x,y,size*.27,size*.085,'#101e16b8');
  if(focused) {
    ctx.beginPath();
    ctx.ellipse(x,y,size*.31,size*.11,0,0,Math.PI*2);
    ctx.lineWidth=1.7;
    ctx.strokeStyle='#e9dda3';
    ctx.stroke();
  }
  if (actor.motion || actor.cast162) {
    ctx.beginPath();
    ctx.ellipse(x,y,size*.46,size*.18,0,0,Math.PI*2);
    ctx.strokeStyle=color+'85';
    ctx.lineWidth=2;
    ctx.stroke();
  }
  ctx.save();
  const atlas=motionAtlases[actor.profile.hero];
  if(atlas?.complete && atlas.naturalWidth) {
    const column=falling ? 0 : direction;
    const extent=size*1.43;
    ctx.drawImage(atlas,column*128,pose*128,128,128,x-extent/2,y-extent*119/128,extent,extent);
  } else {
    ctx.translate(x,y+bob);
    if(falling) { ctx.globalAlpha=.58; ctx.rotate(-1.18); }
    if(scene.sprites.complete && scene.sprites.naturalWidth) {
      ctx.drawImage(scene.sprites,direction*84,actor.profile.hero*128,84,128,-size*.328,-size*.97,size*.656,size);
    } else {
      ellipse(ctx,0,-size*.4,size*.2,size*.28,color);
    }
  }
  ctx.restore();
  if (label) {
    ctx.font = focused ? '600 12px system-ui' : '500 10px system-ui';
    ctx.textAlign='center';
    ctx.lineWidth=3;
    ctx.strokeStyle='#12231e';
    ctx.fillStyle=focused ? '#fff2bc' : '#f0f3e6';
    ctx.strokeText(actor.label,x,y-size-8);
    ctx.fillText(actor.label,x,y-size-8);
    const w=focused?32:22;
    ctx.fillStyle='#16261f';
    ctx.fillRect(x-w/2,y-size-5,w,3);
    ctx.fillStyle=falling?'#a17069':'#91c48f';
    ctx.fillRect(x-w/2,y-size-5,w*actor.hp/actor.maxHP,2);
  }
  return { actor, x, y, size };
}

function drawMinimap(map, actors, art, g) {
  const canvas=scene.mini, ctx=canvas.getContext('2d');
  const w=canvas.width,h=canvas.height, size=FIELD_MAPS[map.id].size;
  const z=Math.min((w-8)/(size*2),(h-8)/(size*2*ISO_SLOPE));
  const mini={z,sy:z*ISO_SLOPE,ox:w/2,oy:(h-size*z*ISO_SLOPE*2)/2};
  scene.miniGeometry=mini;
  ctx.clearRect(0,0,w,h);
  ctx.save();
  const corners=[[0,0],[size,0],[size,size],[0,size]].map(([x,y])=>{
    const p=projectPoint(x,y,mini);
    return [p.x,p.y];
  });
  polygon(ctx,corners);
  ctx.clip();
  drawProjectedGround(ctx,art.canvas,size,mini);
  for(const m of map.mobs) if(m.hp>0) {
    const p=projectPoint(m.x,m.y,mini);
    ctx.fillStyle='#d59c62';
    ctx.fillRect(p.x-1,p.y-1,2,2);
  }
  for(const a of actors) {
    const focus=a.profile.id===view.focus;
    const p=projectPoint(a.x,a.y,mini);
    ellipse(ctx,p.x,p.y,focus?2.8:1.15,focus?2.8:1.15,focus?'#fff4a5':'#b7e7ad');
  }
  ctx.strokeStyle='#f3e5b58b';
  ctx.lineWidth=1;
  const start=unprojectPoint(0,0,g);
  const end=unprojectPoint(g.width,g.height,g);
  const a=projectPoint(start.x,start.y,mini), b=projectPoint(end.x,end.y,mini);
  ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);
  ctx.restore();
  polygon(ctx,corners);
  ctx.strokeStyle='#bacba577';
  ctx.stroke();
}

function drawProjectedGround(ctx, canvas, size, g) {
  ctx.save();
  ctx.transform(g.z,g.sy,-g.z,g.sy,g.ox,g.oy);
  ctx.drawImage(canvas,0,0,size,size);
  ctx.restore();
}

function drawMapEdge(ctx, g, palette) {
  const left=projectPoint(0,g.size,g);
  const front=projectPoint(g.size,g.size,g);
  const right=projectPoint(g.size,0,g);
  const depth=2.3*g.z;
  polygon(ctx,[[left.x,left.y],[front.x,front.y],[front.x,front.y+depth],[left.x,left.y+depth]],palette.edge);
  polygon(ctx,[[front.x,front.y],[right.x,right.y],[right.x,right.y+depth],[front.x,front.y+depth]],palette.dark);
}

function drawScene(now) {
  const canvas=scene.canvas;
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if (!width || !height) return;
  const dpi=Math.min(2,window.devicePixelRatio||1);
  if(scene.width!==width||scene.height!==height||scene.pixelRatio!==dpi) {
    canvas.width=Math.round(width*dpi);
    canvas.height=Math.round(height*dpi);
    Object.assign(scene,{width,height,pixelRatio:dpi});
  }
  const id=view.map, config=FIELD_MAPS[id];
  const map=world.maps.get(id)||{id,cpus:[],mobs:[]};
  const focus=world.actors.get(view.focus);
  const size=config.size;
  const art=terrainArt(id);
  if(view.overview) {
    scene.x=scene.y=size/2;
  } else if(focus?.id===id) {
    const amount=scene.snap?1:.18;
    scene.x+=(focus.x-scene.x)*amount;
    scene.y+=(focus.y-scene.y)*amount;
  }
  scene.snap=false;
  const z=view.overview ? Math.min((width-24)/(size*2),(height-28)/(size*2*ISO_SLOPE)) : clamp(width/150,2.65,6.7)*scene.zoom;
  const sy=z*ISO_SLOPE;
  const ox=width*.5-(scene.x-scene.y)*z,oy=height*(view.overview?.5:.54)-(scene.x+scene.y)*sy;
  const g={z,sy,ox,oy,width,height,size};
  scene.geometry=g;
  const ctx=scene.ctx;
  ctx.setTransform(dpi,0,0,dpi,0,0);
  ctx.fillStyle='#192521';
  ctx.fillRect(0,0,width,height);
  drawMapEdge(ctx,g,art.palette);
  drawProjectedGround(ctx,art.canvas,size,g);
  drawMinimap(map,map.cpus,art,g);
  const gatherNodes = nodes172(map instanceof Field151 ? map : {id,valid:Field151.prototype.valid});
  const objects = [
    ...art.props.map(p=>({y:p.y,x:p.x,p})),
    ...gatherNodes.map(n=>({y:n.y,x:n.x,n})),
    ...map.mobs.filter(m=>m.hp>0).map(m=>({y:m.y,x:m.x,m})),
    ...map.cpus.map(a=>({y:a.y,x:a.x,a}))
  ].map(o=>({...o,screen:projectPoint(o.x,o.y,g)}))
    .filter(({screen:p})=>p.x>-80&&p.x<width+80&&p.y>-24&&p.y<height+145)
    .sort((a,b)=>a.screen.y-b.screen.y);
  scene.hitboxes=[];
  const opponents = new Set();
  for(const o of objects) if (o.m?.victim) opponents.add(o.m.victim);
  for(const o of objects) {
    const {x,y}=o.screen;
    if(o.p) {
      const dx=focus ? (focus.x-focus.y)-(o.x-o.y) : Infinity;
      const dy=focus ? (o.x+o.y)-(focus.x+focus.y) : Infinity;
      const nearFocus=focus?.id===id && !o.p.rock && Math.abs(dx)<10 && dy>=0 && dy<29;
      if(nearFocus) ctx.globalAlpha=.47;
      drawProp(ctx,o.p,art.palette,x,y,z*.77);
      ctx.globalAlpha=1;
    }
    if(o.n) {
      const ready=(e.s.nodes172?.[id+':'+o.n.i]||0)<=e.s.clock;
      const s=clamp(z*.69,1.5,6);
      polygon(ctx,[[x-s*2,y],[x,y-s],[x+s*2,y],[x,y+s]],'#243627b0');
      polygon(ctx,[[x-s,y-s*.5],[x,y-s*1.6],[x+s,y-s*.5],[x,y]],
        ready?['#bac9c3','#c5d782','#dcaa72','#9acecf'][o.n.i]:'#6b775b');
      if(ready) ellipse(ctx,x-s*.14,y-s*.98,s*.22,s*.19,'#f3f3d1');
    }
    if(o.m) drawEnemy(ctx,o.m,x,y,z*.82,now);
    if(o.a) {
      const focused=o.a===focus;
      const label=focused||(!view.overview&&(!o.a.label.startsWith('冒険者')||o.a.profile.accountIndex%11===0||
        (opponents.has(o.a) && o.a.profile.accountIndex % 4 === 1)));
      const box=drawActor(ctx,o.a,x,y,z,focused,label);
      scene.hitboxes.push(box);
    }
  }
  ctx.font='700 12px system-ui';
  ctx.textAlign='center';
  for(const {a} of objects) if(a&&!view.overview&&(a===focus||a.profile.accountIndex%4===0)) {
    for(const fx of a.fx.slice(-6)) {
      const p=projectPoint(fx.x,fx.y,g);
      const x=p.x,y=p.y-23-(.8-fx.until+a.clock)*28;
      ctx.globalAlpha=clamp((fx.until-a.clock)*4,0,1);
      ctx.strokeStyle='#202b29';
      ctx.lineWidth=3;
      ctx.strokeText(fx.text,x,y);
      ctx.fillStyle=fx.text.startsWith('-')?'#ffc2ae':fx.text.startsWith('+')?'#bbefaf':'#ffedb1';
      ctx.fillText(fx.text,x,y);
    }
  }
  ctx.globalAlpha=1;
  const vignette=ctx.createRadialGradient(width*.53,height*.46,Math.min(width,height)*.28,width*.5,height*.5,Math.max(width,height)*.63);
  vignette.addColorStop(0,'#101b1b00');
  vignette.addColorStop(1,'#10191872');
  ctx.fillStyle=vignette;
  ctx.fillRect(0,0,width,height);
}
