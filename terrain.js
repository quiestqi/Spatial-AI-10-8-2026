/* Bridge profiles for the original workshop and the Lab's generated maps. */
(function (root) {
  'use strict';

  const canalRow = 20;
  const stepsPerCell = 4;
  const crossings = [
    {id:'west-bridge', name:'West arch bridge', x:8, width:3, height:1.08},
    {id:'canal-bridge', name:'Central arch bridge', x:16, width:3, height:1.08},
  ];
  function create(world) {
    const cells = new Map();
    const landmarks = [];
    const put = (x,y,detail) => {
      if (world[y]?.[x] === 'road') cells.set(x + ',' + y, {x,y,...detail});
    };
    for (let x = 0; x < world[canalRow].length; x++) {
      const crossing = crossings.find(bridge => Math.abs(x-bridge.x) < bridge.width/2);
      put(x,canalRow,crossing?{kind:'bridge',crossing}:{kind:'water'});
      if(crossing){
        put(x,canalRow-1,{kind:'stairs',crossing});
        put(x,canalRow+1,{kind:'stairs',crossing});
      }
    }
    for (const bridge of crossings) {
      landmarks.push({id:bridge.id,name:bridge.name,type:'bridge',x:Math.floor(bridge.x),y:canalRow});
    }

    const at = point => cells.get(Math.round(point.x) + ',' + Math.round(point.y));
    const elevation = (point, surface = at(point)) => crossingHeight(point, surface);

    // Bridge stairs are accessible from the banks at their ends.
    function connected(from,to,fromKind,toKind) {
      if (fromKind === 'water' || toKind === 'water') return false;
      if (!fromKind && !toKind) return true;
      if (from.x === to.x) return Math.abs(from.y-to.y) <= 1;
      return from.y === to.y && fromKind === toKind && Math.abs(from.x-to.x) === 1;
    }

    return {cells,at,elevation,connected,landmarks,stepsPerCell,
      tour:Array.from({length:4},(_,index)=>({x:17,y:canalRow-1+index}))};
  }

  function crossingHeight(point, surface) {
    if (!surface?.crossing) return 0;
    const {height, row = canalRow} = surface.crossing;
    if (surface.kind === 'bridge') return height;
    const progress = 1.5 - Math.abs(point.y - row);
    const step = Math.max(1, Math.min(stepsPerCell, Math.ceil(progress * stepsPerCell)));
    return step * height / stepsPerCell;
  }

  function createFromMap(map, cellSize) {
    const cells = new Map();
    const at = ({x, y}) => cells.get(Math.round(x) + ',' + Math.round(y));
    for (let y = 0; y < map.h; y++) {
      let crossing = null;
      for (let x = 0; x < map.w; x++) {
        const i = y * map.w + x;
        if (map.surface[i] !== 'bridge') { crossing = null; continue; }
        const height = map.elev[i] / cellSize;
        if (!crossing || crossing.height !== height) crossing = {row: y, height};
        cells.set(x + ',' + y, {x, y, kind: 'bridge', crossing});
      }
    }
    map.surface.forEach((kind, i) => {
      if (kind !== 'stairs') return;
      const x = i % map.w, y = Math.floor(i / map.w);
      const crossing = at({x, y: y - 1})?.crossing || at({x, y: y + 1})?.crossing;
      if (crossing) cells.set(x + ',' + y, {x, y, kind, crossing});
    });
    return {cells, at, stepsPerCell, elevation: (point, surface = at(point)) => crossingHeight(point, surface)};
  }

  const api = {create, createFromMap};
  if (typeof module !== 'undefined') module.exports = api;
  else root.BluehavenTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis);
