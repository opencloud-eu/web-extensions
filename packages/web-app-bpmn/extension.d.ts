/// <reference types="vite/client" />
/// <reference types="@opencloud-eu/extension-sdk/l10n" />

declare module 'bpmn-js-properties-panel' {
  export const BpmnPropertiesPanelModule: any
  export const BpmnPropertiesProviderModule: any
}

declare module 'diagram-js-minimap' {
  const MinimapModule: any
  export default MinimapModule
}
