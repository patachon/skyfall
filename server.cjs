const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const types = {
  html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript',
  png: 'image/png', webmanifest: 'application/manifest+json'
}
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0]
  const file = url === '/' ? 'index.html' : url.slice(1)
  const match = /^[-\w]+\.(html|css|js|png|webmanifest)$/.exec(file)
  if (!match) return res.writeHead(404).end()
  fs.readFile(path.join(__dirname, file), (error, data) => {
    if (error) return res.writeHead(404).end()
    res.writeHead(200, {'Content-Type': types[match[1]]}).end(data)
  })
})
if (require.main === module) server.listen(8080, '127.0.0.1')
module.exports = server
