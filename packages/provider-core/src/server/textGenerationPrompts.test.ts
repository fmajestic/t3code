import { describe, expect, it } from "vite-plus/test";

import { buildPrContentPrompt, buildThreadTitlePrompt } from "./textGenerationPrompts.ts";
import { normalizeCliError } from "./textGenerationUtils.ts";

describe("normalizeCliError", () => {
  it("does not expose CLI failure details in the public error message", () => {
    const result = normalizeCliError(
      "codex",
      "generateCommitMessage",
      new Error("request failed with access_token=secret-token"),
      "Failed to generate a commit message",
    );

    expect(result.detail).toBe("Failed to generate a commit message");
    expect(result.message).not.toContain("secret-token");
  });
});

describe("buildThreadTitlePrompt", () => {
  it("asks for a group only when titling a new thread with groups offered", () => {
    const groups = ["Backend", "Mobile"];
    const initial = buildThreadTitlePrompt({
      message: "Fix the API",
      groups,
      projectPath: "~/personal/hyperdrive",
    });
    expect(initial.prompt).toContain('- "Backend"\n- "Mobile"');
    expect(initial.prompt).toContain('"~/personal/hyperdrive"');
    expect(Object.keys(initial.outputSchema.fields)).toContain("group");
    for (const input of [
      { message: "Fix the API" },
      {
        message: "Fix the API",
        groups,
        previousTitle: "API Fix",
        projectPath: "~/personal/hyperdrive",
      },
    ]) {
      const { prompt, outputSchema } = buildThreadTitlePrompt(input);
      expect(prompt).not.toContain("into these groups");
      expect(prompt).not.toContain("~/personal");
      expect(Object.keys(outputSchema.fields)).not.toContain("group");
    }
  });
});

describe("buildPrContentPrompt", () => {
  const change = {
    baseBranch: "main",
    headBranch: "feature/subtract",
    commitSummary: "Add subtract helper",
    diffSummary: "math.ts | 4 ++++",
    diffPatch: "+export function subtract(a: number, b: number) {",
  };
  const requiredHeadings =
    "body must be markdown and include headings '## Summary' and '## Testing'";

  it("lets custom instructions replace the default body format", () => {
    const { prompt } = buildPrContentPrompt({
      ...change,
      policy: {
        kind: "custom",
        inferRepositoryConventions: false,
        changeRequestInstructions:
          "Always leave the PR/MR description completely empty. Do not include headings, summaries, testing notes, or attribution.",
      },
    });
    expect(prompt).toContain("Always leave the PR/MR description completely empty.");
    expect(prompt).not.toContain(requiredHeadings);
  });
});
