import { cache } from "react";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

const getCachedSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

export async function getRequiredSession() {
  const session = await getCachedSession();
  if (!session) redirect("/sign-in");
  return session;
}

export async function getOptionalSession() {
  return getCachedSession();
}
