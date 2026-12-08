<template>
  <div
    class="unlock-form ext:flex ext:size-full ext:justify-center ext:overflow-y-auto ext:p-2 ext:sm:p-8"
  >
    <form
      class="ext:my-auto ext:w-full ext:max-w-xl ext:rounded-xl ext:border ext:bg-role-surface-container ext:p-4 ext:sm:p-8"
      @submit.prevent="onSubmit"
    >
      <h2
        class="ext:mt-0 ext:mb-6 ext:text-xl ext:font-semibold"
        v-text="$gettext('Unlock database')"
      />
      <div class="ext:flex ext:items-start ext:gap-3">
        <oc-icon name="lock" size="large" class="ext:shrink-0" />
        <div class="ext:min-w-0">
          <p class="unlock-form-file-name ext:mt-0 ext:mb-1 ext:font-semibold ext:break-all">
            {{ fileName }}
          </p>
          <p
            class="ext:m-0 ext:text-sm"
            v-text="$gettext('Enter the password of the database to open it.')"
          />
        </div>
      </div>
      <oc-text-input
        ref="passwordInput"
        v-model="password"
        type="password"
        autocomplete="off"
        class="unlock-form-password ext:mt-4"
        :label="$gettext('Password')"
        :error-message="errorMessage"
        :error-message-debounced-time="0"
        :disabled="isUnlocking"
        :fix-message-line="true"
      />
      <div class="ext:mt-4 ext:flex ext:justify-end">
        <oc-button
          class="unlock-form-submit"
          appearance="filled"
          submit="submit"
          :disabled="!password || isUnlocking"
          :show-spinner="isUnlocking"
        >
          <span v-text="$gettext('Unlock')" />
        </oc-button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, unref, useTemplateRef, watch } from 'vue'
import { useGettext } from 'vue3-gettext'

const {
  fileName,
  isUnlocking = false,
  errorMessage = ''
} = defineProps<{
  fileName: string
  isUnlocking?: boolean
  errorMessage?: string
}>()

const emit = defineEmits<{
  (e: 'unlock', password: string): void
}>()

const { $gettext } = useGettext()

const password = ref('')
const passwordInput = useTemplateRef<{ focus: () => void }>('passwordInput')

function focusPassword() {
  unref(passwordInput)?.focus?.()
}

onMounted(focusPassword)
// the field is disabled while unlocking, which takes the focus away from it
watch(
  () => isUnlocking,
  async (unlocking) => {
    if (unlocking) {
      return
    }
    await nextTick()
    focusPassword()
  }
)

function onSubmit() {
  if (!unref(password)) {
    return
  }
  emit('unlock', unref(password))
}
</script>
