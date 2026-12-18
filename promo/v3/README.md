# 战斗序列：战线 · 宣传片 V3

成片：`promo/战斗序列-战线-宣传片V3.mp4`  
封面：`promo/战斗序列-战线-宣传片V3-封面.jpg`  
规格：1920×1080 / 30fps / H.264 + AAC 48kHz stereo / 10 分 15 秒  
版本：**beta1.0**

## 内容

V3 按游戏内**规则手册的全部栏目文本**逐页呈现，并补充实机画面与全部扩展内容：

- 主菜单、历史战役独立页面、桌面对局、手机竖屏主菜单 / 战役页 / 对局
- 十大阵营：阵营特性、0F 初始步兵、4P / 8P / 12P / 16P 研发王牌
- 规则手册 13 个栏目全文（基础流程、行动、战术卡、将领卡、科技研发、战线机制、阵营体系、陆军兵种、空军与海军、单位词条、状态词条、技能词条、陷阱）
- 32 条词条逐条上屏
- 5 种整线陷阱
- 14 场历史战役的作战背景、主目标、功勋目标与时限
- 繁体中文界面（菜单-zh-tw）
- 独立设计者署名与 beta1.0 版本号

## 文件

```text
promo/v3/
  README.md              本说明
  script.json            章节 / 内容清单
  assets/                实机截图（由 capture.js 生成）
  build/
    rulebook.json        完整规则手册文本 + 阵营 / 战役 / 词条元数据
    slides.json          逐页幻灯片时间轴（随片归档）
  tools/
    capture.js           Chrome CDP 实机截图与规则文本采集
    render.py            Pillow 排版 + ffmpeg 成片
    verify.py            成片规格与规则文本覆盖校验
```

## 复现

```powershell
# 1. 采集当前版本实机画面与规则手册全文
node promo/v3/tools/capture.js

# 2. 渲染 1080p 成片（需要 D:\FormatFactory\ffmpeg.exe，可用环境变量修改）
python promo/v3/tools/render.py

# 3. 验证时长、编码与规则文本完整性
python promo/v3/tools/verify.py
```

音频使用 `assets/bgm/eagle.mp3` 低音量铺底并淡出，无外部网络依赖。
