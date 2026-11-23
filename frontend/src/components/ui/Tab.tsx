import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { forwardRef } from 'react'
import { cn } from '../../lib/utils'

interface TabRowProps extends HTMLAttributes<HTMLDivElement> {
  flow?: 'scroll' | 'fit' | 'wrap'
  embedded?: boolean
  fill?: boolean
}

/** Shared visual row. The caller supplies the role and selection behavior. */
export const TabRow = forwardRef<HTMLDivElement, TabRowProps>(({ flow = 'scroll', embedded, fill, className, ...props }, ref) => {
  return <div {...props} ref={ref} className={cn('tab__list', flow === 'scroll' && 'scrollbar-hide', className)} data-tab-flow={flow} data-tab-embedded={embedded || undefined} data-tab-fill={fill || undefined} />
})

interface TabProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  preview?: boolean
  labelLimit?: 'regular' | 'short'
  labelTestId?: string
  detail?: string
  suffix?: ReactNode
}

/** One trigger and label layout for Radix, navigation buttons and static previews. */
export const Tab = forwardRef<HTMLButtonElement, TabProps>(({ preview, type = 'button', disabled, labelLimit, labelTestId, detail, suffix, children, className, ...props }, ref) => {
  const attributes = { ...props, 'className': cn('tab', className), 'data-tab-limit': labelLimit }
  const content = (
    <>
      <span className="tab__label" data-testid={labelTestId}>{children}</span>
      {detail && <span className="tab__detail">{detail}</span>}
      {suffix && <span className="tab__suffix" aria-hidden="true">{suffix}</span>}
    </>
  )
  return preview
    ? <span {...attributes}>{content}</span>
    : <button {...attributes} ref={ref} type={type} disabled={disabled}>{content}</button>
})
