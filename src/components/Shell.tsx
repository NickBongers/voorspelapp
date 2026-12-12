import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  title: string;
  subtitle?: string;
  back?: string | (() => void);
  actions?: ReactNode;
  children: ReactNode;
}

export default function Shell({ title, subtitle, back, actions, children }: Props) {
  const nav = useNavigate();
  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-2xl space-y-5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <header className="flex items-center gap-2">
          {back && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Terug"
              onClick={() => (typeof back === "string" ? nav(back) : back())}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight truncate">{title}</h1>
            {subtitle && <p className="text-sm text-muted-foreground truncate">{subtitle}</p>}
          </div>
          <div className="flex gap-1">{actions}</div>
        </header>
        {children}
      </div>
    </div>
  );
}
