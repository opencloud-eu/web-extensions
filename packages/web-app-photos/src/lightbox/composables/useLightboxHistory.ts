import { onBeforeUnmount, onMounted } from 'vue'

/**
 * Browser and mobile Back close the lightbox instead of leaving the timeline:
 * opening pushes a marker entry, popping it (back button) closes, and a close
 * through the UI consumes the leftover entry. Only the marker entry carries
 * ?photo=, so the entry a close returns to never reopens the photo on reload.
 */
export function useLightboxHistory(onBack: () => void) {
  onMounted(() => {
    // a reload on the marker entry starts on it again, it must not get a second one
    if (!history.state?.photosLightbox) {
      const lightboxUrl = window.location.href
      const timelineUrl = new URL(lightboxUrl)
      timelineUrl.searchParams.delete('photo')
      history.replaceState(history.state, '', timelineUrl.toString())
      history.pushState({ ...(history.state ?? {}), photosLightbox: true }, '', lightboxUrl)
    }
    window.addEventListener('popstate', onBack)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('popstate', onBack)
    if (history.state?.photosLightbox) {
      history.back()
    }
  })
}
