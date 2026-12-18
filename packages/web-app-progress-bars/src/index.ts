import { defineWebApplication, Extension } from '@opencloud-eu/web-pkg'
import { useGettext } from 'vue3-gettext'
import '@opencloud-eu/extension-sdk/tailwind.css'
import { computed, defineAsyncComponent, h } from 'vue'
import translations from 'virtual:l10n'

// Loaded once a progress bar is shown, so it stays out of the app's entry.
const NyanCat = defineAsyncComponent(() => import('./NyanCat.vue'))

export default defineWebApplication({
  setup() {
    const { $gettext } = useGettext()

    const appInfo = {
      name: $gettext('Progress bars'),
      id: 'progress-bars'
    }

    const nyanCatId = 'com.github.opencloud-eu.web.app.progress-bars.nyan-cat'
    const extensions = computed<Extension[]>(() => [
      {
        id: nyanCatId,
        type: 'customComponent',
        extensionPointIds: ['app.runtime.global-progress-bar'],
        content: (slots: any) => [h(NyanCat, slots)],
        userPreference: {
          optionLabel: $gettext('Nyan Cat progress bar')
        }
      }
    ])

    return {
      appInfo,
      extensions,
      translations
    }
  }
})
