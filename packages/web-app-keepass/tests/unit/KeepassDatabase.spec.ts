import * as kdbxweb from 'kdbxweb'
import { mock } from 'vitest-mock-extended'
import type { Resource } from '@opencloud-eu/web-client'
import type { AppConfigObject } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import KeepassDatabase from '../../src/KeepassDatabase.vue'
import DatabaseView from '../../src/components/DatabaseView.vue'
import UnlockForm from '../../src/components/UnlockForm.vue'
import { UnsupportedBrowserError } from '../../src/helpers/kdbx'

function createDatabase(groupName: string) {
  const credentials = new kdbxweb.Credentials(kdbxweb.ProtectedValue.fromString('secret'))
  const database = kdbxweb.Kdbx.create(credentials, 'Passwords')
  database.createGroup(database.getDefaultGroup(), groupName)
  return database
}

describe('KeepassDatabase', () => {
  it('asks for the password first', () => {
    const { wrapper, load } = createWrapper()

    expect(wrapper.findComponent(UnlockForm).exists()).toBe(true)
    expect(wrapper.findComponent(DatabaseView).exists()).toBe(false)
    expect(load).not.toHaveBeenCalled()
  })

  it('shows the database after unlocking it', async () => {
    const { wrapper, load } = createWrapper()
    load.mockResolvedValue(createDatabase('Mail'))

    await unlock(wrapper)

    expect(wrapper.findComponent(UnlockForm).exists()).toBe(false)
    expect(wrapper.findComponent(DatabaseView).text()).toContain('Mail')
  })

  it('reports a wrong password', async () => {
    const { wrapper, load } = createWrapper()
    load.mockRejectedValue(new kdbxweb.KdbxError(kdbxweb.Consts.ErrorCodes.InvalidKey))

    await unlock(wrapper)

    expect(wrapper.findComponent(DatabaseView).exists()).toBe(false)
    expect(wrapper.findComponent(UnlockForm).props('errorMessage')).toBe('Wrong password')
  })

  it('reports a file that cannot be read', async () => {
    const { wrapper, load } = createWrapper()
    load.mockRejectedValue(new kdbxweb.KdbxError(kdbxweb.Consts.ErrorCodes.BadSignature))

    await unlock(wrapper)

    expect(wrapper.findComponent(UnlockForm).props('errorMessage')).toBe(
      'The database could not be opened'
    )
  })

  it('reports a browser that cannot compute the key', async () => {
    const { wrapper, load } = createWrapper()
    load.mockRejectedValue(new UnsupportedBrowserError())

    await unlock(wrapper)

    expect(wrapper.findComponent(UnlockForm).props('errorMessage')).toBe(
      'This browser is too old to open the database'
    )
  })

  it('opens the file again with the same key when its content changes', async () => {
    const { wrapper, load } = createWrapper()
    load.mockResolvedValueOnce(createDatabase('Mail'))
    await unlock(wrapper)

    load.mockResolvedValueOnce(createDatabase('Banking'))
    await wrapper.setProps({ currentContent: new ArrayBuffer(16) })

    await vi.waitFor(() => {
      expect(wrapper.findComponent(DatabaseView).text()).toContain('Banking')
    })
    expect(load).toHaveBeenCalledTimes(2)
    expect(load.mock.calls[1][1]).toBe(load.mock.calls[0][1])
  })

  it('asks for the password again when the changed file does not open with the key', async () => {
    const { wrapper, load } = createWrapper()
    load.mockResolvedValueOnce(createDatabase('Mail'))
    await unlock(wrapper)

    load.mockRejectedValueOnce(new kdbxweb.KdbxError(kdbxweb.Consts.ErrorCodes.InvalidKey))
    await wrapper.setProps({ currentContent: new ArrayBuffer(16) })

    await vi.waitFor(() => {
      expect(wrapper.findComponent(UnlockForm).exists()).toBe(true)
    })
  })
})

async function unlock(wrapper: ReturnType<typeof createWrapper>['wrapper']) {
  wrapper.findComponent(UnlockForm).vm.$emit('unlock', 'secret')
  await vi.waitFor(() => {
    const form = wrapper.findComponent(UnlockForm)
    expect(!form.exists() || form.props('errorMessage') !== '').toBe(true)
  })
}

function createWrapper() {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const load = vi.spyOn(kdbxweb.Kdbx, 'load')
  const wrapper = mount(KeepassDatabase, {
    props: {
      resource: mock<Resource>(),
      applicationConfig: mock<AppConfigObject>(),
      currentContent: new ArrayBuffer(8),
      isReadOnly: true
    },
    global: {
      mocks: defaultComponentMocks(),
      provide: defaultComponentMocks(),
      plugins: [...defaultPlugins()],
      stubs: {
        NoContentMessage: {
          template: '<div class="no-content-message"><slot name="message" /></div>'
        },
        OcIcon: true
      }
    }
  })
  return { wrapper, load }
}
