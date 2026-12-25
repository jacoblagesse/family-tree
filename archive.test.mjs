import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validate } from './model.mjs'
import { fan } from './fan.mjs'
const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const data = read('family.json')
const va = read('assets/va.json')
test('bundled archive and views', () => {
  validate(data, va)
  for (const id of Object.keys(data.people)) {
    for (let depth = 2; depth <= 7; depth++)
      assert.doesNotMatch(fan(data.people, id, depth), /NaN|undefined/)
  }
})
test('reject broken links, loops and invalid citations', () => {
  for (const change of [
    (d) => d.people.bob.parents.push('jacob'),
    (d) => d.people.jacob.parents.fill('david'),
    (d) => (d.people.jacob.parents[0] = 'missing'),
    (d) => d.records[0].rows.push(999999),
    (d) => d.records[0].ids.push('missing'),
  ]) {
    const copy = structuredClone(data)
    change(copy)
    assert.throws(() => validate(copy, va))
  }
})

import { withResearch } from './model.mjs'
test('both brothers reach 16 generations on the paternal side and seven on the maternal side', () => {
  const depth = (id) => 1 + Math.max(0, ...data.people[id].parents.map(depth))
  for (const id of ['jacob', 'shane'])
    assert.deepEqual(data.people[id].parents.map(depth), [15, 6])
  assert.equal(data.people.joseph.born, '')
  assert.deepEqual(data.people.lena.inferred, ['john', 'minnie'])
})
test('first edition upgrade preserves edits and adds sources once', () => {
  const old = structuredClone(data)
  delete old.edition
  old.records = old.records.slice(0, 9)
  old.records.push({
    title: 'Family addition',
    ids: ['jacob'],
    note: 'Personal note',
  })
  for (const [id, fields] of Object.entries(old.previousFields))
    Object.assign(old.people[id], fields)
  delete old.people.eve
  old.people.bob.story = 'Edited locally'
  old.people.custom = { ...old.people.jacob, name: 'Family entry', parents: [] }
  old.people.lena.parents = ['custom']
  delete old.people.lena.inferred
  const updated = withResearch(old, data)
  validate(updated, va)
  assert.deepEqual(updated.people.lena.parents, ['custom'])
  assert.equal(updated.people.bob.story, 'Edited locally')
  assert.deepEqual(updated.people.odie.parents, ['george', 'louise'])
  assert.equal(updated.people.eve.name, 'Eve Lunkenheimer')
  assert.equal(updated.records.length, data.records.length + 1)
  assert.deepEqual(withResearch(updated, data), updated)
})

import { ancestry } from './model.mjs'
test('the French branch distinguishes namesakes and links to local documents', () => {
  for (const root of ['jacob', 'shane']) {
    assert.deepEqual(ancestry(data.people, root).get('sylvestre'), [
      root,
      'david',
      'bob',
      'josephine',
      'ulric',
      'toussaint',
      'j1794',
      'j1774',
      'j1735',
      'angelique',
      'jean1674',
      'mathurine',
      'sylvestre',
    ])
  }
  for (const r of data.records)
    if (r.image?.startsWith('assets/'))
      assert.ok(readFileSync(new URL(r.image, import.meta.url)).length)
})
test('updating Kansas edition preserves local choices', () => {
  const old = structuredClone(data)
  old.edition = 2
  old.people.bob.parents = []
  old.people.ulric.parents = []
  delete old.people.ulric.inferred
  delete old.people.toussaint
  old.records = old.records.slice(0, 28)
  const next = withResearch(old, data)
  validate(next, va)
  assert.deepEqual(next.people.bob.parents, [])
  assert.equal(next.people.ulric.parents[0], 'toussaint')
  assert.equal(next.records.length, data.records.length)
})

import { fullTree } from './full-tree.mjs'
test('both brothers share the fan while collateral relatives stay off it', () => {
  for (const id of ['jacob', 'shane']) {
    const svg = fan(data.people, id, 5)
    for (const k of ['jacob', 'shane', 'bernS', 'davidL'])
      assert.match(svg, new RegExp('data-id="' + k + '"'))
    assert.doesNotMatch(svg, /data-id="(kathy|steph|carol|richardK)"/)
  }
  assert.doesNotMatch(fan(data.people, 'laura', 5), /data-id="shane"/)
})
test('full tree places each person once below their parents and includes unattached additions', () => {
  const people = { ...data.people, extra: { name: '<A>', parents: [] } }
  const { html, positions } = fullTree(people)
  assert.equal(positions.size, Object.keys(people).length)
  assert.equal(html.match(/data-do="person"/g).length, positions.size)
  assert.match(html, /&lt;A&gt;/)
  assert.doesNotMatch(html, /NaN|undefined/)
  for (const [id, pos] of positions) {
    for (const parent of people[id].parents)
      assert.ok(positions.get(parent).y < pos.y)
    for (const [other, p] of positions)
      if (other !== id && pos.y === p.y) assert.ok(Math.abs(pos.x - p.x) >= 166)
  }
})
test('edition four adds the two Kansas families without replacing local links', () => {
  const old = structuredClone(data)
  old.edition = 3
  old.people.george.parents = ['john']
  old.people.george.inferred = []
  old.people.fj.parents = []
  delete old.people.fj.inferred
  delete old.people.davidL
  old.people.will.died = '1983'
  const next = withResearch(old, data)
  assert.deepEqual(next.people.george.parents, ['john'])
  assert.deepEqual(next.people.fj.inferred, ['davidL', 'sophiaL'])
  assert.equal(next.people.will.died, '1983')
  validate(next, va)
})
test('Stanton update keeps family edits and leaves unverified grandparents open', () => {
  const old = structuredClone(data)
  old.edition = 4
  old.people.frank.born = ''
  old.people.frank.died = '2016'
  old.people.george.parents = []
  old.people.george.inferred = []
  const updated = withResearch(old, data)
  assert.equal(updated.people.frank.born, '1929-02-05')
  assert.equal(updated.people.frank.died, '2016')
  for (const id of ['george', 'rose', 'will'])
    assert.deepEqual(updated.people[id].parents, [])
  validate(updated, va)
})

import { findPages } from './ledgers.mjs?v=13'
test('ledger transcripts resolve to real local volumes and pages', () => {
  const books = read('assets/ledgers/pages.json')
  assert.deepEqual(
    books.map((b) => b.length),
    [1, 16, 12, 51, 39, 6, 51],
  )
  books.forEach((_, i) =>
    assert.equal(
      readFileSync(
        new URL('assets/ledgers/' + (i + 1) + '.pdf', import.meta.url),
      )
        .subarray(0, 5)
        .toString(),
      '%PDF-',
    ),
  )
  assert.deepEqual(
    findPages(books, '579 MILES', 1).map((h) => [h.book, h.page]),
    [[7, 3]],
  )
  assert.equal(findPages(books, '', 3).length, 12)
  assert.equal(findPages(books, 'diaper pins', 3)[0].page, 43)
})
test('ledger edition preserves personal changes while joining the three Davids', () => {
  const old = structuredClone(data)
  old.edition = 5
  Object.assign(old.people.davidL, data.edition6Fields.davidL, {
    story: 'A family memory',
  })
  delete old.people.davidII
  old.records = old.records.filter((r) => r.key !== 'ledger1')
  const next = withResearch(old, data)
  validate(next, va)
  assert.equal(next.people.davidL.story, 'A family memory')
  assert.deepEqual(ancestry(next.people, 'jacob').get('antoineDages'), [
    'jacob',
    'david',
    'bob',
    'fj',
    'davidL',
    'davidII',
    'davidI',
    'domDages',
    'jeanDages',
    'antoineDages',
  ])
  assert.equal(next.records.filter((r) => r.key === 'ledger1').length, 1)
  assert.deepEqual(next.people.perrine.inferred, ['pierreMal', 'jacLiger'])
  assert.equal(
    new Set(data.records.map((r) => r.key).filter(Boolean)).size,
    data.records.filter((r) => r.key).length,
  )
})

test('the Guyon path remains flagged and the old Valcourt note is corrected only when unchanged', () => {
  for (const root of ['jacob', 'shane']) {
    const path = ancestry(data.people, root).get('jacGuy')
    assert.equal(path.length, 16)
    assert.deepEqual(path.slice(-5), [
      'marRous',
      'madParad',
      'barbeG',
      'jeanGuy',
      'jacGuy',
    ])
    assert.ok(data.people.jeanGuy.inferred.includes('jacGuy'))
  }
  const saved = structuredClone(data)
  saved.edition = 4
  const r = saved.records.find((r) => r.key === 'valcourt')
  r.note = data.previousValcourtNote
  const note = () =>
    withResearch(saved, data).records.find((entry) => entry.key === 'valcourt')
      .note
  assert.match(note(), /Frank Jacob/)
  r.note = 'My copy'
  assert.equal(note(), r.note)
})

test('Stanton census reconstruction upgrades untouched links and preserves family corrections', () => {
  const old = structuredClone(data)
  old.edition = 6
  old.people.fs = { ...data.edition7Fields.fs, born: '', died: '', place: 'St. Louis' }
  delete old.people.willSt
  old.records = old.records.filter((r) => r.key !== 'frank1910')
  const updated = withResearch(old, data)
  validate(updated, va)
  assert.deepEqual(updated.people.fs.inferred, ['willSt', 'roseOL'])
  assert.equal(updated.records.filter((r) => r.key === 'frank1910').length, 1)
  for (const root of ['jacob', 'shane']) {
    const paths = ancestry(updated.people, root)
    for (const id of ['patrickSt', 'margWilson'])
      assert.deepEqual(paths.get(id), [root, 'laura', 'frank', 'fs', 'willSt', id])
    assert.equal(paths.has('marySt'), false)
    assert.equal([...paths.values()].filter((path) => path.length === 5).length, 12)
  }
  old.people.fs.parents = ['custom']
  old.people.custom = { ...data.people.jacob, name: 'Family correction', parents: [] }
  const edited = withResearch(old, data)
  validate(edited, va)
  assert.deepEqual(edited.people.fs.parents, ['custom'])
  assert.equal(edited.people.fs.inferred, undefined)
})

test('seven rings count direct places and never attach parents to an unknown child', () => {
  for (const root of ['jacob', 'shane']) {
    const svg = fan(data.people, root, 7)
    assert.equal(svg.match(/<path /g).length, 126)
    assert.match(svg, /Generation 7 · 24 of 64 placed/)
    assert.doesNotMatch(svg, /data-id="(marySt|lizSt|builder|null|undefined)"/)
    const paths = ancestry(data.people, root)
    for (const [gen, count] of [[5, 12], [6, 18], [7, 24]]) {
      assert.equal([...paths.values()].filter((path) => path.length === gen).length, count)
    }
    for (const id of ['antonL', 'blasiusM', 'annaLill', 'fritzBang', 'emilieT', 'johannSch', 'maryOL', 'georgHubl', 'josephteS'])
      assert.ok(svg.includes('data-id="' + id + '"'))
  }
})
test('edition eight keeps handwritten corrections and imports new scans once', () => {
  const old = structuredClone(data)
  old.edition = 7
  for (const [id, fields] of Object.entries(data.edition8Fields)) {
    Object.assign(old.people[id], fields)
    if (fields.parents) delete old.people[id].inferred
  }
  old.people.minnie.story = 'Family notes'
  old.people.john.born = '1866'
  delete old.people.antonL
  old.records = old.records.filter((r) => r.key !== 'eva1870')
  const next = withResearch(old, data)
  validate(next, va)
  assert.equal(next.people.minnie.story, 'Family notes')
  assert.deepEqual(next.people.minnie.parents, ['fritzBang', 'elisBang'])
  assert.equal(next.people.john.born, '1866')
  assert.equal(next.people.willSt.died, '')
  assert.equal(next.records.filter((r) => r.key === 'eva1870').length, 1)
})

import { ringProgress } from './model.mjs'
test('generation seven gaps partition the unfilled places for both brothers', () => {
  for (const id of ['jacob', 'shane']) {
    const { counts, gaps } = ringProgress(data.people, id)
    assert.deepEqual(counts, [1, 2, 4, 8, 12, 18, 24])
    assert.equal(gaps.reduce((sum, [, n]) => sum + n, 0), 64 - counts[6])
    assert.deepEqual(gaps.slice(0, 2), [['rose', 8], ['will', 8]])
    assert.deepEqual(ancestry(data.people, id).get('bridgetOC'),
      [id, 'laura', 'frank', 'fs', 'willSt', 'patrickSt', 'bridgetOC'])
  }
})

test('edition nine adds parent links to an earlier preview while preserving family changes', () => {
  const old = structuredClone(data)
  old.edition = 8
  for (const [id, fields] of Object.entries(data.edition9Fields)) {
    Object.assign(old.people[id], fields)
    delete old.people[id].inferred
  }
  old.people.johnS.story = 'Personal notes'
  old.records = old.records.filter((r) => r.key !== 'sogel1839')
  delete old.people.maryOL
  old.records = old.records.filter((r) => !r.ids.includes('maryOL'))
  const updated = withResearch(old, data)
  validate(updated, va)
  assert.equal(updated.people.johnS.story, 'Personal notes')
  assert.deepEqual(updated.people.johnS.parents, ['johannSch', 'reginaH'])
  assert.deepEqual(updated.people.roseOL.inferred, ['johnOL', 'maryOL'])
  assert.deepEqual(ringProgress(updated.people, 'jacob').counts, [1, 2, 4, 8, 12, 18, 24])
  assert.equal(updated.records.filter((r) => r.key === 'sogel1839').length, 1)
})

test('the Michigan-born John supplies a provisional parent without overwriting a family edit', () => {
  const old = structuredClone(data)
  old.edition = 9
  delete old.people.johnOL
  old.people.roseOL.parents = ['maryOL']
  old.people.roseOL.inferred = ['maryOL']
  old.people.maryOL.alias = 'Family spelling'
  old.records = old.records.filter(r => !r.ids.includes('johnOL'))
  const updated = withResearch(old, data)
  validate(updated, va)
  assert.equal(updated.people.maryOL.alias, 'Family spelling')
  assert.deepEqual(updated.people.roseOL.inferred, ['johnOL', 'maryOL'])
  assert.deepEqual(ancestry(updated.people, 'shane').get('johnOL'),
    ['shane', 'laura', 'frank', 'fs', 'roseOL', 'johnOL'])
  assert.equal(updated.records.filter(r => r.key === 'johnOL1913').length, 1)
  old.people.roseOL.parents = ['maryOL', 'willSt']
  assert.deepEqual(withResearch(old, data).people.roseOL.parents, ['maryOL', 'willSt'])
})

test('the Québec scans connect both brothers to generation twelve beyond the fan', () => {
  for (const root of ['jacob', 'shane']) {
    const paths = ancestry(data.people, root)
    assert.deepEqual(paths.get('marFoy').slice(6), ['margDumas', 'nicDumas', 'etDumas', 'etDSr', 'charlesDu', 'marFoy'])
    assert.equal(paths.get('marRiv').length, 12)
    assert.deepEqual(paths.get('henrietteR').slice(-3), ['minnie', 'fritzBang', 'henrietteR'])
  }
  for (const r of data.records.filter(r => r.image?.startsWith('assets/qc-'))) {
    assert.equal(readFileSync(new URL(r.image, import.meta.url)).readUInt16BE(), 0xffd8)
  }
})

test('the register update preserves family evidence and changed parent pairs', () => {
  const old = structuredClone(data)
  old.edition = 10
  for (const [id, fields] of Object.entries(data.edition11Fields)) Object.assign(old.people[id], fields)
  old.people.etDSr.story = 'Our notes'
  old.people.mjPied.parents = ['julienP']
  old.people.mjPied.inferred = ['julienP']
  old.records = old.records.filter(r => !r.image?.startsWith('assets/qc-'))
  const updated = withResearch(old, data)
  validate(updated, va)
  assert.equal(updated.people.etDSr.story, 'Our notes')
  assert.deepEqual(updated.people.etDSr.parents, ['charlesDu', 'marieGui'])
  assert.deepEqual(updated.people.etDumas.inferred, [])
  assert.deepEqual(updated.people.mjPied.inferred, ['julienP'])
  assert.equal(updated.people.mjPied.died, '1840-12-29')
  assert.equal(updated.records.length, data.records.length)
})

test('the 1667 and 1671 marriages reach generation fourteen from either brother', () => {
  const old = structuredClone(data)
  old.edition = 11
  for (const [id, fields] of Object.entries(data.edition12Fields)) Object.assign(old.people[id], fields)
  const updated = withResearch(old, data)
  validate(updated, va)
  for (const root of ['jacob', 'shane']) {
    const paths = ancestry(updated.people, root)
    for (const [key, end] of [['tours1671', 'perMoret'], ['selle1667', 'marDorm']]) {
      const path = paths.get(end)
      assert.equal(path.length, 14)
      const record = updated.records.find(r => r.key === key)
      assert.ok(path.slice(-2).every(id => record.ids.includes(id)))
    }
  }
})

test('the Hubert and Surprenant additions preserve user edits and the Palmer lead stays separate', () => {
  const old = structuredClone(data)
  old.edition = 12
  for (const [id, fields] of Object.entries(data.edition13Fields)) {
    Object.assign(old.people[id], fields)
    delete old.people[id].inferred
  }
  old.people.sophiaL.story = 'Family notes'
  const updated = withResearch(old, data)
  validate(updated, va)
  assert.deepEqual(updated.people.rosalieHubert.inferred, ['fxHubert', 'anastPer'])
  assert.deepEqual(updated.people.josephteS.inferred, ['josSur', 'jDetour'])
  assert.deepEqual(updated.people.sophiaL.parents, [])
  assert.equal(updated.people.sophiaL.story, 'Family notes')
  const books = read('assets/ledgers/pages.json')
  for (const [key, words] of [['palmer1878', 'Edward Valcare'], ['hubertLedger', 'John Hubert']]) {
    const r = updated.records.find(entry => entry.key === key)
    assert.ok(books[r.ledgerVolume - 1][r.ledgerPage - 1].includes(words))
  }
})

import { familyLines } from './model.mjs'
test('every connected person takes one grandparent line and the brothers stay neutral', () => {
  const { lines, heads } = familyLines(data.people, 'jacob')
  assert.deepEqual(heads, ['bob', 'odie', 'frank', 'betty'])
  assert.deepEqual(['bob', 'odie', 'frank', 'betty'].map((id) => lines.get(id)), [0, 1, 2, 3])
  assert.deepEqual(['david', 'laura', 'carol', 'jacGuy'].map((id) => lines.get(id)), [0, 2, 2, 0])
  assert.deepEqual([lines.get('jacob'), lines.get('shane')], [-1, -1])
  assert.deepEqual([...familyLines(data.people, 'shane').lines], [...lines])
  for (const id of Object.keys(data.people)) familyLines(data.people, id)
  const extra = { ...data.people, extra: { name: 'New', parents: [] } }
  assert.equal(familyLines(extra, 'jacob').lines.has('extra'), false)
})
test('every bundled image has a small copy for lists', () => {
  for (const r of data.records)
    if (r.image?.startsWith('assets/'))
      assert.ok(readFileSync(new URL(r.image.replace(/^assets\/(.*)\.\w+$/, 'assets/thumbs/$1.webp'), import.meta.url)).length)
})
