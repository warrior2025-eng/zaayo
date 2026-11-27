"use client";
// Shop pages ke liye: login nahi hai to /login pe bhejo
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/lib/auth";

export function useRequireShop() {
  const [session, ready] = useSession();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (ready && session?.role !== "shop") router.replace(`/login?role=shop&next=${encodeURIComponent(path)}`);
  }, [ready, session, router, path]);
  return ready && session?.role === "shop" ? session : null;
}
