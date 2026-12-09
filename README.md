# WuWa Voice Manager · 鸣潮语音管理器

一个面向《鸣潮》玩家的本地角色语音管理工具：浏览角色语音、查看波形与台词、框选片段并导出。

> ## ⚠️ 重要声明
>
> 本项目是**非官方粉丝作品**，与库洛游戏（Kuro Games）**没有任何关联**，也未获得其授权或认可。
>
> - 《鸣潮》（Wuthering Waves）游戏本体、角色形象、角色语音、台词文本及相关素材的著作权归**库洛游戏**及相应权利方（包括配音演员的表演者权）所有。
> - 本项目**仅供个人学习、技术交流与本地试听**，**禁止任何形式的商业使用**（包括但不限于售卖、付费下载、广告变现、打包进商业产品）。
> - 语音素材由本项目整理自公开渠道，仅限个人下载与本地使用，请勿二次销售、二次打包分发或用于商业产品。若权利人认为内容不妥，请联系删除，我们会立即处理。
> - 使用本项目即表示你已知悉并同意上述声明。

**English:** This is an unofficial fan-made tool, not affiliated with or endorsed by Kuro Games. All game assets, character voices, dialogue texts and character artwork are © Kuro Games and their respective rights holders. This project is for personal, non-commercial use only. Do not redistribute, sell or bundle the assets into commercial products. Contact us for takedown requests.

---

## 功能特性

- **三栏一体化界面**：角色 → 语音文件 → 波形与台词，圆润扁平风格，浅色/深色主题一键切换
- **角色与语音浏览**：59 位角色，日常语音 / 战斗语音分节展示，显示头像、条数、时长
- **波形播放器**：波形可视化、点击/拖拽跳转、倍速、音量、单句循环、列表循环、自动连播、空格键控制
- **台词同步展示**：官方中文台词标题与正文，一键复制
- **框选导出**：在波形上拖动框选任意片段，导出为 **WAV（无损）** 或 **MP3（128/192/320k）**，保存位置自选
- **打开文件位置**：音频列表每行可直接在资源管理器中定位对应 `.ogg`
- **搜索过滤**：按角色名、台词标题或正文实时搜索

## 下载与使用

在 [Releases](../../releases) 页面下载两个文件：

1. `WuWa-Voice-Manager-win32-x64.zip` —— 程序本体（免安装，Windows 10/11 x64）
2. `voices.zip` —— 中文语音素材（约 143MB）

使用步骤：

1. 解压程序压缩包，得到 `WuWa Voice Manager-win32-x64` 文件夹
2. 将 `voices.zip` 解压到该文件夹内（解压后 `voices` 与 exe 同级）
3. 双击 `WuWa Voice Manager.exe` 启动

**从源码运行**：本仓库已包含 `voices/` 语音目录，克隆或下载源码后运行：

```powershell
npm install
npm start
```

目录结构：

```
WuWa Voice Manager-win32-x64/
├─ WuWa Voice Manager.exe
├─ resources/
└─ voices/
   ├─ manifest.json
   ├─ 绯雪/
   │  ├─ 头像.png
   │  ├─ meta.json
   │  ├─ 日常语音/
   │  │  ├─ 001 心声·一.ogg
   │  │  └─ ...
   │  └─ 战斗语音/
   │     ├─ 001 普攻·一.ogg
   │     └─ ...
   └─ ...
```

`voices` 必须与 exe 位于同一层目录。如果放在了别处，启动后点击右上角「语音目录」按钮选择即可，选择会被记住。

整个文件夹请一起使用，不要只单独复制 exe。

## 快捷键

| 按键 | 功能 |
|---|---|
| `Space` | 播放 / 暂停（有选区时播放选区） |
| 波形上单击 | 跳转播放位置；有选区时仅可在选区内点击跳转，选区外单击不生效 |
| 波形上拖动 | 框选语音片段，播放时在选区内循环 |
| 波形上双击 | 取消选区 |

## 本地开发与构建

环境要求：Windows、Node.js 18+。

```powershell
npm install
npm start      # 开发模式运行
npm run pack   # 打包到 dist/WuWa Voice Manager-win32-x64
```

打包产物不包含语音素材，请将 `voices` 文件夹放到 exe 同级目录后再运行。

维护者生成发布包（程序与语音分开）：

```powershell
npm run pack
New-Item -ItemType Directory -Force release | Out-Null
Copy-Item README.md,NOTICE.md,LICENSE,THIRD_PARTY_NOTICES.md "dist/WuWa Voice Manager-win32-x64/" -Force
Copy-Item licenses "dist/WuWa Voice Manager-win32-x64/licenses" -Recurse -Force
tar -a -c -f release/WuWa-Voice-Manager-win32-x64.zip -C dist "WuWa Voice Manager-win32-x64"
tar -a -c -f release/voices.zip -C . voices
```

> 用 `tar` 而不是 `Compress-Archive`，是为了生成路径分隔符标准的 zip，跨平台解压更兼容。

## 语音素材说明

- 仓库内已包含 `voices/` 目录（59 位角色、4000+ 个中文语音文件，约 143MB）
- 每个角色一个文件夹，内含 `头像.png`、`meta.json`，以及 `日常语音`、`战斗语音` 两个子文件夹
- 音频为 Ogg Vorbis（`.ogg`），文件名为 `序号 + 中文标题`，按站点原始顺序排列
- `meta.json` 保存台词标题、中文正文、时长与事件名，供界面展示

## 致谢 / Credits

- 语音与文案整理来源：[wuwa.anteisuba.com](https://wuwa.anteisuba.com/)（Resonance Studio）。
  感谢站长的整理与分享。本项目不声称拥有这些数据，使用时请遵守源站条款并控制请求频率。
- 《鸣潮》及角色、语音、文本、角色形象版权归**库洛游戏（Kuro Games）**所有。
- 应用图标为《鸣潮》角色头像，版权归库洛游戏，仅用于非商业粉丝项目识别。
- MP3 编码：[lamejs](https://github.com/zhuker/lamejs)（LGPL-3.0）
- 桌面框架：[Electron](https://www.electronjs.org/)（MIT）

第三方组件的完整许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 许可证

本仓库**源代码**采用 [MIT License](LICENSE)。

**该许可证不适用于任何游戏素材**（角色语音、台词文本、角色形象、游戏名称与商标等）。这些素材的版权归库洛游戏及相应权利方所有，本项目不代表、也不转让这些权利。

## 下架与联系

如果你是权利人，认为本项目的内容侵犯了你的权益，请通过以下方式联系，我们会在核实后立即删除相关内容：

- 邮箱：`1619947679@qq.com`
- 或在本仓库提交 Issue

请勿将本项目用于任何商业用途。
