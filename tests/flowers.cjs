const assert=require('assert/strict'),T=require('../three.min.js'),F=require('../pixel-flowers.js'),A=require('../flower-assets.js'),Art=require('../art-style.js'),B=require('../pixel-buildings.js');
assert.equal(A.length,4);for(const asset of A){const data=Buffer.from(asset.rgba,'base64');assert.equal(data.length,64*64*4);assert(data.some((v,i)=>i%4===3&&v===0));}
const group=F.create(T,[{x:0,y:0,z:0,height:.3,size:.3,phase:0,variant:0},{x:1,y:0,z:0,height:.3,size:.3,phase:1,variant:1}]);
assert(group.children.length);group.traverse(o=>{if(o.isMesh){assert(o.userData.noOutline);assert(!o.userData.pixelOutline);assert(!o.material.stencilWrite);}});
const building=B.createCatalog(T).create({role:'house',kind:'glass',name:'Test',w:3,d:3});
assert.equal(building.children[0].material.stencilZPass,T.ReplaceStencilOp);assert.equal(building.children[1].material.stencilFunc,T.NotEqualStencilFunc);assert(building.children[1].renderOrder>building.children[0].renderOrder);
assert.equal(building.children[0].geometry.index.count/3,building.children[0].geometry.userData.originalTriangles);
console.log('PASS: supplied petal/leaf textures, no flower outlines, stencil prevents internal outlines, full building geometry restored.');
