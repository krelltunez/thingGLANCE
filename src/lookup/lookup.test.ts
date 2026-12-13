import { describe, expect, it } from 'vitest'
import { cleanWikitext, parseInfobox } from './wikipedia'
import { matchRelease } from './endoflife'
import { THUMB_HOST, THUMB_STEPS, thumbFor } from './thumbnail'

describe('infobox parsing', () => {
  const wikitext = `{{Short description|2023 smartphone}}
{{Infobox mobile phone
| name = iPhone 15 Pro<br />iPhone 15 Pro Max
| developer = [[Apple Inc.|Apple]]
| colors = {{plainlist|
* {{Color sample|#F2F1EB}} White titanium
* {{Color sample|#3D4555}} Blue titanium
}}
| released = {{Start date and age |2023|09|22}}
| soc = [[Apple A17|Apple A17 Pro]]<ref name="x">{{cite web|url=http://e.com|title=T}}</ref>
| memory = 8 GB [[LPDDR5]]
| display = {{convert|6.1|in|mm|abbr=on}} [[OLED]]<!-- comment -->
| weight = {{nowrap|187 g}}
}}
Body text {{not an infobox}}.`

  it('reads top-level fields and ignores nested pipes', () => {
    const f = parseInfobox(wikitext)
    expect(f.developer).toBe('Apple')
    expect(f.released).toBe('2023-09-22')
    expect(f.soc).toBe('Apple A17 Pro')
    expect(f.memory).toBe('8 GB LPDDR5')
    expect(f.display).toBe('6.1 in OLED')
    expect(f.weight).toBe('187 g')
    expect(f.colors).toBe('White titanium, Blue titanium')
  })
  it('returns nothing when there is no infobox', () => {
    expect(parseInfobox('Just an article.')).toEqual({})
  })
  it('cleans markup to plain text', () => {
    expect(cleanWikitext("'''Original:''' [[iOS 17]]<br />{{Current iOS}}")).toBe('Original: iOS 17')
  })
})

describe('release matching', () => {
  const rel = (label: string) => ({ name: label.toLowerCase().replace(/ /g, '-'), label, releaseDate: null, isEol: false, eolFrom: null, isMaintained: true })
  const iphones = ['15', '15 Plus', '15 Pro', '15 Pro Max', '16', 'SE (3rd generation)'].map(rel)
  const strip = /apple|iphone/gi

  it('prefers the most specific release whose words are all in the name', () => {
    expect(matchRelease('iPhone 15 Pro', iphones, strip)?.label).toBe('15 Pro')
    expect(matchRelease('Apple iPhone 15 Pro Max 256 GB', iphones, strip)?.label).toBe('15 Pro Max')
    expect(matchRelease('iPhone 15', iphones, strip)?.label).toBe('15')
  })
  it('does not guess when nothing matches', () => {
    expect(matchRelease('iPhone 99', iphones, strip)).toBeNull()
  })
})

describe('thumbnail addresses', () => {
  const file = (host: string, w: number, prefix = '') => `https://${host}.wikimedia.org/wikipedia/commons/thumb/a/ab/IPhone_15_Pro.jpg/${prefix}${w}px-IPhone_15_Pro.jpg`
  const at = (w: number, prefix = '') => file('thumb', w, prefix)
  const old = (w: number, prefix = '') => file('upload', w, prefix)
  const width = (url: string) => Number(/(\d+)px-/.exec(url.slice(url.lastIndexOf('/')))?.[1])

  it('only ever asks for a standard width', () => {
    for (const from of [20, 50, 96, 120, 240, 320, 330, 640, 5000]) {
      for (const px of [undefined, 28, 36, 46, 56, 72]) expect(THUMB_STEPS).toContain(width(thumbFor(at(from), px)))
    }
  })

  it('brings an old width down to the standard one below it', () => {
    expect(thumbFor(at(96))).toBe(at(60))
    expect(thumbFor(at(320))).toBe(at(250))
    expect(thumbFor(at(330))).toBe(at(330))
  })

  it('asks for what the space needs, never more than the address had', () => {
    expect(thumbFor(at(320), 36)).toBe(at(120))
    expect(thumbFor(at(320), 72)).toBe(at(250))
    expect(thumbFor(at(320), 400)).toBe(at(250))
    expect(thumbFor(at(120), 72)).toBe(at(120))
  })

  it('moves an address stored from the old host to the thumbnail host', () => {
    expect(thumbFor(old(320))).toBe(at(250))
    expect(thumbFor(old(330), 36)).toBe(at(120))
    expect(thumbFor(old(120))).toBe(at(120))
    expect(thumbFor(old(120)).startsWith(`${THUMB_HOST}/`)).toBe(true)
  })

  it('keeps the options and the query around the width', () => {
    expect(thumbFor(at(320, 'lossy-page1-'), 36)).toBe(at(120, 'lossy-page1-'))
    expect(thumbFor(`${at(330)}?utm_source=en.wikipedia.org&utm_campaign=api`, 36)).toBe(`${at(120)}?utm_source=en.wikipedia.org&utm_campaign=api`)
    const digits = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/10px-wide.png/96px-10px-wide.png'
    expect(thumbFor(digits)).toBe('https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/10px-wide.png/60px-10px-wide.png')
  })

  it('leaves alone what is not a Wikimedia thumbnail', () => {
    const original = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/IPhone_15_Pro.jpg'
    expect(thumbFor(original, 36)).toBe(original)
    expect(thumbFor('https://example.com/thumb/a/96px-a.jpg', 36)).toBe('https://example.com/thumb/a/96px-a.jpg')
    expect(thumbFor(old(12))).toBe(old(12))
    expect(thumbFor(undefined)).toBeUndefined()
  })
})
