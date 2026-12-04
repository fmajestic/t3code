import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import type * as GitHubRest from "./GitHubRest.ts";

const decodeComment = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Struct({ body: Schema.optional(Schema.NullOr(Schema.String)) })),
);

export const readGitHubLinkComment = (
  api: GitHubRest.GitHubRest["Service"],
  input: { readonly url: URL },
  endpoint: string,
) =>
  api
    .rest({
      host: input.url.host,
      operation: "resolveLink.comment",
      path: endpoint,
      maxResponseBytes: 1_000_000,
    })
    .pipe(
      Effect.flatMap((result) => decodeComment(result.body)),
      Effect.map((comment) => comment.body ?? null),
    );
