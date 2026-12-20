<template>
  <div class="source-code" :dir="textDirection" ref="sourceCode"></div>
</template>

<script lang="ts">
import type { DocumentState } from '@/store/help'
import { defineComponent, type PropType } from 'vue'
import bus, { type Events, type ImageAction } from '@/bus'
import { createSourceEditor } from '@/sourceEditor'
import { wordCount } from 'muya/lib/utils'
import { mapState } from '@/store/mapState'
import { adjustCursor } from '../../util'

export default defineComponent({
  props: {
    markdown: String,
    cursor: Object as PropType<DocumentState['cursor']>,
    textDirection: { type: String, required: true }
  },

  computed: {
    ...mapState({ currentTab: state => state.editor.currentFile })
  },

  data () {
    return {
      editor: null as ReturnType<typeof createSourceEditor> | null,
      tabId: null as string | null
    }
  },

  mounted () {
    this.editor = createSourceEditor(this.$refs.sourceCode as HTMLElement, this.commitUpdate)
    this.tabId = this.currentTab.id ?? null
    this.editor.load(this.markdown ?? '', this.cursor)
    bus.$on('file-loaded', this.handleFileChange)
    bus.$on('file-changed', this.handleFileChange)
    bus.$on('selectAll', this.handleSelectAll)
    bus.$on('image-action', this.handleImageAction)
  },

  beforeDestroy () {
    bus.$off('file-loaded', this.handleFileChange)
    bus.$off('file-changed', this.handleFileChange)
    bus.$off('selectAll', this.handleSelectAll)
    bus.$off('image-action', this.handleImageAction)

    const { editor, tabId: id } = this
    if (!editor) return
    const markdown = editor.markdown()
    const selection = editor.cursor()
    editor.destroy()
    this.editor = null
    if (!id || id !== this.currentTab.id) return

    // Only Muya needs positions adjusted around tables, fences and blank lines.
    const lines = markdown.split('\n')
    const convert = (pos: typeof selection.anchor) =>
      adjustCursor(pos, lines[pos.line - 1], lines[pos.line], lines[pos.line + 1])
    let anchor = convert(selection.anchor)
    let focus = convert(selection.focus)
    if (anchor && focus && anchor.line > focus.line) [anchor, focus] = [focus, anchor]
    const cursor = anchor && focus
      ? { anchor, focus, isCollapsed: anchor.line === focus.line && anchor.ch === focus.ch }
      : null
    this.$store.dispatch('LISTEN_FOR_CONTENT_CHANGE', { id, markdown, cursor, wordCount: wordCount(markdown) })
    bus.$emit('file-changed', { id, markdown, cursor, renderCursor: true })
  },

  methods: {
    commitUpdate (changed: boolean) {
      const { editor, tabId: id } = this
      if (!editor || !id || id !== this.currentTab.id) return
      const cursor = editor.cursor()
      if (!changed) {
        this.$store.commit('SET_CURSOR', cursor)
        return
      }
      // Save and tab shortcuts may run before a debounced update would fire.
      const markdown = editor.markdown()
      this.$store.dispatch('LISTEN_FOR_CONTENT_CHANGE', { id, markdown, cursor, wordCount: wordCount(markdown) })
    },
    handleImageAction ({ id, result, alt }: ImageAction) {
      this.editor?.replaceImage(id, alt, result)
    },
    handleFileChange ({ id, markdown, cursor }: Events['file-loaded'][0]) {
      this.tabId = id ?? null
      this.editor?.load(markdown, cursor)
    },
    handleSelectAll () {
      if (this.editor?.selectAll()) return
      const active = document.activeElement
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) active.select()
    }
  }
})
</script>

<style>
  .source-code {
    --sourceCodeColor: #a31515;
    color: var(--editorColor);
    height: calc(100vh - var(--titleBarHeight));
  }
  .dark .source-code {
    --sourceCodeColor: #98c379;
  }
  .source-code .cm-editor {
    height: 100%;
    outline: none;
  }
  .source-code .cm-scroller {
    direction: inherit;
    padding: 50px max(0px, calc((100% - var(--editorAreaWidth)) / 2));
    box-sizing: border-box;
  }
  .source-code .cm-editor .cm-content {
    caret-color: currentColor;
  }
  .source-code .cm-gutters {
    border: none;
    color: inherit;
    background: transparent;
  }
  .source-code .cm-activeLine,
  .source-code .cm-activeLineGutter {
    background: var(--floatHoverColor);
  }
</style>
