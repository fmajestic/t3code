import type { CodeViewItem, File as FileInstance, PostRenderPhase } from "@pierre/diffs";
import type { CodeViewHandle } from "@pierre/diffs/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { resolveDiffThemeName } from "~/lib/diffRendering";
import { FILE_FIND_SCOPE_ATTRIBUTE } from "~/lib/editableFocus";
import { PREFERRED_HIGHLIGHTER } from "~/lib/syntaxHighlighting";

import { StyledDiffCodeView } from "../diffs/StyledDiffCodeView";
import { type PreviewAction, subscribePreviewAction } from "../preview/previewActionBus";
import { FILE_LINK_REVEAL_UNSAFE_CSS } from "./fileSurfaceChrome";
import { useSourceSelection } from "./ReadOnlySourcePreview";

/** A file the panel cannot edit, in a CodeView so Mod+F gets Pierre's find panel. */
export default function ReadOnlyFileView(props: {
  readonly name: string;
  readonly text: string;
  readonly cacheKey: string;
  readonly wordWrap: boolean;
  readonly resolvedTheme: "light" | "dark";
  /** The panel's line reveal and saved scroll offset. */
  readonly onPostRender: (
    node: HTMLElement,
    instance: FileInstance<undefined, undefined>,
    phase: PostRenderPhase,
  ) => void;
}) {
  const { resolvedTheme, onPostRender } = props;
  const viewer = useRef<CodeViewHandle<undefined, undefined>>(null);
  const container = useRef<HTMLDivElement>(null);
  const selection = useSourceSelection(container, props.text);
  // Controlled CodeView items only rerender when their version changes.
  const [revision, setRevision] = useState({ cacheKey: props.cacheKey, version: 0 });
  if (revision.cacheKey !== props.cacheKey) {
    setRevision({ cacheKey: props.cacheKey, version: revision.version + 1 });
  }
  const items: CodeViewItem<undefined>[] = [
    {
      id: "file",
      type: "file",
      version: revision.version,
      file: { name: props.name, contents: props.text, cacheKey: props.cacheKey },
    },
  ];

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
      {...selection.handlers}
    >
      <StyledDiffCodeView
        key={resolvedTheme}
        viewerRef={viewer}
        className="file-preview-virtualizer file-preview-code-view min-h-0 flex-1 overflow-auto"
        items={items}
        unsafeCSSExtra={FILE_LINK_REVEAL_UNSAFE_CSS}
        options={{
          disableFileHeader: true,
          overflow: props.wordWrap ? "wrap" : "scroll",
          theme: resolveDiffThemeName(resolvedTheme),
          preferredHighlighter: PREFERRED_HIGHLIGHTER,
          themeType: resolvedTheme,
          onPostRender: (node, instance, phase) => {
            selection.draw(node, phase);
            if ("file" in instance) onPostRender(node, instance, phase);
          },
        }}
      />
    </div>
  );
}
