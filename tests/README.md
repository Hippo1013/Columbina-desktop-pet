# 回归检查

[reference.json](reference.json) 保存动作帧与方向原画的像素校验值、PSD 图层记录和身体取样结果。像素校验使用解码后的 RGBA 数据计算 SHA-256，PNG 压缩方式不会影响结果。

按[构建说明](../docs/build.md)安装依赖后，在仓库根目录运行以下命令。输出目录须为空或尚不存在。

```sh
python build.py --output build/check --check
```

检查结果写入 `build/check/assembly/qa/build.json`。其中 `differentPixels` 表示重建图集与 [成品图集](../dist/spritesheet.png) 之间存在差异的像素数，预期为 0。
