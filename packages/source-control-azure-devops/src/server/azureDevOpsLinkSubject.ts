import { SourceControlProviderError, SourceControlProviderKind } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Result from "effect/Result";

import { azureHubWorkItemId } from "@t3tools/source-control-core/server/linkIdentity";
import { definition } from "../shared/definition.ts";
import type * as AzureDevOpsCli from "./AzureDevOpsCli.ts";
import { decodeWorkItemJson } from "./azureDevOpsIssueJson.ts";

const ORGANIZATION = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/u;
const LEGACY_HOST = /^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\.visualstudio\.com$/u;

/**
 * The organization `az` reads a work item link's item from, in the host family az keys its
 * credentials by. Null for any other link, including Azure DevOps Server, whose collection
 * path a URL does not reliably show.
 */
function workItemTarget(url: URL): { readonly organization: string; readonly id: string } | null {
  if (url.protocol !== "https:" || url.port !== "") return null;
  const id = definition.parseIssueUrl?.(url)?.key ?? azureHubWorkItemId(url);
  if (id === undefined) return null;
  const host = url.hostname.toLowerCase();
  const legacy = LEGACY_HOST.exec(host)?.[1];
  const organization =
    host === "dev.azure.com" ? url.pathname.split("/")[1]?.toLowerCase() : legacy;
  if (organization === undefined || !ORGANIZATION.test(organization)) return null;
  return {
    organization:
      legacy === undefined
        ? `https://dev.azure.com/${organization}`
        : `https://${organization}.visualstudio.com`,
    id,
  };
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Azure keeps work item text as HTML; the title prompt wants plain text. */
function workItemHtmlText(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/giu, "")
    .replace(/<br\s*\/?>/giu, "\n")
    .replace(/<li\b[^>]*>/giu, "\n- ")
    .replace(/<\/(?:p|div|h[1-6]|tr|ul|ol|table|blockquote|pre)\s*>/giu, "\n")
    .replace(/<[^>]*>/gu, "")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/giu, (entity, decimal, hex, name) => {
      const code = decimal ? Number(decimal) : hex ? Number.parseInt(hex, 16) : undefined;
      // A lone surrogate or NUL makes provider CLIs reject the JSON this text is sent in.
      if (code !== undefined) {
        return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)
          ? String.fromCodePoint(code)
          : entity;
      }
      return ENTITIES[name.toLowerCase()] ?? entity;
    })
    .replace(/[ \t\u00a0]+$/gmu, "")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
}

const failure = (operation: string, cwd: string, cause: unknown) =>
  new SourceControlProviderError({
    provider: SourceControlProviderKind.make("azure-devops"),
    operation,
    cwd,
    detail: "The linked subject could not be read.",
    cause,
  });

/** A work item link's title and text, or undefined for any other Azure DevOps link. */
export function resolveAzureDevOpsLink(
  azure: AzureDevOpsCli.AzureDevOpsCli["Service"],
  input: { readonly cwd: string; readonly url: URL },
) {
  const target = workItemTarget(input.url);
  if (target === null) return undefined;
  return azure
    .execute({
      cwd: input.cwd,
      args: [
        "boards",
        "work-item",
        "show",
        "--detect",
        "false",
        "--organization",
        target.organization,
        "--id",
        target.id,
        "--only-show-errors",
        "--output",
        "json",
      ],
      timeoutMs: 3_000,
      maxOutputBytes: 1_000_000,
    })
    .pipe(
      Effect.mapError((cause) => failure("resolveLink", input.cwd, cause)),
      Effect.flatMap((result) => {
        const decoded = decodeWorkItemJson(result.stdout, new Set());
        return Result.isSuccess(decoded) && decoded.success !== null
          ? Effect.succeed({
              title: decoded.success.title,
              body: workItemHtmlText(decoded.success.body) || null,
            })
          : Effect.fail(
              failure(
                "resolveLink.decode",
                input.cwd,
                Result.isFailure(decoded) ? decoded.failure : null,
              ),
            );
      }),
    );
}
