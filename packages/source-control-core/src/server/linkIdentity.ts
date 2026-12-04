import { isLinkCommentFragment } from "./linkComment.ts";

// A hub page in a project, such as a board, backlog or query: /{organization}/{project}/_{hub}/...
const AZURE_PROJECT_HUB_PAGE = /^\/[^/]+\/[^/_][^/]*\/_[^/]+(?:\/|$)/u;

/** The work item a dev.azure.com hub page opens over itself, which it names in `?workitem=`. */
export function azureHubWorkItemId(url: URL): string | undefined {
  if (
    url.host !== "dev.azure.com" ||
    !AZURE_PROJECT_HUB_PAGE.test(url.pathname) ||
    /\/_workitems\/edit\//u.test(url.pathname)
  ) {
    return undefined;
  }
  const id = url.searchParams.get("workitem");
  return id !== null && /^[1-9]\d*$/u.test(id) ? id : undefined;
}

/**
 * `url` cut to what names the item and comment it links, so the same link with other filters or
 * anchors counts once.
 */
export function lookupLinkUrl(url: URL): URL {
  const lookup = new URL(url);
  const workItem = azureHubWorkItemId(url);
  lookup.search = workItem === undefined ? "" : `?workitem=${workItem}`;
  if (!isLinkCommentFragment(url.hash)) lookup.hash = "";
  return lookup;
}
