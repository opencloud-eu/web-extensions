import '@opencloud-eu/extension-sdk/tailwind.css'
import {
  AppMenuItemExtension,
  AppWrapperRoute,
  ApplicationInformation,
  defineWebApplication,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { urlJoin } from '@opencloud-eu/web-client'
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import translations from 'virtual:l10n'
import { FILE_EXTENSION } from './utils'

const applicationId = 'pastebin'

export default defineWebApplication({
  setup() {
    const { $gettext } = useGettext()
    const userStore = useUserStore()

    const routes = [
      {
        name: `${applicationId}-create`,
        path: '/',
        component: () => import('./Create.vue'),
        meta: {
          authContext: 'user',
          title: $gettext('Pastebin'),
          patchCleanPath: true
        }
      },
      {
        name: `${applicationId}-list`,
        path: '/list',
        component: () => import('./List.vue'),
        meta: {
          authContext: 'user',
          title: $gettext('Pastebins'),
          patchCleanPath: true
        }
      },
      {
        name: `${applicationId}-view`,
        path: '/view/:driveAliasAndItem(.*)?',
        component: async () =>
          AppWrapperRoute((await import('./View.vue')).default, { applicationId }),
        meta: {
          authContext: 'hybrid',
          title: $gettext('Pastebin'),
          patchCleanPath: true
        }
      },
      {
        name: `${applicationId}-edit`,
        path: '/edit/:driveAliasAndItem(.*)?',
        component: async () =>
          AppWrapperRoute((await import('./Edit.vue')).default, { applicationId }),
        meta: {
          authContext: 'user',
          title: $gettext('Edit Pastebin'),
          patchCleanPath: true
        }
      }
    ]

    const appInfo: ApplicationInformation = {
      name: $gettext('Pastebin'),
      id: applicationId,
      icon: 'upload',
      extensions: [
        {
          extension: FILE_EXTENSION,
          type: 'folder',
          routeName: `${applicationId}-view`
        }
      ]
    }

    const menuItems = computed<AppMenuItemExtension[]>(() => {
      if (!userStore.user) return []
      return [
        {
          id: `app.${applicationId}.menuItem`,
          type: 'appMenuItem',
          label: () => $gettext('Pastebin'),
          icon: 'upload',
          path: urlJoin(applicationId),
          color: 'white'
        }
      ]
    })

    return {
      appInfo,
      routes,
      translations,
      extensions: menuItems
    }
  }
})
