import { onBeforeUnmount, onMounted, ref, unref, watch, type Ref } from 'vue'
import { Photo } from '../../types'
import { Box, coverKeyframe, fitInto, RESTING_KEYFRAME, ThumbnailBox } from '../heroGeometry'

const FLIGHT: KeyframeAnimationOptions = { duration: 260, easing: 'cubic-bezier(0.4, 0, 0.22, 1)' }
const HANDOVER_MS = 300
const SHOWN_TIMEOUT_MS = 3000

export type ThumbnailBoxLookup = (photo: Photo, reveal: boolean) => Promise<ThumbnailBox | null>

/**
 * The photo flies out of its tile when the lightbox opens and back into it
 * when it closes. A copy of the image above the dialog does the flying, the
 * dialog fades meanwhile and keeps its own image hidden.
 */
export function useLightboxHero(options: {
  root: Ref<HTMLElement | null>
  stage: Ref<HTMLElement | null>
  photo: () => Photo
  /** the photo whose image is on screen */
  shownPhotoId: Ref<string | null>
  shownUrl: () => string | undefined
  /** where the tile of a photo is, null when it is not on screen */
  thumbnailBox?: ThumbnailBoxLookup
}) {
  const { root, stage, photo, shownPhotoId, shownUrl, thumbnailBox } = options

  const flying = ref(false)
  let hero: HTMLImageElement | undefined
  let leaving = false

  function reducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  /** the image at the place it has in the lightbox, above the dialog */
  async function createHero(src: string): Promise<{ img: HTMLImageElement; full: Box } | null> {
    const stageEl = unref(stage)
    const img = new Image()
    img.src = src
    try {
      await img.decode()
    } catch {
      return null
    }
    if (!stageEl || !img.naturalHeight) {
      return null
    }
    const full = fitInto(stageEl.getBoundingClientRect(), img.naturalWidth / img.naturalHeight)
    Object.assign(img.style, {
      position: 'fixed',
      left: `${full.left}px`,
      top: `${full.top}px`,
      width: `${full.width}px`,
      height: `${full.height}px`,
      zIndex: '51',
      pointerEvents: 'none'
    })
    return { img, full }
  }

  function untilShown(id: string): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(done, SHOWN_TIMEOUT_MS)
      const stop = watch([shownPhotoId, () => photo().id], check)
      function done() {
        stop()
        clearTimeout(timer)
        resolve()
      }
      function check() {
        if (unref(shownPhotoId) === id || photo().id !== id) {
          done()
        }
      }
      check()
    })
  }

  async function enter() {
    const opened = photo()
    const src = opened.thumbnailUrl
    unref(root)?.animate([{ opacity: 0 }, { opacity: 1 }], FLIGHT)
    if (!src || !thumbnailBox) {
      return
    }
    flying.value = true
    const [thumb, created] = await Promise.all([thumbnailBox(opened, false), createHero(src)])
    if (!thumb || !created || leaving) {
      flying.value = leaving
      return
    }
    hero = created.img
    document.body.appendChild(hero)
    await hero.animate([coverKeyframe(created.full, thumb), RESTING_KEYFRAME], FLIGHT).finished
    await untilShown(opened.id)
    if (leaving || hero !== created.img) {
      return
    }
    flying.value = false
    await hero.animate([{ opacity: 1 }, { opacity: 0 }], HANDOVER_MS).finished
    created.img.remove()
  }

  /** resolves once the lightbox is out of sight */
  async function leave() {
    leaving = true
    if (reducedMotion()) {
      return
    }
    const current = photo()
    const src = (unref(shownPhotoId) === current.id && shownUrl()) || current.thumbnailUrl
    const [thumb, created] = await Promise.all([
      thumbnailBox?.(current, true) ?? null,
      src ? createHero(src) : null
    ])
    hero?.remove()
    hero = undefined
    const fade = unref(root)?.animate([{ opacity: 1 }, { opacity: 0 }], {
      ...FLIGHT,
      fill: 'forwards'
    })
    if (thumb && created) {
      flying.value = true
      hero = created.img
      document.body.appendChild(hero)
      await hero.animate([RESTING_KEYFRAME, coverKeyframe(created.full, thumb)], {
        ...FLIGHT,
        fill: 'forwards'
      }).finished
    }
    await fade?.finished
  }

  onMounted(() => {
    if (!reducedMotion()) {
      enter()
    }
  })

  onBeforeUnmount(() => {
    const last = hero
    requestAnimationFrame(() => last?.remove())
  })

  return { flying, leave }
}
