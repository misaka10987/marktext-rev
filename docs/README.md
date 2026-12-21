# MarkText documentation

Browse the user guides below or open the [developer notes](../note/README.md). These guides cover the original MarkText editor. Some features and platform requirements may differ in this fork.

## User guides

- [Basics](src/content/docs/guides/basics.md), [editing](src/content/docs/guides/editing.md), [Markdown syntax](src/content/docs/guides/markdown-syntax.md), and [spelling](src/content/docs/guides/spelling.md)
- [Images](src/content/docs/guides/images.md) and [image uploaders](src/content/docs/guides/image-uploader.md)
- [Export](src/content/docs/guides/export.md) and [export themes](src/content/docs/reference/export-themes.md)
- [Linux installation](src/content/docs/guides/linux.md), [portable mode](src/content/docs/guides/portable.md), and [FAQ](src/content/docs/guides/faq.md)
- [Preferences](src/content/docs/reference/preferences.md), [themes](src/content/docs/reference/themes.md), and [key bindings](src/content/docs/keybindings/)
- [Application data](src/content/docs/reference/application-data-directory.md), [command line](src/content/docs/reference/cli.md), and [environment variables](src/content/docs/reference/environment.md)
- [Translated project introductions](src/content/docs/translations/)

## Preview the Starlight site

From the repository root, fetch image assets and install workspace dependencies.

```sh
git lfs pull
bun install --frozen-lockfile
cd docs
bun run dev --background
```

Run `bun run astro dev stop` to stop the server. Run `bun run build` from this directory to generate the site and search index in `dist/`.

Pages live in [src/content/docs](src/content/docs/). Use site paths such as `/guides/basics/` for page links and `/media/` for files in [public/media](public/media/). The sidebar order is configured in [astro.config.ts](astro.config.ts).
