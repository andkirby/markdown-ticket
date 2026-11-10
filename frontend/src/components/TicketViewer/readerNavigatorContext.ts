import type { Dispatch, SetStateAction } from 'react'
import { createContext, useCallback, useContext, useMemo, useState } from 'react'

type ReaderPane = 'main' | 'reference'
interface NavigatorController {
  activePane: ReaderPane | null
  setActivePane: Dispatch<SetStateAction<ReaderPane | null>>
}

export const ReaderNavigatorContext = createContext<NavigatorController | null>(null)

export function useReaderNavigatorController(): NavigatorController {
  const [activePane, setActivePane] = useState<ReaderPane | null>(null)
  return useMemo(() => ({ activePane, setActivePane }), [activePane])
}

/** Standalone styleguide/tests share the same component with a local controller. */
export function useReaderNavigator(pane: ReaderPane) {
  const controller = useContext(ReaderNavigatorContext)
  const [localOpen, setLocalOpen] = useState(false)
  const setActivePane = controller?.setActivePane
  const setOpen = useCallback((open: boolean) => {
    if (setActivePane)
      setActivePane(open ? pane : null)
    else setLocalOpen(open)
  }, [setActivePane, pane])
  return { open: controller ? controller.activePane === pane : localOpen, setOpen }
}
