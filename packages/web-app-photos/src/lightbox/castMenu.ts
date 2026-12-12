import { CastChoice } from '../composables/usePhotoCast'

export interface CastChoiceGroup {
  /** the way of casting the devices belong to, null for ways that bring a dialog of their own */
  name: string | null
  choices: CastChoice[]
}

/** a single way of casting with a dialog of its own needs no menu in front of it */
export function needsCastMenu(choices: CastChoice[]): boolean {
  return choices.length > 1 || choices.some(({ opensDialog }) => !opensDialog)
}

/** what the menu lists: every choice but the device in use, by way of casting */
export function castChoiceGroups(choices: CastChoice[]): CastChoiceGroup[] {
  const byName = new Map<string | null, CastChoice[]>()
  for (const choice of choices.filter(({ active }) => !active)) {
    byName.set(choice.group, [...(byName.get(choice.group) ?? []), choice])
  }
  return [...byName].map(([name, groupChoices]) => ({ name, choices: groupChoices }))
}
