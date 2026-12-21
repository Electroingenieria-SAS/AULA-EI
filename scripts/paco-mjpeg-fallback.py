"""AVI MJPEG fallback: retain the captured JPEG frames at 2.5x, without external codecs."""
import struct, sys, pathlib, bisect
u=lambda *xs: struct.pack('<'+'I'*len(xs),*xs)
def chunk(k,data): return k+u(len(data))+data+(b'\0' if len(data)%2 else b'')
def list_chunk(k,data): return chunk(b'LIST',k+data)
lines=pathlib.Path(sys.argv[1]).read_text().splitlines()
frames=[]; times=[]; t=0
for i in range(0,len(lines)-1,2):
    frames.append(pathlib.Path(lines[i][6:-1]))
    times.append(t)
    t+=float(lines[i+1].split()[1])*.4
fps=24; w=1280; h=720
seq=[frames[max(0,bisect.bisect_right(times,i/fps)-1)] for i in range(max(1,round(t*fps)))]
n=len(seq); maxframe=max(p.stat().st_size for p in frames)
avih=chunk(b'avih',u(round(1e6/fps),maxframe*fps,0,16,n,0,1,maxframe,w,h,0,0,0,0))
strh=chunk(b'strh',b'vidsMJPG'+u(0,0,0,1,fps,0,n,maxframe,0xffffffff,0)+struct.pack('<hhhh',0,0,w,h))
strf=chunk(b'strf',struct.pack('<IiiHH4sIiiII',40,w,h,1,24,b'MJPG',w*h*3,0,0,0,0))
hdrl=list_chunk(b'hdrl',avih+list_chunk(b'strl',strh+strf))
with open(sys.argv[2],'wb') as f:
    f.write(b'RIFF'+u(0)+b'AVI '+hdrl)
    movi_pos=f.tell();f.write(b'LIST'+u(0)+b'movi');idx=[]
    for p in seq:
        data=p.read_bytes();offset=f.tell()-(movi_pos+8)
        f.write(chunk(b'00dc',data));idx.append(b'00dc'+u(16,offset,len(data)))
    movi_end=f.tell();f.write(chunk(b'idx1',b''.join(idx)));end=f.tell()
    f.seek(movi_pos+4);f.write(u(movi_end-movi_pos-8));f.seek(4);f.write(u(end-8))
print(f'AVI motion capture: {n} frames, {n/fps:.1f} seconds')
