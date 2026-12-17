"use client";

import * as React from "react";
import { format, isValid } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDateInput, parseDateFromMMDDYYYY, parseStrictDate } from "@/lib/formatters";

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
        if (!trimmed) return "";
        // If it's already MM/DD/YYYY
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
          return trimmed;
        }
        // Only parse complete ISO / strict date strings; never feed partial input (e.g. "12/10/201") to `new Date()`
        const strict = parseStrictDate(trimmed);
        if (strict && isValid(strict)) {
          return format(strict, "MM/dd/yyyy");
        }
        return trimmed;
      }
      return "";
    }, []);

    const [textValue, setTextValue] = React.useState<string>(() => formatValueToString(value));
    const prevTextRef = React.useRef<string>(textValue);
    const lastEmittedRef = React.useRef<{
      active: boolean;
      raw: string;
      date: Date | undefined;
    }>({ active: false, raw: textValue, date: undefined });

    // Sync when external value changes meaningfully (without clobbering in-progress typing/backspacing)
    React.useEffect(() => {
      const emitted = lastEmittedRef.current;
      if (emitted.active) {
        const isEchoedRaw = typeof value === "string" && value === emitted.raw;
        const isEchoedDate = value instanceof Date && emitted.date instanceof Date && value.getTime() === emitted.date.getTime();
        const isEchoedEmpty = (value === undefined || value === null || value === "") && emitted.date === undefined;
        const isEchoedIsoOfEmittedDate =
          typeof value === "string" &&
          emitted.date instanceof Date &&
          isValid(emitted.date) &&
          formatValueToString(value) === emitted.raw;

        if (isEchoedRaw || isEchoedDate || isEchoedEmpty || isEchoedIsoOfEmittedDate) {
          return;
        }
      }

      lastEmittedRef.current.active = false;
      const formatted = formatValueToString(value);
      setTextValue((prev) => {
        if (formatted !== prev) {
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

      const digits = formatted.replace(/\D/g, "");
      let emittedDate: Date | undefined;
      let emittedRaw = formatted;

      if (digits.length === 8) {
        const parsedDate = parseDateFromMMDDYYYY(formatted);
        emittedDate = parsedDate ?? new Date("invalid");
      } else if (digits.length === 0) {
        emittedDate = undefined;
        emittedRaw = "";
      } else {
        emittedDate = undefined;
      }

      lastEmittedRef.current = { active: true, raw: emittedRaw, date: emittedDate };

      if (!onChange) return;
      onChange(emittedDate, emittedRaw);
    };

    const handleSelectDate = (date: Date | undefined) => {
      if (date && isValid(date)) {
        const formatted = format(date, "MM/dd/yyyy");
        setTextValue(formatted);
        prevTextRef.current = formatted;
        lastEmittedRef.current = { active: true, raw: formatted, date };
        if (onChange) {
          onChange(date, formatted);
        }
      } else {
        setTextValue("");
        prevTextRef.current = "";
        lastEmittedRef.current = { active: true, raw: "", date: undefined };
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
        const d = parseStrictDate(value);
        if (d && isValid(d)) return d;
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
