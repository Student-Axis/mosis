import { BarChart3 } from "lucide-react";

export function EmptyState({ message }: { message: string }) {
  return <div className="empty-state"><BarChart3 size={22} /><span>{message}</span></div>;
}
