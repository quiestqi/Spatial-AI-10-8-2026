/* Shared presentation data for the 2D/3D lab heatmaps and transient event feed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BluehavenLabUI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function heatColor(sim,map,layer,i,maxElevation=1){
    if(layer==='robotMap'){
      if(sim.fleet.knownHoles.has(i))return [.72,.07,.07,.9];
      const value=sim.fleet.risk[i]+sim.fleet.holeField[i];
      return value>.05?[.9,.2,.18,Math.min(.75,value/3)]:[0,0,0,0];
    }
    if(layer==='ratMap'){
      const food=sim.colony.food[i],danger=sim.colony.danger[i];
      if(food>.05&&food>=danger)return [.98,.65,.1,Math.min(.75,food/3)];
      return danger>.05?[.2,.4,.95,Math.min(.75,danger/3)]:[0,0,0,0];
    }
    if(layer==='elev'&&['road','grass'].includes(map.surface[i])){
      const t=map.elev[i]/Math.max(1,maxElevation);return [.92-.82*t,.96-.55*t,.94-.5*t,.72];
    }
    return [0,0,0,0];
  }
  const EVENT_TYPES=new Set(['theft','timeout','delivery','dig','shoo','plug']);
  class EventFeed{
    constructor(){this.reset(null)}
    reset(source){this.source=source;this.serial=0;this.items=[]}
    update(events,source,now){
      if(source!==this.source)this.reset(source);
      this.items=this.items.filter(item=>item.expiresAt>now);
      const fresh=events.filter(event=>event.id>this.serial).sort((a,b)=>a.id-b.id);
      for(const event of fresh){this.serial=Math.max(this.serial,event.id);if(!EVENT_TYPES.has(event.type))continue;this.items.unshift({event,expiresAt:now+2000})}
      this.items=this.items.slice(0,5);return this.items;
    }
  }
  const comparisonConfig=options=>JSON.stringify([options.orderSeed,options.agentSeed,!!options.learning,
    ...(options.actorCounts ? [options.actorCounts.robot, options.actorCounts.person, options.actorCounts.rat] : []),...(options.ordersPerBatch&&options.ordersPerBatch!==10?[options.ordersPerBatch]:[])]);
  const copyRecord=record=>JSON.parse(JSON.stringify(record));
  class ComparisonHistory{
    constructor({storage=null,key='bluehaven-comparisons-v1'}={}){
      this.storage=storage;this.key=key;this.best=[];this.previous=null;this.revision=0;this.persistent=!!storage;
      try{
        const data=JSON.parse(storage?.getItem(key)||'null');
        const valid=r=>r&&typeof r.id==='string'&&r.map?.w===32&&r.map?.h===38&&r.map?.surface?.length===1216&&r.map?.elev?.length===1216&&r.map?.under?.length===1216&&r.options;
        if(data?.version===1){this.best=(Array.isArray(data.best)?data.best:[]).filter(r=>valid(r)&&r.benchmark?.sampleSize===20&&Number.isFinite(r.benchmark.fitness)).slice(0,4);this.previous=valid(data.previous)?data.previous:null}
      }catch{this.persistent=false}
    }
    save(){this.revision++;try{this.storage?.setItem(this.key,JSON.stringify({version:1,best:this.best,previous:this.previous}))}catch{this.persistent=false}}
    bestFor(options){return this.best.find(record=>comparisonConfig(record.options)===comparisonConfig(options))||null}
    consider(record){
      if(record.benchmark?.sampleSize!==20||!Number.isFinite(record.benchmark.fitness))return false;
      const best=this.bestFor(record.options);if(best&&best.benchmark.fitness>=record.benchmark.fitness)return false;
      this.best=[copyRecord(record),...this.best.filter(r=>comparisonConfig(r.options)!==comparisonConfig(record.options))].slice(0,4);this.save();return true;
    }
    remember(record){this.previous=copyRecord(record);this.save()}
    updatePreview(id,preview,previewArt){let changed=false;for(const record of [...this.best,this.previous].filter(Boolean))if(record.id===id&&(record.preview!==preview||(previewArt&&record.previewArt!==previewArt))){record.preview=preview;if(previewArt)record.previewArt=previewArt;changed=true}if(changed)this.save()}
  }

  // Place labels: white frosted plate, hairline blue edge, blue lettering and a small diamond (orange for kitchens).
  function paintPlaceLabel(canvas, text, font, accent = '#3f73c9') {
    canvas._label = [text, font, accent];
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    const size = Math.round((parseFloat(String(font).match(/(\d+(?:\.\d+)?)px/)?.[1]) || 40) * .92);
    ctx.font = `600 ${size}px 'Jersey 25', monospace`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = (size * .08).toFixed(1) + 'px';
    const plateHeight = height * .6, padding = plateHeight * .42, mark = plateHeight * .2;
    const textWidth = Math.min(ctx.measureText(text).width, width - 2 * padding - mark * 2 - 16);
    const plateWidth = textWidth + 2 * padding + mark * 1.6, x0 = (width - plateWidth) / 2, y0 = (height - plateHeight) / 2;
    ctx.beginPath();
    ctx.roundRect(x0, y0, plateWidth, plateHeight, plateHeight / 2);
    ctx.shadowColor = 'rgba(28, 62, 128, .22)';
    ctx.shadowBlur = height * .07;
    ctx.shadowOffsetY = height * .025;
    const glass = ctx.createLinearGradient(0, y0, 0, y0 + plateHeight);
    glass.addColorStop(0, 'rgba(255, 255, 255, .98)'); glass.addColorStop(1, 'rgba(236, 243, 253, .96)');
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(63, 105, 180, .38)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const mx = x0 + padding * .8, my = height / 2;
    ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.PI / 4); ctx.fillStyle = accent; ctx.fillRect(-mark / 2, -mark / 2, mark, mark); ctx.restore();
    ctx.fillStyle = '#1d3f7a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2 + mark * .8, height / 2 + height * .02, textWidth);
  }

  const badgeGlyphs = {
    '0':[7,5,5,5,7], '1':[2,6,2,2,7], '2':[7,1,7,4,7], '3':[7,1,7,1,7], '4':[5,5,7,1,1],
    '5':[7,4,7,1,7], '6':[7,4,7,5,7], '7':[7,1,1,1,1], '8':[7,5,7,5,7], '9':[7,5,7,1,7],
    '#':[5,7,5,7,5], ':':[0,2,0,2,0], '/':[1,1,2,4,4], '+':[0,2,7,2,0], B:[6,5,6,5,6], D:[6,5,5,5,6], E:[7,4,6,4,7], F:[7,4,6,4,4], G:[7,4,5,5,7], H:[5,5,7,5,5], L:[4,4,4,4,7], M:[5,7,7,5,5], R:[6,5,6,5,5], S:[7,4,7,1,7], V:[5,5,5,5,2], X:[5,5,2,5,5], A:[2,5,7,5,5], C:[7,4,4,4,7], I:[7,2,2,2,7], K:[5,5,6,5,5], N:[5,7,7,7,5],
    O:[7,5,5,5,7], P:[7,5,7,4,4], T:[7,2,2,2,2], U:[5,5,5,5,7], W:[5,5,7,7,5], Y:[5,5,2,2,2],
  };
  function badgeText(ctx,text,x,y,size,color){
    ctx.fillStyle=color;ctx.font=(size*6+2)+'px "Jersey 25", monospace';ctx.textAlign='left';ctx.textBaseline='top';ctx.fillText(text,x,y-1);
  }
  function paintOrderBadge(canvas, seconds, remaining, id, status) {
    const ctx = canvas.getContext('2d');
    const block = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    block('#25365149', 5, 9, 86, 33);
    block('#22334e', 4, 8, 87, 30);
    block('#22334e', 7, 5, 81, 36);
    block('#f3f7fd', 7, 9, 81, 28);
    block('#f3f7fd', 9, 7, 77, 32);
    block('#283a54', 8, 10, 40, 25);
    const low = remaining < .25, bright = low ? '#ff9a75' : '#ffe09a', accent = low ? '#e86a4f' : '#e3a84e';
    const clock = String(seconds).padStart(3, '0');
    badgeText(ctx, clock, 28 - Math.floor((clock.length * 4 - 1) * 1.5), 13, 3, bright);
    const lit = Math.ceil(remaining * 7);
    for (let i = 0; i < 7; i++) block(i < lit ? accent : '#50627b', 11 + 5 * i, 31, 4, 2);
    badgeText(ctx, id, 54, 11, 2, '#2d405d');
    const caption = status === 'carrying' ? 'ON WAY' : status === 'assigned' ? 'PICKUP' : 'WAIT';
    badgeText(ctx, caption, 59, 28, 1, '#405a77');
    block(accent, 54, 28, 3, 3);
  }

  // Tiny drawn food sprites avoid platform-dependent emoji and stay crisp at nearest filtering.
  function paintFood(ctx,x,y,kind){
    const p=(color,dx,dy,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x+dx,y+dy,w,h);};
    if(kind%2===0){
      p('#81532f',1,5,18,11);p('#efb96b',3,2,14,5);p('#f8d792',1,5,18,3);
      p('#69a66d',0,9,20,2);p('#e9856c',2,11,16,2);p('#795039',1,13,18,3);p('#f3bd74',2,16,16,3);
      for(const dx of [5,10,14])p('#fff0c4',dx,4,2,1);
    }else{
      p('#466375',0,9,20,4);p('#fff4dc',2,12,16,5);p('#e9b565',4,8,12,3);p('#79b077',5,7,3,2);
      p('#fff4dc',5,17,10,2);p('#d49a66',3,3,1,7);p('#d49a66',7,2,1,8);
    }
  }
  function paintBuildingOrders(canvas, heading, rows, total, offset=0){
    const ctx=canvas.getContext('2d'),w=canvas.width;
    const rect=(c,x,y,ww,hh)=>{ctx.fillStyle=c;ctx.fillRect(x,y,ww,hh);};
    ctx.clearRect(0,0,w,canvas.height);ctx.imageSmoothingEnabled=false;
    rect('#344f68',2,1,w-4,canvas.height-4);rect('#344f68',0,3,w,canvas.height-8);
    rect('#fff9e9',3,4,w-6,canvas.height-10);rect(heading==='PICKUP'?'#bae6d5':'#cadcf7',3,4,w-6,16);
    // Small bitmap house/bag icons use the same square-pixel language as the buildings.
    rect('#466b86',9,8,11,8);rect('#d4edf1',11,10,7,4);
    if(heading==='HOME'){for(let k=0;k<5;k++)rect('#466b86',9+k,7-k,11-k*2,1);rect('#466b86',14,12,2,4);}
    else{rect('#466b86',12,5,5,2);rect('#d4edf1',13,6,3,2);}
    badgeText(ctx,heading,26,7,2,'#344f68');
    rows.forEach((row,index)=>{
      const y=25+index*35;paintFood(ctx,7,y,Number(row.id.replace(/\D/g,''))||0);
      badgeText(ctx,'#'+row.id.replace(/^O/,''),33,y,2,'#344f68');
      if(heading==='PICKUP'){
        rect(row.label==='READY'?'#c2e8bb':'#ffe1a3',88,y-1,61,12);
        badgeText(ctx,row.label,92,y+2,1,row.label==='READY'?'#39694d':'#966234');
      }else{
        // The clock is as readable as the order number, rather than tiny secondary text.
        rect('#4b6d88',77,y+1,9,9);rect('#fff9e9',79,y+2,5,7);rect('#4b6d88',81,y+3,1,3);rect('#4b6d88',81,y+5,3,1);
        badgeText(ctx,row.label,92,y,2,row.remaining<.25?'#b55748':'#344f68');
        badgeText(ctx,row.status==='carrying'?'ON WAY':'WAITING',33,y+13,1,'#526b83');
      }
      for(let k=0;k<10;k++)rect(k<Math.ceil(row.remaining*10)?(row.remaining<.25?'#e6977b':'#76c6a7'):'#d9dfe4',33+k*11,y+23,9,3);
    });
    if(total>rows.length){badgeText(ctx,(offset+1)+'-'+(offset+rows.length)+' / '+total,8,canvas.height-10,1,'#526b83');const h=canvas.height-40;rect('#d9dfe4',155,25,2,h);rect('#55748a',155,25+Math.round(h*offset/total),2,Math.max(5,Math.round(h*rows.length/total)));}
  }

  function agentDisplayName(id) {
    return typeof id === 'string' ? id.replace(/^K-(\d+)$/, 'D$1') : '';
  }

  function eventText(text){
    return text.replace(/^\d+(?:\.\d+)?s\s*[·:]\s*/,'').replace(/\s+in\s+\d+(?:\.\d+)?s\b/g,'')
      .replace(/\bK-\d+\b/g,'🤖').replace(/\bR-\d+\b/g,'🐀').replace(/\bP-\d+\b/g,'🚶')
      .replace(/\b(?:delivery dogs?|robots?)\b/gi,'🤖').replace(/\brats?\b/gi,'🐀').replace(/\bpedestrians?\b/gi,'🚶');
  }
  // Zoomed-out form of an order card: a small pin with the food icon and how many orders wait there.
  function paintOrderPin(canvas, heading, total, urgent, foodId, remaining=1){
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,rect=(c,x,y,ww,hh)=>{ctx.fillStyle=c;ctx.fillRect(x,y,ww,hh);};
    ctx.clearRect(0,0,w,h);ctx.imageSmoothingEnabled=false;
    const bh=h-9;rect('#344f68',2,0,w-4,bh);rect('#344f68',0,2,w,bh-4);
    rect(urgent?'#ffe4da':'#fff9e9',3,3,w-6,bh-6);
    for(let k=0;k<5;k++)rect('#344f68',w/2-5+k,bh+k,10-k*2,1);for(let k=0;k<4;k++)rect(urgent?'#ffe4da':'#fff9e9',w/2-4+k,bh-1+k,8-k*2,1);
    // The coloured remaining-time field drains downward; icons, text and frame stay unmasked.
    const fraction=Math.max(0,Math.min(1,remaining)),top=3+Math.floor((bh-6)*(1-fraction));
    rect(urgent?'#f2a58f':heading==='PICKUP'?'#b1e5df':'#cadcf7',3,top,w-6,bh-3-top);
    paintFood(ctx,5,11,foodId);
    badgeText(ctx,String(total),29,12,2,urgent?'#b55748':'#344f68');
  }
  return {heatColor,EventFeed,eventText,ComparisonHistory,comparisonConfig,paintPlaceLabel,paintOrderBadge,paintBuildingOrders,paintOrderPin,agentDisplayName};
});
