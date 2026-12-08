import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { threadWokeAt } from "@t3tools/client-runtime/state/thread-settled";
import { T } from "gt-react";
import { AlarmClockIcon, CircleCheckIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "~/lib/utils";
import { useUiStateStore } from "../../uiStateStore";
import { resolveThreadLastVisitedAt } from "../Sidebar.logic";
import {
  resolveCollapsedGroupSheen,
  resolveCollapsedGroupSignal,
  type CollapsedGroupEventKind,
  type CollapsedGroupSignal,
} from "./collapsedGroupSignal";
import { SidebarApprovalChip } from "./SidebarApprovalChip";

const DOT_CLASS_NAME = {
  attention: "bg-warning",
  failed: "bg-error",
  working: "bg-info",
} as const;

const SHEEN_CLASS_NAME = {
  done: "[--sheen-color:var(--success)]",
  woke: "[--sheen-color:var(--warning)]",
} as const;

export const COLLAPSED_GROUP_TONE_CLASS_NAME = {
  approval: "bg-approval/12",
  done: "bg-success/12",
  woke: "bg-warning/14",
} as const;

/** What a collapsed group's heading shows for the threads it hides; `signal` is null while expanded. */
export function useCollapsedGroupSignal(
  members: readonly EnvironmentThreadShell[],
  collapsed: boolean,
  now: string,
) {
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const signal = collapsed
    ? resolveCollapsedGroupSignal(
        members.map((thread) => ({
          ...thread,
          lastVisitedAt: resolveThreadLastVisitedAt(
            thread.lastVisitedAt,
            localLastVisitedAtById[
              scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id))
            ],
          ),
          wokeAt: threadWokeAt(thread, { now }),
        })),
      )
    : null;
  const latestAt = signal?.latest?.at ?? null;
  const [seen, setSeen] = useState({ collapsed, latestAt });
  const [sheen, setSheen] = useState<{ kind: CollapsedGroupEventKind; at: number } | null>(null);
  if (seen.collapsed !== collapsed || seen.latestAt !== latestAt) {
    const kind = resolveCollapsedGroupSheen(seen, { collapsed, latest: signal?.latest ?? null });
    if (kind !== null && latestAt !== null) setSheen({ kind, at: latestAt });
    setSeen({ collapsed, latestAt });
  }
  const tone =
    signal === null
      ? null
      : signal.approval > 0
        ? ("approval" as const)
        : signal.done > 0
          ? ("done" as const)
          : signal.woke > 0
            ? ("woke" as const)
            : null;
  return { signal, tone, sheen, clearSheen: () => setSheen(null) };
}

export function SidebarCollapsedGroupBadges(props: { signal: CollapsedGroupSignal }) {
  const { signal } = props;
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs font-normal tabular-nums">
      {signal.dot ? (
        <span className={cn("size-1.5 rounded-full", DOT_CLASS_NAME[signal.dot])} />
      ) : null}
      {signal.approval > 0 ? <SidebarApprovalChip count={signal.approval} /> : null}
      {signal.done > 0 ? (
        <span className="inline-flex h-4.5 items-center gap-0.5 rounded-full bg-success/16 px-1.5 font-medium text-success-foreground">
          <CircleCheckIcon aria-hidden className="size-3" />
          {signal.done}
          <span className="sr-only">
            <T>done</T>
          </span>
        </span>
      ) : null}
      {signal.woke > 0 ? (
        <span className="inline-flex h-4.5 items-center gap-0.5 rounded-full bg-warning/18 px-1.5 font-medium text-warning-foreground">
          <AlarmClockIcon aria-hidden className="size-3" />
          {signal.woke}
          <span className="sr-only">
            <T>woke</T>
          </span>
        </span>
      ) : null}
    </span>
  );
}

/** Sweeps the heading once in the colour of its newest done or woke event. */
export function SidebarCollapsedGroupSheen(props: {
  sheen: { kind: CollapsedGroupEventKind; at: number } | null;
  onEnd: () => void;
}) {
  if (props.sheen === null) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-md">
      <span
        key={props.sheen.at}
        className={cn("sidebar-group-sheen absolute inset-0", SHEEN_CLASS_NAME[props.sheen.kind])}
        onAnimationEnd={props.onEnd}
      />
    </span>
  );
}
