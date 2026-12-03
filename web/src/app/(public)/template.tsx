import type { ReactNode } from "react";

export default function PublicTemplate({ children }: { children: ReactNode }) {
  return (
    <div className="animate-in fade-in slide-in-from-bottom-1 duration-150 motion-reduce:animate-none">
      {children}
    </div>
  );
}
