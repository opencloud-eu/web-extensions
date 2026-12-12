// Development aid: a cast device cannot reach a local OpenCloud by its name, nor does it accept
// its self-signed certificate. This proxy listens on plain HTTP in the local network and passes
// signed GET requests on to the local OpenCloud. Start the dev server of this app with
// VITE_CAST_MEDIA_ORIGIN=http://<ip of this machine>:<port> to send cast devices here.
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'

const upstream = new URL(process.env.OPENCLOUD_URL ?? 'https://host.docker.internal:9200')
const port = Number(process.env.PORT ?? 9280)
const receiverPage = new URL('../receiver/index.html', import.meta.url)

http
  .createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/receiver.html') {
      response.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' })
      response.end(fs.readFileSync(receiverPage))
      console.log(
        new Date().toISOString().slice(11, 23),
        'receiver page',
        request.socket.remoteAddress
      )
      return
    }
    const signed = /[?&](OC-Signature|oc-jwt-sig)=/.test(request.url ?? '')
    if (!['GET', 'HEAD'].includes(request.method) || !signed) {
      response.writeHead(403).end('signed GET requests only')
      return
    }
    const forwarded = https.request(
      {
        host: '127.0.0.1',
        port: upstream.port || 443,
        method: request.method,
        path: request.url,
        // the signature covers the host the browser signed the URL for
        headers: { ...request.headers, host: upstream.host },
        rejectUnauthorized: false
      },
      (answer) => {
        const started = Date.now()
        let bytes = 0
        answer.on('data', (chunk) => (bytes += chunk.length))
        response.on('close', () =>
          console.log(
            new Date().toISOString().slice(11, 23),
            answer.statusCode,
            `${(bytes / 1e6).toFixed(2)} MB`,
            `${Date.now() - started} ms`,
            response.writableFinished ? '' : 'aborted'
          )
        )
        response.writeHead(answer.statusCode ?? 502, answer.headers)
        answer.pipe(response)
      }
    )
    forwarded.on('error', (error) => {
      console.error('OpenCloud did not answer:', error.message)
      response.writeHead(502).end()
    })
    forwarded.end()
  })
  .listen(port, '0.0.0.0', () => console.log(`media proxy for ${upstream.origin} on port ${port}`))
