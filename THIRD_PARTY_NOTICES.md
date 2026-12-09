# Third-Party Notices · 第三方组件声明

本项目包含或依赖以下第三方开源组件。各组件版权归其作者所有，并遵循其各自的许可证。

## Electron

- 项目：<https://www.electronjs.org/>
- 许可证：MIT
- 许可证全文：`licenses/electron-LICENSE.txt`

Electron 的发布包内还包含 Chromium 及其他组件的许可证文件，随程序一同分发（`LICENSE`、`LICENSES.chromium.html`）。

## lamejs（MP3 编码器）

- 项目：<https://github.com/zhuker/lamejs>
- 许可证：LGPL-3.0
- 许可证说明：`licenses/lamejs-LICENSE.txt`
- LGPL 全文：<https://www.gnu.org/licenses/lgpl-3.0.txt>

本项目以**未修改**的方式内置 `lamejs` 的压缩版本（`app/vendor/lamejs.js`）用于 MP3 编码。根据 LGPL 的要求：

1. 本项目明确声明使用了 LAME/lamejs，并提供其项目地址与许可证；
2. 内置文件未做修改，使用者可自行替换该文件；
3. 如对 lamejs 进行修改，应按 LGPL 要求公开修改后的源码。

## resedit

- 项目：<https://github.com/jet2jet/resedit-js>
- 许可证：MIT
- 用途：仅在构建阶段写入 Windows 可执行文件的图标与版本信息，不随运行时代码分发。

## 游戏素材

角色语音、台词文本、角色形象等游戏素材**不属于**第三方开源组件，其版权归库洛游戏（Kuro Games）及相应权利方所有，详见 [NOTICE.md](NOTICE.md)。
