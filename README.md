<div align="center">

# Columbina · 哥伦比娅

《原神》哥伦比娅的非官方 ChatGPT 桌宠

<img src="docs/media/look.gif" alt="哥伦比娅戴着眼罩，沿鼠标方向转头环视" width="220">

**[下载离线工作台](https://github.com/Hippo1013/Columbina-desktop-pet/releases/latest/download/Columbina.html)　·　[下载桌宠图集](https://github.com/Hippo1013/Columbina-desktop-pet/releases/latest/download/spritesheet.png)　·　[构建说明](docs/build.md)**

</div>

## 九组动作

她会歪头挥手，等待时轻轻摇头，工作时敲起三角铁。到了检查成果的时候，她才会悄悄掀起眼罩。

| 自然呼吸 | 歪头挥手 | 摘下眼罩 |
| :---: | :---: | :---: |
| ![自然呼吸](docs/media/idle.gif) | ![歪头挥手](docs/media/waving.gif) | ![摘下眼罩](docs/media/review.gif) |
| **向左飘行** | **悬浮跳跃** | **向右飘行** |
| ![向左飘行](docs/media/running-left.gif) | ![悬浮跳跃](docs/media/jumping.gif) | ![向右飘行](docs/media/running-right.gif) |
| **摇头等待** | **轻敲三角铁** | **垂头委屈** |
| ![摇头等待](docs/media/waiting.gif) | ![轻敲三角铁](docs/media/running.gif) | ![垂头委屈](docs/media/failed.gif) |

九组动作共 57 帧。上方动图按原始时长循环播放，透明边缘与颜色以 [PNG 图集](dist/spritesheet.png) 为准。

## 离线体验

下载 **Columbina.html** 后用浏览器打开。图像和脚本都在文件内，可以断网使用。

- **鼠标跟随**　绕角色移动鼠标，或在触摸屏上拖动。轻点可锁定方向，再点解锁。切换「图集 16 向」和「平滑跟随」，可以观察相邻朝向的过渡。
- **动作播放**　在动作面板按数字键 `1` 至 `9` 切换动作，空格暂停或继续，左右方向键逐帧查看。
- **细节查看**　切换到原尺寸，观察敲击时的口型和摘眼罩时的视线。也可以下载 [动作与环视短片](https://github.com/Hippo1013/Columbina-desktop-pet/releases/latest/download/Columbina.mp4)。

## ChatGPT 桌宠导入

在支持自定义桌宠的 ChatGPT 工作模式中，上传下载好的原始 `spritesheet.png`，然后发送下面这段话。

> 请将附件作为已有的 v2 桌宠图集直接导入并启用。名字用 Columbina，描述用「原神角色哥伦比娅」。请保留原图、九组动作和 16 个跟随方向。

请保留 PNG 的透明通道和原始尺寸。若当前客户端没有桌宠功能，仍可使用离线工作台。网页本身不会修改账户设置。

## 工程结构

| 目录 | 内容 |
| --- | --- |
| [dist](dist/) | 可独立使用的离线网页、透明图集和布局清单 |
| [assets](assets/) | 角色原画与分层 PSD 源稿 |
| [src/motion](src/motion/) | 动作图层、关键姿势、逐帧时长和动画逻辑 |
| [src/look](src/look/) | 16 向全身原画、定位点和鼠标跟随逻辑 |
| [src/assembly](src/assembly/) | 图集编码、预览导出与完整性检查 |
| [tests](tests/) | 已验收版本的像素校验值和分层记录 |

从源码重建请参阅[环境配置、动作参数与回归检查](docs/build.md)。只想使用桌宠可以直接下载[发布文件](https://github.com/Hippo1013/Columbina-desktop-pet/releases/latest)。

## 项目说明

这是一个非官方同人项目，与《原神》官方无关联。角色及相关标识归各自权利人所有。项目使用 AI 辅助绘制部分原画，并通过分层动画与逐帧校对完成动作制作。
