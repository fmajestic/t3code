import { ProviderInstanceId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { resolveCollapsedGroupSheen, resolveCollapsedGroupSignal } from "./collapsedGroupSignal";

const latestRun = {
  runId: "turn-1" as never,
  status: "completed" as const,
  assistantMessageId: null,
  requestedAt: "2026-03-09T10:00:00.000Z",
  startedAt: "2026-03-09T10:00:00.000Z",
  completedAt: "2026-03-09T10:05:00.000Z",
};

describe("resolveCollapsedGroupSignal", () => {
  const read = {
    hasActionableProposedPlan: false,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    interactionMode: "default" as const,
    latestRun,
    lastVisitedAt: "2026-03-09T10:06:00.000Z",
    runtime: null,
    wokeAt: null,
    settledOverride: null,
  };
  const done = { ...read, lastVisitedAt: "2026-03-09T10:04:00.000Z" };
  const woke = { ...read, wokeAt: "2026-03-09T10:07:00.000Z" };

  it("counts done and woke threads as their rows show them, and leaves the rest uncounted", () => {
    const failed = {
      ...done,
      runtime: {
        status: "failed" as const,
        activeRunId: null,
        providerInstanceId: ProviderInstanceId.make("codex"),
        providerName: "Codex",
        lastError: null,
        updatedAt: "2026-03-09T10:00:00.000Z",
      },
    };

    expect(resolveCollapsedGroupSignal([read])).toEqual({
      uncounted: [],
      approval: 0,
      done: 0,
      woke: 0,
      latest: null,
    });
    // A thread that woke with an unread completion reads Woke, like its row.
    expect(resolveCollapsedGroupSignal([done, woke, { ...done, wokeAt: woke.wokeAt }])).toEqual({
      uncounted: [],
      approval: 0,
      done: 1,
      woke: 2,
      latest: { kind: "woke", at: Date.parse("2026-03-09T10:07:00.000Z") },
    });
    expect(resolveCollapsedGroupSignal([{ ...woke, settledOverride: "settled" }]).woke).toBe(0);
    expect(resolveCollapsedGroupSignal([failed, done])).toMatchObject({
      uncounted: [failed],
      done: 1,
    });
  });

  it("counts approvals apart from the other attention states, which stay uncounted", () => {
    const approval = { ...read, hasPendingApprovals: true };
    const input = { ...read, hasPendingUserInput: true };

    expect(resolveCollapsedGroupSignal([approval, approval, done])).toMatchObject({
      uncounted: [],
      approval: 2,
      done: 1,
    });
    expect(resolveCollapsedGroupSignal([approval, input])).toMatchObject({
      uncounted: [input],
      approval: 1,
    });
  });
});

describe("resolveCollapsedGroupSheen", () => {
  const woke = { kind: "woke" as const, at: 2 };

  it("fires only when a group that stays collapsed gets a newer event", () => {
    expect(
      resolveCollapsedGroupSheen(
        { collapsed: true, latestAt: 1 },
        { collapsed: true, latest: woke },
      ),
    ).toBe("woke");
    expect(
      resolveCollapsedGroupSheen(
        { collapsed: true, latestAt: null },
        { collapsed: true, latest: woke },
      ),
    ).toBe("woke");
    expect(
      resolveCollapsedGroupSheen(
        { collapsed: false, latestAt: null },
        { collapsed: true, latest: woke },
      ),
    ).toBeNull();
    // Visiting the newest thread uncovers an older event.
    expect(
      resolveCollapsedGroupSheen(
        { collapsed: true, latestAt: 3 },
        { collapsed: true, latest: woke },
      ),
    ).toBeNull();
  });
});
