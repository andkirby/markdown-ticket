import process from 'node:process'
import { Sanitizer } from '../sanitizer.js'

describe('sanitizer escapes once', () => {
  const previous = process.env.MCP_SECURITY_SANITIZATION
  beforeEach(() => {
    process.env.MCP_SECURITY_SANITIZATION = 'true'
  })
  afterEach(() => {
    if (previous === undefined)
      delete process.env.MCP_SECURITY_SANITIZATION
    else
      process.env.MCP_SECURITY_SANITIZATION = previous
  })

  const markdown = '# T\n\n```ts\nconst a = \'x\' && "y" / 2\n```\n'

  it('keeps an escaped code fence unchanged when the transport sanitizes it again', () => {
    const once = Sanitizer.sanitizeCRContent(markdown, 'full')
    expect(once).toContain('const a = &#x27;x&#x27; &amp;&amp; &quot;y&quot; &#x2F; 2')
    expect(Sanitizer.sanitizeMarkdown(once)).toBe(once)
    expect(Sanitizer.sanitize(once)).toBe(once)
  })

  it('escapes plain text once, however often it is sanitized', () => {
    const once = Sanitizer.sanitizeText('a & b\'s "c" < d')
    expect(once).toBe('a &amp; b&#x27;s &quot;c&quot; &lt; d')
    expect(Sanitizer.sanitizeText(once)).toBe(once)
    expect(Sanitizer.sanitize(`# ${once}`)).toBe(`# ${once}`)
  })

  it('still neutralizes markup and keeps existing character references', () => {
    expect(Sanitizer.sanitizeError('<b>x</b> &#39; &lt; &x')).toBe('&lt;b&gt;x&lt;&#x2F;b&gt; &#39; &lt; &amp;x')
    expect(Sanitizer.sanitizeText('<script>alert(1)</script>&lt;script&gt;')).toBe('&lt;script&gt;')
  })
})
