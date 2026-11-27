"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearSession, useSession } from "@/lib/auth";

export default function Header() {
  const [session] = useSession();
  const path = usePathname();
  const router = useRouter();

  const customerLinks = [
    { href: "/", label: "Bags" },
    { href: "/orders", label: "Mere orders" },
  ];
  const shopLinks = [
    { href: "/shop", label: "Dashboard" },
    { href: "/shop/new-bag", label: "🎙️ Naya bag" },
    { href: "/shop/verify", label: "QR verify" },
    { href: "/shop/zaayo-sense", label: "ZaayoSense" },
    { href: "/shop/donations", label: "Donations" },
  ];
  const links = session?.role === "shop" ? shopLinks : customerLinks;

  return (
    <header className="sticky top-0 z-[1000] border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link href={session?.role === "shop" ? "/shop" : "/"} className="flex items-baseline gap-2">
          <span className="text-2xl font-extrabold tracking-tight text-brand">
            Zaayo<span className="text-accent">.</span>
          </span>
          <span className="hidden text-xs font-medium text-stone-500 sm:inline">Kuch bhi zaaya nahi.</span>
        </Link>
        <div className="flex items-center gap-2 text-sm">
          {session ? (
            <>
              <span className="hidden text-stone-500 md:inline">
                {session.role === "shop" ? session.name : `📱 ${session.phone}`}
              </span>
              <button
                className="btn-ghost px-3 py-1.5"
                onClick={() => {
                  clearSession();
                  router.push("/");
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <Link href="/login" className="btn-primary px-3 py-1.5">
              Login
            </Link>
          )}
        </div>
      </div>
      <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 pb-2 text-sm">
        {links.map((l) => {
          const active = l.href === "/" || l.href === "/shop" ? path === l.href : path.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 font-medium ${
                active ? "bg-brand text-white" : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              {l.label}
            </Link>
          );
        })}
        {!session && (
          <Link href="/login?role=shop" className="whitespace-nowrap rounded-full px-3 py-1.5 font-medium text-accent hover:bg-accent-light">
            Shop wale yahan →
          </Link>
        )}
      </nav>
    </header>
  );
}
