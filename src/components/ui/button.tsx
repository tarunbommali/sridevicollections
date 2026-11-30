import type { ButtonHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/utils";

const baseClass = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-none text-[length:var(--storefront-control-size,14px)] leading-[1.3] font-medium uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0";

const variants = {
  default: "bg-primary text-primary-foreground hover:bg-primary-hover",
  whatsapp: "bg-whatsapp text-primary-foreground hover:bg-success-text",
  outline: "border border-border bg-background hover:bg-accent hover:text-accent-foreground",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  ghost: "hover:bg-accent hover:text-accent-foreground",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
};

const sizes = {
  default: "min-h-11 px-5 py-2",
  sm: "min-h-9 px-3 text-xs",
  lg: "min-h-12 px-7 text-[length:var(--storefront-control-size,14px)]",
  icon: "size-11",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  variant?: keyof typeof variants | null;
  size?: keyof typeof sizes | null;
}

export function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(baseClass, variant && variants[variant], size && sizes[size], className)}
      {...props}
    />
  );
}
