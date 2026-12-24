import { HTMLAttributes, ReactNode } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] ${className}`.trim()}
      {...props}
    />
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, actions, className = "" }: CardHeaderProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 ${className}`.trim()}
    >
      <div className="min-w-0">
        <h2 className="m-0 text-[14px] leading-5 font-semibold text-[var(--fg-primary)]">{title}</h2>
        {subtitle ? (
          <p className="m-0 mt-0.5 text-[12px] leading-4 text-[var(--fg-secondary)]">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2 shrink-0">{actions}</div> : null}
    </div>
  );
}

export function CardBody({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`p-4 ${className}`.trim()} {...props} />;
}
