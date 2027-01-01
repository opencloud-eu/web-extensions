import {
  MonthGeometry,
  offsetInMonth,
  withinMonth
} from '../../../../src/timeline/composables/useActiveSection'

describe('withinMonth', () => {
  it('takes the share of the pixels for a month without days', () => {
    expect(withinMonth({ top: 0, height: 400, days: [] }, 100)).toBe(0.25)
  })

  it('counts photos, whatever the heights of the days', () => {
    const month: MonthGeometry = {
      top: 0,
      height: 1000,
      days: [
        { top: 0, height: 900, before: 0, count: 2 },
        { top: 900, height: 100, before: 2, count: 6 }
      ]
    }
    expect(withinMonth(month, 450)).toBe(0.125)
    expect(withinMonth(month, 900)).toBe(0.25)
    expect(withinMonth(month, 950)).toBe(0.625)
    expect(withinMonth(month, 2000)).toBe(1)
  })

  it('does not move when a day above grows', () => {
    const days = [
      { top: 0, height: 100, before: 0, count: 4 },
      { top: 100, height: 100, before: 4, count: 4 }
    ]
    const grown = [
      { top: 0, height: 700, before: 0, count: 4 },
      { top: 700, height: 100, before: 4, count: 4 }
    ]
    expect(withinMonth({ top: 0, height: 200, days }, 150)).toBe(
      withinMonth({ top: 0, height: 800, days: grown }, 750)
    )
  })
})

describe('offsetInMonth', () => {
  const month: MonthGeometry = {
    top: 0,
    height: 1000,
    days: [
      { top: 0, height: 900, before: 0, count: 2 },
      { top: 900, height: 100, before: 2, count: 6 }
    ]
  }

  it('is the inverse of withinMonth', () => {
    for (const y of [0, 450, 900, 950]) {
      expect(offsetInMonth(month, withinMonth(month, y))).toBeCloseTo(y)
    }
  })

  it('takes the share of the pixels for a month without days', () => {
    expect(offsetInMonth({ top: 0, height: 400, days: [] }, 0.25)).toBe(100)
  })
})
