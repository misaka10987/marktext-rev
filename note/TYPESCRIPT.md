# TypeScript 迁移维护笔记

## 类型检查与遗留文件

`bun run typecheck` 先用 [check-types.mts](../.electron-vue/check-types.mts) 检查源码和测试文件清单，再用 vue-tsc 检查 TypeScript、Vue 脚本和模板。单独检查应用可用 `bun run typecheck:vue`。Vue 2.7 迁移时验证过 vue-tsc 2.2.12，升级时可分别引入脚本赋值错误和模板调用错误，确认两处都能报错。

- 根配置启用 `strict`，仍保留 `allowJs: true` 和 `checkJs: false`。迁移收尾时，清单允许渲染进程的 commands、node、spellchecker 共 12 个 JS 文件及生成的 `assets/symbolIcon/index.js`。文件转为 TS 后同步删除例外，新增 JS 和失效例外都会导致检查失败。
- 清单跳过 Muya 内部实现、单测覆盖率和 E2E 结果目录。关闭 `allowJs` 前先处理剩余业务 JS，并为 Muya 提供独立类型声明。安装、打包钩子和工具脚本可单独用 `checkJs` 检查，保留 Vetur 需要的 JS 入口。
- 外部数据先按 `unknown` 校验。第三方声明只覆盖实际使用的接口。升级 ced、command-exists、fuzzaldrin、@markedjs/html-differ 等依赖时复核本地声明。Vuex 和 electron-localshortcut 能正常解析自带声明后可移除 tsconfig 中对应的路径映射。

## IPC 与文件操作

共享约定见 `src/common/ipc.ts`。主进程和渲染进程分别通过 `src/main/ipc.ts`、`src/renderer/ipc.ts` 注册和调用。下表省略通道名前缀 `mt::`。请求参数数量不符或处理函数抛错时，调用方收到拒绝的 Promise。单向事件无返回值，主进程忽略格式错误的事件。

| 通道 | 参数 | 返回值或后续事件 |
| --- | --- | --- |
| `keybinding-get-keyboard-info` | 无 | 键盘布局和键位映射 |
| `keybinding-get-pref-keybindings` | 无 | 默认和用户快捷键，均为 `Map<string, string>` |
| `keybinding-save-user-keybindings` | 用户快捷键 Map，空字符串表示解绑 | 成功为 true，格式错误、未知命令或写盘失败为 false |
| `request-keybindings` | 无 | `keybindings-response` 发送当前快捷键的普通对象 |
| `open-keybindings-config`、`keybinding-debug-dump-keyboard-info` | 无 | 打开配置文件、导出调试信息 |
| `ask-for-user-preference` | 无 | `user-preference` 发送偏好设置，该事件也承载用户数据和增量更新 |
| `set-user-preference`、`cmd-toggle-autosave` | 分别为符合现有 Schema 的部分设置、无参数 | 沿用原设置更新逻辑 |
| `open-file`、`open-file-by-window-id` | 分别为路径和可选含光标的选项对象、窗口 ID 和路径 | 交给对应窗口打开 |

主进程内部事件定义见 `src/main/events.ts`。保存、另存为、批量保存、关闭确认、移动和重命名也使用共享 IPC 类型。`normalizeMarkdownPath` 对不适用的路径返回 null，底层读写失败会拒绝 Promise。窗口重载或销毁后应丢弃过期的异步读取结果。

### 关窗时取消保存或写入失败可能丢失修改

- 复核 `src/main/menu/actions/file.ts` 的 `mt::close-window-confirm`。关闭含未保存修改的窗口时选择保存，随后取消另存为，或遇到写入失败，`handleResponseForSave` 都可能以空结果正常结束。当前 `Promise.all` 完成后仍触发 `window-close-by-id`，可能丢失未保存内容。
- 后续可区分成功、取消与失败，仅在全部成功或用户明确放弃时关闭。回归测试应覆盖多文档部分成功、取消和写盘失败。

## 编辑器接入与回归测试

在 `src/renderer/` 下，应用通过 `editor/contracts.ts` 引用契约，通过 `editor/index.ts` 创建编辑器和渲染预览，通过 `editor/markdown.ts` 使用静态工具。替换时在 `editor/` 下并列实现新适配器，切换两个入口的导出。依赖边界单测检查应用源码中的直接导入。

- CodeMirror 6 负责源码模式，Muya 负责所见即所得编辑。源码内容变更时同步提交，单独移动选区只更新光标。加载文档会重建编辑状态，切回标签不会恢复原来的源码撤销栈。
- 回归测试应覆盖输入后立即保存、快速切换标签、撤销隔离、反向选区、中文和 emoji 偏移量，以及同一行多图回填和占位符已删除的情况。仅在传回 Muya 时应用 `adjustCursor`。
- 迁移时在 Linux 上用 Chromium 模拟了中文组合输入。系统输入法、Windows 和 macOS 文件粘贴、图片上传及 macOS 截图仍需实机验证。
- 完整 HTML 和 PDF 导出仍缺端到端回归测试。评估替换引擎时，先收窄选区、拼写和右键菜单所需的数据，隔离光标、历史、DOM 和样式约定，再用同一组编辑和导出样例对照。

## Markdown 规范基线

初始提交 `1e9320b` 中的 html-differ 4.0.0 返回 Promise，旧脚本未等待结果，误报零失败。等待后与当前比较器的失败编号完全一致。固定邮箱编码随机值后，初始与当前解析器的 676 份 HTML 相同。109 项既有差异主要涉及强调（36）、链接和图片（31）、列表（22）。

CI 运行 `bun run test:specs --regressions`，仅允许 `test/specs/check.ts` 逐项列出的 108 个 CommonMark 和 1 个 GFM 已知差异。新增失败会阻止合并检查通过。已修复的例外也会触发检查，复核后从清单删除。手动运行 `bun run test:specs` 检查全部 676 项，任何差异都返回非零。更新报告不得自动扩充例外清单。

`bun run update:specs` 会下载 CommonMark 0.30 和 GFM 扩展样例，并用当前安装的 marked 重写对照报告。迁移时在线 GFM 页面可提取 28 项，仓库保留 24 项。提交更新前应分别审阅样例和报告的差异。
