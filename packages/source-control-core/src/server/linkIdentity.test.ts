import { assert, it } from "@effect/vitest";

import { lookupLinkUrl } from "./linkIdentity.ts";

it("keeps only what names the linked item and comment", () => {
  for (const [link, expected] of [
    [
      "https://dev.azure.com/acme/Garden%20Planner/_boards/board/t/Team/Backlog%20items?System.AssignedTo=%40me&workitem=41#top",
      "https://dev.azure.com/acme/Garden%20Planner/_boards/board/t/Team/Backlog%20items?workitem=41",
    ],
    [
      "https://dev.azure.com/acme/Garden/_sprints/taskboard/Team?workitem=41&view=x",
      "https://dev.azure.com/acme/Garden/_sprints/taskboard/Team?workitem=41",
    ],
    [
      "https://dev.azure.com/acme/Garden/_workitems/edit/41?workitem=7",
      "https://dev.azure.com/acme/Garden/_workitems/edit/41",
    ],
    [
      "https://dev.azure.com/acme/_boards/board?workitem=41",
      "https://dev.azure.com/acme/_boards/board",
    ],
    [
      "https://dev.azure.com/acme/Garden/_boards/board?workitem=4x",
      "https://dev.azure.com/acme/Garden/_boards/board",
    ],
    [
      "https://acme.visualstudio.com/Garden/_boards/board?workitem=41",
      "https://acme.visualstudio.com/Garden/_boards/board",
    ],
    [
      "https://github.com/acme/_garden/issues/4?workitem=41",
      "https://github.com/acme/_garden/issues/4",
    ],
    [
      "https://gitlab.example.test/acme/garden/-/issues/4?view=full#note_9",
      "https://gitlab.example.test/acme/garden/-/issues/4#note_9",
    ],
    [
      "https://dev.azure.com/acme/Garden/_boards/board?filter=x&workitem=41#913",
      "https://dev.azure.com/acme/Garden/_boards/board?workitem=41#913",
    ],
    [
      "https://dev.azure.com/acme/Garden/_workitems/edit/41#note_9",
      "https://dev.azure.com/acme/Garden/_workitems/edit/41",
    ],
    ["https://github.com/acme/garden/issues/4#913", "https://github.com/acme/garden/issues/4"],
    [
      "https://gitlab.example.test/acme/garden/-/issues/4#913",
      "https://gitlab.example.test/acme/garden/-/issues/4",
    ],
  ] as const) {
    assert.strictEqual(lookupLinkUrl(new URL(link)).href, expected, link);
  }
});
