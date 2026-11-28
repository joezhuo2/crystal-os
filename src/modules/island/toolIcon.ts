import { Bot, FileText, Globe, Pencil, Plug, Search, Terminal, Wrench, type LucideIcon } from "lucide-react";

const BY_NAME: Record<string, LucideIcon> = {
  bash: Terminal,
  powershell: Terminal,
  read: FileText,
  edit: Pencil,
  multiedit: Pencil,
  write: Pencil,
  notebookedit: Pencil,
  grep: Search,
  glob: Search,
  webfetch: Globe,
  websearch: Globe,
  agent: Bot,
  task: Bot,
};

export function toolIcon(tool: string): LucideIcon {
  const name = tool.trim().toLowerCase();
  return name.startsWith("mcp__") ? Plug : (BY_NAME[name] ?? Wrench);
}
