# Muya 开源组件复用评估

2026-12-20 · 基线 `f5b516b` · 保留 Muya 所见即所得编辑、Markdown 文件格式和已独立的 CodeMirror 6 源码模式

## 结论与优先级

建议先做 **Emoji 数据替换** 和 **浮层定位升级**，分别提交。前者已有完整的旧别名对照结果，后者能通过一个公共入口淘汰两个老依赖。长期最值得投入的是让预览、复制和导出对 Markdown 的解释一致。先用自动链接做小范围验证，再决定是否替换旧 Marked。

| 顺序 | 功能与候选 | 有望减少的维护工作 | 主要成本 | 估算 |
|---|---|---|---|---|
| 1 | [gemoji](https://github.com/wooorm/gemoji) | 取消手工维护的 Emoji JSON，统一别名查询 | 旧别名、分类和新增语法的兼容性 | 0.5–1 人日 |
| 2 | [Floating UI DOM](https://floating-ui.com/docs/getting-started) | 取代 Popper 1 和尺寸检测补丁 | 12 个具体浮层的交互回归 | 2–4 人日 |
| 3 | [linkify-it](https://github.com/markdown-it/linkify-it) | 共享裸链接识别，减少两套正则的分歧 | 语法边界和长文本性能 | 1–2 人日做对照 |
| 4 | [Fuse.js](https://www.fusejs.io/fuzzy-search.html) | 更新候选项搜索，减少手写类型和适配 | 匹配顺序会改变，收益有限 | 1–2 人日做对照 |
| 5 | [Marked](https://marked.js.org/using_pro) 或 [remark-gfm](https://github.com/remarkjs/remark-gfm) | 逐步减少内置 Markdown 分支的补丁 | 列表、脚注、原文信息与导出一致性 | 3–5 人日做原型 |
| 观察 | [QuickLRU](https://github.com/sindresorhus/quick-lru) | 为可重建缓存提供淘汰策略 | 需先证明确有长期增长 | 先测量，暂不加包 |

人日是单人开发和对应测试的初估。对照、原型不含完整上线。源码统计覆盖 [src/muya/lib](../../src/muya/lib) 下约 2.19 万行 JS/TS，排除 assets/libs，包含注释、空行和内置 Marked。行数反映审查范围，不能直接折算成可删除代码或包体收益。

## 1. Emoji 数据与查询

基线实现将别名和标签拼成搜索字段，按类别展示。预览和 HTML 导出都调用 validEmoji，原先每次遍历数组。[迁移后的模块](../../src/muya/lib/ui/emojis/index.ts) 已适配 [gemoji 的 names、tags 和 category](https://github.com/wooorm/gemoji#api)，保持原 UI 和返回结构，初始化一次别名 Map。

**实际数据比对**　读取仓库 [emojisJson.json](https://github.com/misaka10987/marktext-rev/blob/6a4c77c/src/muya/lib/ui/emojis/emojisJson.json) 和 [gemoji 8.1.0 发布包](https://www.npmjs.com/package/gemoji/v/8.1.0)，按数组顺序取每个别名首次出现对应的 emoji 字符串，逐码位比较。未执行下载包代码。

| 数据 | 现有表 | gemoji 8.1.0 |
|---|---:|---:|
| Emoji 条目 | 1,812 | 1,870 |
| 唯一别名 | 1,855 | 1,913 |
| 旧别名缺失 / 字符不同 | — | 0 / 0 |

- 旧表 304,690 字节。替换后仍需打包上游数据，不能把这部分全部计作体积节省。该版本发布于 2023 年，优点是数据结构贴近现状，更新频率有限。
- 新增 58 个别名会让部分原本按字面显示的文本变成图形。抽查分类、标签排序、组合表情与未知别名，验证原文、预览和 HTML 输出。别名比对未覆盖这些行为。
- 若希望固定现有行为，可在构建时生成兼容数据并输出升级差异。若必须长期手工维护大规模差异表，保留现有 JSON，只加查询索引即可。升级时核对 [原始数据授权说明](https://github.com/wooorm/gemoji#license)。

## 2. 浮层定位和尺寸监听

[BaseFloat](../../src/muya/lib/ui/baseFloat/index.js) 和 BaseScrollFloat 之下有 12 个具体实现，包括链接、表格、图片、脚注、格式和快速插入。当前用 popper.js 1.16.1、element-resize-detector 1.2.4，另有手动宽高同步。[CSS](../../src/muya/lib/ui/baseFloat/index.css) 依赖 x-placement 控制可见性。只替换 JS 可能让菜单保持透明。

- 保留 show、hide、destroy 和 muya-float 事件，内部使用 computePosition、offset、flip、shift、arrow。将旧的 bottom-center 映射为 bottom，按组件核对偏移和箭头。
- 用[虚拟定位元素](https://floating-ui.com/docs/virtual-elements)承接选区矩形。仅在显示期间启动 [autoUpdate](https://floating-ui.com/docs/autoupdate)，隐藏、重复打开和销毁时清理，忽略上次异步定位结果。尺寸监听默认可用 ResizeObserver，仍需确认容器宽高由 CSS 正确撑开。
- 首先测试跨行选区的格式菜单、会动态增高的图片列表、靠窗口边缘的表格菜单。覆盖滚动超过 50 像素关闭、缩放、RTL、Esc 和连续切换。其余菜单做逐项冒烟测试。确认应用和独立 Muya 构建都通过，再删两个直接依赖。
- 若只想减少一个旧依赖，可以先用原生 ResizeObserver 替换尺寸检测，保留现有定位。这条改动适合单独提交。

## 3. 裸链接识别

[实时行内规则](../../src/muya/lib/parser/rules.js) 与 [Marked 行内规则](../../src/muya/lib/parser/marked/inlineRules.js) 对协议、末尾标点和邮箱有不同处理。例如导出侧规则列出 ftp，实时裸网址规则只列出 http 和 https。这是源码差异，尚未验证最终渲染结果。

建议先在测试中对一段普通文本调用一次 [linkify-it](https://github.com/markdown-it/linkify-it#api) 取得匹配位置。保留 Muya 对 Markdown 上下文、raw、range、linkType 和光标的处理。避免在每个字符处对剩余全文重复扫描。不要把匹配器的标准化 URL 写回源码。保留现有 [sanitizeHyperlink](../../src/muya/lib/utils/url.js) 和本地路径处理。

比较 www、邮箱、中文标点、括号、IPv6、localhost、代码跨度、已有链接及尖括号链接。禁用或过滤不需要的模糊域名匹配。只有预览、复制 HTML 与导出能共享同一实现，且长段落耗时可接受时才引入。若近期准备替换 Marked，先保留样本，避免两次改造。

## 4. 补全和模糊搜索

[快速插入](../../src/muya/lib/ui/quickInsert/index.js)、[Emoji](../../src/muya/lib/ui/emojis/index.ts)、[代码语言](../../src/muya/lib/prism/index.js) 和[主进程图片路径](../../src/main/utils/imagePathAutoComplement.ts) 共用 fuzzaldrin。主进程还有手写类型。当前调用已经简短，换库本身不会显著减码。

仅在确有排序、类型或维护问题时试用 Fuse.js。它支持字段权重和长度归一化，匹配顺序可能与现有缩写搜索不同。用已有候选集比较 js、ts、py、中文关键词、Emoji 别名与长路径的前五项、首项回车结果和耗时。静态候选复用索引。四处调用全部迁移后才能移除旧包。正文 [searchCtrl](../../src/muya/lib/contentState/searchCtrl.js) 的正则、整词和捕获组替换仍单独保留。

## 5. 内置 Marked 的长期维护

[仓库说明](../../src/muya/lib/parser/marked/README.md) 记录其基于 0.8.2 并吸收 1.2.5 的部分修复。目录内约 2,423 行 JS。直接升级会影响三条路径，不能把目录行数视作净收益。

| 调用方 | 必须保留的行为 |
|---|---|
| [导入](../../src/muya/lib/utils/importMarkdown.js) | Lexer、disableInline、列表符号和缩进、块与原文的对应关系 |
| [复制](../../src/muya/lib/contentState/copyCutCtrl.js) | Markdown 与剪贴板 HTML 一致，保留任务列表、公式等扩展 |
| [导出](../../src/muya/lib/utils/exportHtml.js) | 标题锚点、脚注、前置元数据、数学公式、图表和现有净化流程 |

优先试现代 Marked 的 tokenizer、renderer 和扩展接口，先在测试里并行生成 HTML，对比归一化 DOM 和标题 ID。若大量扩展只能通过修改上游内部实现完成，再对照 [remark](https://github.com/remarkjs/remark) 与 remark-gfm 的语法树方案。后者需要额外的节点映射和 HTML 输出链。只保留一条正式导出路径，避免长期维护两套方言。

使用 [现有样本](../../test/unit/data)、CommonMark/GFM 规范测试和嵌套列表、脚注、数学、HTML 混排文档。记录旧版已知差异。先验证导出和复制，再单独考虑导入。即使导出通过，也不意味着可以替换 [实时 tokenizer](../../src/muya/lib/parser/index.js) 或删除整个旧目录。

## 6. 有条件复用与建议保留的部分

| 部分 | 判断 |
|---|---|
| [渲染缓存](../../src/muya/lib/parser/render/index.js) | 先测连续编辑公式、切换大文档后的 tokenCache 和 loadMathMap。已有部分清理逻辑，尚无泄漏结论。若需要，试用 QuickLRU 管理可重新生成的结果。其[实际条目数可高于 maxSize](https://github.com/sindresorhus/quick-lru#maxsize)，不适合硬内存上限。不要淘汰待渲染图表队列。 |
| [标题 ID](../../src/muya/lib/parser/marked/slugger.js) | [github-slugger](https://github.com/Flet/github-slugger) 能处理重名，但当前还有 Django 派生的字符转写，例如 Ä 转 AE。直接替换会改变旧链接，且 [PDF 目录](../../src/renderer/util/pdf.ts) 也使用旧算法。没有明确兼容需求时继续保留。 |
| [时序图](../../src/muya/lib/parser/render/sequence.js) | 仓库内置 js-sequence-diagrams 和 Snap.svg 合计约 132 KiB，构建还给 Snap.svg 做了特殊处理。新文档可推荐已有 [Mermaid 时序图](https://mermaid.js.org/syntax/sequenceDiagram.html)。旧 sequence 围栏使用另一套语法，不能直接改派给 Mermaid。 |
| 粘贴、公式、高亮、DOM 渲染 | 已复用 [Turndown](../../src/muya/lib/utils/turndownService.js)、DOMPurify、KaTeX、Prism 和 Snabbdom。优先统一预览与导出的选项和测试，保留任务列表、双波浪线、相对路径等适配。 |
| 输入、选区、表格和历史 | 保留 Muya 的块语义与光标控制。通用表格组件或 ProseMirror 历史依赖各自的文档模型，适配需要同步两套状态。没有测得瓶颈前，继续补回归用例，暂不引入第二套编辑内核。 |

## 依赖与验收

本次直接查询 npm 注册表。下列为调研快照，非版本锁定建议。所有候选仍需通过项目 [许可检查器](../../.electron-vue/thirdPartyChecker.js) 和传递依赖检查。

| 候选 | 发布版本 | 包声明许可 |
|---|---|---|
| [gemoji](https://www.npmjs.com/package/gemoji) | 8.1.0 | MIT |
| [@floating-ui/dom](https://www.npmjs.com/package/@floating-ui/dom) | 1.8.1 | MIT |
| [linkify-it](https://www.npmjs.com/package/linkify-it) | 6.1.2 | MIT |
| [fuse.js](https://www.npmjs.com/package/fuse.js) | 7.5.0 | Apache-2.0 |
| [marked](https://www.npmjs.com/package/marked) / [remark-gfm](https://www.npmjs.com/package/remark-gfm) | 18.4.2 / 4.0.1 | MIT |
| [github-slugger](https://www.npmjs.com/package/github-slugger) | 2.0.0 | ISC |

每项单独验证类型、lint、单测、Muya 独立构建和应用打包。语法变更增加规范对照，交互变更增加 Electron 测试。记录删掉的旧实现、留下的兼容代码和实际打包差异。若必须长期双跑或维护相当规模的补丁，应停止替换。

调研阶段只做源码审查、上游资料核对和 Emoji 数据比较，未安装候选依赖，也未做运行时性能或跨平台实测。
