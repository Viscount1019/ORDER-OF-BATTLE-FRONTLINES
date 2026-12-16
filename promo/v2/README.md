# 战斗序列：战线 · 宣传片 V2

成片：`promo/战斗序列-战线-宣传片V2.mp4`
规格：1920×1080 / 30fps / H.264 + AAC / 3 分 03 秒

> **版本备注**：本片录制于 22 条词条、60 张牌库版本。当前运行的《战斗序列：战线》已更新为 23 条词条、80 张牌库、18 张阵营战术卡、攻击预判、单步撤销、手动弃牌、随机先后手与后手补偿、AI 换位、中国 0F 2/1/1 游击、阵营选择 BGM 与手机竖屏适配；以根目录 `README.md` 与游戏内规则手册为准。下表仍按本片实际内容记录。

## 章节

| 时间 | 章节 | 内容 |
| --- | --- | --- |
| 00:00 | 序章 | 标题、年份、设计者署名、内容规模 |
| 00:08 | 指挥界面 | 总部耐久 / 回合、六列沙盘、战术档案、战地电报、经费 / 研发 / 手牌 / 结束回合 |
| 00:31 | 五大阵营 | 黑鹰、雄狮、樱花、白鹰、棕熊的阵营特性与 0F 初始步兵 |
| 01:03 | 兵种体系 · 陆军 | 步兵 08、装甲 07、机动步兵 04；装弹、奋战、重甲 |
| 01:27 | 兵种体系 · 火力与支援 | 炮兵 05、空军 08、海军 11、陷阱 05；整线陷阱 |
| 01:56 | 战线机制 | 同列推进、严格相邻、越线打击、预备线免疫、反击、装弹 |
| 02:24 | 词条一览 | 22 条词条逐条上屏（录制版本），附简明效果 |
| 02:55 | 结语 | 玩法主张、独立设计者署名、内容规模 |

## 制作说明

- 旁白：Windows 本地中文语音合成（Microsoft Huihui），按章节生成并混音。
- 音乐：`assets/bgm/eagle.mp3`，仅作低音量铺底。
- 音效：程序化生成的低频冲击、转场风声与词条翻页提示音。
- 画面：Python + Pillow 程序化动态排版；界面素材来自本作实际运行截图（德国对日本，1920×1080）。
- 宣传片聚焦五个阵营，画面与旁白均不包含第六阵营的介绍。

## 文件

```
promo/v2/
  script.json              旁白、章节、22 词条文案
  README.md                本说明
  宣传视频简介.md          发布用视频简介（Markdown）
  宣传视频简介.txt         发布用视频简介（纯文本）
  assets/                  实机界面截图
  build/
    timeline.json          帧级时间轴（随片归档）
  tools/
    capture.js             无头 Chrome 界面截图
    synth.ps1              分章节中文旁白
    audio.py               时间轴、混音、音效
    render.py              1080p 逐帧渲染与编码
    verify.py              成片与文案验收
```

中间产物（`build/voice/`、`build/master*.wav`、`build/video-only.mp4`）可由上述脚本重建，不随片归档。

## 复现

```powershell
# 1. 截取实机界面（需要 Chrome）
node promo/v2/tools/capture.js

# 2. 合成旁白（Windows 中文语音）
pwsh -File promo/v2/tools/synth.ps1

# 3. 生成时间轴与混音
python promo/v2/tools/audio.py

# 4. 渲染成片
python promo/v2/tools/render.py --out promo/v2/build/video-only.mp4
```

最终封装：

```powershell
ffmpeg -i promo/v2/build/video-only.mp4 -i promo/v2/build/master-final.wav `
  -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -shortest `
  -movflags +faststart promo/战斗序列-战线-宣传片V2.mp4
```
