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
  const comparisonConfig=options=>JSON.stringify([options.orderSeed,options.agentSeed,!!options.learning]);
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

  function eventText(text){
    return text.replace(/^\d+(?:\.\d+)?s\s*[·:]\s*/,'').replace(/\s+in\s+\d+(?:\.\d+)?s\b/g,'')
      .replace(/\bK-\d+\b/g,'🤖').replace(/\bR-\d+\b/g,'🐀').replace(/\bP-\d+\b/g,'🚶')
      .replace(/\b(?:delivery dogs?|robots?)\b/gi,'🤖').replace(/\brats?\b/gi,'🐀').replace(/\bpedestrians?\b/gi,'🚶');
  }
  return {heatColor,EventFeed,eventText,ComparisonHistory,comparisonConfig};
});
