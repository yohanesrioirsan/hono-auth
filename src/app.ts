import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import { authRoutes } from "./modules/auth/auth.routes";
import { AppError } from "./lib/error";
import type { AppEnv } from "./types";

export const app = new Hono<AppEnv>();

app.use("*", secureHeaders());

app.use(
  "/auth/*",
  bodyLimit({
    maxSize: 16 * 1024,
  }),
);

app.get("/health", (c) => c.json({ status: "ok" }));

app.route("/auth", authRoutes);

app.notFound((c) =>
  c.json(
    {
      error: { code: "NOT_FOUND" },
    },
    404,
  ),
);

app.onError((err, c) => {
  if (err instanceof AppError) {
    if (err.status === 401) c.header("WWW-Authenticate", "Bearer");

    return c.json(
      {
        error: {
          code: err.code,
          message: err.message,
        },
      },
      err.status,
    );
  }

  if (err instanceof HTTPException) return err.getResponse();
  console.error("Unhandled request error", err.name);
  return c.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Internal Server Error",
      },
    },
    500,
  );
});
