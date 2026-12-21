"""Offline original PACO cinematography. Produces H.264/AAC files, not runtime slides.
Source artwork and sprites are PACO's existing approved game assets.
Usage: python scripts/render-paco-films.py [intro|library|workshop|office|finale]
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
import numpy as np, subprocess, math, sys, wave, tempfile, random, concurrent.futures, os
ROOT=Path(__file__).resolve().parents[1]/'public/events/paco/assets'
OUT=ROOT/'films'; OUT.mkdir(exist_ok=True)
W,H,FPS=960,540,30; WW,WH=1408,1056; DUR=7
# Every chapter has an authored camera move, a subject and a focal point.
# Additional interior close-ups cut to new locations rather than zoom endlessly.
SCENES={
 'campus':'campus-ei.webp','winter':'campus-noel.webp','library':'library-ground-hd.webp','workshop':'workshop-ei.webp','warehouse':'warehouse-ei.webp','office1':'office-1.webp','office2':'office-2.webp','office3':'office-3.webp','hub':'mission-hall.webp'}
NPC={'guide':(7,760,652),'librarian':(1,400,702),'camilo':(2,471,420),'warehouse':(3,595,686),'diana':(5,493,452),'analyst':(6,427,312),'executive':(7,439,311),'caroler':(9,705,475),'coordinator':(4,880,343)}
# guide is atlas index zero (not the director).
NPC['guide']=(0,760,652)
# key, heading, focus, lens zoom, camera drift, NPC, PACO walk or standing location, tone
FILMS={
'intro':[
 ('campus','Un nuevo día',(704,620),1.14,(70,-55),'guide',(704,820,704,742),'dawn'),
 ('library','El silencio de la biblioteca',(400,660),2.6,(36,-16),'librarian',None,'warm'),
 ('workshop','El reto de trabajar juntos',(474,375),2.3,(42,-15),'camilo',None,'cool')],
'library':[
 ('library','La última página',(1040,661),2.5,(-55,24),None,(973,745,1000,745),'warm'),
 ('library','La música regresa',(706,415),2.5,(25,-22),'caroler',None,'gold'),
 ('winter','Un campus que vuelve a brillar',(690,560),1.15,(120,-65),'guide',None,'gold')],
'workshop':[
 ('workshop','Orden L-024 · Verificada',(471,380),2.55,(42,-16),'camilo',None,'cool'),
 ('warehouse','Exactitud en inventario',(595,630),2.4,(50,-20),'warehouse',None,'cool'),
 ('office1','Una promesa cumplida',(493,409),2.45,(-40,16),'diana',None,'warm'),
 ('campus','El valor del trabajo en equipo',(350,480),1.55,(145,-40),None,None,'gold')],
'office':[
 ('office1','La evidencia',(493,412),2.5,(36,-10),'diana',None,'warm'),
 ('office2','La mejora toma forma',(427,272),2.55,(48,25),'analyst',None,'cool'),
 ('office3','Un nuevo estándar',(439,270),2.6,(-45,25),'executive',None,'gold'),
 ('campus','Un campus que aprende',(1060,430),1.4,(-150,45),None,None,'gold')],
'finale':[
 ('library','Conocimiento',(705,417),2.45,(30,-25),'caroler',None,'gold'),
 ('workshop','Colaboración',(471,380),2.45,(42,-15),'camilo',None,'warm'),
 ('office3','Mejora continua',(439,270),2.45,(-35,22),'executive',None,'gold'),
 ('hub','El salón de los logros',(705,480),1.35,(0,-45),'coordinator',None,'gold'),
 ('winter','Electroingeniería transformada',(704,590),1.08,(0,-80),'guide',(704,820,704,746),'gold')]
}
FONT='/usr/share/fonts/truetype/artifacts/playfair-display/PlayfairDisplay_700Bold.ttf'
SANS='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
titlefont=ImageFont.truetype(FONT,35); smallfont=ImageFont.truetype(SANS,12)
def ease(t): return t*t*(3-2*t)
def actor_frames(im,size,n):
    frames=[]
    for k in range(4):
        a=im.crop((size[0]+size[2]*k,size[1],size[0]+size[2]*(k+1),size[1]+size[3]))
        box=a.getbbox()
        a=a.crop(box);frames.append(a)
    return frames
def score(path,length,variant):
    sr=44100; n=sr*length; snd=np.zeros(n,np.float32)
    chords=[[50,57,62,65],[46,53,58,62],[53,60,65,69],[48,55,60,64]] if variant==0 else [[48,55,60,64],[45,52,57,60],[41,48,53,57],[43,50,55,59]]
    def note(midi,start,dur,amp,kind):
        a=int(start*sr); b=min(n,a+int(dur*sr))
        if b<=a:return
        t=np.arange(b-a,dtype=np.float32)/sr; f=440*2**((midi-69)/12)
        if kind=='pad':
            env=np.minimum(t/.65,1)*np.minimum((dur-t)/.75,1)
            y=np.sin(2*np.pi*f*t)+.25*np.sin(2*np.pi*f*2.002*t)+.15*np.sin(2*np.pi*f*.998*t)
        else:
            env=np.minimum(t/.014,1)*np.exp(-t*2.3)*np.minimum((dur-t)/.16,1)
            y=np.sin(2*np.pi*f*t)+.48*np.sin(2*np.pi*f*2.005*t)*np.exp(-t*2)+.15*np.sin(2*np.pi*f*3.01*t)*np.exp(-t*4)
        snd[a:b]+=amp*env*y
    for j,start in enumerate(range(0,length,4)):
        ch=chords[j%4]
        for pitch in ch:note(pitch,start,4.8,.019,'pad')
        for k in range(6):note(ch[[0,2,1,3,2,1][k]]+12,start+k*2/3,1.45,.035,'key')
        note(ch[0]-12,start,3.8,.034,'pad')
    # Closing and opening tails, soft stereo delay.
    t=np.arange(n)/sr;snd*=np.minimum(t/.65,1)*np.minimum((length-t)/1.1,1)
    right=snd.copy();delay=int(sr*.021);right[delay:]=right[delay:]*.86+snd[:-delay]*.14
    stereo=np.stack((snd,right),axis=-1)
    with wave.open(str(path),'wb') as w:w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((stereo.clip(-1,1)*32767).astype('<i2').tobytes())
def render(name):
    shots=FILMS[name]; atlas=Image.open(ROOT/'people-v54.webp').convert('RGBA'); paco=Image.open(ROOT/'player-v49/up.webp').convert('RGBA')
    pframes=actor_frames(paco,(0,0,272,362),4)
    xv,yv=np.meshgrid(np.linspace(-1,1,W),np.linspace(-1,1,H))
    rad=np.sqrt((xv*.84)**2+(yv*.76)**2)
    vign=np.clip(1-.33*np.maximum(rad-.28,0),.63,1)
    grad=np.clip((yv-.36)*1.42,0,.84)
    grade={tone:np.clip(np.stack([vign*(1-grad)*r,vign*(1-grad)*g,vign*(1-grad)*b],axis=-1),0,1.2).astype('float32') for tone,(r,g,b) in {'dawn':(1.07,.93,.91),'warm':(1.04,1,.94),'cool':(.94,1,1.06),'gold':(1.06,1.01,.92)}.items()}
    # Fixed low-frequency particles move independently of the camera, like dust/snow.
    rnd=random.Random(90+len(name)); motes=[(rnd.uniform(0,W),rnd.uniform(0,H),rnd.uniform(3,12),rnd.uniform(.7,2)) for _ in range(19)]
    with tempfile.TemporaryDirectory() as td:
      audio=Path(td)/'score.wav';score(audio,len(shots)*DUR,0 if name=='intro' else 1)
      cmd=['ffmpeg','-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-video_size',f'{W}x{H}','-framerate',str(FPS),'-i','-','-i',str(audio),'-c:v','libx264','-preset','veryfast','-crf','24','-maxrate','750k','-bufsize','1500k','-threads','2','-pix_fmt','yuv420p','-c:a','aac','-b:a','64k','-movflags','+faststart','-shortest',str(OUT/(name+'.mp4'))]
      proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
      for si,(scene,title,focus,zoom,drift,npc,walk,tone) in enumerate(shots):
        source=Image.open(ROOT/SCENES[scene]).convert('RGB')
        if npc:
          ni,nx,ny=NPC[npc]; nframes=actor_frames(atlas,((ni%2)*768,(ni//2)*256,192,256),4)
        # Title treatment is baked into the video, not CSS.
        typography=Image.new('RGBA',(W,H));tdr=ImageDraw.Draw(typography);tdr.line((44,433,94,433),fill=(218,179,111,255),width=3)
        tdr.text((44,441),'PACO  /  CAMPUS EI',font=smallfont,fill=(238,207,153,255))
        tdr.text((42,458),title,font=titlefont,fill=(255,244,220,255),stroke_width=1,stroke_fill=(20,16,13,170))
        tdr.text((W-46,30),f'{si+1:02d} / {len(shots):02d}',font=smallfont,fill=(242,223,184,255),anchor='ra')
        for k in range(DUR*FPS):
          t=k/FPS; p=ease(k/(DUR*FPS-1)); lens=zoom*(1+.115*p); sw=WW/lens; sh=sw*H/W
          cx=focus[0]+drift[0]*p;cy=focus[1]+drift[1]*p
          sx=max(0,min(WW-sw,cx-sw/2));sy=max(0,min(WH-sh,cy-sh/2));scale=W/sw
          box=(sx*source.width/WW,sy*source.height/WH,(sx+sw)*source.width/WW,(sy+sh)*source.height/WH)
          im=source.resize((W,H),Image.Resampling.BILINEAR,box=box).convert('RGBA')
          def actor_at(frames,idx,x,y,ah):
              px=(x-sx)*scale;py=(y-sy)*scale;hh=int(ah*scale)
              a=frames[idx];aw=int(hh*a.width/a.height)
              # grounded feet and restrained soft contact shadow
              shadow=Image.new('RGBA',(W,H));dr=ImageDraw.Draw(shadow);dr.ellipse((px-hh*.18,py-hh*.045,px+hh*.18,py+hh*.045),fill=(12,15,24,105));im.alpha_composite(shadow)
              a=a.resize((max(1,aw),max(1,hh)),Image.Resampling.LANCZOS);im.alpha_composite(a,(round(px-aw/2),round(py-hh)))
          if npc:
              pose=[0,0,1,2,1,0,0,3,2,0][int(t*3.0)%10] if si!=len(shots)-1 or scene not in ['campus','winter'] else 0
              actor_at(nframes,pose,nx,ny,77)
          if walk:
              x0,y0,x1,y1=walk;f=ease(min(t/3.7,1));actor_at(pframes,(int(t*9)%4 if t<3.7 else 0),x0+(x1-x0)*f,y0+(y1-y0)*f,82)
          if scene=='hub':
              trophy=Image.open(ROOT/'award-grand.webp').convert('RGBA').resize((190,190),Image.Resampling.LANCZOS)
              im.alpha_composite(trophy,(W-235,int(82+2*math.sin(t*1.7))))
          # Color timing, lens vignette and graduated lower edge.
          rgb=np.asarray(im.convert('RGB'),dtype=np.float32)*grade[tone]
          im=Image.fromarray(np.uint8(np.clip(rgb,0,255))).convert('RGBA')
          d=ImageDraw.Draw(im,'RGBA')
          for j,(mx,my,v,r) in enumerate(motes):
              x=(mx+t*v)%W;y=(my+(t*v*.6 if scene=='winter' else -t*v*.3))%H
              c=(226,239,255,80) if scene=='winter' else (255,221,143,int(60+30*math.sin(t+j)**2))
              d.ellipse((x-r,y-r,x+r,y+r),fill=c)
          # Cinematic title gently fades on; chapter cuts have short dip to dark.
          opacity= min(1,max(0,(t-.3)/.7))*min(1,max(0,(DUR-t)/.35))
          layer=typography.copy();layer.putalpha(layer.getchannel('A').point(lambda a:int(a*opacity)));im.alpha_composite(layer)
          d=ImageDraw.Draw(im);d.rectangle((0,0,W,15),fill=(8,12,20,255));d.rectangle((0,H-15,W,H),fill=(8,12,20,255))
          fade=min(1,t/.45,(DUR-t)/.4)
          if fade<1:im=Image.blend(Image.new('RGBA',(W,H),(7,12,19,255)),im,max(0,fade))
          proc.stdin.write(im.convert('RGB').tobytes())
      proc.stdin.close()
      if proc.wait()!=0:raise RuntimeError(name+' encoding failed')
    print(name,(OUT/(name+'.mp4')).stat().st_size,flush=True)
if __name__=='__main__':
    names=sys.argv[1:] or list(FILMS)
    with concurrent.futures.ProcessPoolExecutor(max_workers=min(5,len(names))) as pool: list(pool.map(render,names))
