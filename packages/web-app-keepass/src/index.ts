import '@opencloud-eu/extension-sdk/tailwind.css'
import { useGettext } from 'vue3-gettext'
import {
  AppWrapperRoute,
  defineWebApplication,
  type ApplicationInformation
} from '@opencloud-eu/web-pkg'
import App from './App.vue'
import translations from '../l10n/translations.json'

const applicationId = 'keepass'

export default defineWebApplication({
  setup() {
    const { $gettext } = useGettext()

    const routes = [
      {
        name: applicationId,
        path: '/:driveAliasAndItem(.*)?',
        component: AppWrapperRoute(App, {
          applicationId,
          fileContentOptions: {
            responseType: 'arraybuffer'
          }
        }),
        meta: {
          authContext: 'hybrid',
          title: $gettext('KeePass'),
          patchCleanPath: true
        }
      }
    ]

    const appInfo: ApplicationInformation = {
      name: $gettext('KeePass'),
      id: applicationId,
      icon: 'lock',
      defaultExtension: 'kdbx',
      extensions: [
        {
          extension: 'kdbx',
          routeName: applicationId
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
