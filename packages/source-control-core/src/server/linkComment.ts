import * as Effect from "effect/Effect";

import type { SourceControlLinkSubject } from "./SourceControlProvider.ts";

// Here rather than with each forge: thread titles count links before any forge is asked.
const COMMENT_FRAGMENT = {
  "azure-devops": /^#([1-9]\d*)$/u,
  github: /^#issuecomment-([1-9]\d*)$/u,
  gitlab: /^#note_([1-9]\d*)$/u,
};

/**
 * Whether a link's fragment names one comment on the linked item. Bare digits name one only on
 * dev.azure.com, so other forges' numbered anchors still count as the item's link.
 */
export const isLinkCommentFragment = (url: URL) =>
  (url.host === "dev.azure.com"
    ? [COMMENT_FRAGMENT["azure-devops"]]
    : [COMMENT_FRAGMENT.github, COMMENT_FRAGMENT.gitlab]
  ).some((fragment) => fragment.test(url.hash));

/**
 * Reads the comment `url`'s fragment names next to its subject. A comment that fails or is slow
 * leaves the subject without one, and ends before the 3-second link budget in ThreadTitleLinks.
 */
export function withLinkComment<E, CommentError, R>(
  link: { readonly forge: keyof typeof COMMENT_FRAGMENT; readonly url: URL },
  subject: Effect.Effect<SourceControlLinkSubject, E, R>,
  readComment: (id: string) => Effect.Effect<string | null, CommentError, R>,
): Effect.Effect<SourceControlLinkSubject, E, R> {
  const id = COMMENT_FRAGMENT[link.forge].exec(link.url.hash)?.[1];
  if (id === undefined) return subject;
  return Effect.all(
    [
      subject,
      readComment(id).pipe(
        Effect.timeout("2500 millis"),
        Effect.orElseSucceed(() => null),
      ),
    ],
    { concurrency: 2 },
  ).pipe(Effect.map(([read, comment]) => (comment ? { ...read, comment } : read)));
}
