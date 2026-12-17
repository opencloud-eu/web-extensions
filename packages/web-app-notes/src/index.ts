import '@opencloud-eu/extension-sdk/tailwind.css'
import {
  defineWebApplication,
  AppMenuItemExtension,
  ApplicationInformation,
  AppWrapperRoute,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { urlJoin } from '@opencloud-eu/web-client'
import translations from 'virtual:l10n'
import { useGettext } from 'vue3-gettext'
import { computed } from 'vue'
import { appId, fileExtensionNotes } from './util'

export default defineWebApplication({
  setup() {
    const { $gettext } = useGettext()
    const userStore = useUserStore()

    const routes = [
      {
        name: `${appId}-overview`,
        path: '/',
        component: () => import('./views/Overview.vue'),
        meta: {
          authContext: 'hybrid'
        }
      },
      {
        name: `${appId}-view`,
        path: '/view/:driveAliasAndItem(.*)?',
        component: async () => {
          const View = (await import('./views/View.vue')).default
          return AppWrapperRoute(View, {
            applicationId: appId
          })
        },
        meta: {
          authContext: 'hybrid',
          patchCleanPath: true
        }
      }
    ]

    const appInfo: ApplicationInformation = {
      name: $gettext('Notes'),
      id: appId,
      icon: 'sticky-note',
      color: 'var(--oc-color-icon-notes)',
      extensions: [
        {
          extension: fileExtensionNotes,
          type: 'folder',
          routeName: `${appId}-view`,
          newFileMenu: {
            menuTitle() {
              return $gettext('Notebook')
            }
          }
        }
      ]
    }

    const menuItems = computed<AppMenuItemExtension[]>(() => {
      if (!userStore.user) return []
      return [
        {
          id: `app.${appInfo.id}.menuItem`,
          type: 'appMenuItem',
          label: () => appInfo.name,
          color: appInfo.color,
          icon: appInfo.icon,
          priority: 20,
          path: urlJoin(appInfo.id)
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
