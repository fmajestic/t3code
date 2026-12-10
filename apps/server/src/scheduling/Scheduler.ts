import * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";
import * as Semaphore from "effect/Semaphore";

import { forkParked, withoutParentSpan } from "../serverActivation.ts";

export class Scheduler extends Context.Service<
  Scheduler,
  {
    readonly register: <E, R>(
      name: string,
      runDueWork: Effect.Effect<void, E, R>,
    ) => Effect.Effect<void, never, R | Scope.Scope>;
  }
>()("t3/scheduling/Scheduler") {}

const TICK_MS = 5_000;
// Ticks stop while the host sleeps, so a gap this long between two of them means it just woke.
const SLEEP_GAP_MS = 15_000;
// A sleeping laptop wakes for seconds at a time (macOS dark wake); a run started then stalls for hours.
const AWAKE_SETTLE_MS = 30_000;

export interface TickTimes {
  readonly lastTickMs: number;
  readonly wokeAtMs: number;
}

/** A backward clock step counts as a wake too, so it cannot hold due work for the size of the step. */
export const afterTick = (previous: TickTimes, nowMs: number): TickTimes => ({
  lastTickMs: nowMs,
  wokeAtMs: Math.abs(nowMs - previous.lastTickMs) > SLEEP_GAP_MS ? nowMs : previous.wokeAtMs,
});

export const hasStayedAwake = (times: TickTimes): boolean =>
  times.lastTickMs - times.wokeAtMs >= AWAKE_SETTLE_MS;

const make = Effect.gen(function* () {
  const sources = yield* Ref.make(new Map<symbol, Effect.Effect<void>>());
  const register: Scheduler["Service"]["register"] = Effect.fnUntraced(function* <E, R>(
    name: string,
    runDueWork: Effect.Effect<void, E, R>,
  ) {
    const scope = yield* Effect.scope;
    const context = yield* Effect.context<R>();
    const permit = yield* Semaphore.make(1);
    const run = runDueWork.pipe(
      withoutParentSpan,
      Effect.provideContext(context),
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.void
          : Effect.logWarning("Scheduler source failed", { source: name, cause }),
      ),
      permit.withPermitsIfAvailable(1),
      Effect.forkIn(scope),
      Effect.asVoid,
    );
    const id = Symbol(name);
    yield* Effect.acquireRelease(
      Ref.update(sources, (current) => new Map(current).set(id, run)),
      () =>
        Ref.update(sources, (current) => {
          const next = new Map(current);
          next.delete(id);
          return next;
        }),
    );
    // Due work waits for startup recovery, which would cancel runs it started.
    yield* forkParked(run);
  });
  const tick = Ref.get(sources).pipe(
    Effect.flatMap((current) => Effect.forEach(current.values(), (run) => run, { discard: true })),
  );
  yield* forkParked(
    Effect.gen(function* () {
      let times: TickTimes = { lastTickMs: yield* Clock.currentTimeMillis, wokeAtMs: -Infinity };
      while (true) {
        yield* Effect.sleep(TICK_MS);
        const wokeAtMs = times.wokeAtMs;
        times = afterTick(times, yield* Clock.currentTimeMillis);
        if (times.wokeAtMs !== wokeAtMs) {
          yield* Effect.logInfo("Scheduler holds due work until the host stays awake");
        }
        if (hasStayedAwake(times)) yield* tick;
      }
    }),
  );
  return Scheduler.of({ register });
});

export const layer = Layer.effect(Scheduler, make);
