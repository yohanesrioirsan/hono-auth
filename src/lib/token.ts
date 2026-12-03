import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { env } from "../config/env";

const key = new TextEncoder().encode(env.JWT_SECRET);

export async function issueAccessToken(userId: string) {
  return new SignJWT({ token_use: "access" })
    .setProtectedHeader({
      alg: "HS256",
      typ: "JWT",
    })
    .setSubject(userId)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("15m")
    .setJti(crypto.randomUUID())
    .sign(key);
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, key, {
    algorithms: ["HS256"],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    requiredClaims: ["sub", "exp", "iat", "jti"],
  });

  if (payload.token_use !== "access") throw new Error("Wrong token type");

  return z.string().uuid().parse(payload.sub);
}
