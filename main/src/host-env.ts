import os from "node:os";
import path from "node:path";

export interface HostEnv {
  getPath(name: "userData" | "documents" | "home" | "appData"): string;
  getVersion(): string;
  getUserAgent(): string;
  exit(code: number): never;
}

export function createNodeHostEnv(appName = "exiled-exchange-2"): HostEnv {
  const home = os.homedir();
  const userData = process.env.XDG_DATA_HOME
    ? path.join(process.env.XDG_DATA_HOME, appName)
    : path.join(home, ".local", "share", appName);
  const appData = process.env.XDG_CONFIG_HOME
    ? process.env.XDG_CONFIG_HOME
    : path.join(home, ".config");
  const documents = path.join(home, "Documents");
  const version = process.env.EE2_VERSION ?? "0.0.0-native";
  const ua = `ExiledExchange2/${version} (native-host)`;

  return {
    getPath(name) {
      if (name === "userData") return userData;
      if (name === "documents") return documents;
      if (name === "appData") return appData;
      return home;
    },
    getVersion() {
      return version;
    },
    getUserAgent() {
      return ua;
    },
    exit(code) {
      process.exit(code);
    },
  };
}
