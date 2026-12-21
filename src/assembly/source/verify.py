"""Final PNG and frame identity, anchor registration and 4-connected background QA."""
from pathlib import Path
from PIL import Image
import numpy as np
import hashlib, json, sys, collections

r = Path(__file__).resolve().parents[1]
s, d = r.parent/'motion', r.parent/'look'
def read(path):
    return json.loads(path.read_text())
def array(p):
    with Image.open(p) as src:
        assert src.mode == 'RGBA'
        return np.array(src)
def digest(data):
    return hashlib.sha256(data).hexdigest()
def component_areas(alpha):
    mark = alpha > 16
    def fill(x,y):
        if mark[y,x]: return 0
        total=0
        mark[y,x]=True
        todo=collections.deque([(x,y)])
        while todo:
            x,y=todo.popleft()
            total+=1
            for xx,yy in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)]:
                if 0<=xx<192 and 0<=yy<208 and not mark[yy,xx]:
                    mark[yy,xx]=True
                    todo.append((xx,yy))
        return total
    fill(0,0)
    outside=mark.copy()
    inside=[]
    for y,x in zip(*np.where(~mark)):
        if mark[y,x]:continue
        inside.append({'top':[int(x),int(y)],'area':fill(x,y)})
    return outside, inside
def review():
    atlas=r/'spritesheet.png'
    v=array(atlas)
    assert v.shape==(2288,1536,4)
    assert not np.any(v[v[...,3]==0,:3])
    cut=lambda y,x:v[y*208:(y+1)*208,x*192:(x+1)*192]
    report={'width':v.shape[1],'height':v.shape[0],'bytes':atlas.stat().st_size,'sha256':digest(atlas.read_bytes()),'actions':{},'look':[]}
    used=set()
    for name,spec in read(s/'motion.json')['states'].items():
        row=spec['row']
        for j,ms in enumerate(spec['ms']):
            im=cut(row,j)
            assert np.array_equal(im,array(s/'frames'/name/f'{j:02}.png')), (name,j)
            assert im[...,3].max()>=254  # approved failed and review keyframes retain alpha=254
            used.add((row,j))
        report['actions'][name]={'row':row,'frames':len(spec['ms']),'identicalToApprovedMotion':True}
    neutral=cut(0,6)
    assert np.array_equal(neutral,array(s/'neutral.png')) and np.array_equal(neutral,cut(0,0))
    report['neutral']={'id':'00-A','sameAsIdle0':True,'rgba_sha256':digest(neutral.tobytes())}
    used.add((0,6))
    flags=read(r/'qa/look-continuity.json')['alphaHoles']
    flagged={e['direction']:{v['row'] for v in e['holes']} for e in flags}
    strip=array(d/'strips/registered-9.png')
    assert np.array_equal(v[9*208:10*208],strip)
    assert np.array_equal(v[10*208:],array(d/'strips/registered-10.png'))
    land=read(d/'directions.json')['directions']
    hashes=set()
    assert len(land)==16 and len({v['sourceSHA256'] for v in land})==16
    assert len({digest(cut(9+i//8,i%8)[164:].tobytes()) for i in range(16)})==16
    def drift(src,ref,x0,y0,w,h):
        # Full frames use independent drawings. Compare the best nearby
        # integer translation and mean error, without requiring identical fabric.
        def visible(tile):
            # Compare on the same mid grey. Ignore RGB hidden by transparent edges.
            opacity=tile[...,3:4].astype(float)/255.
            return np.dstack(((tile[...,:3].astype(float)-128.)*opacity,tile[...,3]))
        target=visible(ref[y0:y0+h,x0:x0+w])
        scores=[]
        for j in range(-3,4):
            for k in range(-3,4):
                block=src[y0+j:y0+j+h,x0+k:x0+k+w]
                scores.append((float(np.abs(target-visible(block)).mean()),[k,j]))
        diff,shift=min(scores)
        assert max(map(abs,shift))<=1 and diff<23,(x0,y0,diff,shift)
        return {'bestOffset':shift,'meanAbsoluteError':round(diff,3)}

    for i,item in enumerate(land):
        name=item['id']
        assert float(name)==22.5*i
        row,col=9+i//8,i%8
        assert (row,col)==(item['row'],item['column'])
        used.add((row,col))
        frame=cut(row,col)
        src=array(d/'frames'/f'{name}.png')
        assert item['rgba']==digest(src.tobytes())
        common=np.maximum(frame[...,3],src[...,3])>16
        assert np.array_equal(frame[common],src[common]),name
        changed=(frame!=src).any(-1)
        a=frame[...,3]
        y,x=np.where(a>16)
        assert y.max()==194
        assert item['sourceSHA256']==digest((d/item['source']).read_bytes())
        base=cut(9,0)
        checks={k:drift(frame,base,*crop) for k,crop in {
            'hands':(114,154,24,11),'knees':(117,167,20,13),'feet':(125,182,22,12),
            'skirtLeft':(44,181,24,13),'skirtRight':(165,181,24,13)}.items()}

        outside,inside=component_areas(a)
        rows=sorted(flagged.get(name,set()))
        n=sum(int((~outside[y]).sum()) for y in rows)
        data=digest(frame.tobytes())
        hashes.add(data)
        report['look'].append({'id':name,'rgba_sha256':data,'changedLowAlphaPixels':int(changed.sum()),
                             'maxChangedAlpha':int(np.maximum(src[...,3],a)[changed].max(initial=0)),
                             'bottomExclusive':int(y.max()+1),'top':int(y.min()),'unchangedAboveAlpha16':True,
                             'positionChecks':checks,'warningRows':rows,'enclosedPixelsOnWarningRows':n,'enclosedRegions':inside})
    assert len(hashes)==16
    assert len(used)==74
    for row in range(11):
        for col in range(8):
            if (row,col) not in used:
                assert not cut(row,col).any()
    report.update({'populatedCells':len(used),'unusedTransparentCells':88-len(used),'distinctLowerDrawings':16,'bottomInclusive':194,
                   'distinctDirections':len(hashes),'ok':True})
    (r/'qa/integrity.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(report['sha256'],report['populatedCells'])
    for k in report['look']:
        print(k['id'],k['enclosedPixelsOnWarningRows'],[(x['top'],x['area']) for x in k['enclosedRegions'] if x['area']>1])
if __name__=='__main__':review()
