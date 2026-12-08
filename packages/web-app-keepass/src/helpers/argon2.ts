import argon2RuntimeUrl from '@phi-ag/argon2/argon2.wasm?url'
import argon2WorkerUrl from './argon2.worker?worker&url'

export interface Argon2Args {
  password: ArrayBuffer
  salt: ArrayBuffer
  memory: number
  iterations: number
  length: number
  parallelism: number
  type: number
  version: number
}

export type Argon2WorkerRequest = { runtimeUrl: string; args: Argon2Args }
export type Argon2WorkerMessage = { hash?: Uint8Array; error?: string }

// The app can be served from another origin than the page (e.g. by a dev server), and a worker
// can't be created from there. A worker of the page's origin that imports the script can.
function createWorker() {
  const url = new URL(argon2WorkerUrl, import.meta.url)
  const script = new Blob([`import ${JSON.stringify(url)}`], { type: 'text/javascript' })
  const scriptUrl = URL.createObjectURL(script)
  return { worker: new Worker(scriptUrl, { type: 'module' }), scriptUrl }
}

// one worker per hash: its memory grows to what the database asks for and is freed with it
export function hashInWorker(args: Argon2Args) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const { worker, scriptUrl } = createWorker()

    function cleanUp() {
      URL.revokeObjectURL(scriptUrl)
      worker.terminate()
    }

    function fail(message: string) {
      cleanUp()
      reject(new Error(message))
    }

    worker.onerror = (event) => fail(event.message || 'The Argon2 worker failed')
    worker.onmessage = ({ data }: MessageEvent<Argon2WorkerMessage>) => {
      if (!data.hash) {
        fail(data.error || 'The Argon2 hash could not be computed')
        return
      }
      cleanUp()
      resolve(data.hash.buffer as ArrayBuffer)
    }
    worker.postMessage({
      runtimeUrl: new URL(argon2RuntimeUrl, import.meta.url).href,
      args
    } satisfies Argon2WorkerRequest)
  })
}
