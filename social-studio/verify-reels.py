"""Generate a contact sheet from decoded finished MP4 frames and check frame bounds.
Requires FFmpeg, NumPy and Pillow. Run with a Python that has NumPy/Pillow.
"""
import json, subprocess, sys
from pathlib import Path
from PIL import Image
import numpy as np
out=Path(__file__).resolve().parent/'exports'
files=sorted(out.glob('*-reel-1080x1920.mp4'))
assert len(files)==6
grid=Image.new('RGB',(1620,1920),'white')
summaries=[]
for col,f in enumerate(files):
    name=f.name.removesuffix('-reel-1080x1920.mp4')
    report=json.loads((out/'reports'/f'{name}-report.json').read_text())
    # Four representative moments of every finished encoded video.
    times=[.4,report['turns'][len(report['turns'])//2-1]['frame']/30+.2,1.3,report['seconds']-.4]
    for row,t in enumerate(times):
        result=subprocess.check_output(['ffmpeg','-v','error','-ss',str(t),'-i',str(f),'-frames:v','1','-vf','scale=270:480','-f','rawvideo','-pix_fmt','rgb24','pipe:1'])
        assert len(result)==270*480*3
        grid.paste(Image.frombytes('RGB',(270,480),result),(270*col,480*row))
    # Decode every frame to check temporal completeness, not merely metadata.
    process=subprocess.Popen(['ffmpeg','-v','error','-i',str(f),'-vf','scale=270:480','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],stdout=subprocess.PIPE)
    n=270*480*3
    count=0
    top,bottom=480,0
    edges=0
    for raw in iter(lambda:process.stdout.read(n),b''):
        assert len(raw)==n
        a=np.frombuffer(raw,np.uint8).reshape(480,270,3).astype(np.int16)
        bg=np.median(a[6:30,20:250],axis=(0,1))
        m=np.max(abs(a-bg),axis=-1)>35
        # Nominal clear field between the title line and colophon; no dark
        # publication pixels should hit the very left or right device edges.
        zone=m[125:374,:]
        ys,xs=np.where(zone)
        if len(ys):
            top=min(top,125+int(ys.min()));bottom=max(bottom,125+int(ys.max()))
        if zone[:,:2].sum() or zone[:,-2:].sum():edges+=1
        count+=1
    assert process.wait()==0 and count==report['frames'],name
    summaries.append({'work':name,'frames':count,'seconds':report['seconds'],'turns':len(report['turns']),'artwork_extent_in_clear_field_px_at_270x480':[top,bottom],'edge_contact_frames':edges})
    print(name,'decoded',count,'frames; turns',len(report['turns']),'edge contact',edges,flush=True)
grid.save(out/'preview-contact-sheet.jpg',quality=94)
(out/'verification.json').write_text(json.dumps(summaries,indent=2))
