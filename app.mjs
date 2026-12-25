import { openLedger } from './ledgers.mjs?v=14'
import { fullTree } from './full-tree.mjs?v=14'
import { validate, withResearch, ancestry, ringProgress, familyLines } from './model.mjs?v=14'
import { fan, years, initials, esc } from './fan.mjs?v=14'
import { panzoom, still } from './panzoom.mjs?v=14'
const $ = (s) => document.querySelector(s),
  main = $('main'),
  modal = $('dialog'),
  lens = $('#lens'),
  tip = $('#tip')
const key = 'lagesse.archive.1'
const load = (url, options) => fetch(url, options).then((r) => r.json())
const [va, base] = await Promise.all([
  load('assets/va.json'),
  load('family.json?v=14', { cache: 'no-store' }),
])
let data = withResearch(JSON.parse(localStorage.getItem(key)), base)
let { people: P, records: R } = data
let mode = new URLSearchParams(location.search).get('view') === 'list' ? 'list' : 'fan',
  chart,
  pan,
  centerFull = true
// Five rings stay legible on a phone. The slider still reaches seven.
let root = 'jacob',
  view = 'Tree',
  levels = innerWidth < 650 ? 5 : 7,
  camera = { x: 0, y: 0, z: 1 },
  paths = new Map(),
  lines = new Map(),
  heads = [],
  line = null,
  category = '',
  historyStack = []
const views = ['Tree', 'Artifacts', 'Timeline', 'Places', 'Summary']
const button = (action, text, id = '', cls = '') =>
  '<button class="' +
  cls +
  '" data-do="' +
  action +
  '" data-id="' +
  esc(id) +
  '">' +
  text +
  '</button>'
const item = (action, id, title, note = '', lead = '') =>
  button(
    action,
    lead + '<span>' + esc(title) + '<small>' + esc(note) + '</small></span>',
    id,
    'item',
  )
const hue = (id) => 'l' + (lines.get(id) ?? 'x')
const face = (id) =>
  '<i class="face ' + hue(id) + '" aria-hidden="true">' + esc(initials(P[id])) + '</i>'
const person = (id, note) =>
  item(
    'person',
    id,
    P[id].name,
    note ??
      [years(P[id]), P[id].alias || P[id].place].filter(Boolean).join(' · '),
    face(id),
  )
const list = (ids) => ids.map((id) => person(id)).join('')
const normalize = (v) =>
  v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
const months = 'January February March April May June July August September October November December'.split(' ')
const day = (date) => {
  const [y, m, d] = date.split('-')
  return m ? months[m - 1] + ' ' + Number(d) + ', ' + y : y
}
const surname = (name) =>
  name.replace(/,?\s+(Sr\.?|Jr\.?|I{1,3}|IV)$/, '').split(' ').at(-1)
function relation(id) {
  const steps = (paths.get(id)?.length || 0) - 1
  if (steps < 1) return ''
  return (
    (steps === 1
      ? 'Parent'
      : steps === 2
        ? 'Grandparent'
        : steps === 3
          ? 'Great-grandparent'
          : steps - 2 + '× great-grandparent') +
    ' of ' +
    P[root].name.split(' ')[0]
  )
}
const linked = (id) => R.filter((r) => r.ids.includes(id))
const related = (id) => Object.keys(P).filter((k) => P[k].parents.includes(id))
const kinds = (r) =>
  r.kind || (r.rows ? 'Federal record' : r.quote ? 'Obituary' : 'Source')
// Broad shelves for the many record kinds. The first match wins.
const shelves = [
  ['Photos & media', /photo|recording/i, 'M3 5h14v11H3zM3 13l4-4 4 4 2-2 4 3'],
  ['Newspapers', /obituary|newspaper/i, 'M3 4h14v12H3zM6 8h8M6 11h8M6 13.5h5'],
  ['Census', /census/i, 'M3 4h14v12H3zM3 8h14M3 12h14M8 4v12'],
  ['Family papers', /ledger|journal|family (notes|collection|introduction)|anniversary/i, 'M10 5Q7 3 3 4v11q4-1 7 1 3-2 7-1V4q-4-1-7 1zM10 5v11'],
  ['Genealogies', /genealogy|tree|lineage chart|family book/i, 'M10 17v-6M10 11 5 7M10 11l5-4M5 7V3M15 7V3'],
  ['Parish registers', /baptism|marriage|parish|burial|family register|migration|dossier/i, 'M10 2v5M7.5 4.5h5M4 17V11l6-4 6 4v6z'],
  ['Civil & federal', /certificate|vital|death|federal|draft|cemetery|map/i, 'M5 3h10v14H5zM8 7h4M8 10h4M8 13h2'],
  ['Leads & guides', /./, 'M9 4a5 5 0 1 0 0 10A5 5 0 0 0 9 4zM13 13l4 4'],
]
const shelf = (r) => shelves.find(([, test]) => test.test(kinds(r)))
const icon = (d) =>
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="' + d + '"/></svg>'
// Lists use small copies. The record viewer always opens the original scan.
const small = (src, suffix = '') =>
  src.startsWith('assets/')
    ? src.replace(/^assets\/(.*)\.\w+$/, 'assets/thumbs/$1' + suffix + '.webp')
    : src
const picture = (src, alt, suffix) =>
  '<img loading="lazy" decoding="async" alt="' + esc(alt) + '" src="' +
  esc(small(src, suffix)) + '" data-full="' + esc(src) + '">'
const rec = (r) =>
  item(
    'record',
    R.indexOf(r),
    r.title,
    [kinds(r), r.year].filter(Boolean).join(' · '),
    '<i class="mini" aria-hidden="true">' +
      (r.image ? picture(r.image, '') : icon(shelf(r)[2])) +
      '</i>',
  )
const head = (title, note = '') =>
  '<div class="eyebrow">' + esc(note) + '</div><h1>' + esc(title) + '</h1>'
const lineChips = () =>
  heads
    .map((id, i) =>
      id
        ? '<button class="chip l' + i + '" data-line="' + i + '" aria-pressed="' +
          (line === i) + '"><i></i>' + esc(surname(P[id].name)) + '</button>'
        : '',
    )
    .join('')
// Every filterable view shares one toolbar. Rows opt in with these attributes.
const facets = (text, ids, kind) =>
  ' data-text="' + esc(normalize(text)) + '" data-lines="' +
  [...new Set(ids.map((id) => lines.get(id)))].join(' ') + '" data-kind="' + esc(kind) + '"'
const toolbar = (label, choices = []) =>
  '<div class="toolbar"><input type="search" id="filter" placeholder="' + label +
  '" aria-label="' + label + '"><div class="chips" role="group" aria-label="Family line">' +
  lineChips() + '</div>' +
  (choices.length
    ? '<div class="chips" role="group" aria-label="Type">' +
      choices
        .map((c) => '<button class="chip" data-kind-filter="' + esc(c) + '" aria-pressed="' + (category === c) + '">' + esc(c) + '</button>')
        .join('') + '</div>'
    : '') +
  '<small id="count" aria-live="polite"></small></div>'
function applyFilter() {
  const stage = $('.stage')
  if (stage) line === null ? delete stage.dataset.only : (stage.dataset.only = line)
  for (const b of document.querySelectorAll('[data-line]'))
    b.setAttribute('aria-pressed', String(line === Number(b.dataset.line)))
  for (const b of document.querySelectorAll('[data-kind-filter]'))
    b.setAttribute('aria-pressed', String(category === b.dataset.kindFilter))
  const count = $('#count')
  if (!count) return
  const words = normalize($('#filter').value)
  const rows = [...main.querySelectorAll('[data-text]')]
  let shown = 0
  for (const row of rows) {
    const ok =
      row.dataset.text.includes(words) &&
      (line === null || row.dataset.lines.split(' ').includes(String(line))) &&
      (!category || row.dataset.kind === category)
    row.hidden = !ok
    shown += ok
  }
  count.textContent = shown ? 'Showing ' + shown + ' of ' + rows.length : 'Nothing matches. Clear a filter or try another spelling.'
  const decades = [...main.querySelectorAll('.decade')].map((el) => [
    el,
    el.querySelectorAll('[data-text]:not([hidden])').length,
  ])
  const most = Math.max(1, ...decades.map(([, n]) => n))
  for (const [el, n] of decades) {
    el.hidden = !n
    const bar = main.querySelector('[data-decade="' + el.dataset.start + '"]')
    bar.style.setProperty('--h', n / most)
    bar.disabled = !n
    bar.title = bar.ariaLabel = el.dataset.start + 's · ' + n + (n === 1 ? ' event' : ' events')
  }
}
const placeGroups = [
  [
    'Québec',
    -73.4,
    45.5,
    'Napierville',
    'Baie-Saint-Paul',
    'Petite-Rivière-Saint-François',
    'Saint-Philippe',
    'L’Ange-Gardien',
    'Montréal',
    'Québec',
    'Sainte-Croix',
    'Longueuil',
    'L’Acadie',
    'Île d’Orléans',
    'Varennes',
    'Château-Richer',
    'Saint-Cyprien-de-Léry',
    'La Prairie',
    'Beloeil',
    'Saint-Hilaire',
    'Chambly',
    'Pointe-aux-Trembles',
  ],
  [
    'France',
    null,
    null,
    'France',
    'Saint-Hilaire-de-Riez',
    'La Rochelle',
    'Montalembert',
    'Tourouvre',
    'Dieppe',
    'Rouen',
    'Chênehutte',
    'Mortagne-au-Perche',
    'Villers-sous-Saint-Leu',
    'Sauvelade',
  ],
  ['Western Kansas', -100, 39.4, 'Leoville', 'Plainville'],
  ['San Jose', -121.9, 37.3],
  ['Virginia', -78.7, 37.5],
  [
    'St. Louis area',
    -90.4,
    38.7,
    'St. Louis',
    'St. Charles',
    'Chesterfield',
    'Ferguson',
  ],
  ['Sarasota', -82.4, 27.3],
  ['Waukesha', -88.2, 43],
]
// France lies beyond this map, so its marker waits in the Atlantic.
const offMap = { France: [96.5, 45] }
function places() {
  const remaining = new Set(
    Object.values(P)
      .map((p) => p.place)
      .filter(Boolean),
  )
  const spots = new Map(),
    home = new Map()
  let markers = '',
    index = ''
  function add(name, places, lon, lat) {
    const ids = Object.keys(P).filter((id) => places.includes(P[id].place))
    places.forEach((n) => remaining.delete(n))
    if (!ids.length) return
    const at = lon
      ? [((lon + 126) / 60) * 100, ((51 - lat) / 28) * 100]
      : offMap[name]
    if (at) {
      spots.set(name, at)
      ids.forEach((id) => home.set(id, name))
      markers += `<button class="pin ${offMap[name] ? 'beyond' : ''}" data-do="place" data-id="${ids}" data-spot="${esc(name)}" style="left:${at[0]}%;top:${at[1]}%;--size:${Math.round(24 + Math.sqrt(ids.length) * 4)}px" aria-label="${esc(name)}, ${ids.length} associated">${ids.length}<span>${esc(name)}${offMap[name] ? '<small>off the map</small>' : ''}</span></button>`
    }
    index += item('place', ids, name, ids.length + ' associated', '<i class="tally">' + ids.length + '</i>')
      .replace('<button', '<button data-spot="' + esc(name) + '"')
  }
  placeGroups.forEach(([name, lon, lat, ...towns]) =>
    add(name, towns.length ? towns : [name], lon, lat),
  )
  remaining.forEach((n) => add(n, [n]))
  const moves = new Map()
  for (const [id, to] of home)
    for (const parent of P[id].parents) {
      const from = home.get(parent)
      if (!from || from === to) continue
      const k = JSON.stringify([from, to])
      moves.set(k, (moves.get(k) || 0) + 1)
    }
  const arcs = [...moves]
    .map(([k, n]) => {
      const [from, to] = JSON.parse(k)
      const [a, b] = [from, to].map((name) => [spots.get(name)[0] * 9.6, spots.get(name)[1] * 5.88])
      const bend = Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.24
      return `<path data-from="${esc(from)}" data-to="${esc(to)}" stroke-width="${1.2 + Math.sqrt(n)}" d="M${a} Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 - bend} ${b}"/>`
    })
    .join('')
  return (
    '<div class="places"><div class="map"><div class="states"></div><svg class="arcs" viewBox="0 0 960 588" aria-hidden="true">' +
    arcs +
    '</svg>' +
    markers +
    '</div><section>' +
    head('Family places', 'Approximate locations') +
    '<p class="muted">Lines run from a parent’s associated place to a child’s. Point to a place to follow its connections.</p><div class="index">' +
    index +
    '</div><p>Includes family origins and burial places. New places appear in this index.</p></section></div>'
  )
}
let outline
async function wirePlaces() {
  const holder = $('.places')
  const follow = (e) => {
    const name = e.target.closest?.('[data-spot]')?.dataset.spot
    holder.classList.toggle('following', !!name)
    const near = new Set([name])
    for (const arc of holder.querySelectorAll('.arcs path')) {
      const on = arc.dataset.from === name || arc.dataset.to === name
      arc.classList.toggle('on', on)
      if (on) near.add(arc.dataset.from).add(arc.dataset.to)
    }
    for (const el of holder.querySelectorAll('[data-spot]'))
      el.classList.toggle('on', near.has(el.dataset.spot))
  }
  holder.onpointerover = holder.onfocusin = follow
  holder.onpointerleave = holder.onfocusout = () => follow({ target: holder })
  try {
    outline ??= fetch('assets/us.svg').then((r) => r.text())
    const svg = await outline
    if (holder.isConnected) $('.states').innerHTML = svg
  } catch {
    outline = undefined
  }
}
function sourceByKey(key) {
  const r = R.find((r) => r.key === key)
  return r ? rec(r) : ''
}
function researchProgress() {
  const { counts, gaps } = ringProgress(P, root)
  const totals = counts.slice(4).map((n, i) =>
    'Generation ' + (i + 5) + ' · ' + n + ' of ' + 2 ** (i + 4),
  )
  return '<details><summary>Direct ancestors of ' + esc(P[root].name) +
    ' · ' + counts[6] + ' of 64 in generation seven</summary><p>' +
    totals.join('<br>') +
    '</p><div class="rings">' +
    counts.slice(1).map((n, i) =>
      '<i style="--h:' + n / 2 ** (i + 1) + '" title="Generation ' + (i + 2) + ' · ' + n + ' of ' + 2 ** (i + 1) + '"><b>' + (i + 2) + '</b></i>',
    ).join('') +
    '</div><p>Counts include inferred links. Each row shows how many seventh-generation places depend on finding the missing parents. Select a person to review the evidence.</p>' +
    gaps.map(([id, n]) => item('person', id, P[id].name,
      n + (n === 1 ? ' place' : ' places') + ' · ' + linked(id).length + ' sources',
    )).join('') + '</details>'
}
const navIcons = {
  Tree: 'M10 18v-7M10 13 5 9M10 11l5-4M5 9V5M15 7V3M10 11V2',
  Artifacts: 'M3 5h14v11H3zM3 13l4-4 4 4 2-2 4 3',
  Timeline: 'M10 2v16M10 5h6M10 10H4M10 15h6',
  Places: 'M10 18S4 12 4 8a6 6 0 0 1 12 0c0 4-6 10-6 10zM10 6v4M8 8h4',
  Summary: 'M10 5Q7 3 3 4v11q4-1 7 1 3-2 7-1V4q-4-1-7 1zM10 5v11',
}
const zoomControls = () =>
  '<div>' + button('minus', '−') + '<span class="percent"></span>' + button('plus', '+') + button('fit', '⛶') + '</div>'
function nameControls() {
  for (const [action, label] of [['minus', 'Zoom out'], ['plus', 'Zoom in'], ['fit', mode === 'full' ? 'Fit everyone' : 'Fit chart']]) {
    const b = $('#controls [data-do=' + action + ']')
    b.title = b.ariaLabel = label
  }
}
const fitted = () => ({
  x: 0,
  y: 0,
  z:
    mode === 'full' && chart
      ? Math.min((innerWidth - 35) / chart.width, (innerHeight - 260) / chart.height, 1)
      : 1,
})
function centered() {
  const pos = chart.positions.get(root)
  const z = Math.min(
    1,
    innerWidth / 425,
    Math.max(0.5, (innerHeight - (innerWidth <= 1080 ? 300 : 225)) / 610),
  )
  const sibling = chart.positions.get('shane')
  const focusX =
    root === 'jacob' && sibling.y === pos.y && Math.abs(sibling.x - pos.x) < 200
      ? (pos.x + sibling.x) / 2
      : pos.x
  return {
    x: (chart.width / 2 - focusX) * z,
    y:
      (chart.height / 2 - pos.y) * z +
      (pos.y === chart.height - 55 ? Math.min(z * 262, innerHeight * (innerWidth <= 860 ? 0.17 : 0.27)) : 0),
    z,
  }
}
function mount(min) {
  const stage = $('.stage')
  const glass = $('.minimap .glass')
  pan = panzoom(stage, $('.world'), camera, {
    min,
    max: 5,
    onchange({ x, y, z }) {
      hideTip()
      $('#controls .percent').textContent = Math.round(z * 100) + '%'
      if (!glass) return
      const w = innerWidth / z,
        h = innerHeight / z
      glass.setAttribute('x', chart.width / 2 - x / z - w / 2)
      glass.setAttribute('y', chart.height / 2 - y / z - h / 2)
      glass.setAttribute('width', w)
      glass.setAttribute('height', h)
    },
  })
  nameControls()
}
// Light the way from a person back to the center, and quiet everyone else.
function traceFan(e) {
  const svg = $('.fan')
  const n = Number(e.target.closest?.('[data-n]')?.dataset.n)
  svg.classList.toggle('tracing', !!n)
  const route = new Set()
  for (let k = n; k > 1; k >>= 1) route.add(k)
  for (const g of svg.querySelectorAll('[data-n]'))
    g.classList.toggle('on', route.has(Number(g.dataset.n)))
}
function traceTree(e) {
  const world = $('.world')
  const id = e.target.closest?.('.relative')?.dataset.id
  const route = paths.get(id) || []
  const near = new Set(id ? [id, ...route] : [])
  for (const group of world.querySelectorAll('[data-family]')) {
    const ids = group.dataset.family.split(' ')
    const family = ids.includes(id)
    if (family) ids.forEach((k) => near.add(k))
    group.classList.toggle(
      'trace',
      family || route.some((k, i) => i && ids.includes(k) && ids.includes(route[i - 1]) && P[route[i - 1]].parents.includes(k)),
    )
  }
  world.classList.toggle('tracing', !!id)
  for (const card of world.querySelectorAll('.relative'))
    card.classList.toggle('on', near.has(card.dataset.id))
}
function drawFan(from) {
  $('.world').innerHTML = fan(P, root, levels)
  const svg = $('.fan')
  if (from === undefined) svg.classList.add('bloom')
  else if (levels > from)
    svg.querySelectorAll('.d' + (levels - 1)).forEach((el) => el.classList.add('fresh'))
  svg.onpointerover = svg.onfocusin = traceFan
  svg.onpointerleave = svg.onfocusout = () => traceFan({ target: svg })
}
function minimap() {
  let dots = ''
  for (const [id, { x, y }] of chart.positions)
    dots += `<rect class="${hue(id)}" x="${x - 83}" y="${y - 38}" width="166" height="76"/>`
  return `<svg class="minimap" viewBox="0 0 ${chart.width} ${chart.height}" aria-hidden="true">${dots}<rect class="glass"/></svg>`
}
function wireMinimap() {
  const map = $('.minimap')
  const move = (e, ms) => {
    const box = map.getBoundingClientRect()
    pan.fly(
      {
        x: (0.5 - (e.clientX - box.left) / box.width) * chart.width * camera.z,
        y: (0.5 - (e.clientY - box.top) / box.height) * chart.height * camera.z,
      },
      ms,
    )
  }
  map.onpointerdown = (e) => {
    map.setPointerCapture(e.pointerId)
    move(e, 300)
  }
  map.onpointermove = (e) => {
    if (e.buttons) move(e, 1)
  }
}
function render() {
  paths = ancestry(P, root)
  ;({ lines, heads } = familyLines(P, root))
  if (line !== null && !heads[line]) line = null
  hideTip()
  tip.dataset.for = ''
  main.onscroll = null
  pan?.stop()
  const depth = Math.max(...Array.from(paths.values(), (p) => p.length))
  $('#lineage').innerHTML = '<span>' + depth + ' generations · </span>Lineage'
  $('#lineage').title = 'Explore the ancestors of ' + P[root].name
  $('nav').innerHTML = views
    .map((v) => button('view', icon(navIcons[v]) + v, v, v === view ? 'active' : ''))
    .join('')
  $('nav .active').setAttribute('aria-current', 'page')
  $('#controls').innerHTML = ''
  const charted = view === 'Tree' && mode !== 'list'
  document.body.dataset.view = charted ? 'chart' : view === 'Tree' ? 'List' : view
  $('#legend').innerHTML = charted ? lineChips() : ''
  main.scrollTop = 0
  $('#modes').innerHTML =
    view === 'Tree'
      ? Object.entries({ fan: 'Fan', full: 'Full tree', list: 'List' })
          .map(([id, label]) =>
            button('mode', label, id, id === mode ? 'active' : ''),
          )
          .join('')
      : ''
  for (const b of $('#modes').children) b.setAttribute('aria-pressed', String(b.dataset.id === mode))
  if (view === 'Tree' && mode === 'full') {
    chart = fullTree(P, lines)
    main.innerHTML = `<div class="stage"><div class="world full" style="width:${chart.width}px;height:${chart.height}px">${chart.html}</div></div>${minimap()}`
    $('#controls').innerHTML = '<div>' + button('center', 'Center') + '</div>' + zoomControls()
    const world = $('.world')
    world.onpointerover = world.onfocusin = traceTree
    world.onpointerleave = world.onfocusout = () => traceTree({ target: world })
    if (centerFull) Object.assign(camera, centered())
    centerFull = false
    mount(0.025)
    wireMinimap()
  } else if (view === 'Tree' && mode === 'list') {
    main.innerHTML =
      '<section>' +
      head('Family members', Object.keys(P).length + ' people') +
      toolbar('Filter by name, nickname or place') +
      '<div class="people">' +
      Object.keys(P)
        .sort((a, b) => P[a].name.localeCompare(P[b].name))
        .map((id) =>
          person(id).replace('<button', '<button' + facets([P[id].name, P[id].alias, P[id].place, years(P[id])].join(' '), [id], '')),
        )
        .join('') +
      '</div></section>'
  } else if (view === 'Tree') {
    main.innerHTML = '<div class="stage"><div class="world"></div></div>'
    $('#controls').innerHTML =
      '<label class="gens"><output>' + levels + '</output> generations<input type="range" min="2" max="7" value="' + levels +
      '" aria-label="Generations"></label>' + zoomControls()
    $('#controls input').oninput = (e) => {
      const from = levels
      levels = Number(e.target.value)
      $('#controls output').textContent = levels
      drawFan(from)
      pan.fly(fitted())
    }
    drawFan()
    mount(0.35)
  } else if (view === 'Artifacts') {
    main.innerHTML =
      '<section>' +
      head('Family artifacts', R.length + ' sources') +
      '<div class="archive-links">' +
      sourceByKey('clanHome') +
      sourceByKey('clanVolumes') +
      sourceByKey('clanDiaries') +
      '</div>' +
      button('source', '+ Add source', '', 'pill') +
      toolbar(
        'Filter artifacts',
        shelves.map(([name]) => name).filter((name) => R.some((r) => shelf(r)[0] === name)),
      ) +
      '<div class="grid">' +
      R.map((r, i) => ({ r, i }))
        .sort((a, b) => Number(!!b.r.image) - Number(!!a.r.image))
        .map(
          ({ r, i }) =>
            '<article tabindex="0" role="button" data-do="record" data-id="' +
            i +
            '"' +
            facets([r.title, kinds(r), r.year, r.by, r.note, ...r.ids.map((id) => P[id].name)].join(' '), r.ids, shelf(r)[0]) +
            '>' +
            (r.image ? '<figure>' + picture(r.image, r.title) + '</figure>' : '') +
            '<div class="eyebrow">' +
            icon(shelf(r)[2]) +
            esc(kinds(r) + '  ' + r.year) +
            '</div><h3>' +
            esc(r.title) +
            '</h3>' +
            (r.image
              ? ''
              : r.quote
                ? '<blockquote>“' + esc(r.quote) + '”</blockquote>'
                : '<p>' + esc(r.note.slice(0, 120)) + '…</p>') +
            '<small>' +
            esc(r.by) +
            '</small></article>',
        )
        .join('') +
      '</div></section>'
  } else if (view === 'Timeline') {
    let events = Object.entries(P).flatMap(([id, p]) =>
      ['born', 'died'].filter((k) => p[k]).map((k) => [p[k], id, k]),
    )
    R.forEach((r, i) => {
      if (r.event) events.push([r.event, i, 'record'])
    })
    events.sort(([a], [b]) => a.localeCompare(b))
    const decades = Map.groupBy
      ? Map.groupBy(events, ([date]) => Math.floor(date.slice(0, 4) / 10) * 10)
      : events.reduce((m, e) => {
          const k = Math.floor(e[0].slice(0, 4) / 10) * 10
          return m.set(k, [...(m.get(k) || []), e])
        }, new Map())
    const first = Math.min(...decades.keys()),
      last = Math.max(...decades.keys())
    let bars = ''
    for (let d = first; d <= last; d += 10)
      bars += '<button ' + (decades.has(d) ? 'data-decade="' + d + '"' : 'disabled tabindex="-1"') + '><i></i>' +
        (d % 50 ? '' : '<b>' + d + '</b>') + '</button>'
    main.innerHTML =
      '<section class="timeline">' +
      head('Family timeline', 'Recorded life events') +
      toolbar('Filter events', ['Birth', 'Death', 'Record']) +
      '<div class="scrubber" role="group" aria-label="Events by decade">' + bars + '</div>' +
      [...decades]
        .map(([start, group]) =>
          '<div class="decade" data-start="' + start + '"><h2>' + start + 's</h2><div>' +
          group
            .map(([date, id, k]) => {
              const isRecord = k === 'record',
                type = isRecord ? 'Record' : k === 'born' ? 'Birth' : 'Death',
                title = isRecord ? R[id].title : P[id].name,
                note = day(date) + ' · ' + (isRecord ? kinds(R[id]) : type),
                ids = isRecord ? R[id].ids : [id]
              return item(isRecord ? 'record' : 'person', id, title, note)
                .replace('<button class="item"', '<button class="item event ' + hue(ids[0]) + ' ' + type.toLowerCase() + '"' + facets([title, date, note].join(' '), ids, type))
            })
            .join('') +
          '</div></div>',
        )
        .join('') +
      '</section>'
    wireTimeline()
  } else if (view === 'Places') {
    main.innerHTML = places()
    wirePlaces()
  } else {
    main.innerHTML =
      '<section class="narrow story">' +
      head(
        'LaGesse & Stanton',
        Object.keys(P).length + ' people · ' + R.length + ' sources',
      ) +
      '<div class="stats">' +
      [
        [Object.keys(P).length, 'people'],
        [R.length, 'sources'],
        [depth, 'generations'],
        [Math.min(...Object.values(P).map((p) => Number(p.born.slice(0, 4)) || 9999)), 'first recorded birth'],
      ]
        .map(([n, label]) => '<div><b>' + n + '</b>' + label + '</div>')
        .join('') +
      '</div><div class="prose"><p>For Jacob and Shane, the two sides of the family meet in a pair of Missouri cities. Laura’s family comes from St. Louis. Across the Missouri River, David grew up in St. Charles, one of eight children.</p>' +
      researchProgress() +
      rec(R[8]) +
      '<h2>Bob and Dee’s family archive</h2><img loading="lazy" data-do="enlarge" data-full="assets/bob-dee-wedding.jpg" src="assets/thumbs/bob-dee-wedding-wide.webp" alt="Bob and Dee’s wedding party in 1946"><p>Bob and Dee married in 1946. In the 1960s, Dee began keeping a record of daily life. In 1968 Bob captured his father Jake’s voice, with family members joining in.</p>' +
      sourceByKey('clanHome') +
      sourceByKey('clanJake') +
      sourceByKey('deeJournal0') +
      '<h2>From St. Louis to Ferguson</h2>' +
      '<img loading="lazy" data-do="enlarge" data-full="assets/st-louis.jpg" src="assets/thumbs/st-louis-wide.webp" alt="St. Louis in 1870">' +
      rec(R[6]) +
      '<p>Two family notices carry the story back another generation. Father Bill’s obituary names his brother and two nieces. Jean Kimpling’s family remembered her sister Betty. Together those notices suggest four great-grandparents.</p>' +
      rec(R[2]) +
      rec(R[3]) +
      sourceByKey('frankBirth') +
      sourceByKey('brotherDeaths') +
      '<h3>Finding Frank under “Staimton”</h3>' +
      '<p>In 1900, William and Rosie Stanton lived with two-year-old Francis. Ten years later, a census clerk indexed Frank under “Staimton.” The household number leads back to a page where the name reads Stanton. Frank and his sisters were living with their widowed father in the O’Brien household.</p>' +
      sourceByKey('frank1900') +
      sourceByKey('rosaNotice') +
      sourceByKey('frankTypo') +
      sourceByKey('frank1910') +
      '<p>Francis’s age and birth month fit the Marine buried at Jefferson Barracks. We still need a record tying him to Rose Haas and their sons. The proposed line goes back one more generation to an Irish ship carpenter and his wife.</p>' +
      sourceByKey('stantonTree') +
      sourceByKey('patrick1900') +
      '<h3>Rose and her four brothers</h3><p>Two census takers found Mary with the same five children. In the second count, George and Rose appear at the top of the next page. Twenty years later George lived with the Stantons.</p>' +
      sourceByKey('maryFirst') +
      sourceByKey('marySecond') +
      sourceByKey('maryRose') +
      sourceByKey('johnOL1913') +
      sourceByKey('georgeOL1948') +
      sourceByKey('patrick1915') +
      sourceByKey('margNotice') +
      sourceByKey('thomas1934') +
      sourceByKey('stlLookups') +
      '<p>In Ferguson, a newspaper notice and a local history index bring two sisters together. Lena and Elizabeth appear alongside their brother John, whose obituary names his parents as John E. and Minnie Epple. The link from Lena to the couple remains an inference.</p>' +
      sourceByKey('builder') +
      sourceByKey('ferguson') +
      '<h3>A family across a page break</h3><p>In 1880 two Bangert households lived side by side. Louis made shoes and Fritz made wagons. Both wives were named Elizabeth. Turn the page after Fritz and Elizabeth to find Emma and Minnie. Twenty years later Emma was still with the wagon maker, and Minnie Epple lived next door.</p>' +
      sourceByKey('fritz1880') +
      sourceByKey('minnie1880') +
      sourceByKey('epple1900') +
      sourceByKey('john1939') +
      sourceByKey('minnie1933') +
      '<h3>From Florissant Road to Waldeck</h3><p>In 1947 Lena Buehrle supplied two names that are hard to read on Minnie’s certificate. Frederick Bangert and Elizabeth Lix appear together in type. In Vasbeck, a couple with those names married in 1852. The groom’s February 1825 birth matches the Ferguson census. The bride’s birth date differs from the Missouri certificate, so the four parents remain provisional.</p>' +
      sourceByKey('bangert1947') +
      sourceByKey('elis1914') +
      sourceByKey('lot194') +
      sourceByKey('vasbeck') +
      '<p>The cemetery register spells William’s surname Buehlre. In section 2, lot 119, the graves run from John E. Epple to William to Lena. The Missouri index gives William and Lena’s death dates, each three days before burial.</p>' +
      sourceByKey('lot119') +
      sourceByKey('moBuehrle') +
      sourceByKey('willNum') +
      sourceByKey('roseNumDeath') +
      '<h2>The Kansas families</h2><p>In this portrait, the girl at the far left in the back row is Louise Meitl. Her parents, Joseph and Eve, sit in front. Louise would marry George Schroer in Leoville. Their seventh child was Odelia Kathryn, known to the family as Dee.</p>' +
      '<img loading="lazy" data-do="enlarge" data-full="assets/meitl-family.jpg" src="assets/thumbs/meitl-family-wide.webp" alt="The Meitl family with Louise at the upper left">' +
      sourceByKey('meitl') +
      '<h3>From Kansas to the Rhine</h3><p>Lawrence’s obituary calls Eve Meitl his sister. They appear together as children in the 1870 census. A baptism in Büdesheim gives the names of their likely father’s parents. On Joseph’s side, records disagree over his mother’s given name.</p>' +
      sourceByKey('lawrenceObit') +
      sourceByKey('eva1870') +
      sourceByKey('buedesheim1828') +
      sourceByKey('meidlHouse') +
      sourceByKey('meidlWedding') +
      sourceByKey('hublWedding') +
      '<h3>Two Schröer families in Werpeloh</h3><p>Two babies in the village shared a surname and were born a day apart. Entry 106 in the Sögel parish register names Johann Gerhard. His birth month and year match John in Kansas. The exact date comes from a family tree that also names Dina and Leoville.</p>' +
      sourceByKey('sogel1839') +
      sourceByKey('werpelohTree') +
      sourceByKey('dinaGowert') +
      sourceByKey('register') +
      '<p>In Plainville, the census taker recorded a grocery salesman, his wife Josephine and their daughter Yvonne. Jacob recognized this as Bob’s family. Josephine’s father, Joseph Ulric Catudal, had come to Kansas from Québec to practice medicine.</p>' +
      sourceByKey('census') +
      sourceByKey('plainmemory') +
      sourceByKey('doctor') +
      sourceByKey('berland1880') +
      sourceByKey('saintPie1863') +
      '<h3>Two men named Nicolas</h3><p>One tree names Josephte Roy as Honoré’s mother. Another names Josephte Surprenant and places Roy one generation earlier. The fan shows the second reconstruction as an inference. The marriage register at Saint-Pie could settle which couple was named.</p>' +
      sourceByKey('honoreParents') +
      sourceByKey('twoNicolas') +
      '<p>Two census pages offer clues about the generation before them. In Prairie Dog Township, George appears in the second of two neighboring Schroer households. In Clyde, seven-year-old Frank J. has the birth month and year of a Francis J. La Gesse in the draft index. Both identifications are provisional.</p>' +
      sourceByKey('prairie1900') +
      sourceByKey('clyde1900') +
      sourceByKey('cloudDraft') +
      '<h2>Across the prairie with David III</h2><p>Three generations of Davids connect Québec to Illinois. The youngest kept the accounts. On the way to Kansas, he noted the cost of crossing a river and buying feed. The family’s annotated ledger traces 579 miles from Ashkum to Clifton. It dates the trip to 1880, while the family introduction says 1881.</p>' +
      sourceByKey('ledger1') +
      sourceByKey('ledger7') +
      sourceByKey('jakeBridge') +
      '<h3>The Huberts in David’s accounts</h3><p>Rose Hubert married David Dagesse in Henryville in 1849. A family tree calls Jean Baptiste Hubert her brother. Their families followed the same route from Henryville to Iroquois County. Later, Rose’s son lent a dollar to a John Hubert. He never says whether John was his uncle.</p>' +
      sourceByKey('roseHenry') +
      sourceByKey('hubertSibling') +
      sourceByKey('hubertLedger') +
      '<h3>Who was Edward Valcare?</h3><p>Between Clifton and Clyde in 1878, David recorded Edward’s name beside Palmer. Two years later the Kansas census index put Edward Valcore and Joseph Valcore just two sheets apart in Sherman Township. The cards leave their relationship to Sophie open.</p>' +
      sourceByKey('palmer1878') +
      sourceByKey('valcore1365') +
      sourceByKey('valcore1454') +
      '<p>In La Prairie in 1784, Dominique’s father signed the marriage register as J Dagest, according to a transcription. The spelling helps connect the family to a soldier from Béarn. The line through Dominique’s wife leads to the Boucher family of the Perche.</p>' +
      sourceByKey('dag1784') +
      sourceByKey('mortagne1611') +
      sourceByKey('dieppe1628') +
      (paths.has('jacLiger')
        ? button(
            'lineage',
            'Trace the proposed Mallet line',
            'jacLiger',
            'soft',
          )
        : '') +
      '<h2>Two brides named Félicité</h2><p>On the right page of the Chambly register, the priest recorded the parents of Étienne Dumas and Marie Josèphe Piedalue. Both mothers were named Félicité. Follow the surnames back to two weddings, seventeen years apart, in Saint-Antoine-de-Tilly and La Prairie.</p>' +
      sourceByKey('chambly1764') +
      sourceByKey('tilly1731') +
      sourceByKey('prairie1748') +
      (paths.has('marFoy') ? button('lineage', 'Trace the Dumas line to Marguerite Foy', 'marFoy', 'soft') : '') +
      (paths.has('marRiv') ? button('lineage', 'Trace the Bourassa line to Marie Rivet', 'marRiv', 'soft') : '') +
      '<h3>Parishes across the Atlantic</h3><p>The priest who married René Dumas and Marie Lelong in Québec wrote down their home parishes in France. Look for Tours and Rennes near the top of the left page. Four years earlier another couple in the tree, Nicolas Guilmet and Marie Selle, gave parishes in the dioceses of Soissons and Rouen.</p>' +
      sourceByKey('tours1671') +
      sourceByKey('selle1667') +
      (paths.has('perMoret') ? button('lineage', 'Follow Marie Lelong’s family to Rennes', 'perMoret', 'soft') : '') +
      (paths.has('marDorm') ? button('lineage', 'Follow Marie Selle’s family to Normandy', 'marDorm', 'soft') : '') +
      '<h2>Before the Atlantic crossing</h2><p>Marguerite Dumas married David I in 1822. Her proposed line through the Tremblay and Roussin families leads to Barbe Guyon. Her father Jean was baptized in Tourouvre in 1592. In 1634, he signed a three-year contract to work in New France. The scans document the early family. Several intervening links still rely on compilations.</p>' +
      sourceByKey('guyon1592') +
      sourceByKey('guyon1617') +
      sourceByKey('contract1634') +
      (paths.has('jacGuy')
        ? button('lineage', 'Trace the proposed Guyon line', 'jacGuy', 'soft')
        : '') +
      '<h2>From La Rochelle to Chambly</h2><p>On April 29, 1665, a widowed farm worker named Jean Sabourin married Mathurine Renou in La Rochelle. Their names stand in the left margin of the parish register. The couple probably crossed the Atlantic around 1669.</p>' +
      '<img loading="lazy" data-do="enlarge" data-full="assets/rochelle-1665.png" src="assets/thumbs/rochelle-1665-wide.webp" alt="The 1665 wedding entry for Jean and Mathurine">' +
      sourceByKey('rochelle') +
      sourceByKey('renouMigration') +
      '<p>In 1728, their granddaughter Angélique married a soldier at Fort Chambly. The priest recorded that Jean-Baptiste had obtained permission to marry. Their descendants appear under both Catudal and St-Jean.</p>' +
      sourceByKey('chambly') +
      '<p>Three successive men named Jacques connect the Chambly family to Dr. Catudal’s father. The parish scans establish individual events. The links across generations rely in part on compiled trees, and the connection from Bob to the Plainville family includes family testimony.</p>' +
      sourceByKey('catChart') +
      (ancestry(P, root).has('sylvestre')
        ? button('lineage', 'Follow the generations', 'sylvestre', 'soft')
        : '') +
      '<p>In Florida, two entries in a federal register share a single location. Section 7, site 311 brings Bob and Odelia together again.</p>' +
      rec(R[0]) +
      '</div><h2>Open questions</h2><p>Find the original 1940 Plainville household and the marriage application for Bob and Dee. Look for Joseph Meitl’s baptism to resolve the competing birth accounts. For Frank and Betty, seek marriage or baptismal records to check the sibling-based links.</p>' +
      rec(R[7]) +
      '</section>'
    wireStory()
  }
  applyFilter()
}
// Glide to nearby spots, but don't make anyone sit through a long scroll.
function jump(distance) {
  main.scrollTo({
    top: main.scrollTop + distance,
    behavior: still() || Math.abs(distance) > innerHeight * 2 ? 'auto' : 'smooth',
  })
}
function wireTimeline() {
  const bar = $('.scrubber')
  let picked
  bar.onclick = (e) => {
    const start = e.target.closest('[data-decade]')?.dataset.decade
    const target = start && main.querySelector('.decade[data-start="' + start + '"]')
    if (!target) return
    picked = target
    jump(target.getBoundingClientRect().top - parseFloat(getComputedStyle(bar).top) - bar.offsetHeight - 12)
  }
  let queued
  main.onscroll = () => {
    if (queued) return
    queued = requestAnimationFrame(() => {
      queued = 0
      if (!bar.isConnected) return
      const edge = bar.getBoundingClientRect().bottom + 40
      const ended = main.scrollTop + main.clientHeight >= main.scrollHeight - 2
      // The last decades can't reach the top, so trust the one that was chosen.
      const now = ended && picked && !picked.hidden && picked.getBoundingClientRect().top < innerHeight ? picked
        : [...main.querySelectorAll('.decade:not([hidden])')].findLast(
        (el) => ended || el.getBoundingClientRect().top <= edge,
      )
      for (const b of bar.querySelectorAll('[data-decade]'))
        b.classList.toggle('now', b.dataset.decade === now?.dataset.start)
    })
  }
}
// Turn the written account into chapters without touching its wording.
function wireStory() {
  const story = $('.story'),
    chapters = [...story.querySelectorAll('h2')]
  for (const first of [...story.querySelectorAll('.prose > .item, .story > .item')]) {
    if (first.previousElementSibling?.matches('.refs')) {
      first.previousElementSibling.append(first)
      continue
    }
    const refs = document.createElement('div')
    refs.className = 'refs'
    first.before(refs)
    refs.append(first)
  }
  const contents = document.createElement('aside')
  contents.className = 'contents'
  contents.setAttribute('aria-label', 'Chapters')
  contents.innerHTML =
    '<i class="progress"></i>' +
    chapters.map((h, i) => '<button data-chapter="' + i + '">' + h.innerHTML + '</button>').join('')
  story.prepend(contents)
  contents.onclick = (e) => {
    const chapter = chapters[e.target.dataset.chapter]
    if (chapter) jump(chapter.getBoundingClientRect().top - 80)
  }
  let queued
  main.onscroll = () => {
    if (queued) return
    queued = requestAnimationFrame(() => {
      queued = 0
      if (!story.isConnected) return
      contents.style.setProperty('--read', main.scrollTop / (main.scrollHeight - main.clientHeight || 1))
      const now = chapters.findLastIndex((h) => h.getBoundingClientRect().top < innerHeight * 0.35)
      contents.querySelectorAll('button').forEach((b, i) => b.classList.toggle('now', i === now))
    })
  }
}
// Hover card shared by both charts. Labels on the buttons cover screen readers.
function hideTip() {
  tip.classList.remove('open')
}
function showTip(e) {
  const el = e.target.closest?.('.stage [data-id]')
  if (!el || (e.type === 'pointermove' && (e.pointerType !== 'mouse' || e.buttons))) return hideTip()
  const id = el.dataset.id,
    p = P[id]
  if (tip.dataset.for !== el.dataset.do + id) {
    tip.dataset.for = el.dataset.do + id
    const n = linked(id).length
    tip.innerHTML =
      el.dataset.do === 'parent'
        ? '<strong>Unknown parent</strong><small>Add a parent of ' + esc(p.name) + '</small>'
        : '<strong>' + esc(p.name) + '</strong><small>' +
          [
            relation(id),
            [years(p), p.place].filter(Boolean).join(' · '),
            p.alias && 'Also ' + p.alias,
            n + (n === 1 ? ' source' : ' sources') + (p.inferred?.length ? ' · parents inferred' : ''),
          ].filter(Boolean).map(esc).join('<br>') + '</small>'
    tip.className = hue(id)
  }
  const box = el.getBoundingClientRect()
  const [px, py] = e.type === 'pointermove' ? [e.clientX, e.clientY] : [box.left + box.width / 2, box.top + box.height / 2]
  tip.classList.add('open')
  const w = tip.offsetWidth,
    h = tip.offsetHeight
  tip.style.translate =
    Math.max(8, Math.min(innerWidth - w - 8, px + 18)) + 'px ' +
    (py + h + 26 > innerHeight ? py - h - 14 : py + 18) + 'px'
}
main.addEventListener('pointermove', showTip)
main.addEventListener('pointerleave', hideTip)
main.addEventListener('focusin', (e) => {
  if (e.target.matches(':focus-visible')) showTip(e)
})
main.addEventListener('focusout', hideTip)
function swap(change) {
  if (document.startViewTransition && !still()) document.startViewTransition(change)
  else change()
}
function enlarge(img) {
  const src = img.dataset.full || img.getAttribute('src')
  lens.innerHTML =
    '<div class="stage"><img class="world" draggable="false" alt="' + esc(img.alt) + '" src="' + esc(src) + '"></div>' +
    '<div class="lensbar"><button data-lens="out" aria-label="Zoom out">−</button><button data-lens="in" aria-label="Zoom in">+</button><button data-lens="fit" aria-label="Fit scan">⛶</button><button data-lens="close" aria-label="Close scan">✕</button></div>'
  const view = panzoom(lens.firstChild, lens.querySelector('img'), { x: 0, y: 0, z: 1 }, { min: 0.5, max: 14 })
  lens.onclick = (e) => {
    const action = e.target.dataset.lens
    if (action === 'close') lens.close()
    if (action === 'fit') view.fly({ x: 0, y: 0, z: 1 })
    if (action === 'in' || action === 'out') view.zoom(action === 'in' ? 1.6 : 1 / 1.6)
  }
  lens.showModal()
}
lens.addEventListener('close', () => {
  lens.innerHTML = ''
})
// Added photos may not have a small copy, so fall back to the original.
document.addEventListener(
  'error',
  (e) => {
    const { full } = e.target.dataset || {}
    if (full && e.target.getAttribute('src') !== full) e.target.src = full
  },
  true,
)
function show(html, cls = '') {
  modal.className = cls
  modal.innerHTML =
    '<div class="top row">' +
    (historyStack.length > 1
      ? button('back', '← Back')
      : '<span class="eyebrow">Family archive</span>') +
    button('close', '✕') +
    '</div>' +
    html
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
modal.onclick = (e) => {
  if (e.target === modal) {
    const b = modal.getBoundingClientRect()
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      modal.close()
  }
}
// Fragments use stable IDs so a local import can reorder records.
function rememberPage(kind, id) {
  const url = new URL(location.href)
  url.hash = kind ? new URLSearchParams({ [kind]: id, root }).toString() : ''
  history.replaceState(null, '', url)
}
function openPage() {
  const query = new URLSearchParams(location.hash.slice(1))
  if (modal.open) modal.close()
  const focus = query.get('root')
  if (focus && Object.hasOwn(P, focus)) root = focus
  if (query.has('progress')) {
    view = 'Summary'
    render()
    const details = main.querySelector('.prose details')
    if (details) {
      details.open = true
      details.scrollIntoView({ block: 'start' })
    }
    return
  }
  render()
  const person = query.get('person')
  const ancestor = query.get('lineage')
  const sourceId = query.get('record')
  if (person && Object.hasOwn(P, person)) return go('person', person)
  if (ancestor && ancestry(P, root).has(ancestor))
    return go('lineage', ancestor)
  if (sourceId) {
    const index = R.findIndex((r, i) => recordKey(r, i) === sourceId)
    if (index >= 0) return go('record', String(index))
  }
  if (person || ancestor || sourceId)
    show(
      '<h2>Entry unavailable</h2><p>This copy of the archive does not include that person, path or record. Check that you have the same family.json.</p>',
    )
}
const recordKey = (record, i) => record.key || (i < 9 ? 'original-' + i : '')
modal.addEventListener('close', () => {
  if (!modal.open && location.hash) rememberPage()
})
window.addEventListener('hashchange', openPage)
function lineage(target) {
  const start = root
  const paths = ancestry(P, start)
  const ids = [...paths.keys()].sort(
    (a, b) => paths.get(b).length - paths.get(a).length,
  )
  const selected = paths.has(target)
    ? target
    : paths.get('sylvestre')?.length === paths.get(ids[0]).length
      ? 'sylvestre'
      : ids[0]
  rememberPage('lineage', selected)
  const path = paths.get(selected)
  const choices = ids
    .map(
      (id) =>
        '<option value="' +
        id +
        '" ' +
        (id === selected ? 'selected' : '') +
        '>' +
        esc(P[id].name) +
        ' ' +
        esc(years(P[id])) +
        ' · ' +
        paths.get(id).length +
        '</option>',
    )
    .join('')
  const rows = path
    .map((id, i) => {
      const child = P[path[i - 1]]
      const inference = child?.inferred?.includes(id)
      const documents = linked(id).filter(
        (r) =>
          (r.image ||
            [
              'jakeBridge',
              'marg1822',
              'dumas1803',
              'den1776',
              'louis1739',
              'louis1716',
              'pierre1685',
              'paradis1667',
              'barbe1632',
              'henry1849',
              'buedesheim1828',
              'antonFamily',
              'saintPie1863',
            ].includes(r.key)) &&
          (r.ids[0] === id ||
            (r.ids.includes(id) && child && r.ids.includes(path[i - 1])) ||
            (r.ids[1] === id && r.kind === 'Marriage register')),
      )
      const details = [
        years(P[id]),
        P[id].place,
        inference
          ? 'Inferred parent'
          : child?.name && path[i - 1] === 'bob'
            ? 'Family account'
            : '',
      ]
        .filter(Boolean)
        .join(' · ')
      return (
        '<li class="' + hue(id) + '">' +
        person(id, details) +
        documents
          .map((r) => button('record', esc(r.title), R.indexOf(r), 'scan-link'))
          .join('') +
        '</li>'
      )
    })
    .join('')
  show(
    '<h2>Lineage</h2><label>Trace from ' +
      esc(P[start].name) +
      ' to<select id="ancestor">' +
      choices +
      '</select></label><p class="muted">' +
      path.length +
      ' generations · Select any person to check their sources. Inferred links need confirmation.</p><ol class="ancestors">' +
      rows +
      '</ol>',
    'wide',
  )
  $('#ancestor').onchange = (e) => {
    historyStack[historyStack.length - 1] = ['lineage', e.target.value]
    lineage(e.target.value)
  }
}
function profile(id) {
  rememberPage('person', id)
  const p = P[id],
    siblings = Object.keys(P).filter(
      (k) => k !== id && P[k].parents.some((a) => p.parents.includes(a)),
    )
  const group = (title, ids) =>
    ids.length ? '<h3>' + title + '</h3>' + list(ids) : ''
  const inference = p.inferred?.length
  const path = ancestry(P, root).get(id)
  show(
    '<div class="row"><div class="avatar ' + hue(id) + '">' +
      esc(initials(p)) +
      '</div><div><h2>' +
      esc(p.name) +
      '</h2><small>' +
      esc([p.alias, p.place].filter(Boolean).join(' · ')) +
      '</small></div></div><div class="actions row">' +
      button('focus', 'Show in tree', id, 'dark') +
      button('edit', 'Edit', id, 'soft') +
      '</div><dl class="facts">' +
      [
        ['Born', p.born && day(p.born)],
        ['Died', p.died && day(p.died)],
        ['Relation', relation(id)],
      ]
        .filter(([, value]) => value)
        .map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + esc(value) + '</dd></div>')
        .join('') +
      '</dl>' +
      (path?.length > 1
        ? item(
            'lineage',
            id,
            'Trace from ' + P[root].name,
            path.length + ' generations',
          )
        : '') +
      '<p>' +
      esc(p.story) +
      '</p><h3>Sources</h3>' +
      (id === 'bob' || id === 'odie'
        ? sourceByKey(id === 'bob' ? 'plainmemory' : 'register')
        : '') +
      (linked(id)
        .filter(
          (r) =>
            !(
              (id === 'bob' && r.key === 'plainmemory') ||
              (id === 'odie' && r.key === 'register')
            ),
        )
        .map(rec)
        .join('') || '<p class="muted">No sources attached yet.</p>') +
      button('source', '+ Add source', id) +
      (inference
        ? '<p class="muted">Parent links awaiting confirmation — ' +
          esc(p.inferred.map((k) => P[k].name).join(', ')) +
          '.</p>'
        : '') +
      group('Parents', p.parents) +
      (p.parents.length < 2 ? button('parent', '+ Add parent', id) : '') +
      group('Children', related(id)) +
      button('child', '+ Add child', id) +
      group('Siblings', siblings),
    'side',
  )
}
function lookupRequests() {
  const leads = [
    [
      'Rose M. Stanton',
      'December 9, 1991',
      'Her husband may have been Frank L. Stanton Sr. Please include any mention of Haas relatives or a son who was a priest.',
    ],
    [
      'Frank L. Stanton Sr.',
      'November 23, 1980',
      'He may be listed as the husband of Rose and father of Rev. William Stanton.',
    ],
    [
      'William E. Buehrle Sr.',
      'July 25, 1984',
      'His wife was Lena. His burial is indexed as Buehlre at St. Peter’s Cemetery in Normandy.',
    ],
    [
      'Frank Lawrence Stanton Jr.',
      'October 6, 2016',
      'His wife was Elizabeth (Betty) Buehrle and his brother was Rev. William J. Stanton.',
    ],
  ]
  return (
    '<h3>Newspaper requests</h3><p>Choose a name and copy the text into the <a href="https://www.slcl.org/lookup-request" target="_blank" rel="noopener">library form ↗</a>. Nothing is sent automatically.</p>' +
    '<details><summary>Rosa Stanton · December 1906</summary><p>Could you please send a scan of the Rosa Stanton death notice in the Carondelet News, December 8, 1906, page 11, column b? I am looking for the names of her children and O’Laughlin relatives. Thank you.</p></details>' +
    '<details><summary>Margaret Stanton · June 1908</summary><p>Could you please send a scan of the Margaret Stanton death notice in the Carondelet News, June 13, 1908, page 10, column c? I am checking whether the notice names William Stanton and Mrs. Martin O’Brien as her children. Thank you.</p></details>' +
    leads
      .map(
        ([name, date, clue]) =>
          `<details><summary>${name} · ${date}</summary><p>Could you please check the St. Louis Post-Dispatch for a death notice or obituary for ${name}, who died ${date}? ${clue} I would appreciate a scan including any family names and the publication date and page. Thank you.</p></details>`,
      )
      .join('')
  )
}
const volumes = Array.from({ length: 7 }, (_, i) => 'ledger' + (i + 1))
const journals = Array.from({ length: 4 }, (_, i) => 'deeJournal' + i)
const stantonSources = [
  'frank1900', 'frankCard', 'rosaNotice', 'roseMaiden', 'rosaKin', 'maryFirst', 'marySecond', 'maryRose', 'maryIndex1', 'maryIndex2', 'johnOL1913', 'georgeOL1948', 'johnOL1916',
  'frankTypo', 'frank1910', 'patrick1900', 'margNotice', 'obrienNotice', 'stantonTree', 'william1925', 'patrick1915', 'patrick1917', 'thomas1934',
]
const researchGroups = [
  ['henry1849', 'roseHenry', 'hubertSibling', 'hubertKin', 'hubert1823', 'hubertLedger'],
  ['sophieOrigin', 'palmer1878', 'valcore1365', 'valcore1454', 'valcore1455', 'valcourt'],
  ['sur1836', 'sur1810', 'twoNicolas', 'honoreParents', 'saintPie1863'],
  ['prairie1702', 'aupry1694', 'sorel1676', 'tours1671'],
  ['durantaye1702', 'guignard1683', 'guil1670', 'selle1667'],
  ['prairie1698', 'contre1684', 'contre1681', 'leber1666'],
  ['chambly1764', 'dumas1764', 'tilly1731', 'prairie1748', 'tilly1737', 'prairie1749', 'burial1840'],
  ['laurent1704', 'durantaye1702', 'famille1671', 'beaupre1703', 'beaupre1682', 'tilly1731'],
  ['prairie1723', 'prairie1722', 'prairie1702', 'prairie1716', 'prairie1748'],
  ['prairie1725', 'prairie1721', 'prairie1698', 'prairie1704', 'prairie1748'],
  ['roseDeaths', 'roseNumDeath', 'roseNumClaim', 'elderFrank'],
  ['prairie1900', 'sogel1839', 'werpelohTree', 'dinaGowert', 'george-lead'],
  ['fritz1880', 'minnie1880', 'epple1900', 'eppleIndex', 'ferguson', 'john1939', 'minnie1933', 'bangert1947', 'elis1914', 'lot194', 'vasbeck', 'willNum', 'lot119'],
  ['berland1880', 'burlandCard', 'doctor', 'saintPie1863', 'honoreFamily', 'honoreParents', 'twoNicolas', 'guillaumeB', 'palcoIndex'],
  ['lawrenceObit', 'eva1870', 'antonFamily', 'buedesheim1828', 'margarethaBio', 'gaulsheim1835'],
  ['meidlHouse', 'meidlFamily', 'meidl1804', 'rauscherMarriage', 'hublBirth', 'meidlWedding', 'hublWedding', 'register'],
]
function collectionLinks(key) {
  const group = [...new Set(researchGroups.filter(keys => keys.includes(key)).flat())]
  if (group.length)
    return '<h3>Compare related records</h3>' +
      group.filter((entry) => entry !== key).map(sourceByKey).join('')
  if (stantonSources.includes(key))
    return '<h3>Compare the Stanton records</h3>' +
      stantonSources.filter((entry) => entry !== key).map(sourceByKey).join('') +
      sourceByKey('stlLookups')
  const entries =
    key === 'clanHome'
      ? [
          'clanVolumes',
          'clanDiaries',
          'clanFilms',
          'clanPhoto',
          'clanJake',
          'clanBook',
        ]
      : key === 'clanVolumes'
        ? volumes
        : key === 'clanDiaries'
          ? journals
          : volumes.includes(key)
            ? ['clanVolumes']
            : journals.includes(key)
              ? ['clanDiaries']
              : []
  return entries.length
    ? '<h3>Explore the collection</h3>' + entries.map(sourceByKey).join('')
    : ''
}
function record(i) {
  const r = R[i]
  const stableId = recordKey(r, i)
  const volume = r.ledgerVolume || volumes.indexOf(r.key) + 1
  rememberPage(stableId ? 'record' : '', stableId)
  show(
    head(r.title, kinds(r) + ' · ' + r.year) +
      '<small>' +
      esc(r.by) +
      '</small><div class="sheet">' +
      (r.key === 'census'
        ? '<small>Sheet 27 · Lines 4–6</small><div class="census-detail"><img alt="LaGesse household, names and relationships" src="assets/plainville-1950.jpg"></div>'
        : '') +
      (volume ? '<div class="ledger"></div>' : '') +
      (r.image
        ? '<img data-do="enlarge" alt="Source image" title="Open the scan to zoom" style="background-image:url(' + esc(small(r.image)) + ')" src="' +
          esc(r.image) +
          '">'
        : '') +
      (r.rows
        ? r.rows
            .map((j) => {
              const v = va[j]
              return (
                '<h3>' +
                esc(
                  [
                    v.d_first_name,
                    v.d_mid_name,
                    v.d_last_name,
                    v.d_suffix,
                  ].join(' '),
                ) +
                '</h3>' +
                v.d_birth_date +
                ' – ' +
                v.d_death_date +
                '<p>' +
                v.cem_name +
                ' · ' +
                v.section_id +
                ' / ' +
                v.site_num +
                '</p><details><summary>Original VA entry #' +
                v.decedent_id +
                '</summary><pre>' +
                esc(JSON.stringify(v, null, 2)) +
                '</pre></details>'
              )
            })
            .join('')
        : '') +
      (r.quote
        ? '<small>Source excerpt</small><blockquote>“' +
          esc(r.quote) +
          '”</blockquote>'
        : '') +
      '<p>' +
      esc(r.note) +
      '</p></div>' +
      (r.url
        ? '<a target="_blank" rel="noopener noreferrer" href="' +
          esc(r.url) +
          '">Open original source ↗</a>'
        : '') +
      collectionLinks(r.key) +
      (r.key === 'stlLookups' ? lookupRequests() : '') +
      '<h3>Related people</h3>' +
      list(r.ids),
    'wide',
  )
  if (volume)
    openLedger(
      modal.querySelector('.ledger'),
      volume,
      volumes.map((k) => R.find((entry) => entry.key === k)?.title || k),
      r.ledgerPage,
    )
}
function persist(next) {
  delete next.previousFields
  delete next.edition3Fields
  delete next.edition4Fields
  delete next.edition5Fields
  delete next.edition6Fields
  delete next.edition7Fields
  delete next.edition8Fields
  delete next.edition9Fields
  delete next.edition10Fields
  delete next.edition11Fields
  delete next.edition12Fields
  delete next.edition13Fields
  delete next.previousValcourtNote
  try {
    validate(next, va)
    localStorage.setItem(key, JSON.stringify(next))
  } catch (e) {
    alert('Could not save. ' + e.message)
    return false
  }
  data = next
  P = data.people
  R = data.records
  modal.close()
  render()
  return true
}
const field = (key, label, val = '', attr = '') =>
  '<label>' +
  label +
  '<input name="' +
  key +
  '" value="' +
  esc(val) +
  '" ' +
  attr +
  '></label>'
const options = (selected, exclude) =>
  Object.keys(P)
    .filter((k) => k !== exclude)
    .map(
      (k) =>
        '<option value="' +
        k +
        '" ' +
        (selected === k ? 'selected' : '') +
        '>' +
        esc(P[k].name) +
        '</option>',
    )
    .join('')
function form(title, html, save) {
  show(
    '<h2>' +
      esc(title) +
      '</h2><form>' +
      html +
      '<button class="dark">Save</button></form>',
  )
  $('form').onsubmit = (e) => {
    e.preventDefault()
    save(Object.fromEntries(new FormData(e.target)))
  }
}
function edit(action, id) {
  const editing = action === 'edit',
    parent = action === 'parent',
    p = editing ? P[id] : { parents: action === 'child' ? [id] : [] }
  const select = (i) =>
    '<label>Parent ' +
    (i + 1) +
    '<select name="p' +
    i +
    '"><option value="">Unknown</option>' +
    options(p.parents[i], editing ? id : null) +
    '</select><input style="width:auto" type="checkbox" name="guess' +
    i +
    '"' +
    (p.inferred?.includes(p.parents[i]) ? ' checked' : '') +
    '> Inferred</label>'
  form(
    editing
      ? 'Edit person'
      : parent
        ? 'Add parent of ' + P[id].name
        : 'Add person',
    field('name', 'Full name', p.name, 'required') +
      field('alias', 'Also known as', p.alias) +
      field('place', 'Associated place', p.place) +
      '<div class="row">' +
      field('born', 'Born', p.born, 'placeholder="YYYY-MM-DD"') +
      field('died', 'Died', p.died, 'placeholder="YYYY-MM-DD"') +
      '</div><div class="row">' +
      select(0) +
      select(1) +
      '</div><label>Story & evidence<textarea name="story">' +
      esc(p.story) +
      '</textarea></label><p class="muted">Use Edit on a child to link existing parents. Check attached sources after changes.</p>',
    ({ p0, p1, guess0, guess1, ...info }) => {
      const next = structuredClone(data),
        key = editing ? id : crypto.randomUUID()
      next.people[key] = {
        ...info,
        name: info.name.trim(),
        parents: [p0, p1].filter(Boolean),
        inferred: [guess0 && p0, guess1 && p1].filter(Boolean),
      }
      if (parent) next.people[id].parents.push(key)
      if (persist(next)) go('person', key)
    },
  )
}
function source(id) {
  form(
    'Add source',
    field('title', 'Title', '', 'required') +
      field('by', 'Author or archive') +
      field('year', 'Year') +
      field('url', 'Source URL', '', 'type=url') +
      '<label>Related people (select one or more)<select name="ids" required multiple>' +
      options(id) +
      '</select></label><label>Evidence and uncertainties<textarea name="note" required></textarea></label>' +
      field(
        'file',
        'Optional photo or scan (under 1 MB)',
        '',
        'type=file accept="image/jpeg,image/png,image/webp"',
      ),
    ({ file, ...r }) => {
      r.key = crypto.randomUUID()
      r.ids = [...$('select[name=ids]').selectedOptions].map((o) => o.value)
      function save() {
        const next = structuredClone(data)
        next.records.push(r)
        if (persist(next)) go('record', R.length - 1)
      }
      if (!file.size) return save()
      if (file.size > 1000000) return alert('Choose a smaller scan.')
      const reader = new FileReader()
      reader.onload = () => {
        r.image = reader.result
        save()
      }
      reader.readAsDataURL(file)
    },
  )
}
function go(a, id = '') {
  if (!modal.open) historyStack = []
  if (a === 'back') {
    historyStack.pop()
    return go(...historyStack.pop())
  }
  historyStack.push([a, id])
  switch (a) {
    case 'close':
      modal.close()
      break
    case 'view':
      view = id
      category = ''
      swap(render)
      break
    case 'mode':
      mode = id
      centerFull = true
      camera = { x: 0, y: 0, z: 1 }
      swap(render)
      break
    case 'center':
      pan.fly(centered())
      break
    case 'focus':
      if (mode === 'list') mode = 'full'
      centerFull = true
      root = id
      view = 'Tree'
      modal.close()
      camera = { x: 0, y: 0, z: 1 }
      swap(render)
      break
    case 'plus':
      pan.zoom(1.25)
      break
    case 'minus':
      pan.zoom(1 / 1.25)
      break
    case 'fit':
      pan.fly(fitted())
      break
    case 'lineage':
      lineage(id)
      break
    case 'person':
      profile(id)
      break
    case 'place':
      show(
        '<h2>People by place</h2>' +
          id
            .split(',')
            .map((k) => person(k, P[k].place))
            .join(''),
      )
      break
    case 'record':
      record(id)
      break
    case 'source':
      source(id)
      break
    case 'edit':
    case 'parent':
    case 'child':
    case 'add':
      edit(a, id)
      break
    case 'search': {
      show(
        '<input type="search" placeholder="Search people, places and records" autofocus><div id="results"></div>',
        'palette',
      )
      const input = $('dialog input')
      input.oninput = () => {
        const words = normalize(input.value)
        const matches = (v) => normalize(v).includes(words)
        const group = (title, rows) =>
          rows.length
            ? '<h3>' + title + ' <small>' + (rows.length > 40 ? 'first 40 of ' : '') + rows.length + '</small></h3>' +
              rows.slice(0, 40).join('')
            : ''
        $('#results').innerHTML =
          group('People', Object.keys(P).filter((k) => matches(Object.values(P[k]).join(' '))).map((k) => person(k))) +
            group('Records', R.filter((r) => matches([r.title, r.by, r.note].join(' '))).map(rec)) ||
          '<p>No matches</p>'
      }
      input.oninput()
      input.focus()
      break
    }
    case 'menu':
      show(
        '<h2>LaGesse & Stanton</h2>' +
          item('focus', 'jacob', 'Jacob’s tree') +
          item('focus', 'shane', 'Shane’s tree') +
          item(
            'export',
            '',
            'Export family.json',
            'Download this browser’s copy',
          ) +
          '<p>Edits stay in this browser. Export before switching devices. Publishing this file makes family information public.</p><label>Replace local copy with an export<input type="file" accept=".json"></label>',
      )
      $('dialog input').onchange = async (e) => {
        try {
          const imported = JSON.parse(await e.target.files[0].text())
          validate(imported, va)
          const next = withResearch(imported, base)
          validate(next, va)
          if (confirm('Replace local edits with this file?')) {
            root = 'jacob'
            persist(next)
          }
        } catch (e) {
          alert(e.message)
        }
      }
      break
    case 'export': {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      )
      link.download = 'family.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 5000)
      historyStack.pop()
      break
    }
  }
}
document.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-line], [data-kind-filter]')
  if (chip) {
    const { line: n, kindFilter } = chip.dataset
    if (n) line = line === Number(n) ? null : Number(n)
    else category = category === kindFilter ? '' : kindFilter
    return applyFilter()
  }
  const el = e.target.closest('[data-do]')
  if (el?.dataset.do === 'enlarge') enlarge(el)
  else if (el?.dataset.do === 'theme') {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    localStorage.setItem('lagesse.theme', next)
  } else if (el) go(el.dataset.do, el.dataset.id)
})
main.addEventListener('input', (e) => {
  if (e.target.id === 'filter') applyFilter()
})
document.onkeydown = (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault()
    if (lens.open) lens.close()
    go('search')
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button]')) {
    e.preventDefault()
    go(e.target.dataset.do, e.target.dataset.id)
  }
  // Arrow through search results, or steer the chart.
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
  if (modal.open && step && modal.matches('.palette')) {
    e.preventDefault()
    const stops = [...modal.querySelectorAll('input, .item')]
    stops[Math.max(0, Math.min(stops.length - 1, stops.indexOf(document.activeElement) + step))].focus()
  }
  if (modal.open || lens.open || !$('.stage') || e.target.matches('input') || e.metaKey || e.ctrlKey || e.altKey) return
  const push = { ArrowLeft: [120, 0], ArrowRight: [-120, 0], ArrowUp: [0, 120], ArrowDown: [0, -120] }[e.key]
  if (push) {
    e.preventDefault()
    pan.fly({ x: camera.x + push[0], y: camera.y + push[1] }, 200)
  }
  if (e.key === '+' || e.key === '=') pan.zoom(1.25)
  if (e.key === '-') pan.zoom(1 / 1.25)
  if (e.key === '0') pan.fly(fitted())
}
openPage()
