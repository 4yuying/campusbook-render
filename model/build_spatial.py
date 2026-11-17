"""Author all CampusBook scene meshes in Blender; export web GLBs and editable sources.
Input JSON contains only semantic transforms, not a browser-authored mesh export.
All physical finishes/dimensions remain illustrative. No photographs are claimed.
"""
import bpy,json,math,hashlib
from pathlib import Path
from mathutils import Matrix,Vector
ROOT=Path(__file__).resolve().parent.parent
spec=json.loads((ROOT/'model/scene-specifications.json').read_text())
OUT=ROOT/'public/models/spatial';OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
# Blender-authored woven upholstery image. It is packed into the .blend and GLBs.
image=bpy.data.images.new('Woven navy upholstery — Blender authored',64,64)
pixels=[]
for y in range(64):
 for x in range(64):
  n=((x*73+y*139+x*y*7)%31)/31
  f=.76+n*.15+(.12 if x%3==0 or y%4==0 else 0)
  pixels.extend((.034*f,.058*f,.099*f,1))
image.pixels=pixels;image.pack()
# User-selected CampusBook pastel finishes; topology and semantic transforms are unchanged.
PALETTE={
 '#2e4159':'#8daecb','#394a5a':'#9cb9d2','#314658':'#6f91af',
 '#9da6ae':'#b6c6d3','#c7cdd0':'#d6e2eb','#8e9c96':'#a3b6c3','#a6aaa5':'#bdcbd3',
 '#e6e3da':'#f1f2f5','#f3f1e9':'#faf8f5','#edece5':'#f4f3f1','#eeede8':'#edf2f7','#e5e8e3':'#ecf1f6',
 '#bca17c':'#dcc8b3','#c8b9a2':'#e2d6c8','#bb9a75':'#d4bfa9',
 '#cfbd9e':'#e4d5c3','#c7b392':'#deccb7','#d4c3a5':'#e9dece','#cbbb9c':'#dfd0bd',
 '#74809a':'#caaec4','#89a4a3':'#b8cedd','#8da9a4':'#c3d9df','#c2c1aa':'#dedbe2',
 '#586e5c':'#7b9b8d','#799079':'#acc6b5','#71847b':'#9bb4a7','#71887b':'#a6c1b1','#778b7a':'#a8c3af',
 '#c78c4e':'#cfa0b6','#a18b66':'#c5b09a','#34433e':'#526f75','#2c3636':'#4b6376',
 '#fff0cd':'#fff4e8'}
def linear(c):return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
# Packed tangent-space surface detail; glTF exports these Blender-authored normal maps.
def surface_normal(name,fabric=False):
 n=128;im=bpy.data.images.new(name,n,n);im.colorspace_settings.name='Non-Color';pixels=[]
 def height(x,y):
  if fabric:return .012*math.sin(x*math.pi/2)*math.sin(y*math.pi/2)
  return .018*math.sin(y*.65+math.sin(x*.07)*1.7)+.004*math.sin(y*2.3+x*.09)
 for y in range(n):
  for x in range(n):
   dx=(height((x+1)%n,y)-height((x-1)%n,y))*.5;dy=(height(x,(y+1)%n)-height(x,(y-1)%n))*.5
   normal=Vector((-dx,-dy,1)).normalized();pixels.extend((normal.x*.5+.5,normal.y*.5+.5,normal.z*.5+.5,1))
 im.pixels=pixels;im.pack();return im
wood_normal=surface_normal('CampusBook satin wood grain')
fabric_normal=surface_normal('CampusBook woven seat fabric',True)
materials={}
def mat(color,detail=True):
 key=(color,detail)
 if key in materials:return materials[key]
 m=bpy.data.materials.new('PAS material '+color);m.use_nodes=True
 finish=PALETTE.get(color,color)
 rgb=tuple(int(finish[i:i+2],16)/255 for i in (1,3,5))
 m['campusbook_finish']='pastel-window-2026-11';m['source_color']=color
 rgb=tuple(linear(c) for c in rgb)
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*rgb,1);p.inputs['Roughness'].default_value=.63
 if color in ['#2e4159','#394a5a']:
  p.inputs['Roughness'].default_value=.84
  t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=image
  # Solid dyed upholstery keeps the exported PBR base color stable in all WebGL clients.
  p.inputs['Base Color'].default_value=(*rgb,1)
 wood=color in ['#bca17c','#c8b9a2','#bb9a75','#cfbd9e','#c7b392','#d4c3a5','#cbbb9c']
 fabric=color in ['#2e4159','#394a5a']
 if detail and (wood or fabric):
  tex=m.node_tree.nodes.new('ShaderNodeTexImage');tex.image=fabric_normal if fabric else wood_normal
  normal=m.node_tree.nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.38 if fabric else .55
  m.node_tree.links.new(tex.outputs['Color'],normal.inputs['Color']);m.node_tree.links.new(normal.outputs['Normal'],p.inputs['Normal'])
  p.inputs['Roughness'].default_value=.78 if fabric else .46
  if wood:
   p.inputs['Coat Weight'].default_value=.06;p.inputs['Coat Roughness'].default_value=.6
 if color in ['#9da6ae','#a6aaa5','#8e9c96','#667d69']:
  p.inputs['Metallic'].default_value=.28;p.inputs['Roughness'].default_value=.48
 if color=='#fff0cd':
  p.inputs['Emission Color'].default_value=(1,.82,.53,1);p.inputs['Emission Strength'].default_value=.7
 materials[key]=m;return m
units={}
def unit(shape,rounded):
 key=(shape,rounded)
 if key in units:return units[key]
 if shape=='cylinder':bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=.5,depth=1);o=bpy.context.object
 elif shape=='sphere':bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.5);o=bpy.context.object
 else:bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object
 # Unit cylinder is Z-up; incoming descriptors are Y-up.
 if shape=='cylinder':
  for v in o.data.vertices:v.co=Vector((v.co.x,v.co.z,-v.co.y))
 if rounded:
  mod=o.modifiers.new('Soft manufactured edge','BEVEL');mod.width=.07;mod.segments=3
  bpy.ops.object.modifier_apply(modifier=mod.name)
 vertices=[tuple(v.co) for v in o.data.vertices];faces=[list(p.vertices) for p in o.data.polygons]
 data=(vertices,faces);units[key]=data;bpy.data.objects.remove(o,do_unlink=True);return data

def author(records,detail=True):
 refined=[]
 for record in records:
  d=dict(record);m=d['matrix'];sx=Vector(m[0:3]).length;sy=Vector(m[4:7]).length;sz=Vector(m[8:11]).length
  if detail and d['color'] in ['#cfbd9e','#c7b392','#d4c3a5','#cbbb9c'] and sy<.03 and sz>5:
   base=Matrix([[m[col*4+row] for col in range(4)] for row in range(4)])
   # Stagger board joints and leave a fine expansion gap between lengths.
   shift=(int(abs(m[12])*10)%3)*.08;cuts=[-.5,-.18+shift,.16+shift,.5]
   for lo,hi in zip(cuts,cuts[1:]):
    transform=base@Matrix.Translation((0,0,(lo+hi)/2))@Matrix.Diagonal((1,1,max(.01,hi-lo-.001),1));r=dict(d);r['matrix']=[transform[row][col] for col in range(4) for row in range(4)];refined.append(r)
  else:refined.append(d)
 batches={}
 for d in refined:
  shape=d['shape'];rounded=d.get('rounded',False)
  # Furniture tube legs are authored as round metal, rather than square blocks.
  mx=d['matrix'];sx=Vector(mx[0:3]).length;sy=Vector(mx[4:7]).length;sz=Vector(mx[8:11]).length
  if detail and shape=='box' and d['color']=='#9da6ae' and max(sx,sz)<.1 and sy>.15:shape='cylinder'
  verts,faces=unit(shape,rounded)
  m=d['matrix'];M=C@Matrix([[m[col*4+row] for col in range(4)] for row in range(4)])
  batch=batches.setdefault(d['color'],{'v':[],'f':[],'smooth':[]});offset=len(batch['v'])
  batch['v'].extend(tuple(M@Vector(v)) for v in verts)
  batch['f'].extend(tuple(offset+i for i in f) for f in faces)
  batch['smooth'].extend([rounded or shape!='box']*len(faces))
   # A subtle stitched lip follows the seat edge, without changing its footprint.
  if detail and d['color']=='#2e4159' and .1<sy<.2 and .4<sx<.8:
   stitch=batches.setdefault('#91aec3',{'v':[],'f':[],'smooth':[]})
   sv,sf=unit('box',True)
   for x,z,w,dep in [(-.45,0,.012,.84),(.45,0,.012,.84),(0,-.42,.9,.012),(0,.42,.9,.012)]:
    T=M@Matrix.Translation((x,.32,z))@Matrix.Diagonal((w,.025,dep,1));start=len(stitch['v']);stitch['v'].extend(tuple(T@Vector(v)) for v in sv);stitch['f'].extend(tuple(start+i for i in f) for f in sf);stitch['smooth'].extend([True]*len(sf))
 for color,b in batches.items():
  mesh=bpy.data.meshes.new('Blender merged '+color);mesh.from_pydata(b['v'],[],b['f']);mesh.update()
  for p,s in zip(mesh.polygons,b['smooth']):p.use_smooth=s
  obj=bpy.data.objects.new('Blender authored '+color,mesh);bpy.context.collection.objects.link(obj);obj.data.materials.append(mat(color,detail));obj['authoring_tool']='Blender 4.5';obj['purpose']='CampusBook schematic space'
  # Dominant-face UV projection keeps grain in physical scale on tops and side faces.
  if detail and color in ['#2e4159','#394a5a','#bca17c','#c8b9a2','#bb9a75','#cfbd9e','#c7b392','#d4c3a5','#cbbb9c']:
   uv=mesh.uv_layers.new(name='Blender surface scale')
   for poly in mesh.polygons:
    axis=max(range(3),key=lambda i:abs(poly.normal[i]));axes=[i for i in range(3) if i!=axis]
    scale=10 if color in ['#2e4159','#394a5a'] else .7
    for li in poly.loop_indices:
     v=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=(v[axes[0]]*scale,v[axes[1]]*scale)
  if detail and any(b['smooth']):
   modifier=obj.modifiers.new('Manufactured surface normals','WEIGHTED_NORMAL');modifier.keep_sharp=True;modifier.weight=40
   bpy.context.view_layer.objects.active=obj
   try:bpy.ops.object.modifier_apply(modifier=modifier.name)
   except RuntimeError:obj.modifiers.remove(modifier)

def export(path):
 for o in bpy.context.scene.objects:o.select_set(o.type=='MESH')
 bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_materials='EXPORT',export_cameras=False,export_lights=False)
 for o in bpy.context.scene.objects:o.select_set(False)

manifest={'authoringTool':'Blender '+bpy.app.version_string,'source':'model/PAS-CampusBook-Spatial-Interiors.blend','illustrative':True,'finish':'pastel-crafted-2026-11','rooms':{},'floors':{}}
for i,r in enumerate(spec['interiors']):
 scene=bpy.data.scenes.new('Room '+(r.get('code') or r['id']));bpy.context.window.scene=scene
 author(r['objects']);scene['room_id']=r['id'];scene['window_policy']=json.dumps(r['view']);scene['kind']=r['kind']
 if r['kind'] in ['lecture','robotics','exam','classroom','large-classroom','elementary','physics','chemistry','biology','computer']:
  bpy.ops.object.text_add(location=(-2,5.29,1.85),rotation=(math.pi/2,0,0));label=bpy.context.object;label.name='Blender classroom sign';label.data.body=r['name'];label.data.size=.22;label.data.extrude=.001;label.data.materials.append(mat('#f3f1e9'));bpy.ops.object.convert(target='MESH')
 export(OUT/r['file']);manifest['rooms'][r['id']]={'file':'./models/spatial/'+r['file'],'kind':r['kind'],'view':r['view'],'meshCount':len(scene.objects)}
 if i%20==0:print('AUTHORED',i+1,'/',len(spec['interiors']),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'model/PAS-CampusBook-Spatial-Interiors.blend'))
for floor in [1,2]:
 scene=bpy.data.scenes.new('Campus floor '+str(floor));bpy.context.window.scene=scene
 bpy.ops.import_scene.gltf(filepath=str(ROOT/f'public/models/building-shell-{floor}.glb'))
 shell_finishes={'Corridor terrazzo':'#e8eff6','Building plinth':'#91a8bf','Exterior masonry':'#edf2f8','Stone coping':'#faf8f5','Window recess':'#728fa9','Window frames':'#a9bfd0','Paving':'#dfe8f1','Grout':'#c9d8e5','Plaza stone':'#eaf0f6','Planter concrete':'#d6c0d1','Planting':'#99b7a5','Bench timber':'#d6c3b0','Structural infill':'#cfdfec'}
 for obj in scene.objects:
  if obj.type!='MESH':continue
  for m in obj.data.materials:
   base=m.name.split('.')[0]
   if base in shell_finishes:
    c=shell_finishes[base];rgb=tuple(linear(int(c[i:i+2],16)/255) for i in (1,3,5));p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*rgb,1);p.inputs['Roughness'].default_value=.72;m['campusbook_finish']='pastel-window-2026-11'

 author([{**d,'rounded':False} for d in spec['floors'][str(floor)]['objects']],detail=False)
 path=OUT/f'campus-floor-{floor}.glb';export(path)
 source=f'model/PAS-CampusBook-Spatial-Floor-{floor}.blend';bpy.data.libraries.write(str(ROOT/source),{scene})
 manifest['floors'][floor]={'file':'./models/spatial/'+path.name,'source':source,'meshCount':len(scene.objects)}
(ROOT/'src/blender-assets.json').write_text(json.dumps(manifest,indent=2))
print('BLENDER_COMPLETE',len(manifest['rooms']),'rooms + 2 floors',flush=True)
