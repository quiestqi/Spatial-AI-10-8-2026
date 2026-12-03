from PIL import Image
from pathlib import Path
import base64,json
src=Path('/Users/li/Downloads/flowers-pack-4/textures');out=Path('assets/flowers');items=[]
for name,file,rect in [('ivory','flor30.png',(30,28,412,393)),('butter','flor31-D.png',(605,20,1012,386)),('pink','flor33-C.png',(0,0,400,400)),('leaf','flor30.png',(450,30,620,320))]:
 im=Image.open(src/file).convert('RGBA').crop(rect);im.thumbnail((64,64),Image.Resampling.LANCZOS);square=Image.new('RGBA',(64,64));square.alpha_composite(im,((64-im.width)//2,(64-im.height)//2));# Remove detached atlas pieces (such as a separate pistil) from the cropped bloom.
 alpha=square.getchannel('A');seen=set();components=[]
 for yy in range(64):
  for xx in range(64):
   if (xx,yy) in seen or alpha.getpixel((xx,yy))<20:continue
   todo=[(xx,yy)];seen.add((xx,yy));component=[]
   while todo:
    x,y=todo.pop();component.append((x,y))
    for nx,ny in [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]:
     if 0<=nx<64 and 0<=ny<64 and (nx,ny) not in seen and alpha.getpixel((nx,ny))>=20:seen.add((nx,ny));todo.append((nx,ny))
   components.append(component)
 keep=set(max(components,key=len))
 for yy in range(64):
  for xx in range(64):
   if (xx,yy) not in keep:square.putpixel((xx,yy),(0,0,0,0))
 square.save(out/(name+'.png'));items.append({'name':name,'width':64,'height':64,'rgba':base64.b64encode(square.tobytes()).decode()})
Path('flower-assets.js').write_text('(function(r){const a='+json.dumps(items,separators=(',',':'))+';if(typeof module!=="undefined")module.exports=a;else r.DeliveryFlowerAssets=a;})(typeof window!=="undefined"?window:globalThis);')
(out/'README.md').write_text('Flower textures derived from the user-provided flowers-pack-4/textures. Petal and leaf regions are cropped into transparent 64px textures; original colours are retained. The FBX is not used: these texture regions form lightweight 3D flower heads and leaves in pixel-flowers.js. Flowers have no outline pass.\n')
