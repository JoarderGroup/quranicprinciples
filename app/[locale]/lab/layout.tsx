import type { ReactNode } from "react";
import "@/components/ornament/ornament.css";

/* QP-0201A lab — exploration routes only. Removing app/[locale]/lab removes
 * every public trace of the prototype. */
export default function LabLayout({ children }: { children: ReactNode }) {
  return children;
}
