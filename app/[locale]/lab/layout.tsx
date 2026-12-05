import type { ReactNode } from "react";
import "@/components/ornament/ornament.css";
import "./lab.css";

/* QP-0201A lab — exploration routes only. Removing app/[locale]/lab removes
 * every public trace of the prototype. */
export default function LabLayout({ children }: { children: ReactNode }) {
  // Lab copy is untranslated English on /en, /ar and /bn alike: declare it,
  // so assistive technology reads it as English (lab.css keeps its paragraph
  // direction LTR inside RTL layouts).
  return (
    <div lang="en" className="qp-lab">
      {children}
    </div>
  );
}
