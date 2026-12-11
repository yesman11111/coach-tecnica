// Timer di recupero tra le serie. Orologio e intervallo sono iniettabili per i test.

const TICK_MS = 250;
const WARNING_SEC = 10;

/**
 * @param {{ onTick: (leftSec: number) => void, onWarning?: () => void, onDone: () => void,
 *           now?: () => number, every?: Function, cancel?: Function }} opts
 */
export function createRestTimer({
  onTick, onWarning = () => {}, onDone,
  now = () => Date.now(), every = (fn, ms) => setInterval(fn, ms), cancel = (id) => clearInterval(id),
}) {
  let endAt = 0;
  let handle = null;
  let warned = false;

  function tick() {
    const left = (endAt - now()) / 1000;
    if (left <= 0) {
      stop();
      onTick(0);
      onDone();
      return;
    }
    if (!warned && left <= WARNING_SEC) {
      warned = true;
      onWarning();
    }
    onTick(left);
  }

  function start(seconds) {
    stop();
    endAt = now() + seconds * 1000;
    warned = seconds <= WARNING_SEC;
    handle = every(tick, TICK_MS);
    onTick(seconds);
  }

  function stop() {
    if (handle !== null) cancel(handle);
    handle = null;
  }

  function add(seconds) {
    if (handle === null) return;
    endAt += seconds * 1000;
    if ((endAt - now()) / 1000 > WARNING_SEC) warned = false;
    tick();
  }

  return {
    start,
    stop,
    add,
    get running() {
      return handle !== null;
    },
  };
}
