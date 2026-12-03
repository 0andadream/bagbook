import Link from "next/link";

export function Header() {
  return (
    <header className="wrap top">
      <Link href="/" className="logo">
        <i aria-hidden /> Bagbook
      </Link>
      <nav className="nav">
        <Link href="/leaderboard">Leaderboard</Link>
        <Link href="/club">Holder club</Link>
        <span className="chip solid">Issue 2026</span>
      </nav>
    </header>
  );
}
