import * as RadixTabs from "@radix-ui/react-tabs";
import { ComponentPropsWithoutRef } from "react";

export const Tabs = RadixTabs.Root;

export function TabsList({
  className = "",
  ...props
}: ComponentPropsWithoutRef<typeof RadixTabs.List>) {
  return (
    <RadixTabs.List
      className={`inline-flex w-full items-center gap-1 border-b border-[var(--border-subtle)] ${className}`.trim()}
      {...props}
    />
  );
}

export function TabsTrigger({
  className = "",
  ...props
}: ComponentPropsWithoutRef<typeof RadixTabs.Trigger>) {
  return (
    <RadixTabs.Trigger
      className={[
        "inline-flex items-center gap-1.5 px-3 py-2 -mb-px text-[13px] leading-[18px] font-medium whitespace-nowrap cursor-pointer transition-colors",
        "border-b-2 border-transparent text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]",
        "data-[state=active]:border-[var(--accent-info)] data-[state=active]:text-[var(--fg-primary)]",
        "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-info)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}

export function TabsContent({
  className = "",
  ...props
}: ComponentPropsWithoutRef<typeof RadixTabs.Content>) {
  return <RadixTabs.Content className={`focus:outline-none ${className}`.trim()} {...props} />;
}
