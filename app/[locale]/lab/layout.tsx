import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { labEnabled } from "@/lib/lab";
import "@/components/ornament/ornament.css";
import "./lab.css";

/* QP-0201A lab — exploration routes only. Removing app/[locale]/lab removes
 * every public trace of the prototype. On Vercel production it is a 404
 * unless QP_LAB_PUBLIC=1 (lib/lab.ts). */
export default function LabLayout({ children }: { children: ReactNode }) {
  if (!labEnabled()) notFound();
  // Lab copy is untranslated English on /en, /ar and /bn alike: declare it,
  // so assistive technology reads it as English (lab.css keeps its paragraph
  // direction LTR inside RTL layouts).
  return (
    <div lang="en" className="qp-lab">
      {children}
    </div>
  );
}
