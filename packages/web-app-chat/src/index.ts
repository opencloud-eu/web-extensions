import { AppMenuItemExtension, defineWebApplication } from '@opencloud-eu/web-pkg'
import { computed } from 'vue'
import { RouteRecordRaw } from 'vue-router'
import { useGettext } from 'vue3-gettext'
import translations from '../l10n/translations.json'
import { setChatConfig } from './chat/config'

import '@opencloud-eu/extension-sdk/tailwind.css'

const appId = 'chat'
const extensionId = 'com.github.opencloud-eu.web-extensions.chat'
// the secondary color of OpenCloud
const color = '#20434F'

export default defineWebApplication({
  setup({ applicationConfig }) {
    const { $gettext } = useGettext()
    setChatConfig(applicationConfig)

    const routes: RouteRecordRaw[] = [
      {
        path: '/:conversationId?',
        name: 'chat',
        // loaded when the app is opened, the chat library is large
        component: () => import('./views/ChatApp.vue'),
        props: true,
        meta: {
          authContext: 'user',
          title: $gettext('Chat'),
          patchCleanPath: true,
          entryPoint: true
        }
      }
    ]

    return {
      appInfo: {
        name: $gettext('Chat'),
        id: appId,
        icon: 'chat-3',
        color
      },
      routes,
      translations,
      extensions: computed(() => [
        {
          id: `${extensionId}.app-menu`,
          type: 'appMenuItem',
          label: () => $gettext('Chat'),
          icon: 'chat-3',
          color,
          path: '/chat',
          priority: 25
        } satisfies AppMenuItemExtension
      ])
    }
  }
})
