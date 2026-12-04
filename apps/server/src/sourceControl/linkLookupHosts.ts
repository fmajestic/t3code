import { type ServerSettings, SourceControlProviderKind } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import * as ServerSettingsService from "../serverSettings.ts";
import { sourceControlDefinitions } from "./sourceControlDefinitions.ts";

type TrustedHosts = ServerSettings["trustedSourceControlHosts"];

/** Public hosts of forges whose definition has no `publicHost`, because it names no repository. */
const PUBLIC_LINK_HOSTS: ReadonlyMap<string, SourceControlProviderKind> = new Map([
  ["dev.azure.com", SourceControlProviderKind.make("azure-devops")],
]);

/**
 * The forge whose sign-in may read `url`: the one `trustedSourceControlHosts` names for its exact
 * host, else the one whose public host it is on. Message text picks the host, so no other host
 * gets a request carrying the user's sign-in.
 */
function linkLookupForge(url: URL, trusted: TrustedHosts): SourceControlProviderKind | undefined {
  if (Object.hasOwn(trusted, url.host)) return trusted[url.host];
  return (
    sourceControlDefinitions.findByPublicHost(url.host)?.kind ?? PUBLIC_LINK_HOSTS.get(url.host)
  );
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
