import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SchemaTransformation from "effect/SchemaTransformation";
import { SourceControlProviderKind } from "./sourceControl.ts";

const isSourceControlProviderKind = Schema.is(SourceControlProviderKind);

/**
 * Self-hosted forges whose links thread titles may read with the user's sign-in, as lower-case
 * `host[:port]` to forge kind. Bad entries drop alone, so a hand edit cannot reset settings.
 */
export const TrustedSourceControlHosts = Schema.Record(Schema.String, Schema.Unknown).pipe(
  Schema.decodeTo(
    Schema.Record(Schema.String, SourceControlProviderKind),
    SchemaTransformation.transform<
      Readonly<Record<string, string>>,
      Readonly<Record<string, unknown>>
    >({
      decode: (entries) =>
        Object.fromEntries(
          Object.entries(entries).flatMap(([host, kind]) =>
            isSourceControlProviderKind(kind) ? [[host.toLowerCase(), kind]] : [],
          ),
        ),
      encode: (entries) => entries,
    }),
  ),
  Schema.withDecodingDefault(Effect.succeed({})),
);
