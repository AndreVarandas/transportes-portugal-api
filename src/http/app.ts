import { createHash, timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import type { DatabaseSync } from "node:sqlite";
import { createLiveFleet } from "./live-fleet";
import { createDocs } from "./docs";
import { createV2 } from "./v2";

export function createApp(db: DatabaseSync, tokenDigest?: Buffer) {
  const app = new Hono();
  app.route("/", createDocs(tokenDigest !== undefined));
  if (tokenDigest) {
    app.use("/api/v2/*", async (c, next) => {
      const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(
        c.req.header("Authorization") ?? "",
      );
      if (match) {
        const suppliedDigest = createHash("sha256").update(match[1]).digest();
        if (timingSafeEqual(suppliedDigest, tokenDigest)) {
          return next();
        }
      }
      c.header("WWW-Authenticate", 'Bearer realm="transportes-portugal"');
      c.header("Cache-Control", "no-store");
      return c.json({ error: "Unauthorized" }, 401);
    });
  }
  app.route("/api/v2", createLiveFleet(db));
  app.route("/api/v2", createV2(db));
  app.get("/health", (c) => c.json({ status: "ok" }));
  return app;
}
