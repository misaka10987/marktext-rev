<template>
  <div
    class="editor-wrapper"
    :class="[{ 'typewriter': typewriter, 'focus': focus, 'source': sourceCode }]"
    :style="{ 'lineHeight': lineHeight, 'fontSize': `${fontSize}px`,
    'font-family': editorFontFamily ? `${editorFontFamily}, ${defaultFontFamily}` : `${defaultFontFamily}` }"
    :dir="textDirection"
  >
    <div
      ref="editor"
      class="editor-component"
    ></div>
    <div
      class="image-viewer"
      v-show="imageViewerVisible"
    >
      <span class="icon-close" @click="setImageViewerVisible(false)">
        <svg :viewBox="CloseIcon.viewBox">
          <use :xlink:href="CloseIcon.url"></use>
        </svg>
      </span>
      <div
        ref="imageViewer"
      >
      </div>
    </div>
    <el-dialog
      :visible.sync="dialogTableVisible"
      :show-close="isShowClose"
      :modal="true"
      custom-class="ag-dialog-table"
      width="454px"
      center
      dir='ltr'
    >
      <div slot="title" class="dialog-title">
        Insert Table
      </div>
      <el-form :model="tableChecker" :inline="true">
        <el-form-item label="Rows">
          <el-input-number
            ref="rowInput"
            size="mini"
            v-model="tableChecker.rows"
            controls-position="right"
            :min="1"
            :max="30"
          ></el-input-number>
        </el-form-item>
        <el-form-item label="Columns">
          <el-input-number
            size="mini"
            v-model="tableChecker.columns"
            controls-position="right"
            :min="1"
            :max="20"
          ></el-input-number>
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button @click="dialogTableVisible = false">
          Cancel
        </el-button>
        <el-button type="primary" @click="handleDialogTableConfirm">
          OK
        </el-button>
      </div>
    </el-dialog>
    <search
      v-if="!sourceCode"
    ></search>
  </div>
</template>

<script lang="ts">
import type { DocumentState } from '@/store/help'
import { defineComponent, type PropType } from 'vue'
import { shell, webUtils } from 'electron'
import path from 'path'
import log from 'electron-log/node'
import { mapState } from '@/store/mapState'
// import ViewImage from 'view-image'
import { isChildOfDirectory } from 'common/filesystem/paths'
import type { ContentChange, PreviewEditor, EditorSettings, SearchOptions, ImagePathEntry } from '@/editor/contracts'
import { createPreviewEditor } from '@/editor'
import type { Events } from '@/bus'
import Search from '../search/index.vue'
import bus, { subscribe } from '@/bus'
import { bindEditorCommands } from '@/editor/commands'
import { DEFAULT_EDITOR_FONT_FAMILY } from '@/config'
import { showContextMenu } from '@/contextMenu/editor'
import notice from '@/services/notification'
import Printer from '@/services/printService'
import { isOsSpellcheckerSupported, offsetToWordCursor, validateLineCursor, SpellChecker } from '@/spellchecker'
import { delay, isOsx, animatedScrollTo } from '@/util'
import { moveImageToFolder, moveToRelativeFolder, uploadImage } from '@/util/fileSystem'
import { guessClipboardFilePath } from '@/util/clipboard'
import { getCssForOptions, getHtmlToc } from '@/util/pdf'
import { addCommonStyle, setEditorWidth } from '@/util/theme'

// import 'view-image/lib/imgViewer.css'
import CloseIcon from '@/assets/icons/close.svg'

const STANDAR_Y = 320

export default defineComponent({
  components: {
    Search
  },

  props: {
    markdown: String,
    cursor: Object as PropType<DocumentState['cursor']>,
    textDirection: {
      type: String,
      required: true
    },
    platform: String
  },

  computed: {
    ...mapState({
      editorSettings: (state): EditorSettings => ({
        focus: state.preferences.focus,
        theme: state.preferences.theme,
        fontSize: state.preferences.fontSize,
        lineHeight: state.preferences.lineHeight,
        tabSize: state.preferences.tabSize,
        listIndentation: state.preferences.listIndentation,
        preferLooseListItem: state.preferences.preferLooseListItem,
        autoPairBracket: state.preferences.autoPairBracket,
        autoPairMarkdownSyntax: state.preferences.autoPairMarkdownSyntax,
        autoPairQuote: state.preferences.autoPairQuote,
        trimUnnecessaryCodeBlockEmptyLines: state.preferences.trimUnnecessaryCodeBlockEmptyLines,
        bulletListMarker: state.preferences.bulletListMarker,
        orderListDelimiter: state.preferences.orderListDelimiter,
        codeBlockLineNumbers: state.preferences.codeBlockLineNumbers,
        frontmatterType: state.preferences.frontmatterType,
        superSubScript: state.preferences.superSubScript,
        footnote: state.preferences.footnote,
        isHtmlEnabled: state.preferences.isHtmlEnabled,
        isGitlabCompatibilityEnabled: state.preferences.isGitlabCompatibilityEnabled,
        hideQuickInsertHint: state.preferences.hideQuickInsertHint,
        hideLinkPopup: state.preferences.hideLinkPopup,
        autoCheck: state.preferences.autoCheck,
        sequenceTheme: state.preferences.sequenceTheme,
        spellcheckerEnabled: state.preferences.spellcheckerEnabled
      }),
      preferences: state => state.preferences,
      lineHeight: state => state.preferences.lineHeight,
      fontSize: state => state.preferences.fontSize,
      codeFontSize: state => state.preferences.codeFontSize,
      codeFontFamily: state => state.preferences.codeFontFamily,
      editorFontFamily: state => state.preferences.editorFontFamily,
      editorLineWidth: state => state.preferences.editorLineWidth,
      imageInsertAction: state => state.preferences.imageInsertAction,
      imagePreferRelativeDirectory: state => state.preferences.imagePreferRelativeDirectory,
      imageRelativeDirectoryName: state => state.preferences.imageRelativeDirectoryName,
      imageFolderPath: state => state.preferences.imageFolderPath,
      hideScrollbar: state => state.preferences.hideScrollbar,
      spellcheckerEnabled: state => state.preferences.spellcheckerEnabled,
      spellcheckerIsHunspell: state => state.preferences.spellcheckerIsHunspell,
      spellcheckerNoUnderline: state => state.preferences.spellcheckerNoUnderline,
      spellcheckerAutoDetectLanguage: state => state.preferences.spellcheckerAutoDetectLanguage,
      spellcheckerLanguage: state => state.preferences.spellcheckerLanguage,

      currentFile: state => state.editor.currentFile,
      projectTree: state => state.project.projectTree,

      // edit modes
      typewriter: state => state.preferences.typewriter,
      focus: state => state.preferences.focus,
      sourceCode: state => state.preferences.sourceCode
    })
  },

  data () {
    // Helper to ignore changes when the spell check provider was changed in settings.
    return {
      defaultFontFamily: DEFAULT_EDITOR_FONT_FAMILY,
      CloseIcon,
      printer: new Printer(),
      spellchecker: null as SpellChecker | null,
      imageViewer: null as { destroy: () => void } | null,
      spellcheckerIgnorChanges: false,
      editor: null as PreviewEditor | null,
      unsubscribe: null as (() => void) | null,
      pathname: '',
      isShowClose: false,
      dialogTableVisible: false,
      imageViewerVisible: false,
      tableChecker: {
        rows: 4,
        columns: 3
      }
    }
  },

  watch: {
    typewriter: function (value) {
      if (value) {
        this.scrollToCursor()
      }
    },

    editorSettings (next: EditorSettings, previous: EditorSettings) {
      const changed = Object.entries(next).filter(([key, value]) => previous[key as keyof EditorSettings] !== value)
      if (changed.length) this.editor?.configure(Object.fromEntries(changed))
    },

    editorLineWidth: function (value, oldValue) {
      if (value !== oldValue) {
        setEditorWidth(value)
      }
    },

    codeFontSize: function (value, oldValue) {
      if (value !== oldValue) {
        addCommonStyle({
          codeFontSize: value,
          codeFontFamily: this.codeFontFamily,
          hideScrollbar: this.hideScrollbar
        })
      }
    },

    codeFontFamily: function (value, oldValue) {
      if (value !== oldValue) {
        addCommonStyle({
          codeFontSize: this.codeFontSize,
          codeFontFamily: value,
          hideScrollbar: this.hideScrollbar
        })
      }
    },

    hideScrollbar: function (value, oldValue) {
      if (value !== oldValue) {
        addCommonStyle({
          codeFontSize: this.codeFontSize,
          codeFontFamily: this.codeFontFamily,
          hideScrollbar: value
        })
      }
    },

    spellcheckerEnabled: function (value, oldValue) {
      if (value !== oldValue) {
        const { editor, spellchecker } = this
        if (!editor || !spellchecker) return
        const { isInitialized } = spellchecker


        // Spell check is available but not initialized.
        if (value && !isInitialized) {
          this.initSpellchecker()
          return
        }

        // Enable or disable spell checker.
        if (isInitialized) {
          if (value) {
            this.enableSpellchecker()
          } else {
            spellchecker.disableSpellchecker()
          }
        }
      }
    },

    spellcheckerIsHunspell: function (value, oldValue) {
      // Special case when the OS supports multiple spell checker because the
      // language may be invalid (provider 1 may support language xyz
      // but provider 2 not). Otherwise ignore this event.
      if (isOsSpellcheckerSupported() && value !== oldValue) {
        const { spellchecker } = this
        if (!spellchecker) return
        const { isHunspell } = spellchecker
        if (value === isHunspell) {
          this.spellcheckerIgnorChanges = false

          // NOTE: Set timout because the language may be changed if it's not supported.
          delay(500).then(() => {
            // Apply language from settings that may have changed.
            const { spellcheckerLanguage } = this
            const { isEnabled, isHunspell, lang } = spellchecker
            if (value === isHunspell && isEnabled && spellcheckerLanguage !== lang) {
              this.switchSpellcheckLanguage(spellcheckerLanguage)
            }
          })
        } else {
          // Ignore all settings language changes that occur when another
          // spell check provider is selected.
          this.spellcheckerIgnorChanges = true
        }
      }
    },

    spellcheckerNoUnderline: function (value, oldValue) {
      if (value !== oldValue) {
        const { editor, spellchecker } = this
        if (!editor || !spellchecker) return

        editor.configure({ spellcheckerEnabled: !value })

        const { isEnabled } = spellchecker
        if (isEnabled) {
          spellchecker.isPassiveMode = value
        }
      }
    },

    spellcheckerAutoDetectLanguage: function (value, oldValue) {
      const { spellchecker } = this
      if (!spellchecker) return
      const { isEnabled } = spellchecker
      if (value !== oldValue && isEnabled) {
        spellchecker.automaticallyIdentifyLanguages = value
      }
    },

    spellcheckerLanguage: function (value, oldValue) {
      const { spellchecker, spellcheckerIgnorChanges } = this
      if (spellchecker && !spellcheckerIgnorChanges && value !== oldValue) {
        const { isEnabled, isInvalidState } = spellchecker
        if (isEnabled) {
          this.switchSpellcheckLanguage(value)
        } else if (isInvalidState) {
          // Spell checker is in an invalid state due to a missing dictionary and
          // therefore deactivated. We can safely enable the spell checker again
          // with the new language.
          this.enableSpellchecker()
        }
      }
    },

    currentFile: function (value, oldValue) {
      if (value && value !== oldValue) {
        this.scrollToCursor(0)
        // Hide float tools if needed.
        this.editor && this.editor.hideTools()
      }
    },

    sourceCode: function (value, oldValue) {
      if (value && value !== oldValue) {
        this.editor && this.editor.hideTools()
      }
    }
  },

  created () {
    this.$nextTick(() => {
      const ele = this.$refs.editor
      if (!(ele instanceof HTMLElement)) return
      const { editorLineWidth, typewriter, spellcheckerEnabled } = this
      const editor = createPreviewEditor(ele, this.markdown ?? '', this.editorSettings, {
        photoCreatorClick: this.photoCreatorClick,
        jumpClick: this.jumpClick,
        getPathForFile: file => webUtils.getPathForFile(file),
        imageAction: this.imageAction,
        imagePathPicker: this.imagePathPicker,
        clipboardFilePath: guessClipboardFilePath,
        imagePathAutoComplete: this.imagePathAutoComplete
      })
      this.editor = editor
      const { container } = editor

      // Create spell check wrapper and enable spell checking if preferred.
      this.spellchecker = new SpellChecker(spellcheckerEnabled)
      if (spellcheckerEnabled) {
        this.initSpellchecker()
      }

      if (typewriter) {
        this.scrollToCursor()
      }

      this.unsubscribe = subscribe(on => {
        bindEditorCommands(on, editor)
        on('selectAll', this.handleSelectAll)
        on('export', this.handleExport)
        on('print-service-clearup', this.handlePrintServiceClearup)
        on('paragraph', this.handleEditParagraph)
        on('searchValue', this.handleSearch)
        on('replaceValue', this.handReplace)
        on('find-action', this.handleFindAction)
        on('insert-image', this.insertImage)
        on('image-uploaded', this.handleUploadedImage)
        on('file-changed', this.handleFileChange)
        on('scroll-to-header', this.scrollToHeader)
        on('screenshot-captured', this.handleScreenShot)
        on('switch-spellchecker-language', this.switchSpellcheckLanguage)
      })

      editor.on('change', changes => {
        this.$store.dispatch('LISTEN_FOR_CONTENT_CHANGE', { ...changes, origin: 'preview' } satisfies ContentChange)
      })

      editor.on('formatClick', ({ event, formatType, data }) => {
        const ctrlOrMeta = (isOsx && event.metaKey) || (!isOsx && event.ctrlKey)
        if (formatType === 'link' && ctrlOrMeta) {
          this.$store.dispatch('FORMAT_LINK_CLICK', { data, dirname: window.DIRNAME })
        } else if (formatType === 'image' && ctrlOrMeta) {
          if (this.imageViewer) {
            this.imageViewer.destroy()
          }

          // Disabled due to #2120.
          // this.imageViewer = new ViewImage(this.$refs.imageViewer, {
          //   url: data,
          //   snapView: true
          // })

          this.setImageViewerVisible(true)
        }
      })

      // Disabled due to #2120.
      // editor.on('preview-image', ({ data }) => {
      //   if (this.imageViewer) {
      //     this.imageViewer.destroy()
      //   }
      //
      //   this.imageViewer = new ViewImage(this.$refs.imageViewer, {
      //     url: data,
      //     snapView: true
      //   })
      //
      //   this.setImageViewerVisible(true)
      // })

      editor.on('selection', changes => {
        const { y } = changes.cursorCoords
        if (this.typewriter) {
          const startPosition = container.scrollTop
          const toPosition = startPosition + y - STANDAR_Y

          // Prevent micro shakes and unnecessary scrolling.
          if (Math.abs(startPosition - toPosition) > 2) {
            animatedScrollTo(container, toPosition, 100)
          }
        }

        // Used to fix #628: auto scroll cursor to visible if the cursor is too low.
        if (container.clientHeight - y < 100) {
          // editableHeight is the lowest cursor position(till to top) that editor allowed.
          const editableHeight = container.clientHeight - 100
          animatedScrollTo(container, container.scrollTop + (y - editableHeight), 0)
        }

        this.$store.dispatch('SELECTION_CHANGE', changes)
      })

      editor.on('formats', formats => {
        this.$store.dispatch('SELECTION_FORMATS', formats)
      })

      editor.on('contextMenu', (event, selection) => {
        if (!this.spellchecker) return
        const { isEnabled } = this.spellchecker

        // NOTE: Right clicking on a misspelled word select the whole word
        // by Chromium.
        if (isEnabled && validateLineCursor(selection)) {
          const { start: startCursor } = selection
          const { offset: lineOffset } = startCursor
          const { text } = startCursor.block
          const wordInfo = SpellChecker.extractWord(text, lineOffset)
          if (wordInfo) {
            const { left, right, word } = wordInfo

            // Translate offsets into a cursor with the given line.
            const wordRange = offsetToWordCursor(selection, left, right)

            // NOTE: Need to check whether the word is misspelled because
            // suggestions may be empty even if word is misspelled.
            if (this.spellchecker.isMisspelled(word)) {
              this.spellchecker.getWordSuggestion(word)
                .then(wordSuggestions => {
                  const replaceCallback = (replacement: string) => {
                    // wordRange := replace this range with the replacement
                    if (this.editor === editor) editor.replaceWord(selection, wordRange, replacement)
                  }
                  showContextMenu(event, selection, this.spellchecker, word, { suggestions: wordSuggestions, replace: replaceCallback })
                })
            } else {
              showContextMenu(event, selection, this.spellchecker, word)
            }
            return
          }
        }

        // No word selected or fallback
        showContextMenu(event, selection, isEnabled ? this.spellchecker : null, '')
      })

      document.addEventListener('keyup', this.keyup)

      setEditorWidth(editorLineWidth)
    })
  },
  methods: {
    photoCreatorClick: (url: string) => {
      shell.openExternal(url)
    },

    jumpClick (linkInfo: { href: string }) {
      const { href } = linkInfo
      this.$store.dispatch('FORMAT_LINK_CLICK', { data: { href }, dirname: window.DIRNAME })
    },

    async imagePathAutoComplete (src: string) {
      const files: ImagePathEntry[] = await this.$store.dispatch('ASK_FOR_IMAGE_AUTO_PATH', src)
      return files.map(f => {
        const iconClass = f.type === 'directory' ? 'icon-folder' : 'icon-image'
        return Object.assign(f, { iconClass, text: f.file + (f.type === 'directory' ? '/' : '') })
      })
    },

    async imageAction (image: string | File, id?: string, alt = '') {
      // TODO(Refactor): Refactor this method.
      const {
        imageInsertAction,
        imageFolderPath,
        imagePreferRelativeDirectory,
        imageRelativeDirectoryName,
        preferences
      } = this
      const {
        filename = '',
        pathname = ''
      } = this.currentFile

      // Save an image relative to the file if the relative image directory include the filename variable.
      // The image is save relative to the root folder without a variable.
      const saveRelativeToFile = () => {
        return /\${filename}/.test(imageRelativeDirectoryName)
      }

      // Figure out the current working directory.
      const isTabSavedOnDisk = !!pathname
      let relativeBasePath = isTabSavedOnDisk ? path.dirname(pathname) : null
      if (isTabSavedOnDisk && !saveRelativeToFile() && this.projectTree) {
        const { pathname: rootPath } = this.projectTree
        if (rootPath && isChildOfDirectory(rootPath, pathname)) {
          // Save assets relative to root directory.
          relativeBasePath = rootPath
        }
      }

      const getResolvedImagePath = (imagePath: string) => {
        const replacement = isTabSavedOnDisk
          // Filename w/o extension
          ? filename.replace(/\.[^/.]+$/, '')
          : ''
        return imagePath.replace(/\${filename}/g, replacement)
      }

      const resolvedImageFolderPath = getResolvedImagePath(imageFolderPath)
      const resolvedImageRelativeDirectoryName = getResolvedImagePath(imageRelativeDirectoryName)
      let destImagePath = ''
      switch (imageInsertAction) {
        case 'upload': {
          try {
            destImagePath = await uploadImage(pathname, image, preferences)
          } catch (err) {
            notice.notify({
              title: 'Upload Image',
              type: 'warning',
              message: err instanceof Error ? err.message : String(err)
            })
            destImagePath = await moveImageToFolder(pathname, image, resolvedImageFolderPath)
          }
          break
        }
        case 'folder': {
          destImagePath = await moveImageToFolder(pathname, image, resolvedImageFolderPath)
          if (relativeBasePath && imagePreferRelativeDirectory) {
            destImagePath = await moveToRelativeFolder(relativeBasePath, resolvedImageRelativeDirectoryName, pathname, destImagePath)
          }
          break
        }
        case 'path': {
          if (typeof image === 'string') {
            // Input is a local path.
            destImagePath = image
          } else {
            // Save and move image to image folder if input is binary.
            destImagePath = await moveImageToFolder(pathname, image, resolvedImageFolderPath)

            // Respect user preferences if tab exists on disk.
            if (relativeBasePath && imagePreferRelativeDirectory) {
              destImagePath = await moveToRelativeFolder(relativeBasePath, resolvedImageRelativeDirectoryName, pathname, destImagePath)
            }
          }
          break
        }
      }

      if (id && this.sourceCode) {
        bus.$emit('image-action', {
          id,
          result: destImagePath,
          alt
        })
      }
      return destImagePath
    },

    imagePathPicker () {
      return this.$store.dispatch('ASK_FOR_IMAGE_PATH')
    },

    keyup (event: KeyboardEvent) {
      if (event.key === 'Escape') {
        this.setImageViewerVisible(false)
      }
    },

    setImageViewerVisible (status: boolean) {
      this.imageViewerVisible = status
    },

    // Helper methods for spell checker that are needed multiple times.
    initSpellchecker () {
      const {
        editor,
        spellchecker,
        spellcheckerNoUnderline,
        spellcheckerAutoDetectLanguage,
        spellcheckerLanguage
      } = this
      if (!editor || !spellchecker) return
      const { container } = editor

      spellchecker.init(
        spellcheckerLanguage,
        spellcheckerAutoDetectLanguage,
        spellcheckerNoUnderline,
        container
      )
        .catch(error => {
          log.error(`Error while initializing spell checker for language "${spellcheckerLanguage}":`)
          log.error(error)

          notice.notify({
            title: 'Spelling',
            type: 'error',
            message: `Error while initializing spell checker for language "${spellcheckerLanguage}": ${error.message}`
          })
        })
    },

    enableSpellchecker () {
      const {
        spellchecker,
        spellcheckerNoUnderline,
        spellcheckerAutoDetectLanguage,
        spellcheckerLanguage
      } = this

      if (!spellchecker) return
      spellchecker.enableSpellchecker(
        spellcheckerLanguage,
        spellcheckerAutoDetectLanguage,
        spellcheckerNoUnderline
      )
        .then(status => {
          if (!status) {
            // Unable to switch language due to missing dictionary. The spell checker is now in an invalid state.
            notice.notify({
              title: 'Spelling',
              type: 'warning',
              message: `Unable to switch to language "${spellcheckerLanguage}". Spell checker is now disabled.`
            })
          }
        })
        .catch(error => {
          log.error(`Error while enabling spell checking for "${spellcheckerLanguage}":`)
          log.error(error)

          notice.notify({
            title: 'Spelling',
            type: 'error',
            message: `Error while enabling spell checking for "${spellcheckerLanguage}": ${error.message}`
          })
        })
    },

    switchSpellcheckLanguage (languageCode: string) {
      const { spellchecker } = this
      if (!spellchecker) return
      const { isEnabled } = spellchecker

      // This method is also called from bus, so validate state before continuing.
      if (!isEnabled) {
        throw new Error('Cannot switch switch because spell checker is disabled!')
      }

      spellchecker.switchLanguage(languageCode)
        .then(langCode => {
          if (!langCode) {
            // Unable to switch language due to missing dictionary. The spell checker is now in an invalid state.
            notice.notify({
              title: 'Spelling',
              type: 'warning',
              message: `Unable to switch to language "${languageCode}". Spell checker is now disabled.`
            })
          } else if (langCode !== languageCode) {
            // Unable to switch language but fallback was successful.
            notice.notify({
              title: 'Spelling',
              type: 'warning',
              message: `Current spelling language is "${langCode}" because "${languageCode}" dictionary is missing.`
            })
          }
        })
        .catch(error => {
          log.error(`Error while switching to language "${languageCode}":`)
          log.error(error)

          notice.notify({
            title: 'Spelling',
            type: 'error',
            message: `Error while switching to "${languageCode}": ${error.message}`
          })
        })
    },

    handleSelectAll () {
      if (this.sourceCode) {
        return
      }

      if (!this.editor?.selectAll()) {
        const activeElement = document.activeElement
        if (activeElement instanceof HTMLInputElement || activeElement instanceof HTMLTextAreaElement) {
          activeElement.select()
        }
      }
    },

    insertImage (src: string) {
      if (!this.sourceCode) {
        this.editor && this.editor.insertImage(src)
      }
    },

    handleSearch (value: string, opt: SearchOptions) {
      if (!this.editor) return
      const searchMatches = this.editor.search(value, opt)
      this.$store.dispatch('SEARCH', searchMatches)
      this.scrollToHighlight()
    },

    handReplace (value: string, opt: SearchOptions) {
      if (!this.editor) return
      const searchMatches = this.editor.replace(value, opt)
      this.$store.dispatch('SEARCH', searchMatches)
    },

    handleUploadedImage (url: string, deletionUrl: string) {
      this.insertImage(url)
      this.$store.dispatch('SHOW_IMAGE_DELETION_URL', deletionUrl)
    },

    scrollToCursor (duration = 300) {
      this.$nextTick(() => {
        if (!this.editor) return
        const { container } = this.editor
        const y = this.editor.cursorY()
        animatedScrollTo(container, container.scrollTop + y - STANDAR_Y, duration)
      })
    },

    scrollToHighlight () {
      return this.scrollToElement(this.editor?.highlightTarget())
    },

    scrollToHeader (slug: string) {
      return this.scrollToElement(this.editor?.headingTarget(slug))
    },

    scrollToElement (anchor?: Element | null) {
      if (!this.editor) return
      const { container } = this.editor
      if (anchor) {
        const { y } = anchor.getBoundingClientRect()
        const DURATION = 300
        animatedScrollTo(container, container.scrollTop + y - STANDAR_Y, DURATION)
      }
    },

    handleFindAction (action: 'prev' | 'next') {
      if (!this.editor) return
      const searchMatches = this.editor.find(action)
      this.$store.dispatch('SEARCH', searchMatches)
      this.scrollToHighlight()
    },

    async handleExport (options: Events['export'][0]) {
      if (!this.editor) return
      const {
        type,
        header,
        footer,
        headerFooterStyled,
        htmlTitle
      } = options

      if (!/^pdf|print|styledHtml$/.test(type)) {
        throw new Error(`Invalid type to export: "${type}".`)
      }

      const extraCss = getCssForOptions(options)
      const htmlToc = getHtmlToc(this.editor.getTOC(), options)

      switch (type) {
        case 'styledHtml': {
          try {
            const content = await this.editor.exportStyledHTML({
              title: htmlTitle || '',
              printOptimization: false,
              extraCss,
              toc: htmlToc
            })
            this.$store.dispatch('EXPORT', { type, content })
          } catch (err) {
            log.error('Failed to export document:', err)
            notice.notify({
              title: `Printing/Exporting ${htmlTitle || 'html'} failed`,
              type: 'error',
              message: err instanceof Error ? err.message : 'There is something wrong when exporting.'
            })
          }
          break
        }
        case 'pdf': {
          // NOTE: We need to set page size via Electron.
          try {
            const { pageSize, pageSizeWidth, pageSizeHeight, isLandscape } = options
            const pageOptions = {
              pageSize, pageSizeWidth, pageSizeHeight, isLandscape
            }

            const html = await this.editor.exportStyledHTML({
              title: '',
              printOptimization: true,
              extraCss,
              toc: htmlToc,
              header,
              footer,
              headerFooterStyled
            })
            this.printer.renderMarkdown(html, true)
            this.$store.dispatch('EXPORT', { type, pageOptions })
          } catch (err) {
            log.error('Failed to export document:', err)
            notice.notify({
              title: 'Printing/Exporting failed',
              type: 'error',
              message: `There is something wrong when export ${htmlTitle || 'PDF'}.`
            })
            this.handlePrintServiceClearup()
          }
          break
        }
        case 'print': {
          // NOTE: Print doesn't support page size or orientation.
          try {
            const html = await this.editor.exportStyledHTML({
              title: '',
              printOptimization: true,
              extraCss,
              toc: htmlToc,
              header,
              footer,
              headerFooterStyled
            })
            this.printer.renderMarkdown(html, true)
            this.$store.dispatch('PRINT_RESPONSE')
          } catch (err) {
            log.error('Failed to export document:', err)
            notice.notify({
              title: 'Printing/Exporting failed',
              type: 'error',
              message: `There is something wrong when print ${htmlTitle || ''}.`
            })
            this.handlePrintServiceClearup()
          }
          break
        }
      }
    },

    handlePrintServiceClearup () {
      this.printer.clearup()
    },

    handleEditParagraph (type: string) {
      if (type === 'table') {
        this.tableChecker = { rows: 4, columns: 3 }
        this.dialogTableVisible = true
        this.$nextTick(() => {
          const input = this.$refs.rowInput
          if (input && 'focus' in input && typeof input.focus === 'function') input.focus()
        })
      } else if (this.editor) {
        this.editor.updateParagraph(type)
      }
    },

    handleDialogTableConfirm () {
      this.dialogTableVisible = false
      this.editor && this.editor.createTable(this.tableChecker)
    },

    handleFileChange (document: Events['file-changed'][0]) {
      this.$nextTick(() => {
        this.editor?.restore(document)
        if (document.renderCursor) this.scrollToCursor(0)
      })
    },

    handleScreenShot () {
      if (this.editor) {
        document.execCommand('paste')
      }
    }
  },
  beforeDestroy () {
    this.unsubscribe?.()
    document.removeEventListener('keyup', this.keyup)

    this.editor?.destroy()
    this.editor = null
  }
})
</script>

<style>
  .editor-wrapper {
    height: 100%;
    position: relative;
    flex: 1;
    color: var(--editorColor);
    & .ag-dialog-table {
      & .el-button {
        font-size: 13px;
        width: 70px;
      }
    }
  }

  .editor-wrapper.source {
    position: absolute;
    z-index: -1;
    top: 0;
    left: 0;
    overflow: hidden;
  }

  .editor-component {
    height: 100%;
    overflow: auto;
    box-sizing: border-box;
    cursor: default;
  }

  .typewriter .editor-component {
    padding-top: calc(50vh - 136px);
    padding-bottom: calc(50vh - 54px);
  }

  .image-viewer {
    position: fixed;
    backdrop-filter: blur(5px);
    top: 0;
    right: 0;
    left: 0;
    bottom: 0;
    background: rgba(0, 0, 0, .8);
    z-index: 11;
    & .icon-close {
      z-index: 1000;
      width: 30px;
      height: 30px;
      position: absolute;
      top: 50px;
      left: 50px;
      display: block;
      & svg {
        fill: #efefef;
        width: 100%;
        height: 100%;
      }
    }
  }

  .iv-container {
    width: 100%;
    height: 100%;
  }

  .iv-snap-view {
    opacity: 1;
    bottom: 20px;
    right: 20px;
    top: auto;
    left: auto;
  }
</style>
