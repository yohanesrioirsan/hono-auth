import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { registerSchema, loginSchema } from "./auth.schema";
import { register, login } from "./auth.service";
import { findPublicById } from "../users/user.repository";
import { requireAuth } from "../../middleware/auth";
import type { AppEnv } from "../../types";

export const authRoutes = new Hono<AppEnv>();

authRoutes.post("/register", zValidator("json", registerSchema), async (c) =>
  c.json(
    {
      user: await register(c.req.valid("json")),
    },
    201,
  ),
);

authRoutes.post("/login", zValidator("json", loginSchema), async (c) => {
  c.header("Cache-Control", "no-store");
  return c.json(await login(c.req.valid("json")));
});

authRoutes.get("/me", requireAuth, async (c) => {
  const user = await findPublicById(c.get("userId"));

  if (!user) {
    c.header("WWW-Authenticate", "Bearer");
    return c.json(
      {
        error: { code: "UNAUTHORIZED" },
      },
      401,
    );
  }

  c.header("Cache-Control", "no-store");
  return c.json({ user });
});
