import { string } from "zod";
import { db } from "../../db/client";

type PublicUser = {
  id: string;
  email: string;
};

type User = PublicUser & {
  password_hash: string;
};

export async function findByEmail(email: string) {
  const [user] = await db<User[]>`
        SELECT id, email, password_hash FROM users WHERE email = ${email}`;
  return user;
}

export async function findPublicById(id: string) {
  const [user] = await db<PublicUser[]>`
        SELECT id, email FROM users WHERE id = ${id}`;

  return user;
}

export async function createUser(email: string, hash: string) {
  const [user] = await db<PublicUser[]>`
    INSERT INTO users (email, password_hash) VALUES (${email}, ${hash})
    ON CONFLICT (email) DO NOTHING RETURNING id, email`;

  return user;
}
