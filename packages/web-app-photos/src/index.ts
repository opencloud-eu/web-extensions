import '@opencloud-eu/extension-sdk/tailwind.css'
import './styles.css'
import {
  AppMenuItemExtension,
  AppNavigationItem,
  ApplicationInformation,
  ClassicApplicationScript,
  defineWebApplication,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { urlJoin } from '@opencloud-eu/web-client'
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import translations from '../l10n/translations.json'
import { applicationId, STATISTICS_ROUTE, TIMELINE_ROUTE } from './routes'
import StatisticsView from './statistics/StatisticsView.vue'
import TimelineView from './timeline/TimelineView.vue'

export default defineWebApplication({
  setup() {
    const { $gettext } = useGettext()
    const userStore = useUserStore()

    const routes: ClassicApplicationScript['routes'] = [
      {
        // stable entry point: what "/" shows may change, /timeline stays
        name: applicationId,
        path: '/',
        redirect: { name: TIMELINE_ROUTE }
      },
      {
        name: TIMELINE_ROUTE,
        path: '/timeline',
        component: TimelineView,
        meta: {
          authContext: 'user' as const,
          title: $gettext('Timeline'),
          patchCleanPath: true,
          hasSideBar: false
        }
      },
      {
        name: STATISTICS_ROUTE,
        path: '/statistics',
        component: StatisticsView,
        meta: {
          authContext: 'user' as const,
          title: $gettext('Statistics'),
          patchCleanPath: true,
          hasSideBar: false
        }
      }
    ]

    const appInfo: ApplicationInformation = {
      name: $gettext('Photos'),
      id: applicationId,
      icon: 'image'
    }

    const navItems: AppNavigationItem[] = [
      {
        name: () => $gettext('Timeline'),
        icon: 'image',
        route: { name: TIMELINE_ROUTE },
        priority: 10
      },
      {
        name: () => $gettext('Statistics'),
        icon: 'bar-chart',
        route: { name: STATISTICS_ROUTE },
        priority: 15
      }
    ]

    const menuItems = computed<AppMenuItemExtension[]>(() => {
      if (!userStore.user) return []
      return [
        {
          id: `app.${applicationId}.menuItem`,
          type: 'appMenuItem',
          label: () => $gettext('Photos'),
          icon: 'image',
          path: urlJoin(applicationId),
          color: 'white'
        }
      ]
    })

    return {
      appInfo,
      routes,
      navItems,
      translations,
      extensions: menuItems as unknown as ClassicApplicationScript['extensions']
    }
  }
})
