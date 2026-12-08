import { mock } from 'vitest-mock-extended'
import type { Resource } from '@opencloud-eu/web-client'
import type { AppConfigObject } from '@opencloud-eu/web-pkg'
import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import App from '../../src/App.vue'
import KeepassDatabase from '../../src/KeepassDatabase.vue'

describe('KeePass app', () => {
  it('declares the props the app wrapper looks for', () => {
    expect(Object.keys(App.props)).toEqual(
      expect.arrayContaining(['currentContent', 'resource', 'isReadOnly', 'applicationConfig'])
    )
  })

  it('loads the database component and hands its props over', async () => {
    const currentContent = new ArrayBuffer(8)
    const wrapper = mount(App, {
      props: {
        resource: mock<Resource>(),
        applicationConfig: mock<AppConfigObject>(),
        currentContent,
        isReadOnly: true
      },
      global: { plugins: [...defaultPlugins()], stubs: { OcIcon: true } }
    })

    await vi.waitFor(() => expect(wrapper.findComponent(KeepassDatabase).exists()).toBe(true))
    expect(wrapper.findComponent(KeepassDatabase).props('currentContent')).toBe(currentContent)
    expect(wrapper.findComponent(KeepassDatabase).props('isReadOnly')).toBe(true)
  })
})
