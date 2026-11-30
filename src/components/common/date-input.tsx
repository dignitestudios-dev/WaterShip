"use client";

import * as React from "react";
import { format, isValid } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDateInput, parseDateFromMMDDYYYY } from "@/lib/formatters";

export interface DateInputProps {
  id?: string;
  name?: string;
  value?: Date | string | null;
  onChange?: (date: Date | undefined, rawString: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  isDob?: boolean;
  hasError?: boolean;
  minDate?: Date;
  maxDate?: Date;
  calendarDisabled?: (date: Date) => boolean;
  captionLayout?: "dropdown" | "dropdown-months" | "dropdown-years" | "label";
  startMonth?: Date;
  endMonth?: Date;
}

export const DateInput = React.forwardRef<HTMLInputElement, DateInputProps>(
  (
    {
      id,
      name,
      value,
      onChange,
      onBlur,
      disabled = false,
      placeholder = "MM/DD/YYYY",
      className,
      isDob = false,
      hasError = false,
      calendarDisabled,
      captionLayout = "dropdown",
      startMonth = new Date(1900, 0),
      endMonth = new Date(),
    },
    ref
  ) => {
    const [isOpen, setIsOpen] = React.useState(false);

    // Format initial / incoming value into MM/DD/YYYY string
    const formatValueToString = React.useCallback((val: Date | string | null | undefined): string => {
      if (!val) return "";
      if (val instanceof Date && isValid(val)) {
        return format(val, "MM/dd/yyyy");
      }
      if (typeof val === "string") {
        const trimmed = val.trim();
        // If it's already MM/DD/YYYY
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
          return trimmed;
        }
        // If it's YYYY-MM-DD (e.g. from user profile or backend), avoid timezone shift
        if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
          const parts = trimmed.split("T")[0].split("-");
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10);
          const d = parseInt(parts[2], 10);
          if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
            return `${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}/${y}`;
          }
        }
        // Try parsing ISO or other date string
        const parsed = new Date(trimmed);
        if (isValid(parsed) && !isNaN(parsed.getTime())) {
          return format(parsed, "MM/dd/yyyy");
        }
        return trimmed;
      }
      return "";
    }, []);

    const [textValue, setTextValue] = React.useState<string>(() => formatValueToString(value));
    const prevTextRef = React.useRef<string>(textValue);

    // Sync when external value changes meaningfully
    React.useEffect(() => {
      const formatted = formatValueToString(value);
      setTextValue((prev) => {
        if (formatted !== prev && (!prev || formatted.length === 10)) {
          prevTextRef.current = formatted;
          return formatted;
        }
        return prev;
      });
    }, [value, formatValueToString]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) return;
      const inputStr = e.target.value;
      const formatted = formatDateInput(inputStr, prevTextRef.current);
      prevTextRef.current = formatted;
      setTextValue(formatted);

      if (!onChange) return;

      const digits = formatted.replace(/\D/g, "");
      if (digits.length === 8) {
        const parsedDate = parseDateFromMMDDYYYY(formatted);
        if (parsedDate) {
          onChange(parsedDate, formatted);
        } else {
          // Incomplete or invalid date
          onChange(new Date("invalid"), formatted);
        }
      } else if (digits.length === 0) {
        onChange(undefined, "");
      } else {
        // Still typing - pass undefined or invalid date so form state knows it is incomplete
        onChange(undefined, formatted);
      }
    };

    const handleSelectDate = (date: Date | undefined) => {
      if (date && isValid(date)) {
        const formatted = format(date, "MM/dd/yyyy");
        setTextValue(formatted);
        prevTextRef.current = formatted;
        if (onChange) {
          onChange(date, formatted);
        }
      } else {
        setTextValue("");
        prevTextRef.current = "";
        if (onChange) {
          onChange(undefined, "");
        }
      }
      setIsOpen(false);
    };

    // Current Date object for the Calendar picker
    const calendarSelectedDate: Date | undefined = React.useMemo(() => {
      if (value instanceof Date && isValid(value)) return value;
      if (typeof value === "string") {
        const d = parseDateFromMMDDYYYY(value) || new Date(value);
        if (isValid(d) && !isNaN(d.getTime())) return d;
      }
      const parsedFromText = parseDateFromMMDDYYYY(textValue);
      if (parsedFromText && isValid(parsedFromText)) return parsedFromText;
      return undefined;
    }, [value, textValue]);

    return (
      <div className="relative flex items-center w-full min-w-0 max-w-full">
        <Input
          ref={ref}
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          disabled={disabled}
          placeholder={placeholder}
          value={textValue}
          onChange={handleInputChange}
          onBlur={onBlur}
          maxLength={10}
          className={cn(
            "pr-11 w-full bg-white/15 border-none rounded-[7px] text-white font-medium text-[14px] leading-normal",
            "placeholder:text-[#E0E0E0]/60",
            "focus-visible:ring-1 focus-visible:ring-[#2186FF]",
            isDob && "text-white font-medium tracking-wide",
            hasError && "ring-1 ring-red-400 bg-red-500/10",
            disabled && "cursor-not-allowed opacity-60",
            className
          )}
        />

        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger
            render={
              <button
                type="button"
                disabled={disabled}
                tabIndex={-1}
                aria-label="Open calendar"
                className={cn(
                  "absolute right-3 top-1/2 -translate-y-1/2 p-1 text-white/70 hover:text-white transition-colors cursor-pointer",
                  disabled && "cursor-not-allowed opacity-50"
                )}
              />
            }
          >
            <CalendarIcon className="w-4 h-4" />
          </PopoverTrigger>
          <PopoverContent className="w-auto h-auto p-0 z-[70] shadow-2xl bg-[#034593] border border-white/20 text-white rounded-[15px] overflow-hidden" align="end" side="bottom" sideOffset={6}>
            <Calendar
              mode="single"
              selected={calendarSelectedDate}
              onSelect={handleSelectDate}
              disabled={calendarDisabled}
              captionLayout={captionLayout}
              startMonth={startMonth}
              endMonth={endMonth}
            />
          </PopoverContent>
        </Popover>
      </div>
    );
  }
);

DateInput.displayName = "DateInput";
