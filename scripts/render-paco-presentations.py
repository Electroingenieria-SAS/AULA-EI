"""PACO presentation masters. Render dioramas first with render-paco-dioramas.py.
Original game artwork, original stage music, edited multi-shot H.264/AAC.
PACO_DIORAMA_DIR and PACO_AUDIO_DIR can override input paths.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
import subprocess, math, sys, os, concurrent.futures
ROOT=Path(__file__).resolve().parents[1]/'public/events/paco/assets'
W,H,FPS=1280,720,30
DI=Path(os.getenv('PACO_DIORAMA_DIR','/tmp/paco-dioramas'))
AU=Path(os.getenv('PACO_AUDIO_DIR','/tmp/paco-score'))
MAPS={'campus':'campus-ei','library':'library-ground-hd','gallery':'library-gallery','workshop':'workshop-ei','warehouse':'warehouse-ei','office1':'office-1','office2':'office-2','office3':'office-3','hub':'mission-hall'}
# Chapter: actual place, title, map detail, closing medium shot/medal.
FILMS={
'intro':[('campus','Campus EI',(704,620), 'campus',None),('library','Biblioteca',(706,415),'gallery',None),('workshop','Logística y oficinas',(471,380),'office1',None)],
'library':[('library','Biblioteca',(1050,650),'gallery',None),('library','Partituras y piano',(706,415),'library',None),('hub','Maestría musical',(705,480),'hub','library')],
'workshop':[('workshop','Taller logístico',(471,380),'warehouse',None),('warehouse','Control de inventario',(595,630),'warehouse',None),('office1','Despacho y coordinación',(493,409),'workshop',None),('hub','Maestría logística',(705,480),'hub','workshop')],
'office':[('office1','Atención y soporte',(493,412),'office1',None),('office2','Gestión y procesos',(427,272),'office2',None),('office3','Dirección y estrategia',(439,270),'office3',None),('hub','Maestría documental',(705,480),'hub','office')],
'finale':[('library','Conocimiento',(706,415),'gallery','library'),('workshop','Colaboración',(471,380),'warehouse','workshop'),('office3','Mejora continua',(439,270),'office2','office'),('hub','Salón de los logros',(705,480),'hub','grand'),('campus','Campus EI',(704,590),'campus',None)]}
THEME={'intro':'campus','library':'library','workshop':'workshop','office':'office','finale':'hub'}
FONT='/usr/share/fonts/truetype/artifacts/playfair-display/PlayfairDisplay_700Bold.ttf'
if not Path(FONT).exists(): FONT='/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'
F=ImageFont.truetype(FONT,64)
S=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',19)
def ease(x): return x*x*(3-2*x)
def render(name):
    chapters=FILMS[name]; duration=len(chapters)*7
    maps={k:ImageEnhance.Color(Image.open(ROOT/(v+'.webp')).convert('RGB')).enhance(1.04) for k,v in MAPS.items()}
    dioramas=[Image.open(DI/name/('frame-%04d.png'%k)).convert('RGB').resize((W,H),Image.Resampling.LANCZOS) for k in range(1,25)]
    awards={k:Image.open(ROOT/('award-'+k+'.webp')).convert('RGBA') for k in ['library','workshop','office','grand']}
    # Spatial vignette and readable lower-left grade; no cards or borders.
    import numpy as np
    xx,yy=np.meshgrid(np.linspace(-1,1,W),np.linspace(-1,1,H))
    alpha=np.clip((xx*xx+yy*yy-.36)*32+np.maximum(yy-.12,0)*91,0,140).astype('uint8')
    mask=Image.new('RGBA',(W,H),(8,15,26));mask.putalpha(Image.fromarray(alpha))
    # Depth-of-field plate, generated once.
    def view(scene,focus,zoom,p,dx=0,dy=0):
        a=maps[scene];ww,hh=1408,1056;sw=ww/zoom;sh=sw*H/W
        x=max(0,min(ww-sw,focus[0]+dx*p-sw/2));y=max(0,min(hh-sh,focus[1]+dy*p-sh/2))
        return a.resize((W,H),Image.Resampling.BILINEAR,box=(x*a.width/ww,y*a.height/hh,(x+sw)*a.width/ww,(y+sh)*a.height/hh))
    def typ(title,center=False):
        layer=Image.new('RGBA',(W,H));d=ImageDraw.Draw(layer)
        x=W//2 if center else 84
        anchor='ma' if center else 'la'
        d.text((x,506),'P A C O   /   C A M P U S  E I',font=S,fill=(246,218,161),anchor=anchor)
        d.line((x-36 if center else x,541,x+36 if center else x+72,541),fill=(236,191,107),width=3)
        d.text((x,553),title,font=F,fill=(255,247,229),anchor=anchor,stroke_width=1,stroke_fill=(15,21,29,130))
        return layer
    audio=ROOT/'audio'/(THEME[name]+'-theme.mp3')
    if not audio.exists():audio=AU/(THEME[name]+'-theme.mp3')
    proc=subprocess.Popen(['ffmpeg','-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-video_size',f'{W}x{H}','-framerate','30','-i','-','-stream_loop','-1','-i',str(audio),'-map','0:v','-map','1:a','-t',str(duration),'-af',f'volume=0.66,afade=t=in:st=0:d=0.65,afade=t=out:st={duration-1.3}:d=1.3','-c:v','libx264','-preset','veryfast','-crf','24','-maxrate','1250k','-bufsize','2300k','-threads','2','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-movflags','+faststart',str(ROOT/'films'/(name+'.mp4'))],stdin=subprocess.PIPE)
    for i,(scene,title,focus,alternate,award) in enumerate(chapters):
        heading=typ(title,award is not None)
        backdrop=view('hub',(704,510),1.17,0).filter(ImageFilter.GaussianBlur(19)) if award else None
        if award:
            backdrop=ImageEnhance.Brightness(backdrop).enhance(.36)
            a=awards[award];a=a.crop(a.getbbox())
        for k in range(210):
            t=k/30
            # Establishing miniature, cut to real level; every chapter has
            # wide/detail/feature shots, never one slow map pan.
            if i==0 and t<2:
                q=t*12;idx=min(23,int(q));im=Image.blend(dioramas[idx],dioramas[min(23,idx+1)],q-int(q))
            elif t<2.35:
                p=ease(t/2.35);im=view(scene,(704,550),1.08+.08*p,p,45,-25)
            elif t<4.65:
                p=ease((t-2.35)/2.3);im=view(scene,focus,1.88+.16*p,p,48,-21)
            elif award:
                p=ease((t-4.65)/2.35);im=backdrop.copy().convert('RGBA')
                # A reward presentation, independent of world coordinates.
                sz=int(340+38*p);ar=a.resize((round(a.width*sz/max(a.size)),round(a.height*sz/max(a.size))),Image.Resampling.LANCZOS)
                glow=Image.new('RGBA',(W,H));d=ImageDraw.Draw(glow);d.ellipse((430,55,850,475),fill=(239,179,70,98));glow=glow.filter(ImageFilter.GaussianBlur(75));im.alpha_composite(glow)
                im.alpha_composite(ar,((W-ar.width)//2,260-ar.height//2-int(6*math.sin(p*math.pi))));im=im.convert('RGB')
            else:
                p=ease((t-4.65)/2.35);im=view(alternate,(704,540),1.28+.07*p,p,-70,18)
            im=im.convert('RGBA');im.alpha_composite(mask)
            # Title is held for legibility across cuts; clean film end.
            if t>.28:
                strength=min(1,(t-.28)/.5,(7-t)/.3)
                if award and t<4.65: layer=None
                else:layer=heading
                if layer is not None:
                    if strength<.99:
                        layer=layer.copy();layer.putalpha(layer.getchannel('A').point(lambda n:int(n*strength)))
                    im.alpha_composite(layer)
            draw=ImageDraw.Draw(im);draw.rectangle((0,0,W,19),fill=(7,11,18));draw.rectangle((0,H-19,W,H),fill=(7,11,18))
            if i==0 and k<10: im=Image.blend(Image.new('RGBA',(W,H),(7,11,18)),im,k/10)
            if i==len(chapters)-1 and k>193: im=Image.blend(Image.new('RGBA',(W,H),(7,11,18)),im,(209-k)/16)
            proc.stdin.write(im.convert('RGB').tobytes())
    proc.stdin.close()
    if proc.wait():raise RuntimeError(name)
    print(name,flush=True)
if __name__=='__main__':
    names=sys.argv[1:] or list(FILMS)
    with concurrent.futures.ProcessPoolExecutor(max_workers=min(5,len(names))) as p:list(p.map(render,names))
