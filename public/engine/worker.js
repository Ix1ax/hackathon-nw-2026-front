importScripts('wasm_exec.js');

async function start() {
  const go = new Go();
  const response = await fetch('lab.wasm');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject);
  await go.run(instance);
  throw new Error('Движок завершил работу');
}

start().catch((error) => postMessage({ fatal: String(error) }));
