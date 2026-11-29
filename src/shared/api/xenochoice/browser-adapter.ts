import { AxiosError, type AxiosAdapter, type AxiosResponse } from 'axios';

type Reply =
  | { id: number; status: number; body: string }
  | { id: number; error: string };

let nextId = 0;
let engine: Promise<Worker> | undefined;
const pending = new Map<number, (reply: Reply) => void>();

export function engineAsset(name: string) {
  const revision = import.meta.env.VITE_ENGINE_REVISION;
  return `${import.meta.env.BASE_URL}engine/${name}${revision ? `?v=${revision}` : ''}`;
}

function startEngine() {
  return new Promise<Worker>((resolve, reject) => {
    const worker = new Worker(engineAsset('worker.js'));
    const fail = (reason: string) => {
      clearTimeout(startup);
      worker.terminate();
      engine = undefined;
      const error = `Не удалось запустить движок лаборатории: ${reason}`;
      reject(new Error(error));
      for (const [id, finish] of pending) finish({ id, error });
    };
    const startup = setTimeout(() => fail('превышено время загрузки'), 90_000);
    worker.onerror = (event) => fail(event.message);
    worker.onmessage = ({
      data,
    }: MessageEvent<Reply | { ready: true } | { fatal: string }>) => {
      if ('fatal' in data) {
        fail(data.fatal);
      } else if ('ready' in data) {
        clearTimeout(startup);
        resolve(worker);
      } else {
        pending.get(data.id)?.(data);
      }
    };
  });
}

export const browserAdapter: AxiosAdapter = async (config) => {
  const worker = await (engine ??= startEngine());
  const id = ++nextId;
  return new Promise<AxiosResponse>((resolve, reject) => {
    const cleanup = () => {
      pending.delete(id);
      clearTimeout(timeout);
      config.signal?.removeEventListener?.('abort', abort);
    };
    const abort = () => {
      cleanup();
      reject(new AxiosError('Запрос отменён', AxiosError.ERR_CANCELED, config));
    };
    const timeout = setTimeout(() => {
      cleanup();
      reject(
        new AxiosError(
          'Движок не ответил вовремя',
          AxiosError.ETIMEDOUT,
          config,
        ),
      );
    }, config.timeout || 10_000);

    if (config.signal?.aborted) return abort();
    config.signal?.addEventListener?.('abort', abort);
    pending.set(id, (reply) => {
      cleanup();
      if ('error' in reply) return reject(new Error(reply.error));
      const response: AxiosResponse = {
        config,
        data: reply.body,
        headers: {},
        status: reply.status,
        statusText: '',
      };
      if (!config.validateStatus || config.validateStatus(reply.status))
        return resolve(response);
      reject(
        new AxiosError(
          `HTTP ${reply.status}`,
          AxiosError.ERR_BAD_RESPONSE,
          config,
          undefined,
          response,
        ),
      );
    });
    const url = new URL(config.baseURL + config.url!, window.location.origin);
    for (const [key, value] of Object.entries(config.params ?? {})) {
      if (value != null) url.searchParams.set(key, String(value));
    }
    try {
      worker.postMessage({
        id,
        url: url.pathname + url.search,
        method: (config.method ?? 'get').toUpperCase(),
        body: config.data ?? '',
      });
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
};
