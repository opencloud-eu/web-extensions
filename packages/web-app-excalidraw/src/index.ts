import { useGettext } from 'vue3-gettext'
import {
  AppWrapperRoute,
  defineWebApplication,
  type ApplicationInformation
} from '@opencloud-eu/web-pkg'
import translations from 'virtual:l10n'

const applicationId = 'excalidraw'

export default defineWebApplication({
  setup() {
    const { $gettext } = useGettext()

    const routes = [
      {
        name: applicationId,
        path: '/:driveAliasAndItem(.*)?',
        component: async () => {
          const [{ default: App }, { makeExcalidrawAdapter }] = await Promise.all([
            import('./App.vue'),
            import('./adapters/excalidrawAdapter')
          ])
          return AppWrapperRoute(App, {
            applicationId,
            yjs: {
              makeAdapter: makeExcalidrawAdapter
            }
          })
        },
        meta: {
          authContext: 'hybrid',
          title: $gettext('Excalidraw'),
          patchCleanPath: true
        }
      }
    ]

    const appInfo: ApplicationInformation = {
      name: $gettext('Excalidraw'),
      id: applicationId,
      icon: { name: 'excalidraw', color: '#6965db', fillType: 'fill' },
      defaultExtension: 'excalidraw',
      extensions: [
        {
          extension: 'excalidraw',
          icon: { name: 'excalidraw', color: '#6965db', fillType: 'fill' },
          routeName: applicationId,
          newFileMenu: {
            menuTitle: () => $gettext('Whiteboard'),
            description: () => $gettext('Sketch together'),
            quickCreate: true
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
