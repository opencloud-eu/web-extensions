import { defineWebApplication } from '@opencloud-eu/web-pkg'
import { RouteRecordRaw } from 'vue-router'
import { useGettext } from 'vue3-gettext'
import translations from '../l10n/translations.json'
import { useExtensions } from './composables/useExtensions'
import { setOpenTalkConfig } from './composables/useOpenTalkConfig'
import { dashboardRouteName, roomRouteName } from './composables/useStartMeeting'
import MeetingRoom from './views/MeetingRoom.vue'
import MeetingsDashboard from './views/MeetingsDashboard.vue'

import '@opencloud-eu/extension-sdk/tailwind.css'

const appId = 'opentalk'

export default defineWebApplication({
  setup({ applicationConfig }) {
    const { $gettext } = useGettext()
    setOpenTalkConfig(applicationConfig)

    const routes: RouteRecordRaw[] = [
      {
        path: '/',
        name: dashboardRouteName,
        component: MeetingsDashboard,
        meta: {
          authContext: 'user',
          title: $gettext('Meetings'),
          patchCleanPath: true,
          entryPoint: true
        }
      },
      {
        path: '/room/:roomId',
        name: roomRouteName,
        component: MeetingRoom,
        props: true,
        meta: {
          authContext: 'user',
          title: $gettext('Meeting'),
          patchCleanPath: true
        }
      }
    ]

    return {
      appInfo: {
        name: $gettext('Meetings'),
        id: appId,
        icon: 'video-chat',
        color: '#0E9384'
      },
      routes,
      translations,
      extensions: useExtensions()
    }
  }
})
