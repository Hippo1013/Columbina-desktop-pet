"""复核第一、二阶段帧与预览。使用 Pillow；可选传入 ChatGPT 桌宠技能的 scripts 目录。"""
from pathlib import Path
import os, sys, json, hashlib, subprocess
from PIL import Image,ImageSequence,ImageOps

root=Path(__file__).resolve().parents[1]
os.chdir(root)
cfg=json.loads(Path('motion.json').read_text())['states']
qa=Path('qa')
qa.mkdir(exist_ok=True)
def digest(im): return hashlib.sha256(im.convert('RGBA').tobytes()).hexdigest()
def read(p):
    with Image.open(p) as f:
        assert f.mode=='RGBA',p
        return f.copy()
def check_clip(k,frames,times):
    for ext in ('png','gif'):
        with Image.open(f'preview/{k}.{ext}') as a:
            assert a.n_frames==len(frames) and a.size==(192,208) and a.info['loop']==0,(k,ext)
            assert [round(f.info['duration']) for f in ImageSequence.Iterator(a)]==times
            if ext=='png':
                assert [digest(f) for f in ImageSequence.Iterator(a)]==list(map(digest,frames)),k
clips={};strips={}
audit={'phase':2,'cell_px':[192,208],'states':{},'neutral':'idle/00'}
for k,c in cfg.items():
    seq=sorted(Path('frames',k).glob('*.png'))
    row=clips[k]=[read(p) for p in seq]
    assert len(row)==len(c['ms'])
    strips[k]=strip=read(f'strips/{k}.png')
    assert strip.size==(192*len(row),208)
    assert len(set(map(digest,row)))==len(row)
    margins=[]
    for n,im in enumerate(row):
        assert im.size==(192,208)
        assert digest(im)==digest(strip.crop((192*n,0,192*n+192,208)))
        l,t,r,b=im.getbbox()
        margins.append([l,t,192-r,208-b])
        assert min(margins[-1])>=3,(k,n)
    check_clip(k,row,c['ms'])
    audit['states'][k]={'frames':len(row),'durations_ms':c['ms'],'loop_ms':sum(c['ms']),
                        'min_padding_px_ltrb':[min(s) for s in zip(*margins)]}
seq=['idle','jumping','idle']
check_clip('idle-jump-idle',sum((clips[k] for k in seq),[]),sum((cfg[k]['ms'] for k in seq),[]))
assert digest(read('neutral.png'))==digest(clips['idle'][0])==digest(clips['jumping'][-1])
assert list(map(digest,clips['running-left']))==[digest(ImageOps.mirror(im)) for im in clips['running-right']]
audit.update(frames=sum(map(len,clips.values())),mirror_in_time_order=True,landing_equals_neutral=True,
             gifs_timing_ok=True,animated_png_pixel_and_timing_match=True)
if len(sys.argv)>1:
    skill=Path(sys.argv[1]).resolve()
    sys.dont_write_bytecode=True
    sys.path.insert(0,str(skill))
    import render_animation_previews as pre
    from derive_running_left_from_running_right import mirror_strip_preserving_frame_order
    from validate_pet_quality import inspect_jump
    assert digest(mirror_strip_preserving_frame_order(strips['running-right']))==digest(strips['running-left'])
    # 仅在内存中将待机与跳跃映射至对应行，以便测量垂直起落。没有填充其他状态。
    slots=Image.new('RGBA',(1536,208*5))
    for k in cfg:
        assert cfg[k]['ms']==pre.ROW_DURATIONS[k]
        if k in ('idle','jumping'): slots.paste(strips[k],(0,cfg[k]['row']*208))
    errors=[]
    audit['jump']=inspect_jump(slots,8,1,errors)
    assert not errors,errors
    subprocess.run([sys.executable,'-B',str(skill/'inspect_frames.py'),'--frames-root','frames',
                    '--states',','.join(cfg),'--require-components','--json-out','qa/frames.json'],check=True)
    raw=(qa/'frames.json').read_text()
    result=json.loads(raw)
    assert result['ok'] and not result['warnings']
    result['frames_root']='frames'
    for row in result['rows']:
        for item in row['frames']: item['file']=str(Path(item['file']).relative_to(root))
    (qa/'frames.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
    audit.update(pet_rows_ok=True,frame_timing_matches_spec=True)
(qa/'verification.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(audit,ensure_ascii=False))
