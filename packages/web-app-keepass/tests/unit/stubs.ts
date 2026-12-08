import { defineComponent, h } from 'vue'

// web-pkg ships its own slot renderer, it fails for components that get mounted by a test
export const NoContentMessageStub = defineComponent({
  name: 'NoContentMessage',
  setup(props, { slots }) {
    return () => h('div', { class: 'no-content-message' }, slots.message?.())
  }
})
