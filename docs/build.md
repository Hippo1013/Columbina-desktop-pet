# Columbina 构建与校验

## 开发环境

使用 Node.js 22.2 及以上、npm 和 Python 3.13。生成中文预览图需要中文字体。以下命令在仓库根目录运行，适用于 macOS 和 Linux。

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm ci --prefix src/motion/source
python build.py --output build/release --check
```

首次安装依赖需要网络。重建直接读取本地画稿，无需生成图片或登录账户。输出路径必须为空或尚不存在。修改原画或动作时可用 `python build.py --output build/experiment` 在新目录预览效果，跳过与成品的比对。

## 构建产物

[构建入口](../build.py) 把三个模块复制到输出目录后依次生成动作、朝向、图集和网页。构建不会改写仓库中的 `dist/`。

| 相对输出路径 | 内容 |
| --- | --- |
| `assembly/Columbina.html` | 完整离线工作台 |
| `assembly/spritesheet.png`、`assembly/manifest.json` | 导入图集与方向索引 |
| `assembly/preview/states/` | 单动作 GIF 和透明动画 PNG |
| `assembly/qa/build.json` | 本次重建与基准比对结果 |
| `motion/frames/`、`motion/keyframes/` | 动作小图与五张高清关键姿势 |
| `look/export/`、`look/master/` | 朝向小图与高清画稿 |
| `motion/editable/`、`look/editable/` | 重建的分层文件 |

## 图集布局

图集宽 1536、高 2288 像素，分为 8 列、11 行，每格 192 × 208 像素。行列编号从 0 开始。前九行按下表排列，另在第 0 行第 6 列放置回中待机帧。

| 行 | 状态 | 动作 | 帧数 | 周期（毫秒） |
| ---: | --- | --- | ---: | ---: |
| 0 | `idle` | 自然呼吸 | 6 | 1100 |
| 1 | `running-right` | 向右飘行 | 8 | 1060 |
| 2 | `running-left` | 向左飘行 | 8 | 1060 |
| 3 | `waving` | 歪头挥手 | 4 | 700 |
| 4 | `jumping` | 悬浮跳跃 | 5 | 840 |
| 5 | `failed` | 垂头委屈 | 8 | 1220 |
| 6 | `waiting` | 摇头等待 | 6 | 1010 |
| 7 | `running` | 轻敲三角铁 | 6 | 820 |
| 8 | `review` | 双眼偷看 | 6 | 1030 |

最后两行从正上方开始，每格顺时针增加 22.5°。第 9 行从 0° 到 157.5°，第 10 行从 180° 到 337.5°。详细坐标见[布局清单](../dist/manifest.json)。全部 88 格中有 74 格包含图像，其余 14 格保持透明。

## 美术与动作参数

- [动作图层](../src/motion/layers/) 与 [动作参数](../src/motion/motion.json) 控制姿势、支点和时长。编辑图层后，按原尺寸和偏移导出透明 PNG，保留行号和帧数。每组动作的 `anchor` 从 0 起算。
- [动作导出器](../src/motion/source/build.cjs) 根据 `states.running.voice` 控制三角铁动作的口型，根据 `states.review.keys.glance` 控制摘眼罩时的视线。
- [全身原画](../src/look/source/artwork/full/) 包含 16 张独立的透明图片。[定位点](../src/look/source/poses.json) 使用对应原画的像素坐标。[画幅适配](../src/look/source/fit.cjs) 以胸针对齐各个方向。
- [身体偏移表](../src/look/source/body-offsets.json) 控制其余 15 个朝向与正上方原画的对齐。更换原画后应重新核对定位点、偏移和下巴边界。
- [立绘导出器](../src/assembly/source/artwork.cjs) 使用 assets 中的原画和 PSD 复现半透明边缘。

## 回归检查

`--check` 以 [基准记录](../tests/reference.json) 为基准，按解码后的像素校验 57 张动作帧、5 张关键姿势、16 张朝向帧、16 张高清方向稿和正面抬头图。同时比对分层信息、身体取样结果、布局和完整图集。通过时 `differentPixels` 为 0。图集和网页的字节一致性单独记录为 `identicalBytes` 和 `identicalHTML`，编码环境可能影响这两项。

可选参数如下。

- `--movie` 生成并解码检查动作短片，需要支持 `-fps_mode` 的 ffmpeg 和 ffprobe，也可设置 `FFMPEG` 与 `FFPROBE` 指定路径。
- `--scripts PATH` 在已安装 work-pets 技能时指定其 create-pet/scripts 目录，追加独立装配、方向连续性和透明通道检查。普通构建无需该技能。
