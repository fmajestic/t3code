import type { ServerSettings, SourceControlProviderKind } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import * as ServerSettingsService from "../serverSettings.ts";
import { sourceControlDefinitions } from "./sourceControlDefinitions.ts";

type TrustedHosts = ServerSettings["trustedSourceControlHosts"];

/**
 * The forge whose sign-in may read `url`: the one whose public host it is on, or the one
 * `trustedSourceControlHosts` names for its exact host. Message text picks the host, so no other
 * host gets a request carrying the user's sign-in.
 */
function linkLookupForge(url: URL, trusted: TrustedHosts): SourceControlProviderKind | undefined {
  if (Object.hasOwn(trusted, url.host)) return trusted[url.host];
  return sourceControlDefinitions.findByPublicHost(url.host)?.kind;
}

/** Tracks `trustedSourceControlHosts` so a lookup can be refused synchronously. */
export const make = Effect.fn("LinkLookupHosts.make")(function* () {
  const settings = yield* ServerSettingsService.ServerSettingsService;
  let trusted: TrustedHosts = yield* settings.getSettings.pipe(
    Effect.map((current) => current.trustedSourceControlHosts),
    Effect.catch((cause) =>
      Effect.logWarning("Could not read trusted source control hosts", { cause }).pipe(
        Effect.as({}),
      ),
    ),
  );
  return {
    forge: (url: URL) => linkLookupForge(url, trusted),
    refresh: (next: ServerSettings) =>
      Effect.sync(() => {
        trusted = next.trustedSourceControlHosts;
      }),
  };
});
