import { describe, expect, it } from "vite-plus/test";
import type { DesktopUpdateState } from "@t3tools/contracts";

import {
  getDesktopUpdateButtonTooltip,
  getDesktopUpdateActionError,
  installDesktopUpdate,
  resolveDesktopUpdateButtonAction,
  getDesktopUpdateInstallConfirmation,
} from "./desktopUpdate.logic";

const baseState: DesktopUpdateState = {
  enabled: true,
  status: "idle",
  channel: "latest",
  currentVersion: "1.0.0",
  hostArch: "x64",
  appArch: "x64",
  runningUnderArm64Translation: false,
  availableVersion: null,
  downloadedVersion: null,
  releaseNotes: [],
  omittedReleaseCount: 0,
  downloadPercent: null,
  checkedAt: null,
  message: null,
  errorContext: null,
  canRetry: false,
};

describe("desktop update button state", () => {
  it("explains a restart refused because the downloaded version changed", () => {
    const result = {
      accepted: false,
      completed: false,
      state: { ...baseState, status: "downloaded" as const, downloadedVersion: "1.2.0" },
    };
    expect(getDesktopUpdateActionError(result, "1.1.0")).toContain("1.2.0");
    expect(getDesktopUpdateActionError(result, "1.2.0")).toBeNull();
    expect(getDesktopUpdateActionError(result)).toBeNull();
  });

  it("keeps retry action available after a download error", () => {
    const state: DesktopUpdateState = {
      ...baseState,
      status: "error",
      availableVersion: "1.1.0",
      message: "network timeout",
      errorContext: "download",
      canRetry: true,
    };
    expect(resolveDesktopUpdateButtonAction(state)).toBe("download");
    expect(getDesktopUpdateButtonTooltip(state)).toContain("Click to retry");
  });

  it("reports an install the desktop refuses after accepting it", async () => {
    const downloaded: DesktopUpdateState = {
      ...baseState,
      status: "downloaded",
      availableVersion: "1.1.0",
      downloadedVersion: "1.1.0",
    };
    const failed: DesktopUpdateState = {
      ...downloaded,
      message: "OSStatus error -60006.",
      errorContext: "install",
      canRetry: true,
    };
    const listeners = new Set<(state: DesktopUpdateState) => void>();
    const emit = (state: DesktopUpdateState) => listeners.forEach((listener) => listener(state));
    const install = installDesktopUpdate({
      onUpdateState: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      installUpdate: async () => {
        // A retry's pre-install check can restore the previous failure before the restart starts.
        emit(failed);
        return { accepted: true, completed: false, state: downloaded };
      },
    });
    let settled = false;
    void install.then(() => {
      settled = true;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(false);
    emit(failed);
    const result = await install;
    expect(getDesktopUpdateActionError(result)).toBe("OSStatus error -60006.");
    expect(listeners.size).toBe(0);
  });

  it("prefers a newly available release over a stale downloaded version", () => {
    const state: DesktopUpdateState = {
      ...baseState,
      status: "available",
      availableVersion: "1.2.0",
      downloadedVersion: "1.1.0",
    };
    expect(resolveDesktopUpdateButtonAction(state)).toBe("download");
  });
});

describe("getDesktopUpdateInstallConfirmation", () => {
  const state = { availableVersion: "1.2.0", downloadedVersion: "1.2.0" };
  const now = Date.parse("2026-11-17T12:00:00Z");
  const thread = (title: string, needsUser = false, continues = true) => ({
    title,
    project: "t3code",
    startedAt: "2026-11-17T11:48:00Z",
    needsUser,
    continues,
  });

  it("asks plainly and focuses Restart when no thread is running", () => {
    expect(getDesktopUpdateInstallConfirmation(state, [], now)).toEqual({
      message: "Restart T3 Code to install the update?\n1.2.0",
      options: { initialFocus: "confirm", confirmLabel: "Restart" },
    });
  });

  it("splits working threads from ones waiting on the user and caps each list", () => {
    const working = ["a", "b", "c", "d", "e", "f"].map((title) => thread(title));
    const { options } = getDesktopUpdateInstallConfirmation(
      state,
      [...working, thread("asks", true)],
      now,
    );
    expect(options.variant).toBe("destructive");
    expect(options.armedConfirmLabel).toBe("Interrupt and restart?");
    expect(options.affected?.map((group) => group.label)).toEqual([
      "Interrupts 6 threads at work",
      "Also stops 1 thread waiting on you",
    ]);
    expect(options.affected?.[0]?.items).toHaveLength(5);
    expect(options.affected?.[0]?.items[0]).toEqual({ title: "a", detail: "t3code · 12m" });
    expect(options.affected?.[1]?.items).toEqual([{ title: "asks", detail: "t3code" }]);
  });

  it("needs one click when every thread is only waiting on the user", () => {
    const { options } = getDesktopUpdateInstallConfirmation(state, [thread("asks", true)], now);
    expect(options.variant).toBeUndefined();
    expect(options.armedConfirmLabel).toBeUndefined();
    expect(options.initialFocus).toBeUndefined();
  });
});
