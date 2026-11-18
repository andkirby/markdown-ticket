import type { Project } from '@mdt/shared/models/Project'
import type { Dispatch, SetStateAction } from 'react'
import type { NavigateFunction, NavigateOptions, To } from 'react-router-dom'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

const SETTINGS_KEY = 'settings'
const TARGET_KEY = 'setting'
function withoutSettings(search: string) {
  const params = new URLSearchParams(search)
  params.delete(SETTINGS_KEY)
  params.delete(TARGET_KEY)
  const result = params.toString()
  return result ? `?${result}` : ''
}

/** Settings presentation intent only. Reader pathname, doc/view and selection remain untouched. */
export function useSettingsIntent(allowed = true) {
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const isOpen = allowed && params.has(SETTINGS_KEY)
  const [projectEditorTarget, setProjectEditorTarget]
    = useState<Project | null>(null)
  const returnTargetRef = useRef<HTMLElement | null>(null)
  const previousOpenRef = useRef(isOpen)

  useEffect(() => {
    if (!allowed)
      setProjectEditorTarget(null)
  }, [allowed])

  useEffect(() => {
    if (previousOpenRef.current && !isOpen) {
      const target = returnTargetRef.current
      returnTargetRef.current = null
      requestAnimationFrame(() => {
        const replacement = Array.from(
          document.querySelectorAll<HTMLElement>('[data-testid]'),
        ).find(
          element =>
            target?.dataset.testid
            && element.dataset.testid === target.dataset.testid,
        )
        const surviving = target?.isConnected ? target : replacement
        surviving?.focus()
      })
    }
    previousOpenRef.current = isOpen
  }, [isOpen])

  const close = useCallback(() => {
    if (!new URLSearchParams(location.search).has(SETTINGS_KEY))
      return
    if (location.state?.mdtSettingsOrigin) {
      navigate(-1)
    }
    else {
      navigate(
        {
          pathname: location.pathname,
          search: withoutSettings(location.search),
          hash: location.hash,
        },
        { replace: true, state: location.state },
      )
    }
  }, [location, navigate])

  const open = useCallback(
    (category = '', target?: string) => {
      if (!allowed)
        return
      const next = new URLSearchParams(location.search)
      next.set(SETTINGS_KEY, category)
      if (target)
        next.set(TARGET_KEY, target)
      else next.delete(TARGET_KEY)
      if (!isOpen && !returnTargetRef.current)
        returnTargetRef.current = document.activeElement as HTMLElement | null
      navigate(
        {
          pathname: location.pathname,
          search: `?${next}`,
          hash: location.hash,
        },
        {
          replace: isOpen,
          state: isOpen
            ? location.state
            : { ...location.state, mdtSettingsOrigin: true },
        },
      )
    },
    [allowed, isOpen, location, navigate],
  )

  const setOpen: Dispatch<SetStateAction<boolean>> = useCallback(
    (value) => {
      const next = typeof value === 'function' ? value(isOpen) : value
      if (next)
        open()
      else close()
    },
    [isOpen, open, close],
  )

  // The existing default-view hook keeps its effect order/body. Its redirect
  // retains Settings intent and unrelated query values on a direct URL.
  const currentIntentRef = useRef({ isOpen, location })
  currentIntentRef.current = { isOpen, location }
  const viewNavigate = useCallback(
    (to: To | number, options?: NavigateOptions) => {
      const current = currentIntentRef.current
      if (typeof to === 'number') {
        navigate(to)
        return
      }
      if (!current.isOpen) {
        navigate(to, options)
        return
      }
      const destination = typeof to === 'string' ? { pathname: to } : to
      navigate(
        { ...destination, search: current.location.search },
        { ...options, state: current.location.state },
      )
    },
    [navigate],
  ) as NavigateFunction

  return {
    projectEditorTarget,
    captureReturnTarget: (target: HTMLElement | null) => {
      returnTargetRef.current = target
    },
    captureProjectEditor: setProjectEditorTarget,
    isOpen,
    setOpen,
    close,
    open,
    category: params.get(SETTINGS_KEY),
    target: params.get(TARGET_KEY),
    viewNavigate,
  }
}
