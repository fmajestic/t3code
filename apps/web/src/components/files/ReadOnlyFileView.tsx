import type { CodeViewHandle } from "@pierre/diffs/react";
import { type ComponentProps, useEffect, useEffectEvent, useRef } from "react";

import { FILE_FIND_SCOPE_ATTRIBUTE } from "~/lib/editableFocus";

import { type PreviewAction, subscribePreviewAction } from "../preview/previewActionBus";
import ReadOnlySourcePreview from "./ReadOnlySourcePreview";

/** A file the panel cannot edit, with Mod+F opening Pierre's find panel over it. */
export default function ReadOnlyFileView(
  props: Omit<ComponentProps<typeof ReadOnlySourcePreview>, "viewerRef" | "className">,
) {
  const viewer = useRef<CodeViewHandle<unknown, undefined>>(null);
  const container = useRef<HTMLDivElement>(null);

  const onPanelAction = useEffectEvent((action: PreviewAction) => {
    // Hidden panel tabs stay mounted; only the visible file answers.
    if (action === "find" && container.current?.getClientRects().length) {
      viewer.current?.openSearch({ scope: "all" });
    }
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to the panel find command, which fires while focus is in the right panel but outside the CodeView
  useEffect(() => subscribePreviewAction(onPanelAction), []);

  return (
    <div
      ref={container}
      {...{ [FILE_FIND_SCOPE_ATTRIBUTE]: "" }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <ReadOnlySourcePreview {...props} viewerRef={viewer} className="file-preview-code-view" />
    </div>
  );
}
