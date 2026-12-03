#!/usr/bin/env python3
"""Compile the user-supplied OBJ packs into synchronous, indexed Three.js geometry.
Usage: python3 scripts/import-building-packs.py [directory containing the three ZIPs]
Requires Pillow. Source colliders are excluded. Atlas palette colours are baked into
vertex colours, so local file:// previews need no cross-origin texture requests.
"""
import base64,io,json,math,struct,sys,zipfile
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
SOURCE=Path(sys.argv[1]) if len(sys.argv)>1 else Path.home()/'Downloads'

def triangles(face,positions):
    if len(face)==3:return [face]
    coords=[positions[v[0]] for v in face]
    normal=[sum((coords[i][(j+1)%3]-coords[(i+1)%len(coords)][(j+1)%3])*(coords[i][(j+2)%3]+coords[(i+1)%len(coords)][(j+2)%3]) for i in range(len(coords))) for j in range(3)]
    axis=max(range(3),key=lambda i:abs(normal[i]));axes=[j for j in range(3) if j!=axis]
    points=[(p[axes[0]],p[axes[1]]) for p in coords]
    cross=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    area=sum(points[i][0]*points[(i+1)%len(points)][1]-points[(i+1)%len(points)][0]*points[i][1] for i in range(len(points)))
    sign=1 if area>=0 else -1;indices=list(range(len(face)));out=[]
    while len(indices)>3:
        for k,b in enumerate(indices):
            a,c=indices[k-1],indices[(k+1)%len(indices)]
            if sign*cross(points[a],points[b],points[c])<=1e-12:continue
            if any(all(sign*cross(points[u],points[v],points[p])>1e-10 for u,v in [(a,b),(b,c),(c,a)]) for p in indices if p not in [a,b,c]):continue
            out.append([face[a],face[b],face[c]]);indices.pop(k);break
        else:
            # Degenerate collinear contours have zero-area ears; a fan preserves their surface.
            out.extend([[face[indices[0]],face[indices[k]],face[indices[k+1]]] for k in range(1,len(indices)-1)]);return out
    out.append([face[i] for i in indices]);return out

def load_pack(filename,atlas_name):
    with zipfile.ZipFile(SOURCE/filename) as outer:
        inner=zipfile.ZipFile(io.BytesIO(outer.read(next(n for n in outer.namelist() if n.endswith('.zip')))))
        obj=inner.read(next(n for n in inner.namelist() if n.endswith('.obj'))).decode()
        png=inner.read(next(n for n in inner.namelist() if n.lower().endswith('.png')))
    atlas=Image.open(io.BytesIO(png)).convert('RGB');(ROOT/'assets/buildings'/atlas_name).write_bytes(png)
    positions=[];uvs=[];normals=[];objects={};part=None;material=''
    for line in obj.splitlines():
        a=line.split()
        if not a:continue
        if a[0]=='v':positions.append(tuple(map(float,a[1:4])))
        elif a[0]=='vt':uvs.append(tuple(map(float,a[1:3])))
        elif a[0]=='vn':normals.append(tuple(map(float,a[1:4])))
        elif a[0]=='o':part=a[1];objects[part]=[]
        elif a[0]=='usemtl':material=a[1]
        elif a[0]=='f' and not(part.startswith('Collider') or material=='Collider'):
            face=[]
            for entry in a[1:]:
                fields=entry.split('/');face.append(tuple((int(value)-1 if int(value)>0 else len(array)+int(value)) if value else -1 for value,array in zip(fields,[positions,uvs,normals])))
            for tri in triangles(face,positions):
                uv=[uvs[v[1]] for v in tri];u=sum(p[0] for p in uv)/3;v=sum(p[1] for p in uv)/3
                color=atlas.getpixel((max(0,min(atlas.width-1,int(u*atlas.width))),max(0,min(atlas.height-1,int((1-v)*atlas.height)))))
                objects[part].append((tri,color))
    return objects,positions,normals

def b64(data):return base64.b64encode(data).decode('ascii')
def compile_model(id,category,names,pack):
    objects,positions,normals=pack;faces=[f for name in names for f in objects[name]]
    used=[positions[v[0]] for tri,color in faces for v in tri]
    lo=[min(v[j] for v in used) for j in range(3)];hi=[max(v[j] for v in used) for j in range(3)]
    center=[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2];size=[hi[j]-lo[j] for j in range(3)];extent=max(size)
    table={};vertices=[];norm=[];colors=[];indices=[]
    for tri,color in faces:
        for vi,ti,ni in tri:
            key=(vi,ni,color)
            if key not in table:
                table[key]=len(table);vertices.extend(round((positions[vi][j]-center[j])/extent*32767) for j in range(3))
                norm.extend(max(-127,min(127,round(x*127))) for x in normals[ni]);colors.extend(color)
            indices.append(table[key])
    index_kind='H' if len(table)<65536 else 'I'
    return dict(id=id,category=category,sourceObjects=names,size=size,extent=extent,vertices=len(table),triangles=len(indices)//3,
                positions=b64(struct.pack('<'+'h'*len(vertices),*vertices)),normals=b64(struct.pack('<'+'b'*len(norm),*norm)),
                colors=b64(bytes(colors)),indices=b64(struct.pack('<'+index_kind*len(indices),*indices)),indexType=16 if index_kind=='H' else 32)

models=[]
for filename,category,atlas in [('low-poly-business-buildings-pack.zip','restaurant','business-palette.png'),('low-poly-accommodations-buildings.zip','delivery','accommodations-palette.png'),('low-poly-public-buildings-pack.zip','infrastructure','public-palette.png')]:
    pack=load_pack(filename,atlas);objects=pack[0]
    for name,faces in objects.items():
        if not faces or name.startswith('Collider') or name.startswith(('PizzaTables','PizzaLight','PizzaBoard')) or any(tag in name for tag in ['PublicBuilding_Bin','PublicBuilding_Light']):continue
        names=[name]
        if name.startswith('PizzaBuilding'):names += [n for n in objects if n.startswith(('PizzaTables','PizzaLight','PizzaBoard'))]
        group=category
        if category=='restaurant' and name.startswith(('ShopBuilding','ShoppingCenterBuilding','Cinema')):group='infrastructure'
        model_id=name.split('_')[0] if category=='restaurant' else ('Accommodation-'+name.split('_')[1] if category=='delivery' else name.split('_')[1])
        models.append(compile_model(model_id,group,names,pack))
        print(model_id,group,models[-1]['vertices'],'vertices')
payload=json.dumps({'format':1,'models':models},separators=(',',':'))
(ROOT/'building-assets.js').write_text('/* Compiled from the three user-supplied low-poly building packs. See assets/buildings/README.md. */\n(function(root){const assets='+payload+';if(typeof module!=="undefined")module.exports=assets;else root.DeliveryBuildingAssets=assets;})(typeof window!=="undefined"?window:globalThis);\n')
print('Total:',len(models),'models;',len(payload),'bytes')
