import { unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useMessages, useModals } from '@opencloud-eu/web-pkg'
import { Photo } from '../../types'
import { usePhotoCast } from '../../composables/usePhotoCast'

/** While a cast device is connected, it shows the photo the lightbox shows. */
export function useLightboxCast(photo: () => Photo, nextPhoto: () => Photo | null = () => null) {
  const { $gettext } = useGettext()
  const { showErrorMessage } = useMessages()
  const modalStore = useModals()
  const { available, casting, receiverName, choices, connect, disconnect, show } = usePhotoCast()

  async function showCurrent() {
    if (!unref(casting)) {
      return
    }
    try {
      await show(photo(), nextPhoto())
    } catch (e) {
      showErrorMessage({
        title: $gettext('»%{ name }« could not be shown on »%{ device }«', {
          name: photo().name,
          device: unref(receiverName) ?? ''
        }),
        errors: [e]
      })
    }
  }

  watch([() => photo().id, casting], showCurrent, { immediate: true })

  function toggle() {
    if (unref(casting)) {
      disconnect()
      return
    }
    return connect()
  }

  /** a slideshow on the device must not end by a slip of the hand */
  function confirmEndSlideshow(onConfirm: () => void) {
    modalStore.dispatchModal({
      title: $gettext('End the slideshow?'),
      message: $gettext('Closing the photo ends the slideshow on »%{ device }«.', {
        device: unref(receiverName) ?? ''
      }),
      confirmText: $gettext('End slideshow'),
      onConfirm
    })
  }

  function isDialogOpen() {
    return modalStore.modals.length > 0
  }

  return {
    available,
    casting,
    receiverName,
    choices,
    connect,
    toggle,
    confirmEndSlideshow,
    isDialogOpen
  }
}
