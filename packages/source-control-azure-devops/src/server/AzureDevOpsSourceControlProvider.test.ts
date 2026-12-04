import * as NodeServices from "@effect/platform-node/NodeServices";
import { SourceControlProviderKind } from "@t3tools/contracts";
import type * as SourceControlHost from "@t3tools/source-control-core/server/SourceControlHost";
import * as TestSourceControlHost from "@t3tools/source-control-testing/TestSourceControlHost";
import { processOutput } from "@t3tools/source-control-testing/TestSourceControlHost";
import { assert, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import { ChildProcessSpawner } from "effect/process";

import * as AzureDevOpsCli from "./AzureDevOpsCli.ts";
import * as AzureDevOpsSourceControlProvider from "./AzureDevOpsSourceControlProvider.ts";

const { parseAuth } = AzureDevOpsSourceControlProvider.discovery;

it("reads the signed-in Azure account and says when az is signed out", () => {
  assert.deepStrictEqual(parseAuth(processOutput("azure-user@example.com\n")), {
    status: "authenticated",
    account: Option.some("azure-user@example.com"),
    host: Option.some("dev.azure.com"),
    detail: Option.none(),
  });
  assert.strictEqual(
    parseAuth(
      processOutput("", {
        stderr: "Please run 'az login' to setup account.\n",
        exitCode: ChildProcessSpawner.ExitCode(1),
      }),
    ).status,
    "unauthenticated",
  );
  assert.strictEqual(parseAuth(processOutput("\n")).status, "unknown");
});

it.effect("names the remote's repository when reading the default branch", () => {
  const run = vi.fn<SourceControlHost.SourceControlHost["Service"]["process"]["run"]>(() =>
    Effect.succeed(
      processOutput(
        JSON.stringify({
          name: "My Repo",
          webUrl: "https://dev.azure.com/acme/project/_git/My%20Repo",
          remoteUrl: "https://dev.azure.com/acme/project/_git/My%20Repo",
          sshUrl: "git@ssh.dev.azure.com:v3/acme/project/My%20Repo",
          defaultBranch: "refs/heads/master",
        }),
      ),
    ),
  );
  const support = Layer.mergeAll(
    TestSourceControlHost.layer({ process: { run } }),
    NodeServices.layer,
  );
  return Effect.gen(function* () {
    const provider = yield* AzureDevOpsSourceControlProvider.make;
    for (const [remoteUrl, repository, scoped] of [
      ["https://acme@dev.azure.com/acme/project/_git/My%20Repo", "My Repo", true],
      ["https://dev.azure.com/acme/project/_git/My%20Repo?view=x#readme", "My Repo", false],
      ["https://acme.visualstudio.com/DefaultCollection/project/_git/My%20Repo/", "My Repo", false],
      ["git@ssh.dev.azure.com:v3/acme/project/My%20Repo", "My Repo", true],
      ["ssh://git@ssh.dev.azure.com/v3/acme/project/My%20Repo", "My Repo", true],
      ["https://dev.azure.com/acme/project/_git/service.git", "service.git", true],
      ["https://dev.azure.com/acme/project/_git/-repo", "-repo", true],
      ["https://dev.azure.com/acme/project/_git/%40.env", null, false],
    ] as const) {
      run.mockClear();
      const branch = yield* provider.getDefaultBranch({
        cwd: "/repo",
        context: {
          provider: {
            kind: SourceControlProviderKind.make("azure-devops"),
            name: "Azure DevOps",
            baseUrl: "https://dev.azure.com",
          },
          remoteName: "origin",
          remoteUrl,
        },
      });
      if (repository === null) {
        assert.strictEqual(branch, null, remoteUrl);
        assert.strictEqual(run.mock.calls.length, 0, remoteUrl);
        continue;
      }
      assert.strictEqual(branch, "master", remoteUrl);
      const args = [...(run.mock.calls.find(([input]) => input.command !== "git")?.[0].args ?? [])];
      assert.include(args, `--repository=${repository}`, remoteUrl);
      // The selected remote names the project, not the checkout's primary remote.
      if (scoped) assert.include(args, "--project=project", remoteUrl);
    }
  }).pipe(Effect.provide(AzureDevOpsCli.layer.pipe(Layer.provideMerge(support))));
});

it.effect(
  "looks up a branch's pull requests a full page at a time, past forks' same-named branches",
  () =>
    Effect.gen(function* () {
      const provider = yield* AzureDevOpsSourceControlProvider.make;
      assert.deepStrictEqual(
        provider.headBranchProbe?.({
          headSelectors: ["octocat:feature", "feature"],
          state: "open",
        }),
        { headSelectors: ["feature"], limit: 100 },
      );
    }).pipe(
      Effect.provide(
        Layer.mergeAll(
          Layer.mock(AzureDevOpsCli.AzureDevOpsCli)({}),
          TestSourceControlHost.layer(),
        ),
      ),
    ),
);

it.effect.each([
  [
    "creates a missing branch from the fetched head",
    [],
    ["fetchRemoteBranch:upstream/feature/x->feature/x"],
  ],
  ["fetches without resetting an existing branch", ["feature/x"], ["fetchRemoteTrackingBranch"]],
] as const)("checks a pull request out with git and %s", ([, localBranches, fetches]) => {
  const calls: Array<string> = [];
  return Effect.gen(function* () {
    const provider = yield* AzureDevOpsSourceControlProvider.make;
    yield* provider.checkoutChangeRequest({
      cwd: "/repo",
      reference: "42",
      context: {
        provider: {
          kind: SourceControlProviderKind.make("azure-devops"),
          name: "Azure DevOps",
          baseUrl: "https://dev.azure.com",
        },
        remoteName: "upstream",
        remoteUrl: "https://dev.azure.com/acme/project/_git/repo",
      },
    });
    assert.deepStrictEqual(calls, [...fetches, "switchRef:feature/x"]);
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        Layer.mock(AzureDevOpsCli.AzureDevOpsCli)({
          getPullRequest: () =>
            Effect.succeed({
              number: 42,
              title: "Change",
              url: "https://dev.azure.com/acme/project/_git/repo/pullrequest/42",
              baseRefName: "main",
              headRefName: "feature/x",
              state: "open",
              isCrossRepository: false,
              closedAt: null,
              mergedAt: null,
              updatedAt: Option.none(),
            }),
        }),
        TestSourceControlHost.layer({
          git: {
            listLocalBranchNames: () => Effect.succeed([...localBranches]),
            fetchRemoteBranch: (input) => {
              calls.push(
                `fetchRemoteBranch:${input.remoteName}/${input.remoteBranch}->${input.localBranch}`,
              );
              return Effect.void;
            },
            fetchRemoteTrackingBranch: () => {
              calls.push("fetchRemoteTrackingBranch");
              return Effect.void;
            },
            switchRef: (input) => {
              calls.push(`switchRef:${input.refName}`);
              return Effect.succeed({ refName: input.refName });
            },
          },
        }),
      ),
    ),
  );
});

it.effect("reads a work item link's title and text through its organization alone", () =>
  Effect.gen(function* () {
    const calls: Array<ReadonlyArray<string>> = [];
    const provider = yield* AzureDevOpsSourceControlProvider.make.pipe(
      Effect.provide(
        Layer.mergeAll(
          Layer.mock(AzureDevOpsCli.AzureDevOpsCli)({
            execute: (input) => {
              calls.push(input.args);
              return Effect.succeed(
                processOutput(
                  JSON.stringify({
                    id: 41,
                    url: "https://dev.azure.com/acme/_apis/wit/workItems/41",
                    fields: {
                      "System.Title": "Seed calendar skips the leap day",
                      "System.WorkItemType": "Bug",
                      "System.TeamProject": "Garden Planner",
                      "System.CreatedDate": "2026-02-01T00:00:00Z",
                      "Microsoft.VSTS.TCM.ReproSteps":
                        "<div>Plan&nbsp;tomatoes &amp; beans:</div><ul><li>Open February</li><li>Pick the 29th</li></ul>Nothing&#39;s there &#55357;&#0;.<br>",
                    },
                  }),
                ),
              );
            },
          }),
          TestSourceControlHost.layer(),
        ),
      ),
    );
    const resolve = (url: string) =>
      provider.resolveLink?.({ cwd: "/unrelated", url: new URL(url) });
    const lookup = resolve("https://dev.azure.com/Acme/Garden%20Planner/_workitems/edit/41");
    assert.ok(lookup);
    assert.deepStrictEqual(yield* lookup, {
      title: "Seed calendar skips the leap day",
      body: "Plan tomatoes & beans:\n\n- Open February\n- Pick the 29th\nNothing's there &#55357;&#0;.",
    });
    yield* resolve("https://acme.visualstudio.com/DefaultCollection/Garden/_workitems/edit/41")!;
    yield* resolve("https://dev.azure.com/acme/Garden%20Planner/_boards/board/t/Team?workitem=42")!;
    yield* resolve("https://dev.azure.com/acme/Garden/_workitems/edit/41?workitem=42")!;
    assert.deepStrictEqual(
      calls.map((args) => args.slice(args.indexOf("--organization") + 1, args.indexOf("--id") + 2)),
      [
        ["https://dev.azure.com/acme", "--id", "41"],
        ["https://acme.visualstudio.com", "--id", "41"],
        ["https://dev.azure.com/acme", "--id", "42"],
        ["https://dev.azure.com/acme", "--id", "41"],
      ],
    );
    for (const url of [
      "https://dev.azure.com/acme/Garden/_git/planner/pullrequest/3",
      "https://dev.azure.com/acme/Garden/_boards/board",
      "https://dev.azure.com/acme/_boards/board?workitem=41",
      "https://acme.visualstudio.com/Garden/_boards/board?workitem=41",
      "https://tfs.acme.test/DefaultCollection/Garden/_workitems/edit/41",
      "https://dev.azure.com/@acme/Garden/_workitems/edit/41",
    ]) {
      assert.strictEqual(resolve(url), undefined, url);
    }
  }),
);

it.effect("reads the comment a work item link's fragment names, as plain text", () =>
  Effect.gen(function* () {
    const reads: Array<ReadonlyArray<string>> = [];
    const comments: Record<string, unknown> = {
      "commentId=913": { text: "Frost dates come from the wrong region.", format: "markdown" },
      "commentId=914": { text: "<p>Seed &amp; bulb dates</p>", format: "html" },
      "commentId=915": { text: "gone", format: "markdown", isDeleted: true },
      "commentId=916": { text: "  ", format: "markdown" },
    };
    const provider = yield* AzureDevOpsSourceControlProvider.make.pipe(
      Effect.provide(
        Layer.mergeAll(
          Layer.mock(AzureDevOpsCli.AzureDevOpsCli)({
            execute: (input) => {
              reads.push(input.args);
              const comment = input.args.find((arg) => arg.startsWith("commentId="));
              return Effect.succeed(
                processOutput(
                  JSON.stringify(
                    comment === undefined
                      ? {
                          id: 41,
                          url: "https://dev.azure.com/acme/_apis/wit/workItems/41",
                          fields: {
                            "System.Title": "Frost calendar",
                            "System.TeamProject": "Garden Planner",
                            "System.CreatedDate": "2026-02-01T00:00:00Z",
                          },
                        }
                      : comments[comment],
                  ),
                ),
              );
            },
          }),
          TestSourceControlHost.layer(),
        ),
      ),
    );
    const read = (url: string) => provider.resolveLink!({ cwd: "/unrelated", url: new URL(url) })!;
    const board = "https://dev.azure.com/acme/Garden%20Planner/_boards/board/t/Team?workitem=41";
    assert.deepStrictEqual(yield* read(`${board}#913`), {
      title: "Frost calendar",
      body: null,
      comment: "Frost dates come from the wrong region.",
    });
    assert.deepStrictEqual(
      reads
        .find((args) => args.includes("invoke"))
        ?.filter((arg) => /^(?:project|workItemId|commentId)=/u.test(arg)),
      ["project=Garden Planner", "workItemId=41", "commentId=913"],
    );
    const edit = "https://dev.azure.com/acme/Garden%20Planner/_workitems/edit/41";
    assert.strictEqual((yield* read(`${edit}#914`)).comment, "Seed & bulb dates");
    for (const id of ["915", "916"]) {
      assert.notProperty(yield* read(`${edit}#${id}`), "comment", id);
    }
    reads.length = 0;
    yield* read("https://acme.visualstudio.com/Garden/_workitems/edit/41#913");
    assert.isFalse(
      reads.some((args) => args.includes("invoke")),
      "a legacy link names no project in a fixed place",
    );
  }),
);
