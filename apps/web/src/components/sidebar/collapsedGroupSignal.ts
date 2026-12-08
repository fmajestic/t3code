import { resolveProjectFolderDot } from "@t3tools/client-runtime/state/thread-list";
import {
  hasUnseenCompletion,
  resolveThreadListStatus,
  type ThreadListRowStatusInput,
} from "@t3tools/client-runtime/state/thread-status";

import { splitSidebarApprovals } from "../Sidebar.logic";

/** Whether a thread's row shows Woke: it woke after the last visit and wasn't settled by hand. */
function isThreadWoke(input: {
  wokeAt: string | null;
  lastVisitedAt?: string | null | undefined;
  settledOverride: "settled" | "active" | null;
}): boolean {
  if (input.wokeAt === null || input.settledOverride === "settled") return false;
  const wokeAt = Date.parse(input.wokeAt);
  if (Number.isNaN(wokeAt)) return false;
  const lastVisitedAt = input.lastVisitedAt ? Date.parse(input.lastVisitedAt) : Number.NaN;
  return Number.isNaN(lastVisitedAt) || lastVisitedAt < wokeAt;
}

export type CollapsedGroupEventKind = "done" | "woke";

export interface CollapsedGroupSignal {
  /** The folder dot without its unread or approval states, which the counts carry instead. */
  readonly dot: "attention" | "failed" | "working" | null;
  readonly approval: number;
  readonly done: number;
  readonly woke: number;
  readonly latest: { readonly kind: CollapsedGroupEventKind; readonly at: number } | null;
}

/** What a collapsed thread group says about its hidden threads, counting each as its row shows it. */
export function resolveCollapsedGroupSignal(
  threads: ReadonlyArray<
    ThreadListRowStatusInput & {
      wokeAt: string | null;
      settledOverride: "settled" | "active" | null;
    }
  >,
): CollapsedGroupSignal {
  let done = 0;
  let woke = 0;
  let latest: CollapsedGroupSignal["latest"] = null;
  const { approval, rest } = splitSidebarApprovals(threads);
  const quiet: Array<(typeof threads)[number]> = [];
  for (const thread of rest) {
    if (resolveThreadListStatus(thread) !== "ready") {
      quiet.push(thread);
      continue;
    }
    let event: NonNullable<CollapsedGroupSignal["latest"]> | null = null;
    if (isThreadWoke(thread)) {
      woke += 1;
      event = { kind: "woke", at: Date.parse(thread.wokeAt!) };
    } else if (hasUnseenCompletion(thread)) {
      done += 1;
      event = { kind: "done", at: Date.parse(thread.latestRun!.completedAt!) };
    }
    if (event !== null && (latest === null || event.at > latest.at)) latest = event;
  }
  const dot = resolveProjectFolderDot(quiet);
  return { dot: dot === "unread" ? null : dot, approval, done, woke, latest };
}

/**
 * The colour of the one-shot sheen when a collapsed group's newest done or woke event moves
 * forward; collapsing, mounting, and visits stay quiet.
 */
export function resolveCollapsedGroupSheen(
  previous: { readonly collapsed: boolean; readonly latestAt: number | null },
  current: { readonly collapsed: boolean; readonly latest: CollapsedGroupSignal["latest"] },
): CollapsedGroupEventKind | null {
  if (!previous.collapsed || !current.collapsed || current.latest === null) return null;
  if (previous.latestAt !== null && current.latest.at <= previous.latestAt) return null;
  return current.latest.kind;
}
