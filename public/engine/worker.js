async function start() {
  importScripts('wasm_exec.js');
  const go = new Go();
  const response = await fetch('lab.wasm.gz');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const source = new Response(response.body.pipeThrough(new DecompressionStream('gzip')), {
    headers: { 'Content-Type': 'application/wasm' },
  });
  const { instance } = await WebAssembly.instantiateStreaming(source, go.importObject);
  await go.run(instance);
  throw new Error('Движок завершил работу');
}

start().catch((error) => postMessage({ fatal: String(error) }));
