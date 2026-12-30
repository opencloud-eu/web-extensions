import { SearchPreview, SearchResult } from '@opencloud-eu/web-pkg'
import { Component, defineAsyncComponent } from 'vue'

// Loaded with the first calculation, so they stay out of the app's entry.
const CalculatorPreview = defineAsyncComponent(() => import('./CalculatorPreview.vue'))

let mathInstance: Promise<ReturnType<typeof import('mathjs/number').create>> | undefined

function loadMath() {
  mathInstance ??= import('mathjs/number').then(({ create, all }) => {
    const instance = create(all)
    instance.import(
      {
        divide: function (a: number, b: number) {
          if (b === 0) {
            throw new Error('Division by zero')
          }
          return a / b
        }
      },
      { override: true }
    )
    return instance
  })
  return mathInstance
}

export class Preview implements SearchPreview {
  public readonly component: Component

  constructor() {
    this.component = CalculatorPreview
  }

  public get available(): boolean {
    return true
  }

  public async search(term: string): Promise<SearchResult> {
    const match = term.match(/name:"\*(.+?)\*"/)
    if (!match) {
      return { totalResults: null, values: [] }
    }

    const rawInput = match[1]
    if (!rawInput.startsWith('=')) {
      return { totalResults: null, values: [] }
    }

    const expression = rawInput.slice(1)
    if (!expression) {
      return { totalResults: null, values: [] }
    }

    const math = await loadMath()
    try {
      const result = math.evaluate(expression)
      return {
        totalResults: null,
        values: [
          {
            id: 'calculator-result',
            data: {
              id: 'calculator-result',
              name: String(result),
              icon: 'calculator'
            }
          }
        ]
      }
    } catch (e) {
      if (e instanceof Error && e.message === 'Division by zero') {
        return {
          totalResults: null,
          values: [
            {
              id: 'calculator-result',
              data: {
                id: 'calculator-result',
                name: 'division-by-zero',
                icon: 'calculator'
              }
            }
          ]
        }
      }
      return { totalResults: null, values: [] }
    }
  }
}
