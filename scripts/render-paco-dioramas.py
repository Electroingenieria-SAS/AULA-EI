"""Original miniature sets for PACO presentation film. Blender 4.3 workbench render.
No game state, screenshots or player records are used. Geometry is authored here.
"""
import bpy, math, sys, random
from mathutils import Vector
from pathlib import Path
D=Path('/tmp/paco-dioramas');D.mkdir(exist_ok=True)
kind=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'library'
single='--still' in sys.argv
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def rgba(hex):
 h=hex.lstrip('#');return tuple((int(h[i:i+2],16)/255)**1.55 for i in (0,2,4))+(1,)
C={'navy':'26496e','gold':'e7b74b','wood':'a87148','goldlight':'ffe0a1','darkwood':'65452f','pale':'f5e3c1','blue':'4c86af','dark':'172f43','green':'669251','leaf':'8db867','cream':'fff1d3','steel':'95a7aa','white':'f5f3e8','pink':'d99383','red':'b95d45','sky':'b5d7dc','black':'182330'}
def colored(o,key):o.color=rgba(C.get(key,key));return o
def box(name,x,y,z,w,d,h,key,bevel=.06):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=bpy.context.object;o.name=name;o.dimensions=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);colored(o,key)
 if bevel:
  m=o.modifiers.new('Rounded paper edges','BEVEL');m.width=min(bevel,min(w,d,h)*.45);m.segments=3
  m=o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
 return o
def cyl(name,x,y,z,r,h,key,axis='z',verts=32):
 bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=h,location=(x,y,z));o=bpy.context.object;o.name=name;colored(o,key)
 if axis=='y':o.rotation_euler.x=math.pi/2
 if axis=='x':o.rotation_euler.y=math.pi/2
 m=o.modifiers.new('Soft edge','BEVEL');m.width=min(.035,h*.2);m.segments=3;o.modifiers.new('Smooth normals','WEIGHTED_NORMAL')
 return o
def sphere(name,x,y,z,sx,sy,sz,key,detail=24):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=detail,ring_count=12,location=(x,y,z));o=bpy.context.object;o.name=name;o.scale=(sx,sy,sz);colored(o,key)
 for p in o.data.polygons:p.use_smooth=True
 return o
def beam(name,a,b,width,key):
 a,b=Vector(a),Vector(b);v=b-a;o=box(name,*((a+b)/2),width,width,v.length,key,width*.18);o.rotation_euler=v.to_track_quat('Z','Y').to_euler();return o
def textobj(name,txt,x,y,z,size,key,rot=(math.pi/2,0,0)):
 bpy.ops.object.text_add(location=(x,y,z));o=bpy.context.object;o.name=name;o.data.body=txt;o.data.align_x='CENTER';o.data.size=size;o.data.extrude=.012;o.rotation_euler=rot;colored(o,key);return o
def base(floor='pale'):
 box('lower pedestal',0,0,-.5,11.4,8.3,.65,'navy',.22);box('gold edge',0,0,-.14,11.14,8.04,.12,'gold',.05);box('floor',0,0,0,11,7.9,.19,floor,.1)
def woodfloor():
 base('darkwood')
 for i in range(12):
  for j in range(8):box('floor board',-5.05+(i+.5)*.84,-3.6+(j+.5)*.89,.115,.81,.86,.035,['wood','b98252','c08e60','aa784e'][(i+j*5)%4],.012)
def paneledwall():
 box('back wall',0,3.65,1.55,10.8,.22,3.0,'pale',.08)
 box('wood lower wall',0,3.48,.65,10.8,.12,1.15,'wood')
 box('upper cornice',0,3.46,2.96,10.85,.25,.19,'darkwood')
 for x in [-5.15,-2.55,.0,2.55,5.15]:box('pilaster',x,3.39,1.62,.18,.24,2.8,'darkwood')
def lamp(x,y):
 cyl('lamp post',x,y,.95,.09,1.65,'darkwood');cyl('lamp base',x,y,.17,.34,.12,'gold')
 bpy.ops.mesh.primitive_cone_add(vertices=48,radius1=.53,radius2=.23,depth=.52,location=(x,y,1.9));colored(bpy.context.object,'goldlight')
def plant(x,y):
 cyl('terracotta pot',x,y,.42,.36,.55,'wood')
 for i in range(6):
  a=i*2.399; sphere('leaf',x+math.cos(a)*.28,y+math.sin(a)*.28,1.0+(i%3)*.12,.28,.19,.48,'leaf' if i%2 else 'green')
def bookcase(x,y,width=2.7):
 box('shelf back',x,y+.21,1.48,width,.29,2.7,'darkwood')
 for dx in [-width/2+.11,width/2-.11]:box('shelf sides',x+dx,y-.1,1.45,.22,.86,2.75,'wood')
 for z in [.23,1.18,2.13,2.83]:box('shelf',x,y-.12,z,width,.88,.16,'wood')
 random.seed(int((x+6)*100))
 for z in [.34,1.29,2.24]:
  pos=x-width/2+.25
  while pos<x+width/2-.33:
   w=random.uniform(.15,.3);h=random.uniform(.36,.68);box('book',pos+w/2,y-.37,z+h/2,w,.37,h,random.choice(['navy','blue','red','green','gold','cream']),.025);pos+=w+.035
def paco(x,y,scale=1.0):
 return # Do not redesign the approved character.
def piano(x,y):
 box('piano body',x,y,1.18,2.8,1.85,.48,'black',.12)
 box('keyboard bed',x,y-1.04,1.01,2.66,.62,.23,'darkwood',.055)
 for k in range(19):
  key=box('ivory key',x-1.23+k*.135,y-1.12,1.15,.126,.45,.08,'white',.012)
  if k in [4,7,11,14]:
   f=2+(k-4)*1.5;key.keyframe_insert('location',frame=f);key.location.z-=.065;key.keyframe_insert('location',frame=f+2);key.location.z+=.065;key.keyframe_insert('location',frame=f+4)
 for k in range(18):
  if k%7 not in (2,6):box('ebony key',x-1.163+k*.135,y-.98,1.21,.075,.26,.08,'black',.009)
 for dx,dy in [(-1,-.64),(1,-.64),(0,.69)]:box('piano leg',x+dx,y+dy,.57,.21,.21,.94,'black',.05)
 box('music stand',x,y-.62,1.53,.98,.08,.38,'darkwood')
 box('open score',x,y-.69,1.65,.78,.05,.42,'cream',.025)
 for k in range(5):box('staff',x,y-.725,1.50+k*.047,.6,.009,.009,'darkwood',0)
 box('bench',x,y-2.04,.57,1.55,.65,.2,'navy',.07)
 for dx in [-.55,.55]:
  for dy in [-.18,.18]:box('bench leg',x+dx,y-2.04+dy,.34,.11,.11,.43,'darkwood')
def library():
 woodfloor();paneledwall();bookcase(-3.55,2.72,2.6);bookcase(3.55,2.72,2.6)
 box('window frame',0,3.31,1.85,2.55,.16,1.95,'wood',.08);box('window glass',0,3.20,1.85,2.25,.03,1.65,'sky',.025)
 for x in [-.72,0,.72]:box('window muntin',x,3.16,1.85,.065,.06,1.68,'cream')
 box('rug',0,-.35,.17,5.7,5.25,.08,'navy',.15);box('gold rug line',0,-.35,.22,5.3,4.87,.03,'gold',.12);box('rug center',0,-.35,.245,5.08,4.65,.025,'navy',.11)
 piano(0,.75);lamp(-3.85,.35);lamp(3.85,.35);plant(-4.65,-2.65);plant(4.65,-2.65);paco(2.6,-2.5,.95)
def rack(x,y):
 for dx in [-1.24,1.24]:box('blue rack leg',x+dx,y,1.45,.2,.23,2.75,'navy')
 for z in [.36,1.25,2.15]:
  box('yellow shelf rail',x,y,z,2.7,.86,.13,'gold')
  for dx in [-.77,0,.77]:
   cyl('cable reel core',x+dx,y,z+.38,.31,.5,'darkwood','y')
   cyl('reel winding',x+dx,y-.015,z+.38,.29,.37,'blue' if dx<0 else 'red' if dx==0 else 'gold','y')
   for dy in [-.29,.29]:cyl('reel flange',x+dx,y+dy,z+.38,.37,.09,'wood','y')
def carton(x,y,z=0.15):
 box('shipping carton',x,y,z+.37,.74,.66,.74,'wood',.035);box('packing tape',x,y,z+.747,.17,.67,.016,'goldlight',0);box('white label',x,y-.338,z+.37,.33,.014,.2,'cream',.006)
def workshop():
 base('steel');box('concrete rear wall',0,3.66,1.5,10.8,.2,2.9,'navy')
 for x in [-4.1,0,4.1]:box('industrial trim',x,3.5,1.5,.12,.14,2.8,'gold')
 rack(-3.4,2.59);rack(0,2.59);rack(3.4,2.59)
 for x in [-3.55,3.55]:box('floor safety lane',x,-1.2,.133,.13,4.9,.03,'gold',0)
 box('packing station',-.2,-.65,.74,2.75,1.15,.18,'darkwood');box('work surface',-.2,-.65,.88,2.9,1.26,.12,'navy')
 for dx in [-1.18,1.18]:box('table leg',-.2+dx,-.65,.43,.2,.85,.63,'dark')
 carton(-.65,-.64,.94);carton(.3,-.64,.94);carton(-4,-2);carton(-3.15,-2);paco(2.1,-1.95,.98)
def desk(x,y):
 box('desktop',x,y,.98,2.4,1,.17,'wood');box('desk left',x-.98,y,.49,.24,.8,.88,'darkwood');box('desk right',x+.98,y,.49,.24,.8,.88,'darkwood')
 box('monitor base',x,y+.15,1.1,.57,.35,.08,'black');box('monitor upright',x,y+.15,1.38,.11,.08,.52,'black')
 box('monitor',x,y+.16,1.56,1.15,.12,.73,'black');box('screen',x,y+.084,1.56,.99,.018,.58,'sky',.023)
 for k in range(4):box('indicator',x-.33+k*.22,y+.07,1.37+.08*k,.11,.01,.16+.16*k,'blue',.009)
 box('notebook',x+.68,y-.23,1.09,.5,.36,.06,'cream')
def office():
 base('cream');paneledwall()
 for x in [-3.35,0,3.35]:
  box('window',x,3.32,2.03,2.6,.1,1.65,'sky')
  for dx in [-1.10,0,1.10]:box('window trim',x+dx,3.25,2.03,.09,.12,1.7,'wood')
  desk(x,1.9)
 box('conference table',0,-1.17,.91,4.2,1.75,.2,'wood',.23);box('stand',0,-1.17,.54,2.6,.85,.7,'darkwood')
 for x in [-1.5,0,1.5]:
  box('chair',x,-2.47,.54,.75,.7,.25,'navy');box('chair back',x,-2.77,.98,.75,.17,.86,'navy');cyl('chair stand',x,-2.47,.25,.13,.33,'steel')
 plant(-4.7,-2.5);plant(4.7,-2.5);paco(2.95,-.8,1)
def tree(x,y,scale=1):
 cyl('trunk',x,y,.46*scale,.13*scale,.75*scale,'wood')
 for i in range(3):
  bpy.ops.mesh.primitive_cone_add(vertices=12,radius1=(.67-.12*i)*scale,radius2=.07*scale,depth=.9*scale,location=(x,y,(1.02+i*.53)*scale));colored(bpy.context.object,'green' if i%2 else 'leaf')
def building(x,y,w,d,h,name):
 box('building body',x,y,h/2+.1,w,d,h,'pale',.11);box('roof fascia',x,y,h+.11,w+.3,d+.25,.28,'navy',.085);box('gold roof trim',x,y,h-.02,w+.45,d+.36,.11,'gold',.065)
 box('front entrance',x,y-d/2-.055,.88,w*.25,.11,1.56,'dark',.04)
 for dx in [-w*.3,w*.3]:
  box('window trim',x+dx,y-d/2-.07,h*.63,w*.18,.08,h*.3,'gold');box('window',x+dx,y-d/2-.12,h*.63,w*.14,.04,h*.23,'sky')
 box('sign board',x,y-d/2-.10,h+.06,w*.80,.12,.45,'navy');textobj('building label',name,x,y-d/2-.181,h-.06,min(.31,w*.065),'goldlight')
def campus():
 base('green');box('central stone pathway',0,-.8,.125,2.25,5.9,.047,'pale')
 box('cross walkway',0,.3,.126,10.7,1.2,.048,'pale')
 building(-3.55,2.15,2.8,2.3,1.65,'BIBLIOTECA');building(0,2.18,3.15,2.4,2.0,'CAMPUS EI');building(3.7,2.18,2.7,2.3,1.85,'TALLER')
 for x,y in [(-4.75,-2.8),(-3.7,-1.55),(-4.8,.27),(4.5,-2.8),(4.8,.4),(2.7,-2.9)]:tree(x,y,.85+abs(x)%1*.2)
 cyl('pond bank',3.8,-1.18,.137,1.1,.09,'steel');cyl('pond surface',3.8,-1.18,.19,1.0,.055,'blue')
 for y in [-1.3,-.8]:
  box('little bridge plank',3.8,y,.4,2.0,.4,.12,'wood')
 for dx in [-.88,.88]:box('bridge rail',3.8+dx,-1.05,.67,.13,1.2,.12,'darkwood')
 paco(0,-2.2,.87)
def trophy(x,y,z):
 cyl('trophy foot',x,y,z+.11,.56,.18,'darkwood');cyl('trophy base',x,y,z+.27,.47,.15,'gold');cyl('trophy stem',x,y,z+.57,.13,.45,'gold')
 bpy.ops.mesh.primitive_cone_add(vertices=48,radius1=.29,radius2=.69,depth=.68,location=(x,y,z+1.04));colored(bpy.context.object,'gold')
 cyl('trophy rim',x,y,z+1.4,.70,.11,'goldlight')
 for dx in [-.71,.71]:
  bpy.ops.mesh.primitive_torus_add(major_radius=.30,minor_radius=.075,major_segments=32,minor_segments=12,location=(x+dx,y,z+1.12),rotation=(math.pi/2,0,0));colored(bpy.context.object,'gold')
def hub():
 woodfloor();paneledwall();box('central rug',0,-.25,.17,5.7,5.4,.06,'navy',.15);cyl('ceremony podium',0,.5,.46,1.82,.53,'wood');cyl('podium golden ring',0,.5,.75,1.7,.12,'gold');cyl('podium top',0,.5,.84,1.46,.09,'navy');trophy(0,.5,.9)
 for x in [-3.55,3.55]:
  cyl('medal pedestal',x,1.65,.64,.8,1.06,'navy');cyl('gold edge',x,1.65,1.2,.8,.15,'gold');cyl('medal',x,1.65,1.66,.48,.14,'gold','y')
 lamp(-4.75,-.7);lamp(4.75,-.7);paco(2.55,-2.15,.9)
{'intro':campus,'library':library,'workshop':workshop,'office':office,'finale':hub}[kind]()
# Studio set and an actual camera animation, maintaining spatial depth.
box('studio backdrop',0,0,-.94,100,100,.12,'dark',.03)
s=bpy.context.scene;bpy.ops.object.camera_add();cam=bpy.context.object;s.camera=cam;cam.data.type='PERSP';cam.data.lens=46
target=Vector((0,0,1.0))
for frame,angle,dist,z in [(1,-.42,17.6,10.4),(12,-.27,17.0,10.0),(24,-.12,16.2,9.5)]:
 cam.location=(math.sin(angle)*dist,-math.cos(angle)*dist,z);cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.keyframe_insert('location',frame=frame);cam.keyframe_insert('rotation_euler',frame=frame)
s.render.engine='BLENDER_WORKBENCH';sh=s.display.shading;sh.light='STUDIO';sh.studio_light='paint.sl';sh.studiolight_rotate_z=.3;sh.color_type='OBJECT';sh.show_shadows=True;sh.show_cavity=True;sh.cavity_type='BOTH';sh.curvature_ridge_factor=1.35;sh.curvature_valley_factor=1.05;sh.cavity_ridge_factor=1.05;sh.cavity_valley_factor=1.35;sh.show_specular_highlight=True;sh.background_type='WORLD';s.world.color=(.10,.13,.17)
s.view_settings.view_transform='Standard';s.render.resolution_x=960;s.render.resolution_y=540;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.fps=12;s.frame_start=1;s.frame_end=24;s.render.filepath=str(D/kind/'frame-');(D/kind).mkdir(exist_ok=True)
if single:
 s.frame_set(12);s.render.filepath=str(D/(kind+'.png'));bpy.ops.render.render(write_still=True)
else:bpy.ops.render.render(animation=True)
