/* Diorama kit: baked-colour boxes and blobs with an iso light, rendered with a pixel outline pass. */
(function(){
const T=THREE;T.ColorManagement.enabled=false;
function shadeFor(nx,ny,nz){
  const w=[nx*nx,ny*ny,nz*nz];
  const sx=nx>0?.72:.66, sy=ny>0?1:.5, sz=nz>0?.87:.62;
  return w[0]*sx+w[1]*sy+w[2]*sz;
}
class Builder{
  constructor(){this.pos=[];this.col=[];}
  addGeometry(geo,color,matrix,opts={}){
    const g=geo.index?geo.toNonIndexed():geo.clone();g.applyMatrix4(matrix);
    const p=g.attributes.position,c=new T.Color(color),a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3(),n=new T.Vector3();
    const jitter=opts.jitter||0,seed=opts.seed||1;
    for(let i=0;i<p.count;i+=3){
      a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);d.fromBufferAttribute(p,i+2);
      n.subVectors(d,b).cross(a.clone().sub(b)).normalize();
      let s=shadeFor(n.x,n.y,n.z);
      if(opts.flatTop&&n.y>.5)s=1;
      if(jitter){const h=Math.sin((Math.floor(i/6)+seed)*12.9898)*43758.5453;s*=1+(h-Math.floor(h)-.5)*jitter;}
      for(let k=0;k<3;k++){this.pos.push(p.getX(i+k),p.getY(i+k),p.getZ(i+k));this.col.push(c.r*s,c.g*s,c.b*s);}
    }
    g.dispose();
  }
  box(x,y,z,w,h,d,color,opts){const m=new T.Matrix4().compose(new T.Vector3(x,y+h/2,z),new T.Quaternion().setFromEuler(new T.Euler(0,opts?.ry||0,0)),new T.Vector3(w,h,d));this.addGeometry(Builder.cube,color,m,opts);}
  blob(x,y,z,rx,ry,rz,color,detail=1,opts){const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(opts?.rx||0,opts?.ry||0,opts?.rz||0)),new T.Vector3(rx,ry,rz));this.addGeometry(detail===0?Builder.ico0:Builder.ico1,color,m,opts);}
  cyl(x,y,z,r,h,color,seg=10,opts){const m=new T.Matrix4().compose(new T.Vector3(x,opts?.center?y:y+h/2,z),new T.Quaternion().setFromEuler(new T.Euler(opts?.rx||0,opts?.ry||0,opts?.rz||0)),new T.Vector3(r,h,r));this.addGeometry(seg===6?Builder.cyl6:Builder.cyl,color,m,opts);}
  mesh(material){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));return new T.Mesh(g,material||new T.MeshBasicMaterial({vertexColors:true}));}
}
Builder.cube=new T.BoxGeometry(1,1,1);
Builder.ico0=new T.IcosahedronGeometry(1,0);
Builder.ico1=new T.IcosahedronGeometry(1,1);
Builder.cyl=new T.CylinderGeometry(1,1,1,12,1);
Builder.cyl6=new T.CylinderGeometry(1,1,1,6,1);

function pixelRenderer(canvas,w,h,scale,bg){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});
  renderer.setPixelRatio(1);renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.setSize(w,h,false);
  canvas.style.width=w*scale+'px';canvas.style.height=h*scale+'px';canvas.style.imageRendering='pixelated';
  const target=new T.WebGLRenderTarget(w,h,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  target.depthTexture=new T.DepthTexture(w,h);target.depthTexture.type=T.UnsignedIntType;
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{tColor:{value:target.texture},tDepth:{value:target.depthTexture},res:{value:new T.Vector2(w,h)},ink:{value:new T.Color('#3d4f6b')},bg:{value:new T.Color(bg)}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D tColor,tDepth;uniform vec2 res;uniform vec3 ink,bg;varying vec2 vUv;
      float D(vec2 o){return texture2D(tDepth,vUv+o/res).r;}
      vec3 C(vec2 o){return texture2D(tColor,vUv+o/res).rgb;}
      void main(){
        float d=D(vec2(0.)); vec3 c=C(vec2(0.));
        float dn=max(max(D(vec2(1.,0.)),D(vec2(-1.,0.))),max(D(vec2(0.,1.)),D(vec2(0.,-1.))));
        float far=step(.0025,dn-d);
        float cd=0.;
        for(int k=0;k<2;k++){vec2 o=k==0?vec2(1.,0.):vec2(0.,1.);vec3 q=C(o);float dq=D(o);if(abs(dq-d)<.0025)cd=max(cd,length(q-c));}
        if(d>=.99999){gl_FragColor=vec4(bg,1.);return;}
        vec3 o=c;
        if(cd>.13)o=mix(c,ink,.32);
        if(far>.5)o=mix(c,ink,.92);
        gl_FragColor=vec4(o,1.);
      }`,depthTest:false,depthWrite:false}));
  const post=new T.Scene();post.add(quad);const postCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  return {renderer,render(scene,camera){renderer.setRenderTarget(target);renderer.setClearColor(bg,1);renderer.clear();renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(post,postCam);}};
}
function isoCamera(w,h,zoom,target){
  const cam=new T.OrthographicCamera(-w/2/zoom,w/2/zoom,h/2/zoom,-h/2/zoom,-200,200);
  const el=Math.PI/6,az=Math.PI/4,r=50;
  cam.position.set(target.x+r*Math.cos(el)*Math.cos(az),target.y+r*Math.sin(el),target.z+r*Math.cos(el)*Math.sin(az));
  cam.lookAt(target);return cam;
}
window.Kit={Builder,pixelRenderer,isoCamera,shadeFor};
})();
