import Chip from "@/components/primitives/Chip";
import MonoLabel from "@/components/primitives/MonoLabel";
import Rule from "@/components/primitives/Rule";

export default function Footer() {
  return (
    <footer className="mt-24">
      <div className="wrap">
        <Rule weight="major" />
        <div className="grid gap-10 py-12 md:grid-cols-[1.2fr_.8fr]">
          <div>
            <p className="font-editorial text-[23px] italic leading-[1.35]">
              One principle. One incident. One thing you will not forget.
            </p>
            <p className="mt-3 max-w-[50ch] text-[14px] leading-[1.65] text-muted">
              Quranic Principles is a Journal of careful reading, honest questions, and cited sources.
            </p>
            <Chip as="a" href="mailto:subscribe@quranicprinciples.com" tone="solid" className="mt-5">
              Subscribe
            </Chip>
          </div>
          <div>
            <MonoLabel as="h2" className="text-signal">Reading standard</MonoLabel>
            <p className="mt-4 text-[13px] leading-[1.7] text-muted">
              An independent journal exploring Islamic texts through rigorous research and primary sources. We publish thoughtful analysis, not religious rulings—read critically, check our sources, and engage the tradition.
            </p>
            <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
              © {new Date().getFullYear()} Quranic Principles
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
