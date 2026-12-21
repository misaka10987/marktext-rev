# Build Instructions

Clone the repository:

```
git clone https://github.com/misaka10987/marktext-rev.git
```

### Prerequisites

Before you can get started developing, you need set up your build environment:

- Bun 1.4.5 and Node.js 24.x (used by Vite and the Electron build tools)
- Python 3.11 for the legacy node-gyp toolchain
- C++ compiler and development tools
- Build is supported on Linux, macOS and Windows

**Additional development dependencies on Linux:**

- libX11 (with headers)
- libxkbfile (with headers)
- libsecret (with headers)
- libfontconfig (with headers)

On Debian-based Linux: `sudo apt-get install libx11-dev libxkbfile-dev libsecret-1-dev libfontconfig-dev`

On Red Hat-based Linux: `sudo dnf install libX11-devel libxkbfile-devel libsecret-devel fontconfig-devel`

**Additional development dependencies on Windows:**

- Windows 10 SDK (only needed before Windows 10)
- Visual Studio 2019 (preferred)

### Let's build

1. Go to the `marktext-rev` folder
2. Install dependencies: `bun install`
3. Build MarkText binaries and packages: `bun run build`
4. MarkText binary is located under `build` folder

Use `bun install --frozen-lockfile` to install the exact versions in `bun.lock`. If you are switching an existing checkout from Yarn, remove its old `node_modules` before installing. The install builds native modules for Electron.

Copy the build app to applications folder, or if on Windows run the executable installer.

### Important scripts

```
$ bun run <script>
```

| Script          | Description                                      |
| --------------- | ------------------------------------------------ |
| `build`         | Build MarkText binaries and packages for your OS |
| `build:bin`     | Build MarkText binary for your OS                |
| `dev`           | Build and run MarkText in developer mode         |
| `lint`          | Lint code style                                  |
| `test`          | Run unit and end-to-end tests                    |
| `unit`          | Run Vitest unit tests                            |

For more scripts please see `package.json`.

### Running end-to-end tests on Linux

By default, `bun run e2e` and the end-to-end phase of `bun run test` run Electron in headless mode so test windows stay off your desktop. To show the windows while debugging, run the following command in a graphical session.

```sh
MARKTEXT_E2E_HEADED=1 bun run e2e
```

### Vite builds

`bun run pack` builds both Electron processes in `dist/electron`. Use
`pack:main` or `pack:renderer` to rebuild just one. The Vite configuration in
`.electron-vue/build.mts` emits CommonJS so the local HTML entry can load Node
dependencies and native modules through Electron. Both development and packaged
windows load the same local HTML. `bun run dev` watches both bundles and restarts
Electron after a successful rebuild. Save changes in the editor before editing
the application source.

`bun run build:muya` builds the standalone UMD library and stylesheet in
`src/muya/dist`. Run `bun run lint` and `bun run typecheck` separately from Vite.
