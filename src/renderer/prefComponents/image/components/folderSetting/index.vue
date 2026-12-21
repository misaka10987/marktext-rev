<template>
  <section class="image-folder">
    <h5>Global or relative image folder</h5>
    <text-box description="Global image folder" :input="imageFolderPath"
      :regexValidator="/^(?:$|([a-zA-Z]:)?[\/\\].*$)/" :defaultValue="folderPathPlaceholder"
      :onChange="value => modifyImageFolderPath(value)"></text-box>
    <div>
      <el-button size="mini" @click="modifyImageFolderPath(undefined)">Open...</el-button>
      <el-button size="mini" @click="openImageFolder">Show in Folder</el-button>
    </div>
    <compound>
      <template #head>
        <bool description="Prefer relative assets folder"
          more="https://github.com/misaka10987/marktext-rev/blob/main/docs/src/content/docs/guides/images.md"
          :bool="imagePreferRelativeDirectory"
          :onChange="value => onSelectChange('imagePreferRelativeDirectory', value)"></bool>
      </template>
      <template #children>
        <text-box description="Relative image folder name" :input="imageRelativeDirectoryName"
          :regexValidator="/^(?:$|(?![a-zA-Z]:)[^\/\\].*$)/"
          :defaultValue="relativeDirectoryNamePlaceholder"
          :onChange="value => onSelectChange('imageRelativeDirectoryName', value)"></text-box>
        <div class="footnote">
          Include <code>${filename}</code> in the text-box above to automatically insert the document file name.
        </div>
      </template>
    </compound>
  </section>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import { mapState } from '@/store/mapState'
import { shell } from 'electron'
import Bool from '@/prefComponents/common/bool/index.vue'
import Compound from '@/prefComponents/common/compound/index.vue'
import TextBox from '@/prefComponents/common/textBox/index.vue'

export default defineComponent({
  components: {
    Bool,
    Compound,
    TextBox
  },
  data () {
    return {
    }
  },
  computed: {
    ...mapState({
      imageFolderPath: state => state.preferences.imageFolderPath,
      imagePreferRelativeDirectory: state => state.preferences.imagePreferRelativeDirectory,
      imageRelativeDirectoryName: state => state.preferences.imageRelativeDirectoryName
    }),
    folderPathPlaceholder (): string {
      return this.imageFolderPath || ''
    },
    relativeDirectoryNamePlaceholder (): string {
      return this.imageRelativeDirectoryName || 'assets'
    }
  },
  methods: {
    openImageFolder () {
      shell.openPath(this.imageFolderPath)
    },
    modifyImageFolderPath (value?: string) {
      return this.$store.dispatch('SET_IMAGE_FOLDER_PATH', value)
    },
    onSelectChange (type: string, value: string | number | boolean) {
      this.$store.dispatch('SET_SINGLE_PREFERENCE', { type, value })
    }
  }
})
</script>

<style scoped>
.image-folder .footnote {
  font-size: 13px;
  & code {
    font-size: 13px;
  }
}
</style>
