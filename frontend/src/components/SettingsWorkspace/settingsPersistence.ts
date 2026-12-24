import type { SelectorState } from '../ProjectSelector/types'
import type { ScalarSession, ScalarState } from './scalarSession'
import { authFetch } from '../../auth/authFetch'
import {
  applyConfig,
  fetchConfigSelectors,
} from '../../config/configApiClient'
import { notifyConfigConsumers } from '../../config/notifyConfigConsumers'
import { broadcastSelectorState } from '../ProjectSelector/selectorEvents'
import { isWorkspaceScalar } from './catalog'

export async function loadScalarDescriptors(
  session: ScalarSession,
  readRevisions: Record<string, number>,
) {
  const descriptors = await fetchConfigSelectors()
  return {
    descriptors,
    bind: () => {
      for (const descriptor of descriptors) {
        if (
          !isWorkspaceScalar(descriptor.selector)
          || descriptor.exposure !== 'editable'
          || !['global', 'user'].includes(descriptor.scope)
        ) {
          continue
        }
        session.bind(descriptor.selector, descriptor.value, {
          write: async (value) => {
            const result = await applyConfig(descriptor.selector, value)
            if (!result.ok)
              throw new Error(result.error.message)
            return result.effective
          },
          refresh: value => notifyConfigConsumers(descriptor.selector, value),
        })
        session.reconcile(descriptor.selector, descriptor.value, readRevisions)
      }
    },
  }
}

export async function loadAccentState(): Promise<
  Record<string, SelectorState>
> {
  const response = await authFetch('/api/config/selector')
  if (!response.ok)
    throw new Error(`Could not load project colors (${response.status}).`)
  const data = (await response.json()) as {
    selectorState?: Record<string, SelectorState>
  }
  return data.selectorState ?? {}
}

export function resolveProjectAccent(state: ScalarState | undefined, saved: string | undefined) {
  // A pending reset is null and takes precedence over the saved color.
  const accent = state ? (state.candidate !== undefined ? state.candidate : state.confirmed) : saved
  return typeof accent === 'string' ? accent : undefined
}

export function bindProjectAccent(
  session: ScalarSession,
  projectCode: string,
  confirmed: string | null,
  onSaved: (state: Record<string, SelectorState>) => void,
) {
  const key = `accent:${projectCode}`
  // Selector consumers (rail chips, browser cards) replace their snapshot only
  // from an event that carries one; refresh hands them the write's response.
  let savedState: Record<string, SelectorState> | undefined
  session.bind(key, confirmed, {
    write: async (accent) => {
      const response = await authFetch('/api/config/selector/accent', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        ownerIntent: true,
        body: JSON.stringify({ projectCode, accent }),
      })
      if (!response.ok)
        throw new Error(`Could not save project color (${response.status}).`)
      const data = (await response.json()) as {
        selectorState: Record<string, SelectorState>
      }
      savedState = data.selectorState
      onSaved(data.selectorState)
      return data.selectorState[projectCode]?.accent ?? null
    },
    refresh: () => {
      if (savedState)
        broadcastSelectorState(savedState)
    },
  })
  return key
}
