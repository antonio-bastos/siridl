"use client";

import React, { useId, useState } from "react";
import { cn } from "@/lib/utils";

export type SegmentOption = {
  value: string;
  label: string;
  shortLabel?: string;
  activeClassName?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
};

export const SegmentedControl: React.FC<{
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  options: readonly SegmentOption[];
  disabled?: boolean;
  className?: string;
  labelClassName?: string;
}> = ({ id, value, onChange, onBlur, options, disabled, className, labelClassName }) => {
  const index = options.findIndex((option) => option.value === value);
  const active = index >= 0 ? options[index] : undefined;
  const buttons = React.useRef<(HTMLButtonElement | null)[]>([]);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);

  React.useLayoutEffect(() => {
    const measure = () => {
      const chosen = buttons.current[index];
      setBox(chosen ? { left: chosen.offsetLeft, width: chosen.offsetWidth } : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const button of buttons.current) if (button) observer.observe(button);
    return () => observer.disconnect();
  }, [index, options.length]);

  return (
    <div id={id} role="group" className={cn("relative flex h-9 w-full items-stretch gap-1 rounded-xl border border-border/80 bg-muted/90 p-1 dark:bg-muted/40", className)}>
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-1 left-1 rounded-lg border transition-[transform,width,opacity,background-color,border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none",
          active
            ? (active.activeClassName ??
                "border-border bg-white shadow-sm ring-1 ring-black/5 dark:border-zinc-700 dark:bg-zinc-900 dark:ring-white/10")
            : "opacity-0",
        )}
        style={
          box
            ? { width: box.width, transform: `translateX(${box.left - 4}px)` }
            : { width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${Math.max(index, 0) * 100}%)` }
        }
      />
      {options.map((option, i) => {
        const chosen = i === index;
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttons.current[i] = node;
            }}
            type="button"
            aria-pressed={chosen}
            disabled={disabled}
            onBlur={onBlur}
            onClick={() => {
              if (!chosen) onChange(option.value);
            }}
            className={cn(
              "relative z-10 flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium whitespace-nowrap transition-colors duration-200 outline-none sm:px-2.5 sm:text-sm",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
              i > 0 && "before:absolute before:inset-y-1.5 before:-left-0.5 before:w-px before:bg-border/70 before:transition-opacity before:duration-200",
              (chosen || i === index + 1) && "before:opacity-0",
              !chosen && "hover:text-foreground",
              chosen ? cn(option.activeClassName, "border-0 bg-transparent font-semibold text-foreground shadow-none dark:bg-transparent") : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span className={cn("shrink-0", chosen && "text-primary")}>{option.icon}</span>
            {option.shortLabel ? (
              <>
                <span className={cn("truncate sm:hidden", labelClassName)}>{option.shortLabel}</span>
                <span className={cn("hidden truncate sm:inline", labelClassName)}>{option.label}</span>
              </>
            ) : labelClassName ? (
              <span className={cn("truncate", labelClassName)}>{option.label}</span>
            ) : (
              <span className="truncate">{option.label}</span>
            )}
            {option.badge}
          </button>
        );
      })}
    </div>
  );
};
