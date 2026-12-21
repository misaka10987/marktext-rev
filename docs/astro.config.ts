import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'

export default defineConfig({
  integrations: [
    starlight({
      title: 'MarkText',
      favicon: '/media/logo-small.png',
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/misaka10987/marktext-rev' },
      ],
      sidebar: [
        { label: 'Overview', slug: '' },
        {
          label: 'Guides',
          items: [
            'guides/basics',
            'guides/editing',
            'guides/markdown-syntax',
            'guides/spelling',
            'guides/images',
            'guides/image-uploader',
            'guides/export',
            'guides/linux',
            'guides/portable',
            'guides/faq',
          ],
        },
        { label: 'Key bindings', items: [{ autogenerate: { directory: 'keybindings' } }] },
        { label: 'Reference', items: [{ autogenerate: { directory: 'reference' } }] },
        { label: 'Translated introductions', collapsed: true, items: [{ autogenerate: { directory: 'translations' } }] },
      ],
    }),
  ],
})
