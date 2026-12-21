#!/usr/bin/env python3
"""哥伦比娅 A2.3 的本地构建入口。只读源工程，所有产物写入新的目录。"""
from pathlib import Path
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
FOLDERS = ['motion', 'look', 'assembly']
W, H = 192, 208


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def dump(path, obj):
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def pixels(path):
    with Image.open(path) as im:
        if im.mode != 'RGBA':
            raise ValueError(f'{path} 缺少透明通道')
        return np.array(im)


def save(path, data):
    Image.fromarray(data).save(path)


def local_atlas(s, d, r, *, check_base, encode):
    """为本套同尺寸、同锚点画稿独立装配。标准动作保留全部像素，方向行保留透明度大于 16 的像素。"""
    v = np.zeros((H * 11, W * 8, 4), dtype=np.uint8)
    states = read(s / 'motion.json')['states']
    used = set()
    for name, spec in states.items():
        row = spec['row']
        for col in range(len(spec['ms'])):
            if not (0 <= row < 9 and 0 <= col < 8) or (row, col) in used:
                raise ValueError(f'{name} 帧位不合法')
            f = pixels(s / 'frames' / name / f'{col:02}.png')
            assert f.shape == (H, W, 4) and f[..., 3].any()
            v[row*H:(row+1)*H, col*W:(col+1)*W] = f
            used.add((row, col))
    assert len(used) == 57 and (0, 6) not in used
    assert not np.any(v[v[..., 3] == 0, :3])
    if check_base:
        assert np.array_equal(v[:9*H], pixels(s / 'atlas-9.png'))
    else:
        save(s / 'atlas-9.png', v[:9*H])
    assert np.array_equal(v[:H, :W], pixels(s / 'neutral.png'))
    v[:H, 6*W:7*W] = v[:H, :W]
    lines, angles = [], []
    for i, rec in enumerate(read(d / 'directions.json')['directions']):
        name = rec['id']
        row, col = 9+i//8, i % 8
        assert (row, col) == (rec['row'], rec['column']) and float(name) == i*22.5
        cell = pixels(d / 'frames' / (name + '.png'))
        assert digest(cell.tobytes()) == rec['rgba'] and cell.shape == (H, W, 4)
        cell[cell[..., 3] <= 16] = 0
        assert cell[..., 3].any() and np.all(cell[[0, -1]] == 0) and np.all(cell[:, [0, -1]] == 0)
        v[row*H:(row+1)*H, col*W:(col+1)*W] = cell
        lines.append({'id': name, 'rgba_sha256': digest(cell.tobytes())})
        angles.append({'degrees': float(name), 'rowIndex': row, 'columnIndex': col})
    assert len(lines) == len(set(x['rgba_sha256'] for x in lines)) == 16
    atlas = r / 'spritesheet.png'
    save(d / 'strips/registered-9.png', v[9*H:10*H])
    save(d / 'strips/registered-10.png', v[10*H:])
    save(atlas, v)
    encode(atlas)
    assert np.array_equal(pixels(atlas), v)
    dump(r / 'manifest.json', {
        'spritesheetPath': atlas.name,
        'spritesheetLayout': {'columns': 8, 'rows': 11, 'cellWidth': W, 'cellHeight': H,
            'lookDirectionCount': 16, 'neutralLookFrame': {'rowIndex': 0, 'columnIndex': 6}},
        'lookDirections': angles})
    check = {'scope': 'local fixed-grid rebuild only', 'sha256': digest(atlas.read_bytes()),
             'ok': True, 'populatedCells': 74, 'unusedTransparentCells': 14}
    dump(r / 'qa/integrity.json', dict(check, look=lines))
    dump(r / 'qa/validation.json', check)


def rebuild(output, scripts, check, movie):
    if not __debug__:
        raise SystemExit('请使用默认的 Python 模式，保留检查断言')
    if not shutil.which('node'):
        raise SystemExit('请安装 Node.js 22.2 或更新版本')
    if scripts and not (scripts / 'assemble_extended_atlas.py').is_file():
        raise SystemExit('--scripts 应指向桌宠技能的 scripts 目录')
    if movie and not all(shutil.which(os.environ.get(k.upper(), k)) for k in ('ffmpeg', 'ffprobe')):
        raise SystemExit('--movie 需要 ffmpeg 和 ffprobe')
    inputs = [ROOT / "src" / f for f in FOLDERS]
    if any(output == p or p in output.parents for p in inputs):
        raise SystemExit('新目录应位于三个源工程之外')
    if output.exists() and (not output.is_dir() or any(output.iterdir())):
        raise SystemExit('输出目录已存在且非空。请选择新的目录')
    output.mkdir(parents=True, exist_ok=True)
    s, d, r = [output / f for f in FOLDERS]
    ignore = shutil.ignore_patterns('node_modules', '.DS_Store', '__pycache__', '*.pyc')
    for origin, dst in zip(inputs, (s, d, r)):
        shutil.copytree(origin / 'source', dst / 'source', ignore=ignore)
        (dst / 'qa').mkdir()
        (dst / 'preview').mkdir()
    for name in ('layers', 'refs'):
        shutil.copytree(inputs[0] / name, s / name, ignore=ignore)
    shutil.copyfile(inputs[0] / 'motion.json', s / 'motion.json')
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1',
               NODE_PATH=os.pathsep.join(filter(None, [
                   str(inputs[0] / 'source/node_modules'), os.environ.get('NODE_PATH')])))
    env.pop('STAGE_RENDERS', None)
    env.pop('PYTHONOPTIMIZE', None)

    def run(*args):
        print('  ', Path(str(args[0])).name, ' '.join(Path(str(k)).name for k in args[1:4]), flush=True)
        p = subprocess.run(args, cwd=output, env=env, stdout=subprocess.PIPE, text=True)
        if p.returncode:
            print(p.stdout[-4000:], file=sys.stderr)
            p.check_returncode()

    def py(path, *args):
        run(sys.executable, '-B', path, *args)

    def encode(atlas):
        # 两种装配方式均复用动作导出器的 PNG 编码，保留正式图集的全部 RGBA 字节。
        run('node', r / 'source/encode.cjs', atlas)

    print('1/4  九组动作与四份分层稿', flush=True)
    run('node', s / 'source/build.cjs')
    run('node', s / 'source/psd.cjs')
    artwork = ROOT / 'assets/character.png'
    if artwork.is_file():
        psd = ROOT / 'assets/character.psd'
        run('node', r / 'source/artwork.cjs', artwork, *([psd] if psd.is_file() else []))
    run('node', s / 'source/verify-motion.cjs')
    py(s / 'source/check.py', *([scripts] if scripts else []))
    if scripts:
        py(scripts / 'compose_atlas.py', '--frames-root', s/'frames', '--output', s/'atlas-9.png')

    print('2/4  四个基本朝向与两行方向帧', flush=True)
    run('node', d / 'source/build.cjs', 'cardinal')
    run('node', d / 'source/build.cjs', 'row-9')
    run('node', d / 'source/build.cjs', 'row-10')
    run('node', d / 'source/verify.cjs')
    run('node', d / 'source/consistency.cjs')
    run('node', d / 'source/body-review.cjs')
    run('node', d / 'source/psd.cjs')

    print('3/4  逐格装配与透明通道校验', flush=True)
    atlas = r/'spritesheet.png'
    local_atlas(s, d, r, check_base=bool(scripts), encode=encode)
    if scripts:
        # The independent assembler registers by silhouette. Long hair moves that centre
        # across views. Compare after undoing only integer translation.
        with tempfile.TemporaryDirectory(prefix='columbina-registration-') as temp:
            work = Path(temp)
            assemble = [scripts/'assemble_extended_atlas.py', '--base-atlas', s/'atlas-9.png']
            py(*assemble, '--look-row-9', d/'strips/row-9.png',
               '--registered-row-output', work/'row.png',
               '--registration-manifest-output', work/'registration.json')
            py(*assemble, '--registered-row-9', work/'row.png',
               '--row-9-registration', work/'registration.json', '--look-row-10', d/'strips/row-10.png',
               '--output', work/'auto.png', '--manifest-output', work/'manifest.json')
            assert read(work/'registration.json')['scale'] == 1
            assert read(work/'manifest.json')['lookDirections'] == read(r/'manifest.json')['lookDirections']
            a, b = pixels(work/'auto.png'), pixels(atlas)
            assert np.array_equal(a[:9*H], b[:9*H])
            offsets = []
            for i in range(16):
                top, left = (9+i//8)*H, (i%8)*W
                u, v = [im[top:top+H, left:left+W] for im in (a, b)]
                dy, dx = (np.argwhere(u[..., 3]>16).min(0) - np.argwhere(v[..., 3]>16).min(0)).tolist()
                assert np.array_equal(u, np.roll(v, (dy, dx), (0, 1))), i
                offsets.append([dx, dy])
            dump(d/'qa/registration-check.json', {'ok': True, 'autoMinusFixedXY': offsets})
        py(scripts/'validate_atlas.py', atlas, '--require-v2', '--json-out', r/'qa/validation.json')
        py(scripts/'measure_direction_continuity.py', atlas, '--json-out', r/'qa/look-continuity.json')
        py(scripts/'make_contact_sheet.py', atlas, '--output', r/'preview/contact.png', '--scale', '1')
        py(scripts/'make_direction_qa_sheet.py', atlas, '--output', r/'preview/look-qa.png')
        py(r/'source/verify.py')

    print('4/4  三个离线网页和动作预览', flush=True)
    run('node', d/'source/web.cjs')
    run('node', d/'source/web.cjs', '--full')
    if scripts:
        # The extractor centres each cutout. Test its visible pixels without
        # overwriting the four fixed-position atlas cells exported by web.cjs.
        with tempfile.TemporaryDirectory(prefix='columbina-cardinals-') as temp:
            work = Path(temp)
            py(scripts/'extract_cardinal_anchors.py', '--strip', d/'preview/cardinal.png',
               '--output-dir', work, '--json-out', work/'report.json')
            report = read(work/'report.json')
            report['strip'] = 'preview/cardinal.png'
            for anchor in report['anchors']:
                filename = anchor['direction'] + '.png'
                fixed = d/'cardinal'/filename
                with Image.open(work/filename) as a, Image.open(fixed) as b:
                    assert a.crop(a.getbbox()).tobytes() == b.crop(b.getbbox()).tobytes()
                assert np.array_equal(pixels(fixed), pixels(d/'export'/filename))
                anchor['output'] = 'cardinal/' + filename
            dump(d/'qa/cardinals.json', report)
    if movie:
        with tempfile.TemporaryDirectory(prefix='columbina-motion-') as work:
            run('node', r/'source/preview.cjs', work)
        py(r/'source/check-previews.py')
    else:
        run('node', r/'source/preview.cjs')
    run('node', r/'source/switches.cjs')
    report = {'mode': 'scripts+local' if scripts else 'local', 'movie': movie,
              'sha256': digest(atlas.read_bytes()), 'actionFrames': 57, 'lookFrames': 16}
    if check:
        original = ROOT/'dist'/atlas.name
        reference = read(ROOT/'tests/reference.json')

        def matches_reference(path):
            return digest(pixels(path).tobytes()) == reference[path.relative_to(output).as_posix()]

        report['differentPixels'] = int(np.any(pixels(atlas) != pixels(original), axis=-1).sum())
        report['identicalBytes'] = atlas.read_bytes() == original.read_bytes()
        for key, parent, name, n in [('actionFramesMatched', s, 'frames', 57),
                                     ('keyframesMatched', s, 'keyframes', 5),
                                     ('directionsMatched', d, 'export', 16),
                                     ('mastersMatched', d, 'master', 16)]:
            matches = sum(matches_reference(f)
                          for f in (parent/name).rglob('*.png'))
            report[key] = int(matches)
            assert matches == n, (key, matches, n)
        report['identicalHTML'] = (r/'Columbina.html').read_bytes() == (ROOT/'dist/Columbina.html').read_bytes()
        assert read(r/'manifest.json') == read(ROOT/'dist/manifest.json')
        report['neckEditMatched'] = matches_reference(d/'adjusted/000.png')
        report['psdLayersMatched'] = read(d/'qa/psd.json')['layers'] == reference['psd']
        report['bodyReportMatched'] = read(d/'qa/body.json') == reference['body']
        assert report['bodyReportMatched']
        assert report['differentPixels'] == 0
        assert report['neckEditMatched'] and report['psdLayersMatched']
    dump(r/'qa/build.json', report)
    print(atlas, json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True, help='新建目录或空目录')
    parser.add_argument('--scripts', type=Path, help='可选的 create-pet/scripts 目录，启用额外装配和复核')
    parser.add_argument('--check', action='store_true', help='将重建结果与原交付稿比对')
    parser.add_argument('--movie', action='store_true', help='另行生成视频并解码复核，需要 ffmpeg 和 ffprobe')
    args = parser.parse_args()
    rebuild(args.output.expanduser().resolve(), args.scripts.expanduser().resolve() if args.scripts else None,
            args.check, args.movie)
