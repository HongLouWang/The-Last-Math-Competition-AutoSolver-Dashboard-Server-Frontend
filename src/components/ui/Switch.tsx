import * as RadixSwitch from "@radix-ui/react-switch";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
  className?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  id,
  "aria-label": ariaLabel,
  className = "",
}: SwitchProps) {
  return (
    <RadixSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={[
        "inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer",
        "border-[var(--border-strong)] bg-[var(--bg-elevated)]",
        "data-[state=checked]:border-[var(--accent-primary)] data-[state=checked]:bg-[var(--accent-primary)]",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-info)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <RadixSwitch.Thumb
        className={[
          "block h-3.5 w-3.5 rounded-full transition-transform",
          "bg-[var(--fg-primary)] translate-x-0.5",
          "data-[state=checked]:bg-[var(--accent-primary-fg)] data-[state=checked]:translate-x-[18px]",
        ].join(" ")}
      />
    </RadixSwitch.Root>
  );
}
