import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import { defineWebApplication } from '@opencloud-eu/web-pkg'
import translations from '../l10n/translations.json'
import { extensions } from './extensions'
import { mediaCastExtensionPoint } from 'media-cast'
import { useGoogleCast } from './composables/useGoogleCast'
import { useDemoCast } from './dev/useDemoCast'

const CAST_SDK_URL = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1'

export default defineWebApplication({
  setup({ applicationConfig }) {
    const { $gettext } = useGettext()

    // the default media receiver of Google, see https://gist.github.com/jloutsenhizer/8855258
    const applicationId = applicationConfig?.receiverApplicationId || 'CC1AD845'

    // a dev server is out of reach for a cast device, a proxy in its network stands in
    const devMediaOrigin = import.meta.env.DEV ? import.meta.env.VITE_CAST_MEDIA_ORIGIN : undefined

    // prototype: a receiver registered for the slideshow page in `receiver/`
    const devSlideshowReceiverId = import.meta.env.DEV
      ? import.meta.env.VITE_CAST_SLIDESHOW_RECEIVER_ID
      : undefined

    const { mediaCast, initialize } = useGoogleCast(devSlideshowReceiverId || applicationId, {
      mediaOrigin: devMediaOrigin,
      slideshow: !!devSlideshowReceiverId
    })

    const demoCast =
      import.meta.env.DEV && import.meta.env.VITE_CAST_DEMO_CONNECTOR ? useDemoCast() : undefined

    window.__onGCastApiAvailable = (available) => {
      if (available) {
        initialize()
      }
    }

    const script = document.createElement('script')
    script.src = CAST_SDK_URL
    document.head.appendChild(script)

    const appInfo = {
      name: $gettext('Cast'),
      id: 'cast',
      icon: 'cast',
      iconFillType: 'line'
    } as const

    return {
      appInfo,
      translations,
      extensions: extensions({ mediaCast, demoCast }),
      extensionPoints: computed(() => [mediaCastExtensionPoint])
    }
  }
})
