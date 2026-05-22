import type { Server } from "http";
import type { Logger } from "./RemoteLogger";
import type { HostEnv } from "./host-env";

const PROXY_HOSTS = [
  { host: "www.pathofexile.com", official: true },
  { host: "ru.pathofexile.com", official: true },
  { host: "pathofexile.tw", official: true },
  { host: "poe.game.daum.net", official: true },
  { host: "jp.pathofexile.com", official: true },
  { host: "de.pathofexile.com", official: true },
  { host: "es.pathofexile.com", official: true },
  { host: "br.pathofexile.com", official: true },
  { host: "fr.pathofexile.com", official: true },
  { host: "poe.ninja", official: false },
  { host: "www.poeprices.info", official: false },
  // me :)
  { host: "api.exiledexchange2.dev", official: false },
];

// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class HttpProxy {
  constructor(
    server: Server,
    logger: Logger,
    env: HostEnv,
  ) {
    server.addListener("request", (req, res) => {
      if (!req.url?.startsWith("/proxy/")) return;
      const host = req.url.split("/", 3)[2];

      const official = PROXY_HOSTS.find(
        (entry) => entry.host === host,
      )?.official;
      if (official === undefined) return req.destroy();

      for (const key in req.headers) {
        if (
          key.startsWith("sec-") ||
          key === "host" ||
          key === "origin" ||
          key === "content-length"
        ) {
          // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
          delete req.headers[key];
        }
      }
      const proxyHeaders: Record<string, string> = {};
      for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === "string") {
          proxyHeaders[key] = value;
        } else if (Array.isArray(value)) {
          proxyHeaders[key] = value.join(", ");
        }
      }

      (async () => {
        try {
          const body =
            req.method === "GET" || req.method === "HEAD"
              ? undefined
              : (req as unknown as ReadableStream);
          const proxyRes = await fetch(
            "https://" + req.url!.slice("/proxy/".length),
            {
              method: req.method,
              headers: {
                ...proxyHeaders,
                "user-agent": env.getUserAgent(),
              },
              body,
              duplex: "half",
            } as RequestInit,
          );
          const headers = Object.fromEntries(proxyRes.headers.entries());
          delete headers["content-encoding"];
          res.writeHead(proxyRes.status, proxyRes.statusText, headers);
          if (proxyRes.body) {
            (proxyRes.body as unknown as NodeJS.ReadableStream).pipe(res);
          } else {
            res.end();
          }
        } catch (error) {
          logger.write(`error [proxy] ${(error as Error).message} (${host})`);
          res.destroy(error as Error);
        }
      })();
    });
  }
}
