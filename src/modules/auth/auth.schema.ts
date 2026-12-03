import { z } from "zod";

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().max(128);

export const registerSchema = z
  .object({
    email,
    password: password.min(15),
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    password: password.min(1),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
