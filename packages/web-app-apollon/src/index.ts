import '@opencloud-eu/extension-sdk/tailwind.css'
import { useGettext } from 'vue3-gettext'
import {
  AppWrapperRoute,
  defineWebApplication,
  type ApplicationInformation
} from '@opencloud-eu/web-pkg'
import translations from 'virtual:l10n'

const applicationId = 'apollon'

export default defineWebApplication({
  setup() {
    const { $gettext } = useGettext()

    const routes = [
      {
        name: applicationId,
        path: '/:driveAliasAndItem(.*)?',
        component: async () => {
          const [{ default: App }, { makeApollonAdapter }] = await Promise.all([
            import('./App.vue'),
            import('./adapters/apollonAdapter')
          ])
          return AppWrapperRoute(App, {
            applicationId,
            yjs: {
              makeAdapter: makeApollonAdapter
            }
          })
        },
        meta: {
          authContext: 'hybrid',
          title: $gettext('Apollon'),
          patchCleanPath: true
        }
      }
    ]

    const appInfo: ApplicationInformation = {
      name: $gettext('Apollon'),
      id: applicationId,
      icon: 'flow-chart',
      defaultExtension: 'apollon',
      extensions: [
        {
          extension: 'apollon',
          routeName: applicationId,
          newFileMenu: {
            menuTitle: () => $gettext('UML diagram')
          }
        }
      ]
    }

    return {
      appInfo,
      routes,
      translations
    }
  }
})
