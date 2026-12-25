export const years = (p) => {
  const birth = p.born?.slice(0, 4)
  const death = p.died?.slice(0, 4)
  if (birth && death) return birth + ' – ' + death
  if (death) return 'd. ' + death
  return birth ? 'b. ' + birth : ''
}
export const initials = (p) =>
  p.name
    .trim()
    .split(/\s+/)
    .filter((_, i, a) => !i || i === a.length - 1)
    .map((x) => x[0])
    .join('')
export const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const pt = (r, a) => [
  r * Math.sin((a * Math.PI) / 180),
  -r * Math.cos((a * Math.PI) / 180),
]
const ring = (r, R, a, b) =>
  'M' +
  pt(r, a) +
  ' L' +
  pt(R, a) +
  ' A' +
  [R, R, 0, 0, 1, ...pt(R, b)] +
  ' L' +
  pt(r, b) +
  ' A' +
  [r, r, 0, 0, 0, ...pt(r, a)] +
  ' Z'
export function fan(people, root, levels) {
  const p = people[root],
    radii = [84, 219, 381, 552, 730, 910, 1110]
  let out =
    '<svg class="fan" viewBox="-' +
    (radii[levels - 1] + 28) +
    ' -' +
    (radii[levels - 1] + 26) +
    ' ' +
    (2 * radii[levels - 1] + 56) +
    ' ' +
    (1.26 * radii[levels - 1] + 44) +
    '" xmlns="http://www.w3.org/2000/svg">'
  let filled = 0
  function draw(id, d, i, child) {
    if (d >= levels) return
    const q = people[id],
      size = 210 / 2 ** d,
      a = -105 + i * size,
      b = a + size,
      angle = (a + b) / 2
    const r = radii[d - 1],
      R = radii[d]
    // Parents wear the color of the line their surname came from.
    const line4 = d === 1 ? i * 2 : Math.floor((i * 4) / 2 ** d),
      action = q ? 'person' : 'parent'
    // An empty earlier slot has no profile to attach a parent to yet.
    if (!child) {
      out += '<path class="gap l' + line4 + ' d' + d + '" aria-hidden="true" d="' + ring(r, R, a, b) + '"/>'
      for (let k = 0; k < 2; k++) draw(null, d + 1, i * 2 + k, null)
      return
    }
    if (q && d === levels - 1) filled++
    const label = q ? q.name : 'Add parent of ' + people[child].name
    const [x, y] = pt((r + R) / 2 + (d === 1 ? 7 : 0), angle)
    const name = q?.name.split(' ') || [],
      last = name.length > 1 ? name.pop() : ''
    const inferred = people[child].inferred?.includes(id)
    const sub = q
      ? (inferred ? 'Inferred' : '') ||
        years(q) ||
        ({
          frank: 'Grandfather',
          betty: 'Grandmother',
          david: 'Father',
          laura: 'Mother',
        }[id] && ['jacob', 'shane'].includes(root)
          ? {
              frank: 'Grandfather',
              betty: 'Grandmother',
              david: 'Father',
              laura: 'Mother',
            }[id]
          : '')
      : ''
    const width = d === 1 ? 112 : d === 2 ? 137 : d > 4 ? 86 : 140
    const line = (s, h) =>
      '<text y="' +
      h +
      '" font-size="' +
      Math.min(
        d === 1 ? 21 : d === 2 ? 21 : d > 4 ? 14 : 20,
        width / (s.length * 0.53),
      ) +
      '">' +
      esc(s) +
      '</text>'
    const radial = d >= 5
    const rotation = angle < 0 ? angle + 90 : angle - 90
    const nameSize = Math.min(15, 154 / (label.length * 0.56))
    const slim = q
      ? `<text font-size="${nameSize}" y="${sub ? -3 : 5}">${esc(label)}</text>` +
        (sub ? `<text y="15" font-size="13" opacity=".77">${esc(sub)}</text>` : '')
      : '<text font-size="15" y="5">+ Add parent</text>'
    out +=
      '<g tabindex="0" role="button" aria-label="' +
      esc(label) +
      '" data-do="' +
      action +
      '" data-id="' +
      (id || child) +
      '" class="' +
      (q ? 'known' : 'unknown') +
      (inferred ? ' inferred' : '') +
      ' l' +
      line4 +
      ' d' +
      d +
      '" data-n="' +
      (2 ** d + i) +
      '"><path d="' +
      ring(r, R, a, b) +
      '"/><g transform="translate(' +
      x +
      ' ' +
      y +
      ')' +
      (radial ? ' rotate(' + rotation + ')' : '') +
      '"> ' +
      (radial ? slim : q
        ? line(name.join(' '), sub ? -15 : last ? -3 : 6) +
          line(last, sub ? 10 : 21) +
          (sub ? '<text class="sub" y="36">' + sub + '</text>' : '')
        : '<circle cy="-10" r="16"/><text y="-4" font-size="21">+</text><text class="sub" y="29">Add parent</text>') +
      '</g></g>'
    if (q || levels === 7)
      for (let k = 0; k < 2; k++) draw(q?.parents[k], d + 1, i * 2 + k, id)
  }
  for (let k = 0; k < 2; k++) draw(p.parents[k], 1, k, root)
  const brothers = ['jacob', 'shane']
  const shared =
    brothers.includes(root) &&
    brothers.every(
      (id) =>
        people[id]?.parents.length === p.parents.length &&
        p.parents.every((k) => people[id].parents.includes(k)),
    )
  const center = (shared ? brothers : [root])
    .map((id, i) => {
      const member = people[id]
      const dx = shared ? (i ? 39 : -39) : 0
      const radius = shared ? 36 : 49
      const label = shared ? member.name.split(' ')[0] : member.name
      return `<g class="center" tabindex="0" role="button" data-do="person" data-id="${id}"
      aria-label="${esc(member.name)}" transform="translate(${dx} 0)">
      <circle class="disc" r="${radius}" cy="-6"/>
      <circle r="${radius - 4}" cy="-6" class="rim"/>
      <text y="3" class="mono" font-size="${shared ? 25 : 32}" font-style="italic">${esc(initials(member))}</text>
      <text y="${shared ? 57 : 73}" font-size="${shared ? 21 : 26}">${esc(label)}</text></g>`
    })
    .join('')
  const surname = p.name.split(' ').at(-1)
  const sameLast =
    shared &&
    brothers.every((id) => people[id].name.split(' ').at(-1) === surname)
  return (
    out +
    center +
    (sameLast ? `<text y="84" font-size="23">${esc(surname)}</text>` : '') +
    (levels === 7
      ? `<text class="tally" y="173" font-size="25">Generation 7 · ${filled} of 64 placed</text><text class="tally" y="209" font-size="21">Includes inferred links</text>`
      : '') +
    '</svg>'
  )
}
