import type { ReactNode } from "react";
import MonoLabel from "./MonoLabel";

/** Contract §Layout: a mono label sits above every H2.
 * QP-0203 contrast correction (B-05, founder-approved principle, pending
 * F-05 sign-off): --deep instead of --signal. Signal on paper is 3.68:1 at
 * 11 px; deep on paper is about 11:1. Signal stays for focus and one CTA. */
export default function SectionLabel({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <MonoLabel as="p" className={`text-deep ${className}`}>
      {children}
    </MonoLabel>
  );
}
