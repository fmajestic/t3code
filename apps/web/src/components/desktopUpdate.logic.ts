import { desktopTrackMismatchText } from "@t3tools/client-runtime/state/server";
import { formatElapsedDurationLabel } from "../timestampFormat";
import type {
  ConfirmDialogAffectedGroup,
  ConfirmDialogOptions,
  DesktopBridge,
  DesktopUpdateActionResult,
  DesktopUpdateState,
} from "@t3tools/contracts";
import { desktopUpdateChannelOf } from "@t3tools/shared/cliRelease";
import { mSource, msg } from "gt-react";

import type { MessageResolver } from "../i18n/messages";
import { channelSwitchLabel } from "./sidebar/updateEverything.logic";

export type DesktopUpdateButtonAction = "download" | "install" | "none";

const DEFAULT_DESKTOP_RELEASE_REPOSITORY = "pingdotgg/t3code";
const GITHUB_REPOSITORY_SEGMENT = /^[A-Za-z0-9._-]+$/u;

function isValidRepositorySegment(value: string | undefined): value is string {
  return (
    value !== undefined && value !== "." && value !== ".." && GITHUB_REPOSITORY_SEGMENT.test(value)
  );
}

function desktopReleaseRepositoryUrl(repository: string | undefined): string {
  const configuredRepository = repository?.trim() ?? "";
  const [owner, name, ...extra] = configuredRepository.split("/");
  const releaseRepository =
    isValidRepositorySegment(owner) && isValidRepositorySegment(name) && extra.length === 0
      ? configuredRepository
      : DEFAULT_DESKTOP_RELEASE_REPOSITORY;
  return `https://github.com/${releaseRepository}/releases`;
}

/** The download RPC can beat the updater's downloadedVersion event; fall back to the requested version. */
export function getDesktopUpdateDownloadedVersion(state: DesktopUpdateState): string | null {
  return state.downloadedVersion ?? state.availableVersion;
}

export function getDesktopUpdateReleaseUrl(
  version: string | null,
  repository: string | undefined = import.meta.env.T3CODE_DESKTOP_UPDATE_REPOSITORY,
): string | null {
  const normalizedVersion = version?.trim();
  if (!normalizedVersion) return null;
  return `${desktopReleaseRepositoryUrl(repository)}/tag/v${encodeURIComponent(normalizedVersion)}`;
}

export function getDesktopUpdateReleaseHistoryUrl(
  repository: string | undefined = import.meta.env.T3CODE_DESKTOP_UPDATE_REPOSITORY,
): string {
  return desktopReleaseRepositoryUrl(repository);
}

export function resolveDesktopUpdateButtonAction(
  state: DesktopUpdateState,
): DesktopUpdateButtonAction {
  if (
    state.downloadedVersion &&
    (state.status === "downloaded" ||
      (state.status === "error" &&
        (state.errorContext === null || state.errorContext === "install")))
  ) {
    return "install";
  }
  if (state.status === "available") {
    return "download";
  }
  if (state.status === "error") {
    if (state.errorContext === "download" && state.availableVersion) {
      return "download";
    }
  }
  return "none";
}

export function shouldShowArm64IntelBuildWarning(state: DesktopUpdateState | null): boolean {
  return state?.hostArch === "arm64" && state.appArch === "x64";
}

export function isDesktopUpdateButtonDisabled(state: DesktopUpdateState | null): boolean {
  return state?.status === "downloading";
}

export function getArm64IntelBuildWarningDescription(
  state: DesktopUpdateState,
  resolve: MessageResolver = mSource,
): string {
  if (!shouldShowArm64IntelBuildWarning(state)) {
    return resolve(msg("This install is using the correct architecture."));
  }

  const action = resolveDesktopUpdateButtonAction(state);
  if (action === "download") {
    return resolve(
      msg(
        "This Mac has Apple Silicon, but T3 Code is still running the Intel build under Rosetta. Download the available update to switch to the native Apple Silicon build.",
      ),
    );
  }
  if (action === "install") {
    return resolve(
      msg(
        "This Mac has Apple Silicon, but T3 Code is still running the Intel build under Rosetta. Restart to install the downloaded Apple Silicon build.",
      ),
    );
  }
  return resolve(
    msg(
      "This Mac has Apple Silicon, but T3 Code is still running the Intel build under Rosetta. The next app update will replace it with the native Apple Silicon build.",
    ),
  );
}

export const manualUpdateGuidance = msg(
  "This copy can’t install updates. Run the AppImage directly or install the .deb on Ubuntu or Debian.",
);

export function getDesktopUpdateButtonTooltip(
  state: DesktopUpdateState,
  resolve: MessageResolver = mSource,
): string {
  if (state.localBuild) {
    if (state.status === "available") {
      return state.availableVersion
        ? resolve(msg`Build ${{ version: state.availableVersion }}`)
        : resolve(msg("Build new commits"));
    }
    if (state.status === "downloading") {
      return state.availableVersion
        ? resolve(msg`Building ${{ version: state.availableVersion }}…`)
        : resolve(msg("Building update…"));
    }
    if (state.status === "error" && state.errorContext === "download" && state.availableVersion) {
      return resolve(msg`Build failed for ${{ version: state.availableVersion }}. Click to retry.`);
    }
    const builtVersion =
      state.status === "downloaded"
        ? (state.downloadedVersion ?? state.availableVersion)
        : state.status === "error" && state.errorContext !== "install"
          ? state.downloadedVersion
          : undefined;
    if (builtVersion) {
      return resolve(msg`Update ${{ version: builtVersion }} built. Click to restart and install.`);
    }
    if (state.status === "downloaded") {
      return resolve(msg("Update built. Click to restart and install."));
    }
  }
  if (
    state.notAppliedVersion !== undefined &&
    (state.status === "available" || state.status === "downloaded") &&
    getDesktopUpdateDownloadedVersion(state) === state.notAppliedVersion
  ) {
    return resolve(
      msg`Update ${{ version: state.notAppliedVersion }} did not apply. Click to retry.`,
    );
  }
  if (
    (state.status === "available" || state.status === "error") &&
    state.errorContext === "download" &&
    state.availableVersion
  ) {
    return resolve(
      msg`Download failed for ${{ version: state.availableVersion }}. Click to retry.`,
    );
  }
  if (state.status === "available") {
    return state.availableVersion === null
      ? resolve(msg("Update available ready to download"))
      : resolve(msg`Update ${{ version: state.availableVersion }} ready to download`);
  }
  if (state.status === "downloading") {
    return typeof state.downloadPercent === "number"
      ? resolve(msg`Downloading update (${{ percent: Math.floor(state.downloadPercent) }}%)`)
      : resolve(msg("Downloading update"));
  }
  if (state.status === "downloaded") {
    if (state.errorContext === "install" && state.downloadedVersion) {
      return resolve(
        msg`Install failed for ${{ version: state.downloadedVersion }}. Click to retry.`,
      );
    }
    const version = state.downloadedVersion ?? state.availableVersion;
    return version === null
      ? resolve(msg("Update ready downloaded. Click to restart and install."))
      : resolve(msg`Update ${{ version }} downloaded. Click to restart and install.`);
  }
  if (state.status === "error") {
    if (state.errorContext === "install" && state.downloadedVersion) {
      return resolve(
        msg`Install failed for ${{ version: state.downloadedVersion }}. Click to retry.`,
      );
    }
    if (state.downloadedVersion) {
      return resolve(
        msg`Update ${{ version: state.downloadedVersion }} downloaded. Click to restart and install.`,
      );
    }
    if (state.trackMismatch !== undefined) {
      return resolve(
        desktopTrackMismatchText({
          buildChannel: state.trackMismatch.buildChannel,
          savedChannel: state.channel,
        }),
      );
    }
    return state.message ?? resolve(msg("Update failed"));
  }
  if (state.status === "manual") return resolve(msg("Manual update required"));
  const disabledReason = getDesktopUpdateDisabledReason(state, undefined, resolve);
  if (disabledReason) {
    return disabledReason;
  }
  // Automatic installs need a reviewed switch. Manual notices already follow the saved track.
  const buildChannel = desktopUpdateChannelOf(state.currentVersion);
  if (state.enabled && state.status === "up-to-date" && buildChannel !== state.channel) {
    return resolve(
      msg`This ${{ build: channelSwitchLabel(buildChannel, resolve) }} build ignores ${{ track: channelSwitchLabel(state.channel, resolve) }} releases. Review the update track in Settings to finish the switch.`,
    );
  }
  return resolve(msg("Up to date"));
}

/** The hover card prints the version on its own line, so the plain titles leave it out. */
export function getDesktopUpdateCardTitle(
  state: DesktopUpdateState,
  resolve: MessageResolver = mSource,
): string {
  if (
    state.errorContext === null &&
    state.notAppliedVersion !== getDesktopUpdateDownloadedVersion(state)
  ) {
    if (state.status === "available") return resolve(msg("Update ready to download"));
    if (state.status === "downloaded") return resolve(msg("Update ready to install"));
  }
  return getDesktopUpdateButtonTooltip(state, resolve);
}

const LISTED_THREAD_LIMIT = 5;

export interface InterruptedThread {
  readonly title: string;
  readonly project: string | null;
  readonly startedAt: string | null;
  /** Parked on an approval, question or secret, so a restart loses that request rather than work. */
  readonly needsUser: boolean;
  /** Continue threads after restarts, resolved for the thread's project. */
  readonly continues: boolean;
}

function continuationNote(
  threads: ReadonlyArray<InterruptedThread>,
  resolve: MessageResolver,
): string {
  const continuing = threads.filter((thread) => thread.continues).length;
  if (continuing === threads.length) {
    return resolve(msg("They continue on their own after the restart."));
  }
  if (continuing === 0) {
    return resolve(
      msg(
        "They won't continue after the restart. Settings › Maintenance › Continue threads after restarts.",
      ),
    );
  }
  return resolve(
    msg`${{ continuing }} of ${{ total: threads.length }} continue on their own after the restart, as their projects are set.`,
  );
}

/** Names the local threads a restart would interrupt; with none, Restart takes focus and acts on Enter. */
export function getDesktopUpdateInstallConfirmation(
  state: Pick<DesktopUpdateState, "availableVersion" | "downloadedVersion">,
  threads: ReadonlyArray<InterruptedThread>,
  nowMs: number = Date.now(),
  resolve: MessageResolver = mSource,
): { readonly message: string; readonly options: ConfirmDialogOptions } {
  const version = state.downloadedVersion ?? state.availableVersion;
  const message = version
    ? resolve(msg`Restart T3 Code to install the update?
${{ version }}`)
    : resolve(msg("Restart T3 Code to install the update?"));
  const working = threads.filter((thread) => !thread.needsUser);
  const parked = threads.filter((thread) => thread.needsUser);
  const affected: ConfirmDialogAffectedGroup[] = [];
  if (working.length > 0) {
    affected.push({
      label:
        working.length === 1
          ? resolve(msg("Interrupts 1 thread at work"))
          : resolve(msg`Interrupts ${{ count: working.length }} threads at work`),
      tone: "warning",
      items: working.slice(0, LISTED_THREAD_LIMIT).map((thread) => ({
        title: thread.title,
        detail: [
          thread.project,
          thread.startedAt && formatElapsedDurationLabel(thread.startedAt, nowMs, resolve),
        ]
          .filter(Boolean)
          .join(" · "),
      })),
      note: continuationNote(working, resolve),
    });
  }
  if (parked.length > 0) {
    affected.push({
      label:
        parked.length === 1
          ? resolve(msg("Also stops 1 thread waiting on you"))
          : resolve(msg`Also stops ${{ count: parked.length }} threads waiting on you`),
      tone: "info",
      items: parked.slice(0, LISTED_THREAD_LIMIT).map((thread) => ({
        title: thread.title,
        ...(thread.project === null ? {} : { detail: thread.project }),
      })),
    });
  }
  const restart = resolve(msg("Restart"));
  if (affected.length === 0) {
    return { message, options: { initialFocus: "confirm", confirmLabel: restart } };
  }
  if (working.length === 0) {
    return { message, options: { confirmLabel: restart, affected } };
  }
  return {
    message,
    options: {
      variant: "destructive",
      confirmLabel: restart,
      armedConfirmLabel: resolve(msg("Interrupt and restart?")),
      affected,
    },
  };
}

export function getDesktopUpdateActionError(
  result: DesktopUpdateActionResult,
  expectedVersion?: string,
  resolve: MessageResolver = mSource,
): string | null {
  if (!result.accepted) {
    return expectedVersion !== undefined && result.state.downloadedVersion !== expectedVersion
      ? getDesktopUpdateButtonTooltip(result.state, resolve)
      : null;
  }
  if (result.completed) return null;
  if (typeof result.state.message !== "string") return null;
  const message = result.state.message.trim();
  return message.length > 0 ? message : null;
}

/**
 * macOS can refuse the restart after installUpdate resolves; the desktop then reports it as a
 * later state with errorContext "install". Success quits the app, so this never resolves then.
 */
export async function installDesktopUpdate(
  bridge: Pick<DesktopBridge, "installUpdate" | "onUpdateState">,
  expectedVersion?: string,
): Promise<DesktopUpdateActionResult> {
  let awaitingFailure = false;
  let reportFailure: (state: DesktopUpdateState) => void = () => {};
  const failure = new Promise<DesktopUpdateState>((resolve) => {
    reportFailure = resolve;
  });
  const unsubscribe = bridge.onUpdateState((state) => {
    if (awaitingFailure && state.errorContext === "install") reportFailure(state);
  });
  try {
    const result = await bridge.installUpdate(expectedVersion);
    if (!result.accepted || result.completed || getDesktopUpdateActionError(result) !== null) {
      return result;
    }
    awaitingFailure = true;
    return { ...result, state: await failure };
  } finally {
    unsubscribe();
  }
}

export function canCheckForUpdate(state: DesktopUpdateState | null): boolean {
  if (!state) return false;
  return (
    state.status !== "checking" && state.status !== "downloading" && state.status !== "disabled"
  );
}

/** `managedDenial` is this machine's policy refusing updates (`managedUpdatesDenial`); it wins. */
export function getDesktopUpdateDisabledReason(
  state: Pick<DesktopUpdateState, "enabled" | "status" | "message"> | null,
  managedDenial?: string,
  resolve: MessageResolver = mSource,
): string | null {
  if (managedDenial !== undefined) return managedDenial;
  if (!state || state.status !== "disabled") return null;
  return (
    state.message?.trim() || resolve(msg("Automatic updates are not available in this build."))
  );
}

export function getDesktopUpdateIdleTooltip(
  state: DesktopUpdateState | null,
  managedDenial?: string,
  resolve: MessageResolver = mSource,
) {
  const disabledReason = getDesktopUpdateDisabledReason(state, managedDenial, resolve);
  if (disabledReason) {
    return { title: resolve(msg("Updates unavailable")), detail: disabledReason };
  }
  return {
    title: resolve(msg("Check for updates")),
    // A failed check leaves no offer to show, so the idle button says why.
    detail: state?.status === "error" ? getDesktopUpdateButtonTooltip(state, resolve) : null,
  };
}
