"""Decode the published animation and movie files before installation."""
from pathlib import Path
import hashlib, json, os, subprocess
import numpy as np
from PIL import Image

r=Path(__file__).resolve().parents[1];s=r.parent/'motion'
T=json.loads((r/'qa/timeline.json').read_text())
V=r/'preview'
data=json.loads((s/'motion.json').read_text())['states']
atlas=np.asarray(Image.open(r/'spritesheet.png'))
assert hashlib.sha256((r/'spritesheet.png').read_bytes()).hexdigest()==T['sha256']
def cell(y,x):return atlas[208*y:208*(y+1),192*x:192*(x+1)]
report={'sha256':T['sha256'],'clips':{}}
def check(key,frames,ms):
    path=V/key
    with Image.open(path.with_suffix('.png')) as a, Image.open(path.with_suffix('.gif')) as b:
        assert a.n_frames==b.n_frames==len(ms)
        assert a.size==b.size==(192,208)
        assert a.info['loop']==b.info['loop']==0
        for i,t in enumerate(ms):
            a.seek(i);b.seek(i)
            assert np.array_equal(np.asarray(a.convert('RGBA')),frames[i]),(key,i)
            assert np.array_equal(np.asarray(b.convert('RGBA'))[...,3]>0,frames[i][...,3]>=128),(key,i)
            assert round(a.info['duration'])==b.info['duration']==t
        report['clips'][key]={'frames':len(ms),'durationMs':sum(ms),'apngPixelsMatch':True,'gifSilhouetteMatch':True}
for name,state in data.items():
    check('states/'+name,[cell(state['row'],j) for j in range(len(state['ms']))],state['ms'])
check('环视',[cell(9+i//8,i%8) for i in range(16)],[190]*16)
check('待机起跳',[cell(y,x) for y in [0,4,0] for x in range(5 if y else 6)],data['idle']['ms']+data['jumping']['ms']+data['idle']['ms'])
cli=os.environ.get('FFMPEG','ffmpeg')
probe=os.environ.get('FFPROBE','ffprobe')
mp4=V/'动作与环视.mp4'
info=json.loads(subprocess.check_output([probe,'-v','error','-select_streams','v:0','-show_entries','stream=codec_name,pix_fmt,width,height,nb_frames,duration,r_frame_rate','-print_format','json',str(mp4)]))['streams'][0]
assert info['codec_name']=='h264'
assert int(info['nb_frames'])==round(T['seconds']*100)
assert abs(T['seconds']-float(info['duration']))<.001
# Compare the decoded midpoint of every held movie pose to the corresponding GIF frame.
mids=[];tim=0
for record in T['frames']:
    mids.append(tim+record['ms']//20);tim+=record['ms']//10
assert tim==int(info['nb_frames'])
vf='select='+ '+'.join('eq(n\\,'+str(v)+')' for v in mids)+',scale=432:272:flags=area'
proc=subprocess.run([cli,'-nostdin','-loglevel','error','-i',str(mp4),'-vf',vf,'-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE,check=True)
poses=np.frombuffer(proc.stdout,dtype=np.uint8).reshape(-1,272,432,3)
deltas=[]
with Image.open(V/'动作与环视.gif') as im:
    assert im.n_frames==len(T['frames'])==len(poses) and im.size==(864,544)
    assert im.info['loop']==0
    for i,record in enumerate(T['frames']):
        im.seek(i);assert im.info['duration']==record['ms']
        ref=np.asarray(im.convert('RGB').resize((432,272),Image.Resampling.BOX)).astype(float)
        deltas.append(float(np.abs(ref-poses[i]).mean()))
    assert max(deltas)<7
report['movie']={**info,'gifFrames':len(poses),'comparedPoses':len(deltas),'maxMeanAbsoluteRGBDifference':max(deltas),'durationMs':tim*10}
report.update({'ok':True})
(r/'qa/previews.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
print(len(report['clips']),report['movie'])
