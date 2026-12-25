import assert from 'node:assert/strict'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'

const read = path => readFileSync(path, 'utf8')
const ids = line => [...line.matchAll(/\[(WN-\d+)/g)].map(match => match[1])

test('local Markdown links and heading targets exist', () => {
  for (const path of globSync(['*.md', 'analysis/*.md', 'tasks/*.md'])) {
    for (const [, href] of read(path).matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https?:/.test(href)) continue
      const [file, anchor] = decodeURIComponent(href).split('#')
      const target = file ? resolve(dirname(path), file) : path
      assert.ok(existsSync(target), path + ' → ' + href)
      if (!anchor) continue
      const headings = [...read(target).matchAll(/^#+ (.+)$/gm)]
        .map(([, title]) => title.toLowerCase().replace(/[^\w -]/g, '').replaceAll(' ', '-'))
      assert.ok(headings.includes(anchor), path + ' → ' + href)
    }
  }
})

test('task order, prerequisites and reverse links agree', () => {
  const rows = read('tasks/README.md').split('\n').filter(line => /^\| \d+ \|/.test(line))
  const order = rows.map(row => ids(row)[0])
  assert.deepEqual([...order].sort(), globSync('tasks/WN-*.md').map(path => path.slice(6, -3)).sort())
  assert.deepEqual(ids(read('TASKS.md')).sort(), [...order].sort())
  for (const [index, id] of order.entries()) {
    const task = read('tasks/' + id + '.md')
    const step = String(index + 1).padStart(2, '0')
    assert.ok(rows[index].startsWith('| ' + step + ' |'), id)
    assert.ok(task.includes('Step ' + step + ' of ' + order.length), id)
    assert.deepEqual(ids(task.split('\n')[2]), [order[index - 1], order[index + 1]].filter(Boolean), id)
    const required = ids(task.match(/^- \*\*Requires.*/m)[0])
    assert.deepEqual(required, ids(rows[index]).slice(1), id)
    assert.ok(required.every(dep => order.indexOf(dep) < index && order.includes(dep)), id)
    const dependents = order.filter((_, i) => ids(rows[i]).slice(1).includes(id))
    assert.deepEqual(ids(task.match(/^- \*\*Used by.*/m)[0]).sort(), dependents.sort(), id)
  }
})
