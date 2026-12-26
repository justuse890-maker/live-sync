import { ReactNode, useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useNavigate } from "react-router";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { NotificationBell } from "./NotificationBell";
import { api } from "../lib/api";

type Props = {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  children: ReactNode;
};

export function Header({ title, subtitle, showBack, onBack, right }: Omit<Props, "children">) {
  const navigate = useNavigate();
  const [initials, setInitials] = useState("U");

  useEffect(() => {
    (async () => {
      try {
        const session = await api.session();
        const name = session?.user?.user_metadata?.name || session?.user?.email?.split("@")[0] || "User";
        const parts = name.split(" ");
        const i = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : name.slice(0, 2).toUpperCase();
        setInitials(i);
      } catch { /* ignore */ }
    })();
  }, []);

  return (
    <div className="sticky top-0 z-20 bg-background/92 backdrop-blur-lg">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
        {showBack ? (
          <button onClick={onBack} aria-label="Go back" className="grid size-11 shrink-0 place-items-center rounded-full bg-muted hover:bg-muted/70">
            <ChevronLeft className="size-5" />
          </button>
        ) : (
          <button onClick={() => navigate("/profile")} aria-label="More" className="rounded-full active:scale-95 transition-transform">
            <Avatar className="size-10">
              <AvatarFallback className="bg-primary/10 text-primary">{initials}</AvatarFallback>
            </Avatar>
          </button>
        )}
        <div className="flex-1 min-w-0">
          {subtitle && <div className="text-xs text-muted-foreground mb-0.5" style={{ fontWeight: 500 }}>{subtitle}</div>}
          <h1 className="truncate tracking-[-0.035em]" style={{ fontSize: showBack ? 20 : 28, fontWeight: 750, lineHeight: 1.15 }}>{title}</h1>
        </div>
        {right ?? <NotificationBell />}
      </div>
    </div>
  );
}

export function Screen({ children }: { children: ReactNode }) {
  return <div className="flex-1 overflow-y-auto page-content">{children}</div>;
}
