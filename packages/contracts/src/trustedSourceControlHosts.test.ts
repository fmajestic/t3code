import { expect, it } from "vite-plus/test";
import * as Schema from "effect/Schema";

import { ServerSettings } from "./settings.ts";

const decodeServerSettings = Schema.decodeUnknownSync(ServerSettings);

it("drops bad trusted host entries alone and lower-cases the hosts", () => {
  const settings = decodeServerSettings({
    branchNamePrefix: "fm",
    trustedSourceControlHosts: {
      "Git.Example.Test": "gitlab",
      "code.example.test:8443": "github",
      "number.example.test": 3,
      "label.example.test": "Not A Kind",
    },
  });
  expect(settings.branchNamePrefix).toBe("fm");
  expect(settings.trustedSourceControlHosts).toEqual({
    "git.example.test": "gitlab",
    "code.example.test:8443": "github",
  });
});
