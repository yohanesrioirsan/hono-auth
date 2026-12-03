import { createMiddleware } from "hono/factory";
import { verifyAccessToken } from "../lib/token";
import { AppEnv } from "../types";
import { string } from "zod";

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  const match = /^Bearer ([^\s]+)$/i.exec(header);

  if (!match) {
    c.header("WWW-Authenticate", "Bearer");
    return c.json(
      {
        error: { code: "UNAUTHORIZED" },
      },
      401,
    );
  }

  let userId: string;

  try {
    userId = await verifyAccessToken(match[1]!);
  } catch {
    c.header("WWW-Authenticate", "Bearer");
    return c.json({ error: { code: "INVALID_TOKEN" } }, 401);
  }

  c.set("userId", userId);
  await next();
});
