import { CustomComponentExtension, ExtensionPoint } from '@opencloud-eu/web-pkg'

// OpenCloud Web owns this extension point and exports it from web-pkg with the release that lets
// a place hand a progress to the bar. Until the app builds against that release it names the
// extension point by its id.
export const progressBarExtensionPoint: ExtensionPoint<CustomComponentExtension> = {
  id: 'app.runtime.global-progress-bar',
  extensionType: 'customComponent',
  multiple: false,
  defaultExtensionId: 'com.github.opencloud-eu.web.runtime.default-progress-bar'
}
