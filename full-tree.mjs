import { esc, years } from './fan.mjs?v=14'

// Compute levels from the children up so even a person with several families
// has one card, always above all their children.
export function fullTree(people, lines = new Map()) {
  const ids = Object.keys(people),
    children = new Map(ids.map((id) => [id, []]))
  for (const id of ids)
    for (const parent of people[id].parents) children.get(parent).push(id)
  const levels = new Map()
  function level(id) {
    if (!levels.has(id))
      levels.set(id, Math.max(0, ...children.get(id).map((k) => level(k) + 1)))
    return levels.get(id)
  }
  // Align siblings one row below their nearest parent.
  ids.forEach(level)
  for (const id of [...ids].sort((a, b) => level(b) - level(a))) {
    const parents = people[id].parents
    if (parents.length) levels.set(id, Math.min(...parents.map(level)) - 1)
  }
  const top = Math.max(...ids.map(level))
  const rows = Array.from({ length: top + 1 }, () => [])
  const placed = new Set(),
    side = new Map()
  function visit(id) {
    if (placed.has(id)) return
    placed.add(id)
    rows[top - level(id)].push(id)
    people[id].parents.forEach((parent, i) => {
      if (!side.has(parent)) side.set(parent, i)
      visit(parent)
    })
  }
  visit('jacob')
  ids.forEach(visit)
  const positions = new Map(),
    step = 182,
    pitch = 131,
    half = 38
  let links = ''
  rows.forEach((row, r) => {
    const groups = new Map()
    for (const id of row) {
      const parents = people[id].parents
      const key = parents.length ? parents.slice().sort().join(',') : '@' + id
      if (!groups.has(key)) groups.set(key, { parents, members: [] })
      groups.get(key).members.push(id)
    }
    const families = [...groups.values()]
    for (const g of families) {
      const first = g.members[0]
      // Put partners next to each other, flanked by their siblings.
      const direction = side.get(first) === 0 ? -1 : 1
      const weight = (id) =>
        id === first ? 2 : children.get(id).length ? 1 : 0
      if (side.has(first))
        g.members.sort((a, b) => direction * (weight(b) - weight(a)))
      const xs = g.parents.map((k) => positions.get(k).x)
      g.target = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : undefined
    }
    // Keep unlinked founders beside their partner in pedigree order.
    let anchor = families.findIndex((g) => g.target !== undefined)
    if (anchor < 0) anchor = 0
    families[anchor].target ??= 0
    for (let i = anchor - 1; i >= 0; i--)
      families[i].target = families[i + 1].target - step
    for (let i = anchor + 1; i < families.length; i++)
      families[i].target ??= families[i - 1].target + step
    // Interpolate founders between known households without swapping spouses.
    for (let i = 0; i < families.length; i++) {
      if (families[i].parents.length) continue
      let end = i
      while (end < families.length && !families[end].parents.length) end++
      if (i > 0 && end < families.length) {
        const a = families[i - 1].target,
          b = families[end].target
        for (let j = i; j < end; j++)
          families[j].target = a + ((b - a) * (j - i + 1)) / (end - i + 1)
      }
      i = end - 1
    }
    families.sort((a, b) => a.target - b.target)
    for (let i = 1; i < families.length; i++) {
      const a = families[i - 1],
        b = families[i]
      const partner = a.members.at(-1)
      if (
        !children
          .get(partner)
          .some((k) => people[k].parents.includes(b.members[0]))
      )
        continue
      const gap =
        b.target -
        a.target -
        ((a.members.length + b.members.length) * step) / 2 -
        22
      if (gap > 0) {
        a.target += gap / 2
        b.target -= gap / 2
      }
    }
    // Pool overlapping groups, preserving the average preferred position.
    const blocks = []
    let offset = 0
    for (const g of families) {
      g.offset = offset
      const start = g.target - offset - ((g.members.length - 1) * step) / 2
      offset += g.members.length * step + 22
      blocks.push({ start, items: [g] })
      while (blocks.length > 1 && blocks.at(-2).start > blocks.at(-1).start) {
        const right = blocks.pop(),
          left = blocks.at(-1)
        left.start +=
          ((right.start - left.start) * right.items.length) /
          (left.items.length + right.items.length)
        left.items.push(...right.items)
      }
    }
    const y = r * pitch
    for (const block of blocks)
      for (const g of block.items) {
        g.members.forEach((id, i) =>
          positions.set(id, { x: block.start + g.offset + i * step, y }),
        )
      }
    const connected = families.filter((g) => g.parents.length)
    connected.forEach(({ parents, members }, i) => {
      const bar =
        y -
        pitch +
        half +
        10 +
        ((pitch - 2 * half - 20) * (i + 1)) / (connected.length + 1)
      const xs = [...parents, ...members].map((id) => positions.get(id).x)
      let trail = '',
        strokes = ''
      const path = (d, inferred = false) => {
        trail += d
        return (
          '<path d="' + d + '" ' + (inferred ? 'stroke-dasharray="5 4"' : '') + '/>'
        )
      }
      strokes += path('M' + Math.min(...xs) + ' ' + bar + 'H' + Math.max(...xs))
      for (const id of parents) {
        const p = positions.get(id)
        strokes += path(
          'M' + p.x + ' ' + (p.y + half) + 'V' + bar,
          members.every((k) => people[k].inferred?.includes(id)),
        )
      }
      for (const id of members)
        strokes += path(
          'M' + positions.get(id).x + ' ' + bar + 'V' + (y - half),
          people[id].inferred?.length,
        )
      // One wide pale stroke underneath separates families where lines cross.
      links += `<g class="l${lines.get(members[0]) ?? 'x'}" data-family="${[...parents, ...members].join(' ')}"><path class="halo" d="${trail}"/>${strokes}</g>`
    })
  })
  const xs = [...positions.values()].map((p) => p.x)
  const left = Math.min(...xs) - 100,
    width = Math.max(...xs) - left + 100,
    height = top * pitch + 110
  let html = `<svg aria-hidden="true" width="${width}" height="${height}" viewBox="${left} -55 ${width} ${height}">${links}</svg>`
  for (const [id, pos] of positions) {
    pos.x -= left
    pos.y += 55
    const p = people[id],
      note = years(p) || p.place
    html += `<button data-do="person" data-id="${id}" class="relative l${lines.get(id) ?? 'x'} ${['jacob', 'shane'].includes(id) ? 'brother' : ''}" style="left:${pos.x - 83}px;top:${pos.y - half}px"><strong>${esc(p.name)}</strong><small>${[p.inferred?.length ? 'Inferred' : '', esc(note)].filter(Boolean).join(' · ')}</small></button>`
  }
  return { html, width, height, positions }
}
