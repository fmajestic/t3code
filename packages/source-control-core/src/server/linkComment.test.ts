import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as TestClock from "effect/testing/TestClock";

import { withLinkComment } from "./linkComment.ts";

const subject = Effect.succeed({ title: "Tile cache", body: "Rework" });
const link = (url: string) => ({ forge: "gitlab" as const, url: new URL(url) });

it.effect("reads only the comment the forge's own fragment names", () =>
  Effect.gen(function* () {
    const read: string[] = [];
    const readComment = (id: string) => Effect.sync(() => (read.push(id), `comment ${id}`));
    assert.deepStrictEqual(
      yield* withLinkComment(link("https://git.test/a/b/-/issues/1#note_7"), subject, readComment),
      { title: "Tile cache", body: "Rework", comment: "comment 7" },
    );
    for (const url of [
      "https://git.test/a/b/-/issues/1",
      "https://git.test/a/b/-/issues/1#issuecomment-7",
      "https://git.test/a/b/-/issues/1#note_7x",
    ]) {
      assert.deepStrictEqual(yield* withLinkComment(link(url), subject, readComment), {
        title: "Tile cache",
        body: "Rework",
      });
    }
    assert.deepStrictEqual(read, ["7"]);
  }),
);

it.effect("keeps the subject when its comment fails, stalls, or is not a person's", () =>
  Effect.gen(function* () {
    const url = link("https://git.test/a/b/-/issues/1#note_7");
    for (const comment of [Effect.fail("unreadable"), Effect.succeed(null)]) {
      assert.deepStrictEqual(yield* withLinkComment(url, subject, () => comment), {
        title: "Tile cache",
        body: "Rework",
      });
    }
    const stalled = yield* withLinkComment(url, subject, () => Effect.never).pipe(Effect.forkChild);
    yield* TestClock.adjust("2500 millis");
    assert.deepStrictEqual(yield* Fiber.join(stalled), { title: "Tile cache", body: "Rework" });
  }),
);

it.effect("fails with the subject however its comment reads", () =>
  Effect.gen(function* () {
    const error = yield* withLinkComment(
      link("https://git.test/a/b/-/issues/1#note_7"),
      Effect.fail("missing"),
      () => Effect.succeed("comment"),
    ).pipe(Effect.flip);
    assert.strictEqual(error, "missing");
  }),
);
