import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createServer } from 'vite'

const inventory = readFileSync('reference/inventory.tsv', 'utf8').trimEnd()
  .split(/\r?\n/).slice(1).map(line => line.split('\t'))

test('each saved response matches its inventory entry', () => {
  for (const [, path, size, digest] of inventory) {
    const bytes = readFileSync('reference/' + path)
    assert.equal(bytes.length, Number(size), path)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, path)
  }
})

test('local lexicon', async t => {
  const server = await createServer({
    configFile: false, cacheDir: 'node_modules/.vite-test',
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => server.close())
  const { getSynset, searchLemma, validateSense, MissingSenseError, relationships } =
    await server.ssrLoadModule('/src/lexicon.ts')

  await t.test('ordered searches and direct lookups agree with every fixture', () => {
    const senses = new Map()
    for (const [url, path] of inventory) {
      const params = new URL(url).searchParams
      if (path.startsWith('search/')) {
        const expected = JSON.parse(readFileSync('reference/' + path, 'utf8'))
        assert.deepEqual(searchLemma(params.get('lemma')), expected, path)
        for (const sense of expected) if (!senses.has(sense.name)) senses.set(sense.name, sense)
      } else if (path.startsWith('synsets/')) {
        senses.set(params.get('synset_key'), JSON.parse(readFileSync('reference/' + path, 'utf8')))
      }
    }
    assert.equal(senses.size, 225)
    assert.equal(Object.keys(relationships).length, 19)
    for (const [id, sense] of senses) {
      assert.deepEqual(getSynset(id), sense, id)
      assert.deepEqual(searchLemma(id), [sense], id)
    }
  })

  await t.test('case and whitespace preserve captured searches, including empty arrays', () => {
    assert.deepEqual(searchLemma('  Ice  Cream '), [])
    assert.equal(searchLemma('Ice_Cream')[0].name, 'ice_cream.n.01')
    assert.deepEqual(searchLemma('PARIS'), searchLemma('Paris'))
    assert.equal(searchLemma('domestic dog')[0].name, 'dog.n.01')
    assert.deepEqual(searchLemma('  '), [])
  })

  await t.test('missing and malformed records are distinct', () => {
    assert.throws(() => getSynset('puppy.n.01'), MissingSenseError)
    const dog = getSynset('dog.n.01')
    for (const key of Object.keys(dog)) {
      assert.throws(() => validateSense({ ...dog, [key]: null }, 'fixture'), TypeError)
    }
    assert.throws(() => validateSense({ ...dog, ancestors: [42] }, 'fixture'), TypeError)
  })
})

test('catalog and content tables match the captured data', () => {
  const content = readFileSync('CONTENT.md', 'utf8')
  const rows = content.split(/\r?\n/).filter(line => line.startsWith('| ['))
  const groups = [...content.matchAll(/\| `(\w+)` \| \[.+?\]\((.+?)\) \| (.+?) \|/g)]
  assert.equal(groups.length, 19)
  const fixture = path => JSON.parse(readFileSync(decodeURIComponent(path), 'utf8'))
  for (const [, field, path, target] of groups) {
    assert.equal(fixture(path)[field][0], target, field)
  }
  assert.equal(rows.length, 55)
  for (const row of rows) {
    const [, link, ...values] = row.split('|').map(cell => cell.trim())
    const data = fixture(link.match(/\]\((.+)\)/)[1])
    const expected = Array.isArray(data)
      ? [data.length, data[0]?.name ?? '—']
      : [data.pos, data.hypernyms.length, data.hyponyms.length, data.examples.length,
          groups.filter(([, field]) => data[field].length).length]
    assert.deepEqual(values.slice(0, -1), expected.map(String), link)
  }
  const [header, ...catalog] = readFileSync('senses.tsv', 'utf8').split(/\r?\n/).filter(Boolean)
  const records = new Map()
  for (const [, path] of inventory) {
    if (!/^(search|synsets)\//.test(path)) continue
    for (const sense of [fixture('reference/' + path)].flat()) {
      if (path.startsWith('synsets/') || !records.has(sense.name)) records.set(sense.name, sense)
    }
  }
  const fields = header.split('\t')
  const expected = [...records.values()].map(sense =>
    fields.map(key => Array.isArray(sense[key]) ? sense[key].join(' | ') : sense[key]).join('\t'))
  assert.deepEqual(catalog.sort(), expected.sort())
})
