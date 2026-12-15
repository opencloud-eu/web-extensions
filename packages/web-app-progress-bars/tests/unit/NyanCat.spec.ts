import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import NyanCat from '../../src/NyanCat.vue'

describe('nyan cat progress bar', () => {
  it('renders while active', () => {
    const { wrapper } = createWrapper({ active: true, progress: 40 })
    expect(wrapper.find('#nyan-cat-progress-bar').exists()).toBeTruthy()
  })
  it('does not render while not active', () => {
    const { wrapper } = createWrapper({ active: false, progress: 40 })
    expect(wrapper.find('#nyan-cat-progress-bar').exists()).toBeFalsy()
  })
  it('does not render when it is handed nothing', () => {
    const { wrapper } = createWrapper()
    expect(wrapper.find('#nyan-cat-progress-bar').exists()).toBeFalsy()
  })
  it('flies evenly from value to value when it is told how often they come', () => {
    const { wrapper } = createWrapper({ active: true, progress: 40, updateInterval: 100 })
    expect(wrapper.get('#nyan-cat-progress-bar').attributes('style')).toContain(
      '--nyan-cat-move-duration: 100ms'
    )
  })
  it('jumps from value to value when it is not told how often they come', () => {
    const { wrapper } = createWrapper({ active: true, progress: 40 })
    expect(wrapper.get('#nyan-cat-progress-bar').attributes('style')).toContain(
      '--nyan-cat-move-duration: 0ms'
    )
  })
  it('paces itself while there is no progress to tell', () => {
    const { wrapper } = createWrapper({ active: true, progress: null, updateInterval: 100 })
    expect(wrapper.get('#nyan-cat-progress-bar').attributes('style')).toContain(
      '--nyan-cat-move-duration: 0ms'
    )
  })
})

function createWrapper(
  props: { active?: boolean; progress?: number | null; updateInterval?: number } = {}
) {
  return {
    wrapper: mount(NyanCat, {
      props,
      global: {
        plugins: [...defaultPlugins()]
      }
    })
  }
}
