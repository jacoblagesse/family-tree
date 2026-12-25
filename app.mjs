import { openLedger } from './ledgers.mjs?v=13'
import { fullTree } from './full-tree.mjs'
import { validate, withResearch, ancestry, ringProgress } from './model.mjs?v=13'
import { fan, years, initials, esc } from './fan.mjs?v=8'
const $ = (s) => document.querySelector(s),
  main = $('main'),
  modal = $('dialog')
const key = 'lagesse.archive.1'
const va = await fetch('assets/va.json').then((r) => r.json())
const base = await fetch('family.json?v=13', { cache: 'no-store' }).then((r) => r.json())
let data = withResearch(JSON.parse(localStorage.getItem(key)), base)
let { people: P, records: R } = data
let mode = new URLSearchParams(location.search).get('view') === 'list' ? 'list' : 'fan',
  chart,
  centerFull = true
let root = 'jacob',
  view = 'Tree',
  levels = 7,
  zoom = innerWidth < 650 ? 1.5 : 1,
  x = 0,
  y = 0,
  drag,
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
const item = (action, id, title, note = '') =>
  button(
    action,
    '<span>' + esc(title) + '<small>' + esc(note) + '</small></span>',
    id,
    'item',
  )
const list = (ids) =>
  ids
    .map((id) =>
      item(
        'person',
        id,
        P[id].name,
        [years(P[id]), P[id].alias || P[id].place].filter(Boolean).join(' · '),
      ),
    )
    .join('')
const linked = (id) => R.filter((r) => r.ids.includes(id))
const related = (id) => Object.keys(P).filter((k) => P[k].parents.includes(id))
const kinds = (r) =>
  r.kind || (r.rows ? 'Federal record' : r.quote ? 'Obituary' : 'Source')
const rec = (r) =>
  item(
    'record',
    R.indexOf(r),
    r.title,
    [kinds(r), r.year].filter(Boolean).join(' · '),
  )
const head = (title, note = '') =>
  '<div class="eyebrow">' + esc(note) + '</div><h1>' + esc(title) + '</h1>'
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
function places() {
  const remaining = new Set(
    Object.values(P)
      .map((p) => p.place)
      .filter(Boolean),
  )
  let markers = '',
    index = ''
  function add(name, places, lon, lat) {
    const ids = Object.keys(P).filter((id) => places.includes(P[id].place))
    places.forEach((n) => remaining.delete(n))
    if (!ids.length) return
    if (lon)
      markers +=
        '<button class="pin" data-do="place" data-id="' +
        ids +
        '" style="left:' +
        ((lon + 126) / 60) * 100 +
        '%;top:' +
        ((51 - lat) / 28) * 100 +
        '%" aria-label="' +
        name +
        '">' +
        ids.length +
        '<span>' +
        name +
        '</span></button>'
    index += item('place', ids, name, ids.length + ' associated')
  }
  placeGroups.forEach(([name, lon, lat, ...towns]) =>
    add(name, towns.length ? towns : [name], lon, lat),
  )
  remaining.forEach((n) => add(n, [n]))
  return (
    '<div class="map">' +
    markers +
    '</div><section class="narrow">' +
    head('Family places', 'Approximate locations') +
    index +
    '<p>Includes family origins and burial places. New places appear in this index.</p></section>'
  )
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
    '</p><p>Counts include inferred links. Each row shows how many seventh-generation places depend on finding the missing parents. Select a person to review the evidence.</p>' +
    gaps.map(([id, n]) => item('person', id, P[id].name,
      n + (n === 1 ? ' place' : ' places') + ' · ' + linked(id).length + ' sources',
    )).join('') + '</details>'
}
function render() {
  const paths = ancestry(P, root)
  const depth = Math.max(...Array.from(paths.values(), (p) => p.length))
  $('#lineage').innerHTML = '<span>' + depth + ' generations · </span>Lineage'
  $('#lineage').title = 'Explore the ancestors of ' + P[root].name
  $('nav').innerHTML = views
    .map((v) => button('view', v, v, v === view ? 'active' : ''))
    .join('')
  $('#controls').innerHTML = ''
  main.scrollTop = 0
  $('#modes').innerHTML =
    view === 'Tree'
      ? Object.entries({ fan: 'Fan', full: 'Full tree', list: 'List' })
          .map(([id, label]) =>
            button('mode', label, id, id === mode ? 'active' : ''),
          )
          .join('')
      : ''
  if (view === 'Tree' && mode === 'full') {
    chart = fullTree(P)
    main.innerHTML = `<div class="stage"><div class="world full" style="width:${chart.width}px;height:${chart.height}px">${chart.html}</div></div>`
    $('#controls').innerHTML =
      '<div>' +
      button('center', 'Center') +
      '</div><div>' +
      button('minus', '−') +
      '<span></span>' +
      button('plus', '+') +
      '</div><div>' +
      button('fit', '⛶') +
      '</div>'
    $('[data-do="fit"]').title = 'Fit everyone'
    const highlight = (e) => {
      const id = e.target.closest('.relative')?.dataset.id
      for (const group of main.querySelectorAll('[data-family]')) {
        group.classList.toggle(
          'trace',
          group.dataset.family.split(' ').includes(id),
        )
      }
    }
    const world = $('.world')
    world.onpointerover = world.onfocusin = highlight
    world.onpointerleave = world.onfocusout = () => highlight({ target: world })
    if (centerFull) {
      const pos = chart.positions.get(root)
      zoom = Math.min(
        1,
        innerWidth / 425,
        Math.max(0.5, (innerHeight - (innerWidth <= 1080 ? 300 : 225)) / 610),
      )
      const sibling = chart.positions.get('shane')
      const focusX =
        root === 'jacob' &&
        sibling.y === pos.y &&
        Math.abs(sibling.x - pos.x) < 200
          ? (pos.x + sibling.x) / 2
          : pos.x
      x = (chart.width / 2 - focusX) * zoom
      y =
        (chart.height / 2 - pos.y) * zoom +
        (pos.y === chart.height - 55
          ? Math.min(zoom * 262, innerHeight * 0.27)
          : 0)
      centerFull = false
    }
    transform()
  } else if (view === 'Tree' && mode === 'list') {
    main.innerHTML =
      '<section class="narrow">' +
      head('Family members', Object.keys(P).length + ' people') +
      list(Object.keys(P).sort((a, b) => P[a].name.localeCompare(P[b].name))) +
      '</section>'
  } else if (view === 'Tree') {
    main.innerHTML =
      '<div class="stage"><div class="world">' +
      fan(P, root, levels) +
      '</div></div>'
    $('#controls').innerHTML =
      '<div><select aria-label="Generations">' +
      [2, 3, 4, 5, 6, 7]
        .map(
          (n) =>
            '<option ' +
            (n === levels ? 'selected' : '') +
            '>' +
            n +
            ' generations</option>',
        )
        .join('') +
      '</select></div><div>' +
      button('minus', '−') +
      '<span></span>' +
      button('plus', '+') +
      '</div><div>' +
      button('fit', '⛶') +
      '</div>'
    $('#controls select').onchange = (e) => {
      levels = parseInt(e.target.value)
      reset()
    }
    $('[data-do="fit"]').title = 'Fit chart'
    transform()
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
      '<br><br><div class="grid">' +
      R.map((r, i) => ({ r, i }))
        .sort((a, b) => Number(!!b.r.image) - Number(!!a.r.image))
        .map(
          ({ r, i }) =>
            '<article tabindex="0" role="button" data-do="record" data-id="' +
            i +
            '"><div class="eyebrow">' +
            esc(kinds(r) + '  ' + r.year) +
            '</div><h3>' +
            esc(r.title) +
            '</h3>' +
            (r.image
              ? '<img loading="lazy" alt="' +
                esc(r.title) +
                '" src="' +
                esc(r.image) +
                '">'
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
    main.innerHTML =
      '<section class="narrow">' +
      head('Family timeline', 'Recorded life events') +
      events
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, id, k]) =>
          k === 'record'
            ? item('record', id, R[id].title, date + ' · ' + kinds(R[id]))
            : item(
                'person',
                id,
                P[id].name,
                date + ' · ' + (k === 'born' ? 'Birth' : 'Death'),
              ),
        )
        .join('') +
      '</section>'
  } else if (view === 'Places') main.innerHTML = places()
  else
    main.innerHTML =
      '<section class="narrow">' +
      head(
        'LaGesse & Stanton',
        Object.keys(P).length + ' people · ' + R.length + ' sources',
      ) +
      '<div class="prose"><p>For Jacob and Shane, the two sides of the family meet in a pair of Missouri cities. Laura’s family comes from St. Louis. Across the Missouri River, David grew up in St. Charles, one of eight children.</p>' +
      researchProgress() +
      rec(R[8]) +
      '<h2>Bob and Dee’s family archive</h2><img loading="lazy" src="assets/bob-dee-wedding.jpg" alt="Bob and Dee’s wedding party in 1946"><p>Bob and Dee married in 1946. In the 1960s, Dee began keeping a record of daily life. In 1968 Bob captured his father Jake’s voice, with family members joining in.</p>' +
      sourceByKey('clanHome') +
      sourceByKey('clanJake') +
      sourceByKey('deeJournal0') +
      '<h2>From St. Louis to Ferguson</h2>' +
      '<img src="assets/st-louis.jpg" alt="St. Louis in 1870">' +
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
      '<img src="assets/meitl-family.jpg" alt="The Meitl family with Louise at the upper left">' +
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
      '<img loading="lazy" src="assets/rochelle-1665.png" alt="The 1665 wedding entry for Jean and Mathurine">' +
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
}
function transform() {
  $('.world').style.transform =
    'translate(-50%,-50%) translate(' +
    x +
    'px,' +
    y +
    'px) scale(' +
    zoom +
    ')'
  $('#controls span').textContent = Math.round(zoom * 100) + '%'
}
function reset() {
  zoom =
    mode === 'full' && chart
      ? Math.min(
          (innerWidth - 35) / chart.width,
          (innerHeight - 260) / chart.height,
          1,
        )
      : 1
  x = y = 0
  render()
}
function scale(f) {
  let z = Math.min(5, Math.max(mode === 'full' ? 0.025 : 0.35, zoom * f))
  x *= z / zoom
  y *= z / zoom
  zoom = z
  transform()
}
main.onwheel = (e) => {
  if (view === 'Tree' && mode !== 'list') {
    e.preventDefault()
    scale(Math.exp(-e.deltaY * 0.002))
  }
}
main.onpointerdown = (e) => {
  if (view === 'Tree' && mode !== 'list')
    drag = [e.clientX - x, e.clientY - y, e.clientX, e.clientY]
}
main.onpointermove = (e) => {
  if (drag && e.buttons) {
    x = e.clientX - drag[0]
    y = e.clientY - drag[1]
    transform()
  }
}
main.addEventListener(
  'click',
  (e) => {
    if (drag && Math.hypot(e.clientX - drag[2], e.clientY - drag[3]) > 6)
      e.stopPropagation()
    drag = null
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
        '<li>' +
        item('person', id, P[id].name, details) +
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
    '<div class="row"><div class="avatar">' +
      esc(initials(p)) +
      '</div><div><h2>' +
      esc(p.name) +
      '</h2><small>' +
      esc([p.alias, p.place].filter(Boolean).join(' · ')) +
      '</small></div></div><div class="actions row">' +
      button('focus', 'Show in tree', id, 'dark') +
      button('edit', 'Edit', id, 'soft') +
      '</div><small>' +
      esc(
        [p.born && 'Born ' + p.born, p.died && 'Died ' + p.died]
          .filter(Boolean)
          .join(' · '),
      ) +
      '</small>' +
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
        ? '<img data-do="enlarge" alt="Source image" src="' +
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
      render()
      break
    case 'mode':
      mode = id
      centerFull = true
      reset()
      if (mode === 'fan' && innerWidth < 650) scale(1.5)
      break
    case 'center':
      centerFull = true
      render()
      break
    case 'focus':
      if (mode === 'list') mode = 'full'
      centerFull = true
      root = id
      view = 'Tree'
      modal.close()
      reset()
      break
    case 'plus':
      scale(1.2)
      break
    case 'minus':
      scale(1 / 1.2)
      break
    case 'fit':
      reset()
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
            .map((k) => item('person', k, P[k].name, P[k].place))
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
      )
      const input = $('dialog input')
      input.oninput = () => {
        const normalize = (v) =>
          v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
        const matches = (v) => normalize(v).includes(normalize(input.value))
        $('#results').innerHTML =
          list(
            Object.keys(P).filter((k) =>
              matches(Object.values(P[k]).join(' ')),
            ),
          ) +
            R.filter((r) => matches([r.title, r.by, r.note].join(' ')))
              .map(rec)
              .join('') || '<p>No matches</p>'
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
  const el = e.target.closest('[data-do]')
  if (el?.dataset.do === 'enlarge') el.classList.toggle('large')
  else if (el) go(el.dataset.do, el.dataset.id)
})
document.onkeydown = (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault()
    go('search')
  }
  if (e.key === 'Enter' && e.target.matches('[role=button]'))
    go(e.target.dataset.do, e.target.dataset.id)
}
openPage()
