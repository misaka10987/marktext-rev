<template>
    <span :class="className" class="file-icon"></span>
</template>

<script lang="ts">
import { defineComponent } from 'vue'
import fileIcons from '@marktext/file-icons'
import '@marktext/file-icons/build/index.css'

export default defineComponent({
  props: {
    name: {
      type: String,
      required: true,
      default: 'mock.md'
    }
  },
  computed: {
    className () {
      const icon = fileIcons.matchName(this.name || 'mock.md') || fileIcons.matchName('mock.md')

      return (icon?.getClass(0, false) || '').split(/\s/)
    }
  }
})
</script>

<style scoped>
  .file-icon {
    flex-shrink: 0;
    margin-right: 5px;
  }
</style>
