<template>
    <div
      class="recent-files-projects"
    >
      <button class="button-primary" @click="newFile">
        New File
      </button>
    </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'

export default defineComponent({
  methods: {
    newFile () {
      this.$store.dispatch('NEW_UNTITLED_TAB', {})
    }
  }
})
</script>

<style scoped>
  .recent-files-projects {
    background: var(--editorBgColor);
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: space-around;
  }
</style>
