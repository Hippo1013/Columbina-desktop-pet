# Columbina 构建与校验

## 开发环境

使用 Node.js 22.2 或更高版本、npm 和 Python 3.13。生成中文预览图需要中文字体。以下命令在仓库根目录运行，适用于 macOS 和 Linux。

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm ci --prefix src/motion/source
python build.py --output build/release --check
```

首次安装依赖需要网络。重建直接读取本地画稿，无需生成图片或登录账户。输出路径必须为空或尚不存在。修改原画或动作时可用 `python build.py --output build/experiment` 在新目录生成实验版，省略与定稿的比对。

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

1. [分层目录](../src/motion/layers/) 包含待机基础 32 层和另外四组姿势的 46 个图层。四份动作 PSD 供绘图软件编辑，构建读取透明 PNG、图层坐标和动作参数。若有改图，请按原尺寸和偏移导回对应的 PNG，同时同步定稿帧。
2. [动作参数](../src/motion/motion.json) 控制帧序、支点变化和时长。每个新动作的 anchor 从 0 起算，直接对应已确认的姿势。轻敲三角铁使用 states.running.voice 的宽度、高度、嘴角和舌面参数，balanceX 和 balanceY 仅补偿形状变化造成的视觉中心偏差。图集格式及客户端节奏固定，调整幅度时请保留行号和帧数。
   摘眼罩使用 `states.review.keys.glance` 控制视线。六帧均设为原第 5 帧的 `-1`。[动作导出器](../src/motion/source/build.cjs)在第 3 帧的原画上合成眼白与虹膜，保证高清定稿和图集采用同一视线。特写动图从六张高清帧的相同区域裁出，保留每帧时长。
3. [全身原稿](../src/look/source/artwork/full/)由 16 张独立的透明图片组成。[生成记录](../src/look/source/artwork/full.json)列出参考图、原始输出文件名和提示词。重建时直接读这些 PNG，无需联网生图。0° 先由[颈部微调](../src/look/source/neck.cjs)对原稿局部修订一次，构建不读取上次修订后的图片。
4. [定位点](../src/look/source/poses.json)中每个方向的 pin、hands、knees、toes、hemL、hemR 等坐标均相对于对应原画。[画幅适配](../src/look/source/fit.cjs)以胸针对齐整幅图，在同一张画上校准姿势与边缘。[分层导出](../src/look/source/psd.cjs)将 16 张适配稿写入一份 PSD。PSD 可用来对照和绘制，构建的输入仍然是全身原稿与定位参数。替换原稿时需核对画幅和定位点，同步更新文件校验值。若调整颈部修订量，还需复核并更新 [verify.cjs](../src/look/source/verify.cjs) 中对应的像素范围与计数。
5. [身体偏移表](../src/look/source/body-offsets.json)对应除 0° 外的 15 张全身原稿。origin 和 step 使用 7 倍画布的像素单位。每行由若干水平、垂直偏移对组成，除以 unitsPerPixel 得到高清像素偏移。正值表示采样位置向右或向下。profile 和 chin 使用 192 × 208 图集坐标，控制身体修订的上边界。[局部适配](../src/look/source/body.cjs)用三次样条平滑过渡，在画幅适配时合并采样。更换原画后应重新核对相应的定位点、偏移和下巴边界。
6. [胸饰组件](../src/look/source/ornament.cjs)从 0° 高清稿取样，限定在胸花至月牙的内部和柔化边缘，保留原有透明度。组件在导出前合入各方向图层。[身体检查](../src/look/source/body-review.cjs)用相同的原画、颈部修订和初步定位重现对照组，输出 qa/body.json 和 preview/身体细节对比.gif。换帧统计同时覆盖原尺寸和 7 倍稿。

[远侧发束](../src/motion/source/braid.js) 使用原有侧发、发穗和菱扣图层。动作生成后再叠加第二条辫子。[立绘导出器](../src/assembly/source/artwork.cjs) 使用 assets 中的原画和 PSD 复现半透明边缘。

## 回归检查

`--check` 以 [定稿记录](../tests/reference.json) 为基准，按解码后的像素校验 57 张动作帧、5 张关键姿势、16 张朝向帧、16 张高清方向稿和正面颈部修订稿。同时比对分层信息、身体取样结果、布局和完整图集。通过时 `differentPixels` 为 0。图集和网页的字节一致性单独记录为 `identicalBytes` 和 `identicalHTML`，编码库版本可能影响这两项。

可选参数如下。

- `--movie` 生成并解码检查动作短片，需要支持 `-fps_mode` 的 ffmpeg 和 ffprobe，也可设置 `FFMPEG` 与 `FFPROBE` 指定路径。
- `--scripts PATH` 在已安装 work-pets 技能时指定其 create-pet/scripts 目录，追加独立装配、方向连续性和透明通道检查。普通构建无需该技能。
