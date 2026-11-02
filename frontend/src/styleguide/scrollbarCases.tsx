import { ScrollArea } from '../components/ui/scroll-area'

const rows = Array.from({ length: 20 }, (_, index) => `Document section ${index + 1}`)

export function ScrollbarCases() {
  return (
    <div className="scrollbar-cases">
      <section>
        <h3>Board / shared ScrollArea</h3>
        <ScrollArea className="scrollbar-cases__area" data-scrollbar-case="radix">
          <div className="scrollbar-cases__content">
            {rows.map(row => <p key={row}>{row}</p>)}
          </div>
        </ScrollArea>
      </section>
      <section>
        <h3>Reader / native scrolling</h3>
        <div className="scrollbar-cases__area scrollbar-cases__native" data-scrollbar-case="native" tabIndex={0} role="region" aria-label="Native scrollbar example">
          <div className="scrollbar-cases__content scrollbar-cases__wide">
            {rows.map(row => (
              <p key={row}>
                {row}
                {' '}
                — wide document content, with horizontal overflow.
              </p>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
