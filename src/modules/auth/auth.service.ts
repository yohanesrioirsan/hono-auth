import { createUser, findByEmail } from "../users/user.repository";
import { AppError } from "../../lib/error";
import { issueAccessToken } from "../../lib/token";
import type { LoginInput, RegisterInput } from "./auth.schema";

const hashPassword = (password: string) =>
  Bun.password.hash(password, {
    algorithm: "argon2id",
    memoryCost: 65536,
    timeCost: 3,
  });

// One dummy hash per process.
const dummyHash = hashPassword(crypto.randomUUID());

export async function register(input: RegisterInput) {
  const hash = await hashPassword(input.password);
  const user = await createUser(input.email, hash);

  if (!user) throw new AppError(409, "EMAIL_EXISTS", "Email Unavailable");

  return user;
}

export async function login(input: LoginInput) {
  const user = await findByEmail(input.email);
  const valid = await Bun.password.verify(
    input.password,
    user?.password_hash ?? (await dummyHash),
  );

  if (!user || !valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid Credentials");
  }

  return {
    accessToken: await issueAccessToken(user.id),
    tokenType: "Bearer",
    expiresIn: 900,
  };
}
