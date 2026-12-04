import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import type * as GitLabCli from "./GitLabCli.ts";

const decodeNote = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Struct({ body: Schema.String, system: Schema.Boolean })),
);

/** A person's note, or null for one GitLab writes itself, such as a label change. */
export const readGitLabLinkComment = (
  gitlab: GitLabCli.GitLabCli["Service"],
  input: { readonly cwd: string; readonly url: URL },
  endpoint: string,
) =>
  gitlab
    .execute({
      cwd: input.cwd,
      callerNamedHost: input.url.host,
      args: ["api", "--hostname", input.url.host, endpoint],
      maxOutputBytes: 32_000,
    })
    .pipe(
      Effect.flatMap((result) => decodeNote(result.stdout)),
      Effect.map((note) => (note.system ? null : note.body)),
    );
