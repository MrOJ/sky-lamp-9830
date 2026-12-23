import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync(path, 'utf8')
const levels = JSON.stringify(JSON.parse(read('../inputs/levels.json'))).replaceAll('<', '\\u003c')
const script = 'const levels = ' + levels + ';\n' + read('dist/game.js')
writeFileSync(
  'dist/index.html',
  read('shell.html').replace('/* game */', () => script),
)
