/**
 * Formatting utilities for dates, numbers, and currency inputs
 */

/**
 * Formats a typed date string into MM/DD/YYYY while typing.
 * Automatically inserts '/' after MM and DD.
 */
export const formatDateInput = (value: string, prevValue: string = ""): string => {
  if (!value) return "";

  // If user is deleting and removed a slash (e.g. was "11/" and became "11")
  if (prevValue && prevValue.endsWith("/") && value === prevValue.slice(0, -1)) {
    return value.slice(0, -1);
  }

  // Extract only digits up to 8 characters (MMDDYYYY)
  const digits = value.replace(/\D/g, "").slice(0, 8);
  const prevDigits = prevValue.replace(/\D/g, "").slice(0, 8);
  const isTypingForward = digits.length > prevDigits.length;

  if (digits.length === 0) return "";
  if (digits.length < 2) return digits;
  if (digits.length === 2) {
    return isTypingForward ? `${digits}/` : digits;
  }
  if (digits.length < 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  if (digits.length === 4) {
    return isTypingForward
      ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/`
      : `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
};

/**
 * Parses MM/DD/YYYY or ISO date string into a Date object if valid, else null
 */
export const parseDateFromMMDDYYYY = (value: string): Date | null => {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 8) return null;

  const month = parseInt(digits.slice(0, 2), 10);
  const day = parseInt(digits.slice(2, 4), 10);
  const year = parseInt(digits.slice(4, 8), 10);

  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  if (year < 1900 || year > 2100) return null;

  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  ) {
    return date;
  }
  return null;
};

/**
 * Strictly parses a complete MM/DD/YYYY or ISO date string into a Date object.
 * Unlike `new Date(str)`, this rejects partial strings like "12/10/201" or "12/1".
 */
export const parseStrictDate = (value: string): Date | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return parseDateFromMMDDYYYY(trimmed);
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split("-").map((p) => parseInt(p, 10));
    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null;
    const date = new Date(y, m - 1, d);
    if (date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d) {
      return date;
    }
    return null;
  }

  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const date = new Date(trimmed);
    if (!isNaN(date.getTime()) && date.getFullYear() >= 1900 && date.getFullYear() <= 2100) {
      return date;
    }
    return null;
  }

  return null;
};

/**
 * Formats a number with comma thousands separators, optional currency prefix ($),
 * preserving decimal points and trailing decimals while typing.
 */
export const formatNumberWithCommas = (
  value: string | number | null | undefined,
  options?: { isCurrency?: boolean }
): string => {
  if (value === undefined || value === null) return "";
  const str = String(value).trim();
  if (!str) return "";

  const isCurrency = options?.isCurrency ?? false;

  // Remove existing dollar signs and commas
  let clean = str.replace(/[$,]/g, "").trim();
  if (!clean) return "";

  const isNegative = clean.startsWith("-");
  if (isNegative) clean = clean.slice(1);

  const parts = clean.split(".");
  const integerPart = parts[0].replace(/\D/g, "");

  // If user only typed '.' or has nothing in integer part
  if (integerPart === "" && parts.length === 1) {
    return "";
  }

  const formattedInteger = integerPart
    ? integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
    : "0";

  let result = formattedInteger;
  if (parts.length > 1) {
    // Keep decimal digits as typed
    const decimalPart = parts.slice(1).join("").replace(/\D/g, "");
    result = `${formattedInteger}.${decimalPart}`;
  }

  if (isNegative) {
    result = `-${result}`;
  }

  if (isCurrency) {
    return `$${result}`;
  }

  return result;
};

/**
 * Strips dollar sign and commas to get clean raw number or numeric string.
 */
export const parseRawNumber = (value: string | number | null | undefined): string => {
  if (value === undefined || value === null) return "";
  const str = String(value).trim();
  if (!str) return "";
  return str.replace(/[$,]/g, "").trim();
};
