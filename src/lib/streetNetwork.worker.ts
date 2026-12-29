import { countThroughRoutes, type ThroughJob } from "./streetNetwork";

export type ThroughWorkerMessage =
  | { type: "progress"; fraction: number }
  | { type: "done"; routes: Float64Array; pairs: number; ms: number };

type WorkerScope = {
  onmessage: ((event: MessageEvent<ThroughJob>) => void) | null;
  postMessage: (message: ThroughWorkerMessage, transfer?: Transferable[]) => void;
};

const scope = self as unknown as WorkerScope;

scope.onmessage = (event: MessageEvent<ThroughJob>) => {
  const started = performance.now();
  const { routes, pairs } = countThroughRoutes(event.data, (fraction) =>
    scope.postMessage({ type: "progress", fraction } satisfies ThroughWorkerMessage),
  );
  scope.postMessage({ type: "done", routes, pairs, ms: performance.now() - started } satisfies ThroughWorkerMessage, [
    routes.buffer,
  ]);
};
