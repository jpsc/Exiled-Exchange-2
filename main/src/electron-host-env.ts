import { app } from "electron";
import type { HostEnv } from "./host-env";

export const electronHostEnv: HostEnv = {
  getPath(name) {
    return app.getPath(name);
  },
  getVersion() {
    return app.getVersion();
  },
  getUserAgent() {
    return app.userAgentFallback;
  },
  exit(code) {
    process.exit(code);
  },
};
