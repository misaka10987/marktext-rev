# 渐进迁移到 TypeScript

目标是让主进程、渲染进程、编辑器接入层及相应单元测试都接受严格类型检查，同时保持现有文件格式、IPC 协议和编辑行为。每次提交迁移一个可独立验证的模块或一条完整调用链，允许 JS 和 TS 在过渡期共存。

## 当前起点

- 初始盘点时，Git 跟踪的 `src/` 文件中有 274 个 JS、5 个 TS 和 46 个 Vue 文件。统计包含第三方代码，不能直接用作业务代码覆盖率。
- `src/common/` 已迁移到 TS。根配置已启用 `strict`、`isolatedModules` 和 `erasableSyntaxOnly`，保留 `allowJs: true` 和 `checkJs: false`。当前检查入口只覆盖 `src/**/*.ts` 和 `test/unit/**/*.ts`，CI 已运行 `bun run typecheck`。
- `.electron-vue/build.js` 已能解析 TS，但主进程、渲染进程和 Muya 入口仍写死为 JS 路径。Vitest 已识别 TS 测试。

## 1. 建立基线并迁移第一个模块

- [x] 记录 `bun run typecheck`、`bun run lint`、`bun run unit` 和 `bun run pack` 的结果，列出已有失败和复现条件。按目录统计自有 JS、未检查的 Vue 脚本和临时类型声明，单列第三方文件。
- [x] 从 `src/main/filesystem/encoding.js` 开始，先为正常输入、空输入和无法识别的编码补充行为测试，再转为 TS，复用 `src/common/encoding.ts` 的定义。检查显式引用旧扩展名的调用方和测试替身。
- [x] 用一个 `.spec.ts` 覆盖导出接口，确认类型检查、单测和主进程打包都能解析同一模块。通过后再推广到其他目录。

### 第一阶段记录

- 迁移前后均通过 `bun run typecheck`、`bun run lint`、`bun run unit` 和 `bun run pack`。单测从 534 项增至 541 项，新增 7 项在原 JS 和 TS 实现上均通过。迁移后另通过 `bun run pack:main`。
- 按 Git 跟踪的文件统计，主进程 JS 从 54 个减至 53 个，渲染进程剩 74 个，Muya 剩 146 个（其中 `src/muya/lib/assets/libs/` 下有 2 个第三方库），`test/unit/` 剩 11 个。46 个 Vue 文件中有 45 个包含未检查的脚本。
- 新增 1 份临时声明 `src/main/ced.d.ts`，待 ced 自带类型后删除。调用方 `markdown.js` 使用无扩展名导入，无需修改。单测模拟 ced 的返回值，另用真实 ced 验证了空输入、英文和中文样本。

## 2. 明确主进程与渲染进程的约定

- [x] 在 `src/common/` 按功能定义共享数据结构。先梳理快捷键设置的读取和保存，记录每个 IPC 通道的参数、返回值及失败形式。
- [x] 以 `mt::keybinding-save-user-keybindings` 为试点，用同一份通道类型约束主进程处理函数和渲染端调用。保留通道名及现有序列化格式，验证来自外部的输入。
- [x] 为正确调用、错误参数和保存失败添加测试。用类型测试确认错误参数会被编译器拒绝，再按相同方式覆盖偏好设置和文件操作。单向事件与请求响应分别建模。

### 第二阶段记录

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

- 本批迁移了快捷键配置器，渲染进程剩 73 个 JS 文件。仍为 JS 或 Vue 的调用点尚未逐行接受 TypeScript 检查。第三阶段处理文件保存、另存为、重命名等其余文件通道时继续复用上述约定。
- 类型检查、lint、547 项单测、完整打包和 5 项 Electron 端到端测试通过。类型反例随 `bun run typecheck` 检查。端到端测试在临时用户目录验证了快捷键 Map 读写和非法对象拒绝。

## 3. 迁移主进程

- [x] 先迁移 `src/main/utils/` 和 `filesystem/`，再处理 `preferences/`、`keyboard/` 和 `dataCenter/`。明确文件不存在、读写失败、旧配置缺字段时的返回值和处理分支。
- [x] 迁移菜单、窗口、CLI 和应用生命周期代码，检查窗口销毁、监听器清理和异步取消。最后迁移 `index.js` 与 `index.dev.js`，同步修改构建入口，保持输出文件名不变。
- [x] 运行 `bun run pack:main` 和 `bun run e2e`，用 `bun run dev` 验证启动、打开、保存、关闭窗口及重启后设置恢复。

### 第三阶段记录

- `src/main/` 中剩余的 53 个 JS 文件已迁移，现有 56 个 TS 实现文件和 3 个声明文件。开发与生产入口分别为 `index.dev.ts` 和 `index.ts`，输出仍为 `dist/electron/main.js`。新增的 `vendor.d.ts` 仅声明 fuzzaldrin 和 command-exists 用到的接口，待上游提供类型后移除。
- 主进程内部事件通过 `src/main/events.ts` 约束参数。共享 IPC 增加了保存、另存为、批量保存、保存并关闭标签、关闭窗口确认、移动和重命名。其余使用 Electron 原生接口的通道仍可在第四阶段按调用链补充检查。
- 路径不适用时 `normalizeMarkdownPath` 返回 null。文件读取及写入失败时底层 Promise 拒绝，编辑器负责提示。旧偏好设置移除过期字段、补齐缺项，数据中心保留已有值并补齐缺失的顶层字段。
- 取消文件监听时清理重命名定时器。窗口重载或销毁后丢弃过时的异步读取结果。关闭所有窗口时释放图片目录监听并清空缓存。
- Linux 验证通过。执行了 `bun run typecheck`、`bun run lint`、`bun run unit`（553 项）、`bun run pack:main` 和 `bun run e2e`（6 项，含编辑并通过文件菜单保存）。用 `bun run dev` 和 Playwright 在临时用户目录验证启动、打开、保存、关窗、重启恢复设置和旧配置补全。macOS 截图改用当前 Electron 的异步剪贴板接口，macOS 和 Windows 专属功能尚未实机验证。

### 已知问题：取消保存或写入失败后窗口仍可能关闭

- [ ] 单独复核 `src/main/menu/actions/file` 的 `mt::close-window-confirm`。关闭含未保存修改的窗口时选择保存，随后取消另存为，或遇到写入失败，`handleResponseForSave` 都可能以空结果正常结束。当前 `Promise.all` 完成后仍触发 `window-close-by-id`，可能丢失未保存内容。第三阶段按要求保留原行为。
- 后续可区分成功、取消与失败，仅在全部成功或用户明确放弃时关闭。回归测试应覆盖多文档部分成功、取消和写盘失败。

### 配置迁移补充

- [x] 将 Electron 的 Vite 构建入口、环境变量和 Prism 插件迁至 `.mts`，同步更新 npm 脚本。Node.js 24 直接执行 `.electron-vue/build.mts`。
- [x] 将 Vitest、Playwright、规范测试及渲染进程和 Muya 的配置模块纳入类型检查。保留 Vetur 的 JS 入口和原生 JSON、YAML 配置格式。
- [x] 解决 CommonMark 0.31 下载地址返回 404 的问题。`bun run test:specs` 离线核对已提交的样例，遇到差异返回非零状态。`bun run update:specs` 单独下载 CommonMark 0.30 和 GFM 扩展样例，用当前安装的 marked 生成对照报告。更新会写入样例和报告，提交前需审阅差异。

## 4. 迁移渲染进程和 Vue 组件

- [x] 从 `src/renderer/util/`、`services/` 和 `bus/` 开始，逐个迁移 store 模块，明确状态、事件参数、action 返回值和 mutation 载荷。
- [x] 选一个简单组件试用 `<script lang="ts">`，验证与 Vue 2.7 和现有构建链兼容的 `vue-tsc` 版本及配置。在脚本和模板中分别引入临时类型错误，确认都能检出后撤回错误，将检查接入 CI。
- [x] 从叶子组件推进到偏好设置、编辑器和页面，逐步标注 props、事件、refs、mixins 和注入属性。最后更新渲染入口及其构建路径。
- [x] 运行 `bun run pack:renderer` 和端到端测试，验证设置变更、标签页切换、快捷键与编辑器同步。

### 第四阶段记录

- 渲染进程的工具、服务、事件总线、Vuex、mixins、路由和入口已迁移。构建入口为 `src/renderer/main.ts`。46 个 Vue 文件中有 45 个包含脚本，已全部启用 TypeScript。共享选区、文档状态及标签页事件类型供编辑器和源码视图使用。
- Vue 2.7 配合 `vue-tsc@2.2.12`。在偏好设置的 Compound 组件分别加入脚本赋值错误和模板调用错误，确认能检出 TS2322 与 TS2551 后撤回。CI 的 `bun run typecheck` 同时检查原有 TS 文件、Vue 脚本和模板。`bun run typecheck:vue` 可单独检查应用源码。
- `src/renderer/vendor.d.ts` 补充 dom-autoscroller、vue-electron、Element UI 子路径及构建时全局变量。Vuex 和 electron-localshortcut 的包导出暂时无法解析自带声明，通过 tsconfig 路径映射使用。上游补齐导出后删除对应声明和映射。
- 退出源码模式时先同步待提交的修改，避免立即保存写入旧内容。Muya 在延迟派发选区事件前重新检查光标。第三阶段记录的关闭窗口保存问题保持原行为。
- 文件粘贴通过 Electron 的 `webUtils.getPathForFile` 获取原始路径。Linux 继续使用原有回退逻辑。Windows 和 macOS 文件粘贴、图片上传服务尚未实机验证。
- Linux 下通过两项类型检查、lint、556 项单测、渲染打包和完整打包，8 项 Electron 端到端测试通过。新增用例覆盖标签页快捷键、未保存内容恢复、源码与预览双向同步及立即保存。
- 渲染进程现有 48 个 TS 实现文件、2 个声明文件。剩余 28 个 JS 文件包括 contextMenu 10 个、commands 7 个、codeMirror 5 个、spellchecker 3 个、node 2 个和 assets 1 个。收尾阶段继续迁移这些辅助模块及尚未共享类型的原生 IPC 通道。

## 4.1. 独立迁移源码模式到 CodeMirror 6

保留 Muya 负责所见即所得编辑，沿用现有 Markdown、选区、Vuex 和 IPC 契约。本项可独立交付，无需等待第 5 节，也不要求重构 Muya。用下列步骤替代对 `src/renderer/codeMirror/` 中 5 个旧 JS 文件的逐一转写。

- [x] **先固定切换行为。** 扩展 `test/e2e/files.spec.js`，通过源码容器和实际文档内容断言，去掉对 CM5 内部类名的依赖。在旧版跑通双向切换、输入后立即退出并保存、提交延迟内切换标签再切回、撤销不串文档。核对磁盘内容和未保存标记，区分已有问题与迁移回归。
- [x] **隔离源码编辑器。** 在 `src/renderer/` 下新增独立 TS 模块，封装 CM6 的创建、加载文档、选区读写、全选、局部替换和销毁。模块不依赖 Vue、Vuex 或 Muya。`sourceCode.vue` 负责事件总线、标签 ID、字数统计和提交。用单测覆盖 CM6 偏移量与零基行列的双向转换，包括空文档、末尾空行、中文、emoji、反向选区和越界位置。保留 `adjustCursor` 对表格、代码围栏等的兼容处理，仅在传回 Muya 时应用。
- [x] **接入 CM6。** 使用 state、view、commands、language 和 lang-markdown，配置 Markdown 高亮、撤销重做、换行、首行及每十行行号、当前行、字体、主题和文字方向。用固定高度的滚动视口替代全量渲染。切换文档时隔离历史，区分加载与用户编辑。切换标签或退出前按原标签 ID 同步提交并清除定时器。图片回填仅替换对应占位符，验证同一行多图、占位符已删除和选区映射。
- [x] **清退 CM5 并验收。** 检查全仓引用后移除旧封装、全局 `window.CodeMirror`、旧主题 CSS 和 `util/theme.ts` 中的 DOM 操作，删除 `.electron-vue/build.mts` 中复制 mode 目录的步骤及 CM5 依赖和类型，更新锁文件与第三方许可清单。运行类型检查、lint、单测、完整打包和 Electron E2E。在打包版验证中文输入法、深浅主题、RTL、长文档滚动及立即保存，确认所见即所得模式行为不变。

### 4.1 验证记录

- CM5 基线通过双向同步、快速切换和保存测试，但输入后 800 ms 内未显示未保存标记。CM6 在文档变化时同步提交，单独移动选区只更新光标。每次加载文档重建编辑状态，切回标签不保留之前的源码撤销栈。
- 已删除旧封装的 5 个 JS 文件，无新增临时类型声明。源码高亮使用应用主题变量。Muya 源码未改动。
- Linux 下通过类型检查、lint、559 项单测、第三方许可检查、完整打包和 11 项 Electron 测试。覆盖 2,002 行文档的滚动、深浅主题、RTL、Chromium 模拟中文组合输入和立即保存。尚未实测系统输入法及 Windows、macOS。

## 5. 用 TypeScript 隔离编辑器接入层

暂缓迁移或重写 `src/muya/`。保留现有编辑体验、Markdown 文件格式和 IPC。应用负责文档、标签页、设置、文件和窗口，编辑器负责内容编辑。新引擎应能通过实现相同接口接入，无需修改 Vue 页面和保存流程。

- [x] 在 `src/renderer/editor/` 定义应用需要的编辑器接口、选区、事件、宿主回调和设置。接口不引用 Muya、Vue、Vuex 或 Electron 类型。源码模式和预览模式共享文档变更约定。
- [x] 将实例创建、插件、主题、设置转换、事件订阅与释放、编辑命令及导出集中在 Muya 适配器。避免重复挂载时累积插件和回调。
- [x] 收拢字数统计、图片解析、HTML 预览、目录锚点等辅助依赖。限制应用对内核的直接导入，保留独立构建。
- [x] 用替身验证接入契约和资源释放，用真实引擎验证标签切换、源码同步、快捷键和浮层。运行类型检查、lint、单测、应用与 Muya 构建以及 E2E。
- [ ] 补充完整 HTML 和 PDF 导出的端到端回归测试。
- [ ] 后续分批收窄选区、拼写和右键菜单所需数据，隔离光标及历史兼容逻辑、DOM 和样式约定。用同一组编辑与导出样例验证候选引擎，再决定重构或替换。

应用通过 `editor/contracts.ts` 引用契约，通过 `editor/index.ts` 创建编辑器和渲染预览，通过 `editor/markdown.ts` 使用静态工具。替换时在 `editor/` 下并列实现新适配器，切换两个入口的导出。依赖边界单测检查应用源码中的直接导入。

本轮验证通过类型检查、lint、572 项单测、应用打包、Muya 独立构建和 15 项 E2E。

## 6. 收尾和防回退

- [ ] 随业务模块迁移对应单测，最后清点遗漏。分别评估 E2E、规范测试、构建脚本及工具是否转为 TS 或用 JSDoc 配合 `checkJs` 检查，记录保留 JS 的路径和原因。
- [ ] 清理临时声明和类型抑制，核对各目录的 `jsconfig.json` 与根配置。为保留的 Muya JS 提供独立类型边界后，再关闭应用业务配置的 `allowJs`，必要时为脚本单独配置检查。
- [x] 在 CI 中阻止新增未经检查的业务 JS 和 Vue 脚本。排除生成物和原样引入的第三方库，保留明确的例外清单。
- [ ] 完成标准为应用业务代码、编辑器接入层和相关单测全部纳入严格检查（暂不包括 Muya 内部实现），Vue 脚本与模板检查通过，lint、单测、规范测试、E2E、应用与 Muya 构建全部通过。

### 第六阶段第一批

- [x] 将剩余 11 个单测文件、Markdown 测试辅助模块及规范检查和报告脚本迁入 TS。`test/unit/` 和 `test/specs/` 无剩余 JS。为缺少声明的 `@markedjs/html-differ` 补充一个最小声明，包提供类型后移除。
- [x] 删除主进程和渲染进程各自的旧 jsconfig，Vetur 使用根 tsconfig。CI 已运行的 `bun run typecheck` 先检查文件清单和 Vue 脚本，再运行 vue-tsc。例外逐文件列在 `.electron-vue/check-types.mts`，迁移后必须删除对应项。Muya 内部与生成的覆盖率目录不参与清单检查。
- [ ] 按模块迁移剩余 12 个渲染进程业务 JS，包含 commands 7 个、node 2 个和 spellchecker 3 个。另保留生成的 `assets/symbolIcon/index.js`。在这些模块和 Muya 的类型边界就绪前保留 allowJs。
- [x] 将 `test/e2e/` 的 4 个 JS 迁入 TypeScript，复用 Playwright、Electron 和快捷键 IPC 类型。脚本检查覆盖 E2E 源码，排除运行结果。类型检查、lint、应用打包及 Linux 下 16 项 E2E 通过。
- [ ] 安装、打包钩子和工具脚本（`.electron-vue/` 4 个、`tools/` 3 个）需兼容直接由 Node 或打包器执行，优先用独立 checkJs 配置验证。保留 Vetur 规定的 JS 入口。
- [x] 单独评估规范差异。用同一比较器分别运行 main（0ecf6a7）和本批代码，CommonMark 通过 544/652，GFM 通过 23/24，失败编号完全相同。旧报告的零失败与实测不符。未改动解析器或覆盖样例。在线更新在临时目录验证成功，当前 GFM 页面提取到 28 个样例，仓库保留 24 个。
- 初始提交 `1e9320b` 中的 html-differ 4.0.0 返回 Promise，旧脚本未等待结果，误报零失败。等待后与当前比较器的失败编号完全一致。固定邮箱编码随机值后，初始与当前解析器的 676 份 HTML 相同。109 项既有差异主要涉及强调（36）、链接和图片（31）、列表（22）。CI 通过 `bun run test:specs --regressions` 按规范和编号核对新增失败与已失效的例外。完整检查仍报告全部差异。
- [x] 保留两种规范检查。CI 运行 `bun run test:specs --regressions`，仅允许 `test/specs/check.ts` 逐项列出的 108 个 CommonMark 和 1 个 GFM 已知差异。新增失败会阻止合并检查通过。已修复的例外也会触发检查，复核后从清单删除。手动运行 `bun run test:specs` 检查全部 676 项，任何差异都返回非零。更新报告不得自动扩充例外清单。
- 本批类型检查、lint 和 572 项单测通过。用临时文件验证检查能拒绝新增 JS、未声明 TS 的 Vue 普通脚本及 script setup。规范检查仍失败。

### 第六阶段右键菜单

- [x] 将 contextMenu 下 10 个 JS 收拢为 8 个 TS，移除对应清单例外。编辑器菜单只接收选区端点和拼写操作，标签菜单通过闭包保存目标 ID。侧栏粘贴状态按次计算。
- [x] 类型检查、lint、应用打包、575 项单测、17 项 Linux E2E 和规范回归检查通过。Electron 测试在双标签窗口右击文件标签，检查原生菜单项及所属窗口，拦截弹出调用以避免阻塞。

## 每批提交前

- [ ] 优先推断局部变量，显式定义跨模块接口。暂时无法迁移的 JS 可先用 JSDoc 标注边界，并按文件开启 `// @ts-check`。外部数据先按 `unknown` 接收并校验。
- [ ] 不用宽泛的 `any`、通配模块声明或关闭严格选项来消除报错。缺失的第三方类型只声明实际使用的接口，记录临时例外及移除条件。
- [ ] 运行 `bun run typecheck`、`bun run lint`、`bun run unit` 和受影响的构建及回归测试。记录剩余文件数、例外变化和验证结果，满足阶段条件后勾选对应条目。

# Muya 开源组件复用

本章独立于 TypeScript 迁移。保留所见即所得编辑和 Markdown 文件格式。按维护收益逐项决定是否替换，详见[调研报告](note/MUYA-ECOSYSTEM.md)。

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
