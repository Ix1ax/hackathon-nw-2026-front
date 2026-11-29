async function start() {
  const revision = self.location.search;
  importScripts(`wasm_exec.js${revision}`);
  const go = new Go();
  let output = '';
  const write = globalThis.fs.writeSync;
  globalThis.fs.writeSync = (fd, bytes) => {
    output = (output + new TextDecoder().decode(bytes)).slice(-4096);
    return write(fd, bytes);
  };
  const response = await fetch(`lab.wasm.gz${revision}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const bytes = await response.arrayBuffer();
  const wasm = new Uint8Array(bytes)[0] === 0x1f
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : bytes;
  const { instance } = await WebAssembly.instantiate(wasm, go.importObject);
  await go.run(instance);
  throw new Error(output.trim().split('\n')[0] || 'Движок завершил работу');
}

start().catch((error) => postMessage({ fatal: String(error) }));
