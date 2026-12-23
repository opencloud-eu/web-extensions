export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** the tile of a photo: where it is and how round its corners are */
export interface ThumbnailBox extends Box {
  radius?: number
}

export type HeroKeyframe = {
  transform: string
  clipPath: string
}

export const RESTING_KEYFRAME: HeroKeyframe = {
  transform: 'translate(0px, 0px) scale(1)',
  clipPath: 'inset(0px 0px round 0px)'
}

/** the largest box of the aspect ratio that fits into the stage, centered */
export function fitInto(stage: Box, aspect: number): Box {
  const width = Math.min(stage.width, stage.height * aspect)
  const height = width / aspect
  return {
    left: stage.left + (stage.width - width) / 2,
    top: stage.top + (stage.height - height) / 2,
    width,
    height
  }
}

/**
 * The keyframe that makes an image laid out at `full` cover `thumb` instead:
 * scaled until it covers the thumbnail, moved onto it and clipped to it, round
 * corners included, so a cropped tile and the uncropped photo blend into each
 * other.
 */
export function coverKeyframe(full: Box, thumb: ThumbnailBox): HeroKeyframe {
  const scale = Math.max(thumb.width / full.width, thumb.height / full.height)
  const dx = thumb.left + thumb.width / 2 - (full.left + full.width / 2)
  const dy = thumb.top + thumb.height / 2 - (full.top + full.height / 2)
  const insetX = Math.max(0, (full.width - thumb.width / scale) / 2)
  const insetY = Math.max(0, (full.height - thumb.height / scale) / 2)
  const radius = (thumb.radius ?? 0) / scale
  return {
    transform: `translate(${dx}px, ${dy}px) scale(${scale})`,
    clipPath: `inset(${insetY}px ${insetX}px round ${radius}px)`
  }
}
