import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import UnlockForm from '../../../src/components/UnlockForm.vue'

describe('UnlockForm', () => {
  it('shows the name of the file', () => {
    const { wrapper } = createWrapper()

    expect(wrapper.find('.unlock-form-file-name').text()).toBe('passwords.kdbx')
  })

  it('emits the entered password on submit', async () => {
    const { wrapper } = createWrapper()

    await wrapper.find('input').setValue('secret')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('unlock')).toEqual([['secret']])
  })

  it('does not submit without a password', async () => {
    const { wrapper } = createWrapper()

    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('unlock')).toBeUndefined()
    expect(wrapper.find('.unlock-form-submit').attributes('disabled')).toBeDefined()
  })

  it('focuses the password field, again after an attempt to unlock', async () => {
    const { wrapper } = createWrapper({ attachTo: document.body })
    const input = wrapper.find('input').element

    expect(document.activeElement).toBe(input)

    await wrapper.setProps({ isUnlocking: true })
    input.blur()
    await wrapper.setProps({ isUnlocking: false })

    await vi.waitFor(() => expect(document.activeElement).toBe(input))
    wrapper.unmount()
  })

  it('shows the error message', async () => {
    const { wrapper } = createWrapper()

    await wrapper.setProps({ errorMessage: 'Wrong password' })

    await vi.waitFor(() => expect(wrapper.text()).toContain('Wrong password'))
  })
})

function createWrapper({
  attachTo,
  ...props
}: { errorMessage?: string; isUnlocking?: boolean; attachTo?: HTMLElement } = {}) {
  return {
    wrapper: mount(UnlockForm, {
      props: { fileName: 'passwords.kdbx', ...props },
      attachTo,
      global: { plugins: [...defaultPlugins()], stubs: { OcIcon: true } }
    })
  }
}
