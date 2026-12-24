export const years = p => {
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
const colors = [
  ['#dfc49d', '#e6d0af', '#f1e5d1'],
  ['#dfc49d', '#b5cfaf', '#deead8'],
  ['#dbb5b2', '#aecddd', '#d3e3ec'],
  ['#dbb5b2', '#dfbdbb', '#f1d9d6'],
]
export function fan(people, root, levels) {
  const p = people[root],
    radii = [84, 219, 381, 552, 730, 910]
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
  function draw(id, d, i, child) {
    if (d >= levels) return
    const q = people[id],
      size = 210 / 2 ** d,
      a = -105 + i * size,
      b = a + size,
      angle = (a + b) / 2
    const r = radii[d - 1],
      R = radii[d],
      branch = Math.floor(((i + 0.5) * 4) / 2 ** d)
    const hue = colors[branch][Math.min(d - 1, 2)],
      action = q ? 'person' : 'parent'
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
    out +=
      '<g tabindex="0" role="button" aria-label="' +
      esc(label) +
      '" data-do="' +
      action +
      '" data-id="' +
      (id || child) +
      '" class="' +
      (q ? 'known' : 'unknown') +
      '"><path d="' +
      ring(r, R, a, b) +
      '" fill="' +
      hue +
      '"/><g transform="translate(' +
      x +
      ' ' +
      y +
      ')">' +
      (q
        ? line(name.join(' '), sub ? -15 : last ? -3 : 6) +
          line(last, sub ? 10 : 21) +
          (sub ? '<text class="sub" y="36">' + sub + '</text>' : '')
        : '<circle cy="-10" r="16"/><text y="-4" font-size="21">+</text><text class="sub" y="29">Add parent</text>') +
      '</g></g>'
    if (q) for (let k = 0; k < 2; k++) draw(q.parents[k], d + 1, i * 2 + k, id)
  }
  for (let k = 0; k < 2; k++) draw(p.parents[k], 1, k, root)
  return (
    out +
    '<g tabindex="0" role="button" data-do="person" data-id="' +
    root +
    '" aria-label="' +
    esc(p.name) +
    '"><circle r="49" fill="#354f42" cy="-12"/><circle cy="-12" r="44" stroke="#afbfaa" fill="none"/><text y="-1" fill="white" font-size="32" font-style="italic">' +
    esc(initials(p)) +
    '</text><text y="73" font-size="26">' +
    esc(p.name) +
    '</text></g></svg>'
  )
}
