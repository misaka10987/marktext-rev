# Muya 开源组件复用

保留所见即所得编辑和 Markdown 文件格式。按维护收益逐项决定是否替换，详见[调研报告](note/MUYA-ECOSYSTEM.md)。

- [x] Emoji 数据改用 gemoji，建立别名索引。对照旧表，验证选择器、预览、HTML 导出和源码保留。
- [x] 浮层使用 Floating UI 和原生 ResizeObserver，移除 Popper 1 和 element-resize-detector。检查选区定位、箭头、滚动关闭、RTL 和销毁清理。
- [ ] 用 linkify-it 对照预览、复制与导出的裸链接边界，保留 Markdown 上下文、原文位置和链接净化。
- [ ] 用 Fuse.js 对照快速插入、Emoji、代码语言及图片路径的搜索排序和耗时，确认收益后再替换 fuzzaldrin。
- [ ] 用现有规范与扩展样本对照现代 Marked 和 remark-gfm。先验证导出、复制，再评估导入，保留实时编辑解析。
- [ ] 测量长时间编辑时的分词、公式缓存占用，再决定是否引入 QuickLRU。保留待渲染队列。
- [ ] 评估 github-slugger 的历史锚点和 PDF 目录兼容性、Mermaid 对旧 sequence 围栏的兼容性。未验证前保留原实现。

## Emoji 迁移记录

- 固定 gemoji 8.1.0。原 1,855 个别名与首选名称全部保留，新增 58 个别名。采用上游分类、标签与描述。共享 fuzzaldrin 类型声明移至 src/common，未增加类型抑制。
- Linux 下通过类型检查、lint、许可检查、Muya 独立构建、应用打包、563 项单测和 12 项 Electron 测试。
- 在线规范脚本请求 CommonMark 0.31 的 spec.json 时返回 404。改用仓库内 CommonMark 0.30 和 GFM 0.29 样本与 6a4c77c 比对，676 项输出无新增语义差异。按当前 HTML 比较器，前后均有 108 项 CommonMark、1 项 GFM 与预期不一致。规范脚本禁用 Emoji，相关行为由专门的单测和 Electron 测试覆盖。

## 浮层迁移记录

- BaseFloat 统一通过 @floating-ui/dom 定位。浮层显示期间由 autoUpdate 监听尺寸和位置，关闭时释放监听。虚拟选区按编辑器滚动量补偿，滚动超过 50 像素时关闭。快速插入、Emoji 和补全列表按可用高度滚动。
- Linux 下通过类型检查、lint、许可检查、Muya 独立构建、应用打包、566 项单测和 15 项 Electron 测试。覆盖 12 个浮层的初始化和销毁、异步更新失效、小窗口上下翻转、选区工具栏、Esc 和 RTL 图片选择器。未在 Windows 和 macOS 上逐项验证交互。
