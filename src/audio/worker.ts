// Works every sound out on a second thread, so that the game never stalls while they are built.
import { ORDER, RECIPES, render } from './sounds';

for (const name of ORDER) {
  for (let take = 0; take < RECIPES[name][1]; take++) {
    const data = render(name, take);
    (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage({ name, take, data }, [data.buffer]);
  }
}
