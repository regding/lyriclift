# LyricLift · 用歌词学英语

> 把歌词唱成你的英语。零依赖、离线可玩的英语学习小游戏。
> Learn English one line at a time — a zero-dependency browser game built on public-domain and original lyrics.

**在线试玩：<https://regding.github.io/lyriclift/>**

[![License: MIT](https://img.shields.io/badge/code-MIT-8b5cf6.svg)](LICENSE)
[![Lyrics: CC0 / Public Domain](https://img.shields.io/badge/lyrics-CC0%20%2F%20public%20domain-22d3ee.svg)](LYRICS.md)
[![No dependencies](https://img.shields.io/badge/dependencies-0-34d399.svg)](#技术细节)

---

## 这是什么

LyricLift 是一个纯前端的英语学习游戏。它把一句歌词拆成四种练习，让你在"补全、理解、重组、听辨"之间来回切换，而不是死记单词表。

- **9 首歌，54 句歌词，50 个核心词**
- **4 种题型**：填词、辨义、排句、听写
- **3 颗心 + 连击加分**：答对连击越高，单题得分越高（10 → 20 分）
- **错词本**：答错的词自动收进本子，复习答对后自动移除
- **星级进度**：每首歌最高 3 星，进度存在浏览器本地
- **朗读**：使用浏览器内置语音合成朗读歌词，不加载任何音频文件
- **离线可用**：直接双击 `index.html` 就能玩，不需要服务器和网络

## 玩法

| 题型 | 你要做的事 | 练什么 |
| --- | --- | --- |
| ✎ 填词 | 歌词缺了一个词，从四个选项里补全 | 搭配、拼写、语境 |
| 译 辨义 | 看句中高亮的词，选出它在这里的意思 | 词义辨析 |
| ⇄ 排句 | 把打乱的单词按正确顺序点回原句 | 语序、句法 |
| ♪ 听写 | 听一句朗读，选出你听到的那句 | 听力、辨音 |

操作方式：

- 鼠标 / 触屏点击即可
- 数字键 `1`–`4` 选择答案，`Enter` 继续，`Esc` 回首页
- 排句模式：点单词放入句子，点已放入的词可以拿回来，`Backspace` 撤销

## 曲目与版权

**本项目不包含任何受版权保护的现代歌曲歌词，也不包含任何录音。**

歌词只有两个来源：

| 歌曲 | 来源 | 版权状态 |
| --- | --- | --- |
| Amazing Grace | John Newton, 1772 | 公有领域 |
| Auld Lang Syne | Robert Burns, 1788 | 公有领域 |
| Scarborough Fair | 英格兰传统民谣 | 公有领域 |
| Oh! Susanna | Stephen Foster, 1848 | 公有领域 |
| Swing Low, Sweet Chariot | 19 世纪美国灵歌 | 公有领域 |
| The Water Is Wide | 苏格兰传统民谣 | 公有领域 |
| Neon Rain | 本项目原创 | CC0-1.0 |
| Small Town Morning | 本项目原创 | CC0-1.0 |
| Paper Boat | 本项目原创 | CC0-1.0 |

- 代码以 **MIT** 许可证发布，见 [LICENSE](LICENSE)。
- 原创歌词以 **CC0-1.0** 释出，可自由复制、改编、商用。
- 公有领域歌词可在全世界自由使用；中文翻译为本项目原创。
- 朗读由浏览器 `speechSynthesis` 实时合成，仓库中没有任何音频资源。

详细说明与逐首考证见 [LYRICS.md](LYRICS.md)。如果你想贡献新歌，**只能提交公有领域作品或你自己的原创歌词**。

## 技术细节

- 纯 HTML + CSS + 原生 JavaScript，**零依赖、零构建**
- `js/content.js` 是内容包，`js/core.js` 是纯函数游戏逻辑，`js/app.js` 负责界面
- 进度保存在 `localStorage`（键名 `lyriclift.state.v1`），损坏时自动回退到初始状态
- 响应式布局、键盘操作、`aria-live` 反馈、`prefers-reduced-motion` 支持

```
lyriclift/
├── index.html
├── css/style.css
├── js/
│   ├── content.js      # 歌曲、歌词、词汇与释义
│   ├── core.js         # 出题、计分、存档、内容校验（可在 Node 中运行）
│   └── app.js          # 渲染与交互
├── tests/
│   ├── run.js          # 24 个核心逻辑测试（零依赖）
│   └── dom.js          # 10 个 jsdom 界面冒烟测试（可选）
├── docs/DESIGN.md
├── LYRICS.md
└── LICENSE
```

### 本地运行

直接双击 `index.html` 即可。想用本地服务器：

```bash
python -m http.server 5173
# 打开 http://localhost:5173
```

### 测试

```bash
node tests/run.js
```

界面测试需要临时安装 `jsdom`（不进入项目依赖）：

```bash
npm install jsdom
NODE_PATH=./node_modules node tests/dom.js
```

## 设计文档

为什么这样选题、为什么不用真实流行歌曲、四种题型如何配比，见 [docs/DESIGN.md](docs/DESIGN.md)。

## License

- Code: [MIT](LICENSE)
- Original lyrics: [CC0-1.0](LYRICS.md)
- Public-domain lyrics: public domain worldwide
- Chinese translations: CC0-1.0

---

### English

LyricLift is a zero-dependency English-learning game played on song lyrics. Nine songs (six public-domain traditional pieces, three written for this project) are turned into four exercise types: fill the gap, word meaning, word ordering, and listening. It keeps score, streaks, hearts, stars, and a personal "words I missed" notebook in `localStorage`. Speech is synthesised by the browser — no audio files and no copyrighted lyrics are shipped. Play it at <https://regding.github.io/lyriclift/>.
