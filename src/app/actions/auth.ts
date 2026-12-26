"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { clearSessionCookie, createSessionCookie } from "@/lib/session";

// Precomputed bcrypt cost-12 hash used to equalize timing when email is not found
const DUMMY_BCRYPT_HASH =
  "$2b$12$C6UzMDM.H6dfI/f/IKcEeO6Q4rH4N6J8hR3nF6vL5wQ9zX2yK1m7a";

export interface LoginState {
  error?: string;
}

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "invalidCredentials" };
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  const hashToCompare = user?.passwordHash ?? DUMMY_BCRYPT_HASH;
  const isValid = await bcrypt.compare(password, hashToCompare);

  if (!user || !user.active || !isValid) {
    return { error: "invalidCredentials" };
  }

  await createSessionCookie({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}
