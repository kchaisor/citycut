import { computeRain, type RainInput, type RainResult } from "./cloudburst";

type WorkerScope = {
  onmessage: ((event: MessageEvent<RainInput>) => void) | null;
  postMessage: (message: RainResult, transfer?: Transferable[]) => void;
};

const scope = self as unknown as WorkerScope;

scope.onmessage = (event: MessageEvent<RainInput>) => {
  const result = computeRain(event.data);
  scope.postMessage(result, [result.depth.buffer]);
};
