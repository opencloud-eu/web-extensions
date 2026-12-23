import { coverKeyframe, fitInto } from '../../../src/lightbox/heroGeometry'

describe('fitInto', () => {
  const stage = { left: 0, top: 50, width: 1000, height: 500 }

  it('limits a wide photo by the width of the stage', () => {
    expect(fitInto(stage, 4)).toEqual({ left: 0, top: 175, width: 1000, height: 250 })
  })

  it('limits a tall photo by the height of the stage', () => {
    expect(fitInto(stage, 0.5)).toEqual({ left: 375, top: 50, width: 250, height: 500 })
  })
})

describe('coverKeyframe', () => {
  const full = { left: 100, top: 100, width: 800, height: 400 }

  it('scales and moves the photo onto a tile of the same shape', () => {
    const thumb = { left: 0, top: 0, width: 200, height: 100 }
    expect(coverKeyframe(full, thumb)).toEqual({
      transform: 'translate(-400px, -250px) scale(0.25)',
      clipPath: 'inset(0px 0px round 0px)'
    })
  })

  it('clips what a cropped tile does not show', () => {
    const thumb = { left: 450, top: 250, width: 100, height: 100 }
    expect(coverKeyframe(full, thumb)).toEqual({
      transform: 'translate(0px, 0px) scale(0.25)',
      clipPath: 'inset(0px 200px round 0px)'
    })
  })

  it('rounds the corners like the tile does', () => {
    const thumb = { left: 0, top: 0, width: 200, height: 100, radius: 4 }
    expect(coverKeyframe(full, thumb).clipPath).toBe('inset(0px 0px round 16px)')
  })
})
