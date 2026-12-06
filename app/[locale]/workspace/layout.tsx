import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { workspaceEnabled } from "@/lib/workspace/gate";
import "./workspace.css";

/* QP-0202 §8 editorial workspace prototype. 404 unless QP_WORKSPACE=on, never
 * on Vercel production, and only against a database on this machine. English
 * only, like the lab. */
export const metadata: Metadata = { title: "Editorial workspace (local prototype)", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  if (!workspaceEnabled()) notFound();
  return <div lang="en" dir="ltr">{children}</div>;
}
