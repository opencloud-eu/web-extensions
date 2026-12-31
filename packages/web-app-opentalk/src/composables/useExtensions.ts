import { isPublicSpaceResource, Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  ActionExtension,
  AppMenuItemExtension,
  CustomComponentExtension,
  FileActionOptions,
  SidebarPanelExtension
} from '@opencloud-eu/web-pkg'
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import MeetingsPanel from '../components/MeetingsPanel.vue'
import TopBarCall from '../components/TopBarCall.vue'
import { useStartMeeting } from './useStartMeeting'

const extensionId = 'com.github.opencloud-eu.web-extensions.opentalk'

function isMeetable({ space, resources }: FileActionOptions) {
  // visitors of public links are not logged in, so they cannot start meetings
  return resources?.length === 1 && !(space && isPublicSpaceResource(space))
}

export function useExtensions() {
  const { $gettext } = useGettext()
  const { startMeetingAbout } = useStartMeeting()

  function startMeetingAction(name: string): ActionExtension['action'] {
    return {
      name,
      icon: 'video-add',
      iconFillType: 'line',
      label: () => $gettext('Start meeting'),
      isVisible: (options: FileActionOptions) => isMeetable(options),
      handler: ({ resources }: FileActionOptions) => {
        if (resources?.length) {
          startMeetingAbout(resources[0])
        }
      }
    }
  }

  return computed(() => [
    {
      id: `${extensionId}.app-menu`,
      type: 'appMenuItem',
      label: () => $gettext('Meetings'),
      icon: 'video-chat',
      color: '#0E9384',
      path: '/opentalk',
      priority: 30
    } satisfies AppMenuItemExtension,
    {
      id: `${extensionId}.top-bar`,
      type: 'customComponent',
      extensionPointIds: ['app.runtime.header.right'],
      content: TopBarCall
    } satisfies CustomComponentExtension,
    {
      id: `${extensionId}.context-action`,
      type: 'action',
      extensionPointIds: ['global.files.context-actions'],
      action: startMeetingAction('opentalk-start-meeting')
    } satisfies ActionExtension,
    {
      id: `${extensionId}.quick-action`,
      type: 'action',
      extensionPointIds: ['app.files.quick-actions'],
      action: { ...startMeetingAction('opentalk-quick-start-meeting'), hideLabel: true }
    } satisfies ActionExtension,
    {
      id: `${extensionId}.sidebar-panel`,
      type: 'sidebarPanel',
      extensionPointIds: ['global.files.sidebar'],
      panel: {
        name: 'opentalk-meetings',
        icon: 'video-chat',
        iconFillType: 'line',
        title: () => $gettext('Meetings'),
        component: MeetingsPanel,
        componentAttrs: (panelContext) => ({ panelContext }),
        isRoot: () => true,
        isVisible: ({ root, items }) =>
          items?.length === 1 && !(root && isPublicSpaceResource(root))
      }
    } satisfies SidebarPanelExtension<SpaceResource, Resource, Resource>
  ])
}
