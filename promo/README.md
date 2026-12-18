# 战斗序列：战线 · 正式版 1.0 宣传片

成片：`promo/战斗序列-战线-宣传片1.0.mp4`
封面：`promo/战斗序列-战线-宣传片1.0-封面.jpg`
规格：1920×1080 / 30fps / H.264 + AAC / 5 分 38 秒

## 章节

| 时间 | 章节 | 内容 |
| --- | --- | --- |
| 00:00 | 序章 | 标题、十阵营背景轮播、设计者署名、内容规模（10 / 60 / 84 / 32 / 30 / 30 / 14） |
| 00:18 | 阵营体系 | 轴心国 5 国 + 同盟国 5 国总览；黑鹰、樱花、灰狼、黑鹫、雪狐、苍龙、白鹰、棕熊、雄狮、高卢十张阵营档案（特性、要点、0F 初始步兵、盟友援助 / 租借） |
| 01:02 | 兵种体系 · 陆军 | 步兵 13、装甲 21、机动步兵 9（9+7+4 通用 + 研发）；装弹、奋战、重甲；4P/8P/12P/16P 研发王牌 |
| 01:34 | 兵种体系 · 火力与支援 | 炮兵 5、空军 19、海军 17、陷阱 5；整线陷阱五种 |
| 02:14 | 战斗框架与战线机制 | 四条战线、同列推进、严格相邻、越线打击、预备线免疫、反击与装弹、奋战 / 重甲 / 拦截；九行战线示意沙盘 + 真实战局实拍（绿色可部署格、战术档案、战地电报） |
| 03:04 | 词条一览 | 32 条词条 5 页上屏：单位词条 22（01—22）、状态词条 3（23—25）、技能词条 7（26—32），逐条附简明效果 |
| 03:41 | 战术卡 | 10 阵营 × 3 张 = 30 张战术卡全表；逐阵营聚焦（3 张效果 + 真实三选一开局界面） |
| 04:20 | 将领卡 | 10 阵营 × 3 位 = 30 张将领卡全表；逐阵营聚焦（称号、全局效果 + 真实三选一开局界面） |
| 04:54 | 历史战役 | 十四场战役列表与逐场高亮；真实「历史战役独立作战档案页面」截图（斯大林格勒 / 百团大战），主目标、功勋目标、时限与勋章说明 |
| 05:28 | 结语 | 玩法主张、十阵营徽记、内容规模、独立设计者署名 |

## 制作说明

- 旁白：Windows 本地中文语音合成（Microsoft Huihui，Rate 3），按章节生成后与 BGM、转场音效混音。
- 音乐：`assets/bgm/white_eagle.mp3`（主菜单默认阵营军乐），低音量铺底。
- 音效：程序化生成的低频冲击、转场风声与词条翻页提示音。
- 画面：Python + Pillow 程序化动态排版；标题大字使用游戏同款「民国报纸字体（`fonts/minbao-1939.ttf`）」，正文使用微软雅黑，战术 / 将领符号使用 Segoe UI Symbol。
- 素材：`assets/` 内全部为正式版 1.0 实机 1920×1080 截图，由 `tools/capture.js` 无头 Chrome 驱动截取（开场页、主菜单、牌库阅览词条筛选、历史战役页、将领三选一、战术三选一、黑鹰对棕熊战局、白鹰对樱花战局、盟友援助、规则手册各分栏）。
- 数据：`tools/dump_data.js` 直接从 `js/data.js` 与 `js/ui.js` 的 `CAMPAIGNS` 导出 `build/data.json`，保证片中 10 阵营 / 84 兵种模板 / 32 词条 / 30 战术卡 / 30 将领卡 / 14 战役的名称与效果与游戏一致。

## 文件

```
promo/v3/
  script.json              旁白、章节、十阵营要点、32 词条简明文案
  README.md                本说明
  assets/                  正式版 1.0 实机界面截图（capture.js 生成）
  build/
    data.json              从 js/data.js 导出的游戏数据（dump_data.js 生成）
    timeline.json          帧级时间轴（随片归档）
    preview/               预览静帧与拼版（可重建）
  tools/
    capture.js             无头 Chrome 界面截图（CDP，零依赖）
    dump_data.js           导出游戏数据
    synth.ps1              分章节中文旁白
    audio.py               时间轴、混音、音效
    render.py              1080p 逐帧渲染与编码（支持 --preview / --start / --end）
    render_all.py          多进程分段渲染 → 拼接 → 封装音轨 → 导出封面
    verify.py              成片规格与文案验收
    contact_sheet.py       截图 / 预览拼版（可选工具）
```

中间产物（`build/voice/`、`build/bgm.wav`、`build/master.wav`、`build/segments/`、`build/video-only.mp4`、`build/preview/`、`build/verify/`）可由上述脚本重建，不随片归档。

## 复现

```powershell
# 0. 截取正式版 1.0 实机界面（需要 Chrome）并导出游戏数据
node promo/v3/tools/capture.js
node promo/v3/tools/dump_data.js

# 1. 合成旁白（Windows 中文语音）
powershell -NoProfile -ExecutionPolicy Bypass -File promo/v3/tools/synth.ps1

# 2. 生成时间轴与混音
python promo/v3/tools/audio.py

# 3. 预览若干静帧（可选）
python promo/v3/tools/render.py --preview 120 728 4287 6733 9347

# 4. 分段并行渲染 + 拼接 + 封装 + 封面
python promo/v3/tools/render_all.py --workers 6

# 5. 验收
python promo/v3/tools/verify.py
```

依赖：Python 3.11（Pillow、numpy）、Node.js（内置 fetch / WebSocket）、Chrome、ffmpeg（默认 `D:\FormatFactory\ffmpeg.exe`，可用环境变量 `OOB_FFMPEG` 覆盖）。
