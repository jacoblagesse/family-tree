export function validate({ people, records }, va) {
  const has = (id) =>
    typeof id === 'string' &&
    Object.hasOwn(people, id) &&
    /^[a-zA-Z0-9_-]+$/.test(id)
  if (
    !has('shane') ||
    !has('jacob') ||
    !Array.isArray(records) ||
    records.length < 9
  )
    throw Error('Choose an export from this archive.')
  const seen = new Set(),
    path = new Set()
  function visit(id) {
    if (path.has(id)) throw Error('A person cannot be their own ancestor.')
    if (seen.has(id)) return
    const p = people[id]
    if (
      !has(id) ||
      !p.name.trim() ||
      !Array.isArray(p.parents) ||
      (p.inferred && !p.inferred.every((k) => p.parents.includes(k))) ||
      p.parents.length > 2 ||
      new Set(p.parents).size !== p.parents.length
    )
      throw Error('Check names and parent links.')
    for (const k of ['alias', 'place', 'story', 'born', 'died'])
      if (typeof p[k] !== 'string') throw Error('Invalid profile.')
    for (const date of [p.born, p.died])
      if (date && !/^\d{4}(-\d\d-\d\d)?$/.test(date))
        throw Error('Enter YYYY or YYYY-MM-DD.')
    if (p.died && p.born && p.died.slice(0, 4) < p.born.slice(0, 4))
      throw Error('Check date order.')
    path.add(id)
    p.parents.forEach(visit)
    path.delete(id)
    seen.add(id)
  }
  Object.keys(people).forEach(visit)
  for (const r of records)
    if (
      typeof r.title !== 'string' ||
      (r.event &&
        (typeof r.event !== 'string' ||
          !/^\d{4}-\d{2}-\d{2}$/.test(r.event))) ||
      !r.ids.every(has) ||
      typeof r.note !== 'string' ||
      (r.url && !/^https?:\/\//i.test(r.url)) ||
      (r.image &&
        !/^(assets\/[\w.-]+|data:image\/(png|jpeg|webp);base64,[\w+/=]+)$/.test(
          r.image,
        )) ||
      (r.rows && !r.rows.every((j) => Number.isInteger(j) && va[j]))
    )
      throw Error('Check sources, links and images.')
}

// Bring an original browser copy forward without overwriting edited fields.
export function withResearch(saved, base) {
  if (!saved || saved.edition >= base.edition || !base.previousFields)
    return saved || base
  const people = {
    ...structuredClone(base.people),
    ...structuredClone(saved.people),
  }
  // A person may have corrections in multiple editions. Compare each
  // field with its first bundled value after the user's last update.
  const changes = new Map()
  for (let edition = 2; edition <= base.edition; edition++) {
    if (saved.edition >= edition) continue
    const fields =
      edition === 2 ? base.previousFields : base['edition' + edition + 'Fields']
    for (const [id, values] of Object.entries(fields || {})) {
      changes.set(id, { ...values, ...changes.get(id) })
    }
  }
  for (const [id, fields] of changes) {
    if (!saved.people[id]) continue
    for (const [key, old] of Object.entries(fields)) {
      // A change in source confidence applies only to the original parent pair.
      if (key === 'inferred' && JSON.stringify(people[id].parents) !== JSON.stringify(base.people[id].parents)) continue
      if (JSON.stringify(people[id][key]) !== JSON.stringify(old)) continue
      people[id][key] = base.people[id][key]
      if (key === 'parents' && base.people[id].inferred)
        people[id].inferred = base.people[id].inferred
    }
  }
  const records = saved.records.map((r) =>
    r.key === 'valcourt' &&
    base.previousValcourtNote &&
    r.note === base.previousValcourtNote
      ? {
          ...r,
          note:
            base.records.find((source) => source.key === 'valcourt')?.note ??
            r.note,
        }
      : r,
  )
  const keys = new Set(saved.records.map((r) => r.key))
  const additions = base.records.filter((r) => r.key && !keys.has(r.key))
  return {
    people,
    records: [...records, ...additions],
    edition: base.edition,
  }
}

// One shortest path per ancestor, including when two branches converge.
export function ancestry(people, root) {
  const paths = new Map([[root, [root]]])
  for (const [child, path] of paths) {
    for (const id of people[child].parents)
      if (!paths.has(id)) paths.set(id, [...path, id])
  }
  return paths
}

// Count pedigree positions, including repeated ancestors on separate paths.
// Each missing parent accounts for every unplaced position above that link.
export function ringProgress(people, root, levels = 7) {
  const counts = Array(levels).fill(0)
  const missing = new Map()
  function visit(id, depth) {
    counts[depth]++
    if (depth === levels - 1) return
    const parents = people[id].parents
    if (parents.length < 2) {
      const places = (2 - parents.length) * 2 ** (levels - depth - 2)
      missing.set(id, (missing.get(id) || 0) + places)
    }
    for (const parent of parents) visit(parent, depth + 1)
  }
  visit(root, 0)
  return { counts, gaps: [...missing].sort((a, b) => b[1] - a[1]) }
}

// Give everyone one of the root's four grandparent lines (0-3), so a family
// keeps the same color in every view. Ancestors come first, then relatives take
// the line of the nearest one. The root's own generation is -1 and people with
// no connection are left out.
export function familyLines(people, root) {
  const lines = new Map(),
    queue = [],
    heads = [],
    children = new Map()
  for (const [id, p] of Object.entries(people))
    for (const k of p.parents)
      children.set(k, [...(children.get(k) || []), id])
  const add = (id, line) => {
    if (lines.has(id)) return
    lines.set(id, line)
    queue.push(id)
  }
  const own = people[root].parents
  for (const [id, p] of Object.entries(people))
    if (
      id === root ||
      (own.length &&
        own.length === p.parents.length &&
        own.every((k) => p.parents.includes(k)))
    )
      lines.set(id, -1)
  own.forEach((id, i) => add(id, i * 2))
  own.forEach((id, i) =>
    people[id].parents.forEach((k, j) => {
      add(k, i * 2 + j)
      heads[i * 2 + j] = k
    }),
  )
  for (const id of queue)
    for (const k of people[id].parents) add(k, lines.get(id))
  for (const id of queue) {
    for (const k of children.get(id) || []) {
      add(k, lines.get(id))
      for (const partner of people[k].parents) add(partner, lines.get(id))
    }
    for (const k of people[id].parents) add(k, lines.get(id))
  }
  return { lines, heads }
}
