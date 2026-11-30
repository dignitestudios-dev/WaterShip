"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatNumberWithCommas, parseRawNumber } from "@/lib/formatters";

export interface FormattedNumberInputProps {
  id?: string;
  name?: string;
  value?: string | number | null;
  onChange?: (rawValue: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  isCurrency?: boolean;
  hasError?: boolean;
}

export const FormattedNumberInput = React.forwardRef<HTMLInputElement, FormattedNumberInputProps>(
  (
    {
      id,
      name,
      value,
      onChange,
      onBlur,
      disabled = false,
      placeholder,
      className,
      isCurrency = false,
      hasError = false,
    },
    ref
  ) => {
    const inputRef = React.useRef<HTMLInputElement | null>(null);

    const getDisplayString = React.useCallback(
      (val: string | number | null | undefined): string => {
        if (val === undefined || val === null || val === "") return "";
        return formatNumberWithCommas(val, { isCurrency });
      },
      [isCurrency]
    );

    const [displayVal, setDisplayVal] = React.useState<string>(() => getDisplayString(value));

    React.useEffect(() => {
      const formatted = getDisplayString(value);
      setDisplayVal((prev) => {
        const currentRaw = parseRawNumber(prev);
        const incomingRaw = parseRawNumber(value);
        if (currentRaw !== incomingRaw) {
          return formatted;
        }
        return prev;
      });
    }, [value, getDisplayString]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) return;
      const target = e.target;
      const rawInput = target.value;
      const cursor = target.selectionStart || 0;

      // Count digits before cursor
      const digitsBefore = rawInput.slice(0, cursor).replace(/\D/g, "").length;

      // Clean non-allowed characters
      let cleanInput = rawInput.replace(/[$,]/g, "").trim();
      const parts = cleanInput.split(".");
      if (parts.length > 2) {
        cleanInput = `${parts[0]}.${parts.slice(1).join("")}`;
      }

      if (cleanInput === "" || cleanInput === "$") {
        setDisplayVal("");
        if (onChange) onChange("");
        return;
      }

      const formatted = formatNumberWithCommas(cleanInput, { isCurrency });
      setDisplayVal(formatted);

      const rawNumeric = parseRawNumber(cleanInput);
      if (onChange) {
        onChange(rawNumeric);
      }

      // Restore cursor position
      requestAnimationFrame(() => {
        if (!target) return;
        let newCursor = 0;
        let countedDigits = 0;

        for (let i = 0; i < formatted.length; i++) {
          if (countedDigits === digitsBefore) {
            newCursor = i;
            break;
          }
          if (/\d/.test(formatted[i])) {
            countedDigits++;
          }
          newCursor = i + 1;
        }

        if (isCurrency && newCursor < 1 && formatted.length > 0) {
          newCursor = 1;
        }

        target.setSelectionRange(newCursor, newCursor);
      });
    };

    return (
      <Input
        ref={(node) => {
          inputRef.current = node;
          if (typeof ref === "function") {
            ref(node);
          } else if (ref && "current" in ref) {
            (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
          }
        }}
        id={id}
        name={name}
        type="text"
        inputMode="decimal"
        disabled={disabled}
        placeholder={placeholder || (isCurrency ? "$0.00" : "0")}
        value={displayVal}
        onChange={handleChange}
        onBlur={onBlur}
        className={cn(
          "bg-white/15 border-none rounded-[7px] text-white font-medium placeholder:text-white/50 h-[40px]! w-full min-w-0 max-w-full",
          hasError && "ring-1 ring-red-400 bg-red-500/10",
          disabled && "cursor-not-allowed opacity-60",
          className
        )}
      />
    );
  }
);

FormattedNumberInput.displayName = "FormattedNumberInput";
