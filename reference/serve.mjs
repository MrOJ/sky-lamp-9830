import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const page = readFileSync('dist/index.html')
createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(page)
}).listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173'))
