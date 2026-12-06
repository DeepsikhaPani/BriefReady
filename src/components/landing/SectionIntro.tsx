import { Reveal } from "@/components/landing/Reveal";
export function SectionIntro({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <Reveal className="max-w-2xl">
      <h2 id={id} className="text-[clamp(1.75rem,3.4vw,2.5rem)] leading-[1.12] font-semibold tracking-[-0.02em] text-balance text-ink">
        {title}
      </h2>
      {children && <p className="mt-4 text-[17px] leading-relaxed text-graphite">{children}</p>}
    </Reveal>
  );
}
