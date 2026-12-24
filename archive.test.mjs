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
    for (let depth = 2; depth <= 6; depth++)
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
test('both brothers reach 16 generations on the paternal side and five on the maternal side', () => {
  const depth = (id) => 1 + Math.max(0, ...data.people[id].parents.map(depth))
  for (const id of ['jacob', 'shane'])
    assert.deepEqual(data.people[id].parents.map(depth), [15, 4])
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
  for (const id of ['george', 'fs', 'rose', 'will'])
    assert.deepEqual(updated.people[id].parents, [])
  validate(updated, va)
})

import { findPages } from './ledgers.mjs'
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
