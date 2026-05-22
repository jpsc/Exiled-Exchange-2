import fs from "fs/promises";
import path from "path";
import ini from "ini";
import { hotkeyToString, CodeToKey } from "../../../ipc/KeyToCode";
import { guessFileLocation } from "./utils";
import type { Logger } from "../RemoteLogger";
import type { ServerEvents } from "../server";
import type { HostEnv } from "../host-env";

function getPossiblePaths(env: HostEnv): string[] {
  if (process.platform === "win32") {
    return [
      path.join(
        env.getPath("documents"),
        "My Games\\Path of Exile 2\\poe2_production_Config.ini",
      ),
    ];
  }
  if (process.platform === "linux") {
    return [
      path.join(
        env.getPath("documents"),
        "My Games/Path of Exile 2/poe2_production_Config.ini",
      ),
      path.join(
        env.getPath("home"),
        ".local/share/Steam/steamapps/compatdata/2694490/pfx/drive_c/users/steamuser/Documents/My Games/Path of Exile 2/poe2_production_Config.ini",
      ),
    ];
  }
  if (process.platform === "darwin") {
    return [
      path.join(
        env.getPath("appData"),
        "Path of Exile 2/Preferences/poe2_production_Config.ini",
      ),
    ];
  }
  return [];
}

export class GameConfig {
  private _wantedPath: string | null = null;
  private _actualPath: string | null = null;
  get actualPath() {
    return this._actualPath;
  }

  private _showModsKey: string | null = null;
  get showModsKeyNullable() {
    return this._showModsKey;
  }

  get showModsKey() {
    return this._showModsKey ?? "Alt";
  }

  constructor(
    private server: ServerEvents,
    private logger: Logger,
    private env: HostEnv,
  ) {}

  async readConfig(filePath: string) {
    if (this._wantedPath !== filePath) {
      this._wantedPath = filePath;
      this._actualPath = null;
    } else {
      return;
    }

    if (!filePath.length) {
      const guessedPath = await guessFileLocation(getPossiblePaths(this.env));
      if (guessedPath != null) {
        filePath = guessedPath;
      } else {
        this.logger.write(
          "error [GameConfig] Failed to find game configuration file in the default location.",
        );
        return;
      }
    }

    try {
      let contents = await fs.readFile(filePath, {
        encoding: "utf-8",
        flag: "r",
      });
      contents = contents.trimStart(); // remove BOM
      const parsed = ini.parse(contents);

      this._showModsKey = this.parseConfigHotkey(
        parsed.ACTION_KEYS?.show_advanced_item_descriptions,
      );

      this._actualPath = filePath;
    } catch {
      this.logger.write(
        "error [GameConfig] Failed to read game configuration file.",
      );
    }
  }

  private parseConfigHotkey(cfgKey?: string): string | null {
    if (!cfgKey) return null;

    const [keyMain, keyMod] = cfgKey.split(" ");

    let key1: string;
    if (CodeToKey[keyMain]) {
      key1 = CodeToKey[keyMain];
    } else {
      this.logger.write(`error [GameConfig] Failed to read key: ${cfgKey}.`);
      return null;
    }

    let key2: string | undefined;
    if (keyMod) {
      if (keyMod === "1") {
        key2 = "Shift";
      } else if (keyMod === "2") {
        key2 = "Ctrl";
      } else if (keyMod === "3") {
        key2 = "Alt";
      } else {
        this.logger.write(
          `error [GameConfig] Failed to read modifier key: ${cfgKey}.`,
        );
        return null;
      }
    }

    return hotkeyToString(
      [key1],
      key2 === "Ctrl",
      key2 === "Shift",
      key2 === "Alt",
    );
  }
}
