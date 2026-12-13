// A Wikimedia thumbnail's address, kept to what Wikimedia will serve another
// site (https://www.mediawiki.org/wiki/Common_thumbnail_sizes):
//
//  - Only its standard widths. Any other is answered with a 400, which is what
//    happened to the 320px addresses older lookups stored on a thing.
//  - From thumb.wikimedia.org, where the API's addresses now point. The same
//    path on upload.wikimedia.org, where they used to, is no longer reliable.
//
// Every photo is drawn through `thumbFor()`, so a stored address in the old
// form is corrected when it is shown and no row has to be rewritten. A shell
// with a CSP has to allow both hosts (electron/csp.ts): an original file, which
// is what the API gives when a picture is smaller than the width asked for,
// still comes from upload.wikimedia.org.

export const THUMB_STEPS = [20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840]

// The width in a thumbnail's address: ".../thumb/a/ab/File.jpg/96px-File.jpg".
// What comes before it in the last segment is a rendering option ("page1-",
// "lossy-"), never part of the file's name, so the first match is the width.
const WIDTH = /^([^/]*?)(\d+)px-/

export const THUMB_HOST = 'https://thumb.wikimedia.org'
const OLD_THUMB_HOST = 'https://upload.wikimedia.org'

function split(url: string): { head: string; prefix: string; width: number; rest: string } | null {
  const host = [THUMB_HOST, OLD_THUMB_HOST].find((h) => url.startsWith(`${h}/`))
  if (!host || !url.includes('/thumb/')) return null
  const query = url.search(/[?#]/)
  const path = query < 0 ? url : url.slice(0, query)
  const cut = path.lastIndexOf('/') + 1
  const m = WIDTH.exec(path.slice(cut))
  if (!m) return null
  return { head: THUMB_HOST + url.slice(host.length, cut), prefix: m[1], width: Number(m[2]), rest: url.slice(cut + m[0].length) }
}

// The address of the same picture on the thumbnail host at a standard width:
// the smallest one that fills `px` CSS pixels on a dense screen, and never
// wider than the address already was. A thumbnail wider than its original does
// not exist, and the width an address came with is the only one known to be
// within it. Anything that is not a Wikimedia thumbnail (an original file,
// another host) is returned as it is.
export function thumbFor(url: string, px?: number): string
export function thumbFor(url: string | undefined, px?: number): string | undefined
export function thumbFor(url: string | undefined, px?: number): string | undefined {
  if (!url) return url
  const at = split(url)
  if (!at) return url
  const within = THUMB_STEPS.filter((s) => s <= at.width)
  if (!within.length) return url
  const want = px === undefined ? at.width : px * 2
  const width = within.find((s) => s >= want) ?? within[within.length - 1]
  return `${at.head}${at.prefix}${width}px-${at.rest}`
}
