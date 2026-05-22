"use strict";

import os from "node:os";
import { eventPipe, server, startServer } from "./server";
import { Logger } from "./RemoteLogger";
import { GameConfig } from "./host-files/GameConfig";
import { GameLogWatcher } from "./host-files/GameLogWatcher";
import { HttpProxy } from "./proxy";
import { FileWriter } from "./host-files/FileWriter";
import { createNodeHostEnv } from "./host-env";
import type { UpdateInfo } from "../../ipc/types";

class NativeUpdater {
  info: UpdateInfo = { state: "initial" };

  constructor() {
    eventPipe.onEventAnyClient("CLIENT->MAIN::user-action", ({ action }) => {
      if (action === "check-for-update") {
        this.info = { state: "update-not-available", checkedAt: Date.now() };
        eventPipe.sendEventTo("broadcast", {
          name: "MAIN->CLIENT::updater-state",
          payload: this.info,
        });
      }
    });
  }

  checkAtStartup() {}
}

async function main() {
  const env = createNodeHostEnv();
  const logger = new Logger(eventPipe);
  const updater = new NativeUpdater();
  const gameConfig = new GameConfig(eventPipe, logger, env);
  const fileWriter = new FileWriter(eventPipe, logger, env);
  const gameLogWatcher = new GameLogWatcher(eventPipe, logger, fileWriter, env);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _httpProxy = new HttpProxy(server, logger, env);

  eventPipe.onEventAnyClient("CLIENT->MAIN::update-host-config", (cfg) => {
    gameLogWatcher.restart(cfg.clientLog ?? "", cfg.readClientLog);
    gameConfig.readConfig(cfg.gameConfig ?? "");
    updater.checkAtStartup();
    fileWriter.restart(cfg.libraryAlpha, cfg.libraryOutputPath);
  });

  process.addListener("uncaughtException", (err) => {
    logger.write(`error [uncaughtException] ${err.message}, ${err.stack}`);
  });
  process.addListener("unhandledRejection", (reason) => {
    logger.write(`error [unhandledRejection] ${(reason as Error).stack}`);
  });

  const port = await startServer(updater, logger, env, {
    supportsGlobalShortcuts: false,
    supportsOverlayAttach: false,
    supportsOcr: false,
    hostType: "native",
  });
  logger.write(`info ${os.type()} ${os.release()} / v${env.getVersion()}`);
  logger.write(`info Native backend started on port ${port}`);
}

main();
