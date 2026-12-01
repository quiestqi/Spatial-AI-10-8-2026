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
    ...(options.actorCounts ? [options.actorCounts.robot, options.actorCounts.person, options.actorCounts.rat] : [])]);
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
    updatePreview(id,preview){let changed=false;for(const record of [...this.best,this.previous].filter(Boolean))if(record.id===id&&record.preview!==preview){record.preview=preview;changed=true}if(changed)this.save()}
  }

  // Place labels: white frosted plate, hairline blue edge, blue lettering and a small diamond (orange for kitchens).
  function paintPlaceLabel(canvas, text, font, accent = '#3f73c9') {
    canvas._label = [text, font, accent];
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    const size = Math.round((parseFloat(String(font).match(/(\d+(?:\.\d+)?)px/)?.[1]) || 40) * .92);
    ctx.font = `600 ${size}px 'Space Grotesk', system-ui, sans-serif`;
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
    A:[2,5,7,5,5], C:[7,4,4,4,7], I:[7,2,2,2,7], K:[5,5,6,5,5], N:[5,7,7,7,5],
    O:[7,5,5,5,7], P:[7,5,7,4,4], T:[7,2,2,2,2], U:[5,5,5,5,7], W:[5,5,7,7,5], Y:[5,5,2,2,2],
  };
  function badgeText(ctx, text, x, y, size, color) {
    ctx.fillStyle = color;
    [...text].forEach((letter, index) => {
      badgeGlyphs[letter]?.forEach((row, dy) => {
        for (let dx = 0; dx < 3; dx++) {
          if (row & (4 >> dx)) ctx.fillRect(x + (index * 4 + dx) * size, y + dy * size, size, size);
        }
      });
    });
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

  function agentDisplayName(id) {
    return typeof id === 'string' ? id.replace(/^K-(\d+)$/, 'D$1') : '';
  }

  function eventText(text){
    return text.replace(/^\d+(?:\.\d+)?s\s*[·:]\s*/,'').replace(/\s+in\s+\d+(?:\.\d+)?s\b/g,'')
      .replace(/\bK-\d+\b/g,'🤖').replace(/\bR-\d+\b/g,'🐀').replace(/\bP-\d+\b/g,'🚶')
      .replace(/\b(?:delivery dogs?|robots?)\b/gi,'🤖').replace(/\brats?\b/gi,'🐀').replace(/\bpedestrians?\b/gi,'🚶');
  }
  return {heatColor,EventFeed,eventText,ComparisonHistory,comparisonConfig,paintPlaceLabel,paintOrderBadge,agentDisplayName};
});
