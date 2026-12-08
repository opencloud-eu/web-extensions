import type { Argon2Args, Argon2WorkerMessage, Argon2WorkerRequest } from './argon2'

interface Argon2Exports {
  memory: WebAssembly.Memory
  _initialize(): void
  malloc(length: number): number
  argon2_hash(...args: number[]): number
}

declare const self: {
  onmessage: (event: MessageEvent<Argon2WorkerRequest>) => void
  postMessage(message: Argon2WorkerMessage): void
}

// The package's own wrapper only takes passwords that are text, a database key is binary. So this
// calls the hash function of the reference implementation that the module exports.
async function loadRuntime(url: string) {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error('The Argon2 runtime could not be loaded')
  }
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
  const runtime = instance.exports as unknown as Argon2Exports
  runtime._initialize()
  return runtime
}

function allocate(runtime: Argon2Exports, length: number) {
  const pointer = runtime.malloc(length)
  if (!pointer) {
    throw new Error('Out of memory')
  }
  return pointer
}

function copy(runtime: Argon2Exports, data: ArrayBuffer) {
  const pointer = allocate(runtime, data.byteLength)
  new Uint8Array(runtime.memory.buffer).set(new Uint8Array(data), pointer)
  return pointer
}

// nothing gets freed, the worker only lives for one hash
function hash(runtime: Argon2Exports, args: Argon2Args) {
  const { memory, iterations, length, parallelism, type, version } = args
  const password = copy(runtime, args.password)
  const salt = copy(runtime, args.salt)
  const hashPointer = allocate(runtime, length)

  const result = runtime.argon2_hash(
    iterations,
    memory,
    parallelism,
    password,
    args.password.byteLength,
    salt,
    args.salt.byteLength,
    hashPointer,
    length,
    0,
    0,
    type,
    version
  )
  if (result) {
    throw new Error('Argon2 error ' + result)
  }
  return new Uint8Array(runtime.memory.buffer, hashPointer, length).slice()
}

self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ hash: hash(await loadRuntime(data.runtimeUrl), data.args) })
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
