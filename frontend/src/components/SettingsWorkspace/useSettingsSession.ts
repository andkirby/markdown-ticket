import type { ConfigSelectorDescriptor } from '../../config/configApiClient'
import type { SelectorState } from '../ProjectSelector/types'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { toast } from 'sonner'
import { ScalarSession } from './scalarSession'
import {
  bindProjectAccent,
  loadAccentState,
  loadScalarDescriptors,
  resolveProjectAccent,
} from './settingsPersistence'

export function useSettingsSession(
  owner: boolean,
  open: boolean,
  onReturnToSetting?: (key: string) => void,
) {
  const [session] = useState(() => new ScalarSession())
  const states = useSyncExternalStore(session.subscribe, session.snapshot)
  const [descriptors, setDescriptors] = useState<ConfigSelectorDescriptor[]>(
    [],
  )
  const [selectorState, setSelectorState] = useState<
    Record<string, SelectorState>
  >({})
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [accentError, setAccentError] = useState<string | null>(null)
  const [accentsLoaded, setAccentsLoaded] = useState(false)
  const generationRef = useRef(0)
  const loadRevisionRef = useRef(0)
  const accentRevisionRef = useRef(0)
  const visibleRef = useRef(open)
  visibleRef.current = open
  session.onFailure = (key, message) => {
    if (!visibleRef.current) {
      toast.error(message, {
        action: {
          label: 'Open Settings',
          onClick: () => onReturnToSetting?.(key),
        },
      })
    }
  }

  const reload = useCallback(async () => {
    if (!owner)
      return
    const access = generationRef.current
    const readRevision = ++loadRevisionRef.current
    const readRevisions = session.captureRead()
    setLoading(true)
    setLoadError(null)
    try {
      const data = await loadScalarDescriptors(session, readRevisions)
      if (
        access !== generationRef.current
        || readRevision !== loadRevisionRef.current
      ) {
        return
      }
      setDescriptors(data.descriptors)
      data.bind()
    }
    catch (error) {
      if (
        access === generationRef.current
        && readRevision === loadRevisionRef.current
      ) {
        setLoadError(
          error instanceof Error ? error.message : 'Could not load settings.',
        )
      }
    }
    finally {
      if (
        access === generationRef.current
        && readRevision === loadRevisionRef.current
      ) {
        setLoading(false)
      }
    }
  }, [owner, session])

  const reloadAccents = useCallback(async () => {
    if (!owner)
      return
    const access = generationRef.current
    const readRevision = ++accentRevisionRef.current
    const readRevisions = session.captureRead()
    setAccentError(null)
    try {
      const state = await loadAccentState()
      if (
        access !== generationRef.current
        || readRevision !== accentRevisionRef.current
      ) {
        return
      }
      for (const key of Object.keys(session.snapshot())) {
        if (key.startsWith('accent:')) {
          session.reconcile(
            key,
            state[key.slice(7)]?.accent ?? null,
            readRevisions,
          )
        }
      }
      setSelectorState(state)
      setAccentsLoaded(true)
    }
    catch (error) {
      if (
        access === generationRef.current
        && readRevision === accentRevisionRef.current
      ) {
        setAccentError(
          error instanceof Error
            ? error.message
            : 'Could not load project colors.',
        )
      }
    }
  }, [owner, session])

  useEffect(() => {
    if (!owner) {
      generationRef.current++
      loadRevisionRef.current++
      accentRevisionRef.current++
      session.invalidate()
      setDescriptors([])
      setSelectorState({})
      setAccentsLoaded(false)
      setLoadError(null)
      setAccentError(null)
      setLoading(false)
      return
    }
    if (open) {
      void reload()
      void reloadAccents()
    }
  }, [owner, open, reload, reloadAccents, session])

  useEffect(
    () => () => {
      generationRef.current++
      session.invalidate()
    },
    [session],
  )

  const bindAccent = useCallback(
    (projectCode: string) => {
      const access = generationRef.current
      return bindProjectAccent(
        session,
        projectCode,
        selectorState[projectCode]?.accent ?? null,
        (state) => {
          if (access === generationRef.current)
            setSelectorState(state)
        },
      )
    },
    [selectorState, session],
  )

  return {
    session,
    states,
    descriptors: owner ? descriptors : [],
    loading,
    loadError,
    reload,
    accentError,
    accentsLoaded,
    reloadAccents,
    bindAccent,
    getProjectAccent: (projectCode: string) => resolveProjectAccent(
      states[`accent:${projectCode}`],
      selectorState[projectCode]?.accent,
    ),
  }
}
