"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { QuestionnaireQuestion, QuestionnaireOption, QuestionnaireSubstep } from "@/features/onboarding/types/onboarding.types";
import { format } from "date-fns";
import { CalendarIcon, Check, Mail, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/common/date-input";
import { FormattedNumberInput } from "@/components/common/formatted-number-input";
import { parseStrictDate } from "@/lib/formatters";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";

interface DynamicFormRendererProps {
  questions: QuestionnaireQuestion[];
  stepNumber?: number;
  initialValues?: Record<string, any>;
  allSteps?: QuestionnaireSubstep[];
  savedAnswers?: Record<string, any>;
  onComplete: (data: any) => void;
  onSaveDraft: (data: any) => void;
  onSkipHiddenSection: () => void;
  isSubmitting?: boolean;
}

const normalizeOptions = (options?: (string | QuestionnaireOption)[]): QuestionnaireOption[] => {
  if (!options || !Array.isArray(options)) return [];
  return options.map((opt) => (typeof opt === "string" ? { label: opt, value: opt } : opt));
};

const isValidDate = (val: any) => {
  if (!val) return false;
  const d = new Date(val);
  return !isNaN(d.getTime());
};

const isQuestionArchived = (q: any): boolean => {
  if (!q) return false;
  return Boolean(
    q.isArchived === true ||
    q.archived === true ||
    q.is_archived === true ||
    q.isArchived === "true" ||
    q.archived === "true"
  );
};

const isEmailField = (q: QuestionnaireQuestion) => {
  const type = (q.type || "").toLowerCase().trim();
  return type === "email";
};

const isPhoneField = (q: QuestionnaireQuestion) => {
  const type = (q.type || "").toLowerCase().trim();
  return type === "phone" || type === "tel";
};

const formatPhoneNumber = (val: string): string => {
  if (!val) return "";
  let digits = val.replace(/\D/g, "");
  if (digits.startsWith("1") && digits.length > 10) {
    digits = digits.slice(1);
  }
  digits = digits.slice(0, 10);
  if (!digits) return "";
  if (digits.length <= 3) {
    return `+1 (${digits}`;
  }
  if (digits.length <= 6) {
    return `+1 (${digits.slice(0, 3)}) ${digits.slice(3)}`;
  }
  return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
};

const isDateField = (q: QuestionnaireQuestion): boolean => {
  const type = (q.type || "").toLowerCase().trim();
  if (type === "date") return true;
  const text = (q.text || "").toLowerCase();
  const id = (q.questionId || "").toLowerCase();
  return (
    text.includes("date of birth") ||
    text.includes("dob") ||
    id.includes("dob") ||
    id.includes("date_of_birth")
  );
};

const isDobQuestion = (q: QuestionnaireQuestion): boolean => {
  const text = (q.text || "").toLowerCase();
  const id = (q.questionId || "").toLowerCase();
  return (
    text.includes("date of birth") ||
    text.includes("dob") ||
    id.includes("dob") ||
    id.includes("date_of_birth")
  );
};

const isCitizenshipField = (q: QuestionnaireQuestion): boolean => {
  const text = (q.text || "").toLowerCase();
  const id = (q.questionId || "").toLowerCase();
  return text.includes("citizen") || id.includes("citizen");
};

const CITIZENSHIP_OPTIONS: QuestionnaireOption[] = [
  { label: "United States", value: "United States" },
  { label: "Dual Citizen", value: "Dual Citizen" },
  { label: "Canada", value: "Canada" },
  { label: "Mexico", value: "Mexico" },
  { label: "United Kingdom", value: "United Kingdom" },
  { label: "Ireland", value: "Ireland" },
  { label: "EU Country", value: "EU Country" },
  { label: "Australia", value: "Australia" },
  { label: "New Zealand", value: "New Zealand" },
  { label: "Japan", value: "Japan" },
  { label: "South Korea", value: "South Korea" },
  { label: "Singapore", value: "Singapore" },
  { label: "Colombia", value: "Colombia" },
  { label: "Brazil", value: "Brazil" },
  { label: "Argentina", value: "Argentina" },
  { label: "Other", value: "Other" },
];

export const US_STATES = [
  { label: "Alabama", value: "Alabama", abbr: "AL" },
  { label: "Alaska", value: "Alaska", abbr: "AK" },
  { label: "Arizona", value: "Arizona", abbr: "AZ" },
  { label: "Arkansas", value: "Arkansas", abbr: "AR" },
  { label: "California", value: "California", abbr: "CA" },
  { label: "Colorado", value: "Colorado", abbr: "CO" },
  { label: "Connecticut", value: "Connecticut", abbr: "CT" },
  { label: "Delaware", value: "Delaware", abbr: "DE" },
  { label: "District of Columbia", value: "District of Columbia", abbr: "DC" },
  { label: "Florida", value: "Florida", abbr: "FL" },
  { label: "Georgia", value: "Georgia", abbr: "GA" },
  { label: "Hawaii", value: "Hawaii", abbr: "HI" },
  { label: "Idaho", value: "Idaho", abbr: "ID" },
  { label: "Illinois", value: "Illinois", abbr: "IL" },
  { label: "Indiana", value: "Indiana", abbr: "IN" },
  { label: "Iowa", value: "Iowa", abbr: "IA" },
  { label: "Kansas", value: "Kansas", abbr: "KS" },
  { label: "Kentucky", value: "Kentucky", abbr: "KY" },
  { label: "Louisiana", value: "Louisiana", abbr: "LA" },
  { label: "Maine", value: "Maine", abbr: "ME" },
  { label: "Maryland", value: "Maryland", abbr: "MD" },
  { label: "Massachusetts", value: "Massachusetts", abbr: "MA" },
  { label: "Michigan", value: "Michigan", abbr: "MI" },
  { label: "Minnesota", value: "Minnesota", abbr: "MN" },
  { label: "Mississippi", value: "Mississippi", abbr: "MS" },
  { label: "Missouri", value: "Missouri", abbr: "MO" },
  { label: "Montana", value: "Montana", abbr: "MT" },
  { label: "Nebraska", value: "Nebraska", abbr: "NE" },
  { label: "Nevada", value: "Nevada", abbr: "NV" },
  { label: "New Hampshire", value: "New Hampshire", abbr: "NH" },
  { label: "New Jersey", value: "New Jersey", abbr: "NJ" },
  { label: "New Mexico", value: "New Mexico", abbr: "NM" },
  { label: "New York", value: "New York", abbr: "NY" },
  { label: "North Carolina", value: "North Carolina", abbr: "NC" },
  { label: "North Dakota", value: "North Dakota", abbr: "ND" },
  { label: "Ohio", value: "Ohio", abbr: "OH" },
  { label: "Oklahoma", value: "Oklahoma", abbr: "OK" },
  { label: "Oregon", value: "Oregon", abbr: "OR" },
  { label: "Pennsylvania", value: "Pennsylvania", abbr: "PA" },
  { label: "Rhode Island", value: "Rhode Island", abbr: "RI" },
  { label: "South Carolina", value: "South Carolina", abbr: "SC" },
  { label: "South Dakota", value: "South Dakota", abbr: "SD" },
  { label: "Tennessee", value: "Tennessee", abbr: "TN" },
  { label: "Texas", value: "Texas", abbr: "TX" },
  { label: "Utah", value: "Utah", abbr: "UT" },
  { label: "Vermont", value: "Vermont", abbr: "VT" },
  { label: "Virginia", value: "Virginia", abbr: "VA" },
  { label: "Washington", value: "Washington", abbr: "WA" },
  { label: "West Virginia", value: "West Virginia", abbr: "WV" },
  { label: "Wisconsin", value: "Wisconsin", abbr: "WI" },
  { label: "Wyoming", value: "Wyoming", abbr: "WY" },
];

const matchState = (str: string): string => {
  if (!str) return "";
  const clean = str.trim().toLowerCase();
  const found = US_STATES.find(
    (s) => s.value.toLowerCase() === clean || s.abbr.toLowerCase() === clean
  );
  return found ? found.value : "";
};

export const parseAddress = (val: any): { city: string; state: string; zipCode: string } => {
  if (!val) return { city: "", state: "", zipCode: "" };
  if (typeof val === "object") {
    return {
      city: String(val.city || val.town || "").trim(),
      state: matchState(val.state || val.stateCode || "") || String(val.state || "").trim(),
      zipCode: String(val.zipCode || val.zip || val.postalCode || "").trim(),
    };
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return { city: "", state: "", zipCode: "" };

    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const obj = JSON.parse(trimmed);
        return {
          city: String(obj.city || obj.town || "").trim(),
          state: matchState(obj.state || obj.stateCode || "") || String(obj.state || "").trim(),
          zipCode: String(obj.zipCode || obj.zip || obj.postalCode || "").trim(),
        };
      } catch {
        // continue
      }
    }

    const zipMatch = trimmed.match(/(?:^|\s|,)(\d{5}(?:-\d{4})?)\b/);
    const zipCode = zipMatch ? zipMatch[1] : "";
    const remainder = zipCode
      ? trimmed.replace(zipCode, "").replace(/,\s*$/, "").trim()
      : trimmed;

    const commaParts = remainder.split(",").map((p) => p.trim()).filter(Boolean);
    if (commaParts.length >= 2) {
      const stateCandidate = commaParts[commaParts.length - 1];
      const cityCandidate = commaParts[commaParts.length - 2];
      const matched = matchState(stateCandidate);
      return {
        city: cityCandidate,
        state: matched || stateCandidate,
        zipCode,
      };
    } else if (commaParts.length === 1) {
      const words = commaParts[0].split(/\s+/);
      if (words.length >= 2) {
        const lastTwo = words.slice(-2).join(" ");
        const lastOne = words[words.length - 1];
        if (matchState(lastTwo)) {
          return {
            city: words.slice(0, -2).join(" "),
            state: matchState(lastTwo),
            zipCode,
          };
        }
        if (matchState(lastOne)) {
          return {
            city: words.slice(0, -1).join(" "),
            state: matchState(lastOne),
            zipCode,
          };
        }
      }
      return {
        city: commaParts[0],
        state: "",
        zipCode,
      };
    }
  }
  return { city: "", state: "", zipCode: "" };
};

const formatCombinedAddress = (city?: string, state?: string, zipCode?: string): string => {
  const c = city?.trim() || "";
  const s = state?.trim() || "";
  const z = zipCode?.trim() || "";
  if (!c && !s && !z) return "";
  const parts: string[] = [];
  if (c && s) {
    parts.push(`${c}, ${s}`);
  } else if (c) {
    parts.push(c);
  } else if (s) {
    parts.push(s);
  }
  if (z) {
    parts.push(z);
  }
  return parts.join(" ");
};

const isAddressQuestion = (q: QuestionnaireQuestion): boolean => {
  const text = (q.text || "").toLowerCase();
  const id = (q.questionId || "").toLowerCase();
  const hint = (q.hintText || "").toLowerCase();
  const type = (q.type || "").toLowerCase().trim();

  if (type === "address") return true;
  if (
    type === "radio" ||
    type === "select" ||
    type === "dropdown" ||
    type === "checkbox" ||
    type === "chips" ||
    type === "number" ||
    type === "date" ||
    type === "email" ||
    type === "phone" ||
    type === "tel" ||
    type === "textarea" ||
    (Array.isArray(q.options) && q.options.length > 0) ||
    (Array.isArray(q.conditionalLogic) && q.conditionalLogic.length > 0)
  ) {
    return false;
  }
  if (text.includes("email") || id.includes("email")) return false;

  return (
    id.includes("address") ||
    id.includes("residence") ||
    id.includes("primaryaddress") ||
    id.includes("primary_address") ||
    text.includes("address") ||
    text.includes("residence") ||
    text.includes("primary residence") ||
    text.includes("street") ||
    hint.includes("address")
  );
};

const isStep7AddressQuestion = (
  q: QuestionnaireQuestion,
  stepNum?: number,
  _qs: QuestionnaireQuestion[] = []
): boolean => {
  if (stepNum !== 1) return false;
  if (isEmailField(q) || isPhoneField(q) || isDateField(q) || isCitizenshipField(q)) return false;

  return isAddressQuestion(q);
};

const isExcludedFromNumberFormatting = (q: QuestionnaireQuestion): boolean => {
  const text = (q.text || "").toLowerCase();
  const id = (q.questionId || "").toLowerCase();
  const hint = (q.hintText || "").toLowerCase();
  const type = (q.type || "").toLowerCase().trim();

  if (
    type === "radio" ||
    type === "checkbox" ||
    type === "select" ||
    type === "dropdown" ||
    type === "chips" ||
    type === "textarea" ||
    type === "phone" ||
    type === "tel" ||
    type === "email" ||
    type === "date" ||
    isCitizenshipField(q) ||
    (Array.isArray(q.options) && q.options.length > 0)
  ) {
    return true;
  }

  const excludeKeywords = [
    "phone",
    "telephone",
    "mobile",
    "fax",
    "zip",
    "postal",
    "ssn",
    "social security",
    "ein",
    "tax id",
    "id number",
    "routing",
    "account number",
    "policy number",
    "license",
    "code",
    "pin",
    "otp",
    "year",
    "dob",
    "birth",
  ];

  return excludeKeywords.some((kw) => text.includes(kw) || id.includes(kw) || hint.includes(kw));
};

const isNonMonetaryQuantityField = (q: QuestionnaireQuestion): boolean => {
  const text = (q.text || "").toLowerCase();
  const id = (q.questionId || "").toLowerCase();
  const hint = (q.hintText || "").toLowerCase();

  const nonMonetaryPatterns = [
    /\bhow\s+many\b/i,
    /\bnumber\s+of\b/i,
    /\bcount\b/i,
    /\bquantity\b/i,
    /\bchildren\b/i,
    /\bchild\b/i,
    /\bkid(s)?\b/i,
    /\bdependent(s)?\b/i,
    /\bage(s)?\b/i,
    /\byears?\s+old\b/i,
    /\b(people|persons?|members?)\b/i,
    /\b(grandchild(ren)?|grandkid(s)?)\b/i,
    /\bpets?\b/i,
    /\b(vehicles?|cars?)\b/i,
    /\bproperties\b/i,
    /\bpercent(age)?\b/i,
    /%/,
    /\bscore\b/i,
    /\brating\b/i,
    /\b(hours?|days?|weeks?|months?|years?)\b/i,
  ];

  return nonMonetaryPatterns.some((pattern) => pattern.test(text) || pattern.test(id) || pattern.test(hint));
};

const MONETARY_PATTERNS: RegExp[] = [
  /\b(gross|household\s+income|annual\s+income|monthly\s+income|net\s+income|income|incomes)\b/i,
  /\b(salaries|salary|wages?|earnings?|compensation|bonuses?)\b/i,
  /\b(expenses?|expenditures?|spending)\b/i,
  /\b(assets?|portfolio|investments?|net\s+worth|wealth|401k|ira|pension)\b/i,
  /\b(mortgages?|debts?|liabilit(y|ies)|loans?)\b/i,
  /\b(rent\s+amount|monthly\s+rent|\brent\b|rental\s+payment)\b/i,
  /\b(costs?|prices?|fees?)\b/i,
  /\b(revenues?|budgets?|balances?|cash|savings?)\b/i,
  /\b(dollars?|\$)\b/i,
  /\b(monetary|dollar\s+amount)\b/i,
];

const isMonetaryField = (q: QuestionnaireQuestion): boolean => {
  const type = (q.type || "").toLowerCase().trim();
  if (type === "currency" || type === "money" || type === "dollar") return true;
  if (isExcludedFromNumberFormatting(q)) return false;
  if (isNonMonetaryQuantityField(q)) return false;

  const text = (q.text || "").toLowerCase();
  const hint = (q.hintText || "").toLowerCase();
  const id = (q.questionId || "").toLowerCase();

  return MONETARY_PATTERNS.some((pattern) => pattern.test(text) || pattern.test(hint) || pattern.test(id));
};

const isApplicableNumericField = (q: QuestionnaireQuestion): boolean => {
  if (isExcludedFromNumberFormatting(q)) return false;
  if (isMonetaryField(q)) return true;
  const type = (q.type || "").toLowerCase().trim();
  return type === "number";
};

export const DynamicFormRenderer = ({
  questions,
  stepNumber,
  initialValues,
  allSteps = [],
  savedAnswers = {},
  onComplete,
  onSaveDraft,
  onSkipHiddenSection,
  isSubmitting,
}: DynamicFormRendererProps) => {
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);

  // Dynamically build Zod schema that correctly validates conditional questions only when active
  const allQuestions = allSteps
    .filter((step) => step.isActive !== false)
    .flatMap((step) => step.questions || []);
  const questionIndex = new Map(allQuestions.map((question) => [question.questionId, question]));
  const hasAnswer = (value: unknown) => Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && (typeof value !== "string" || value.trim() !== "");

  const generateSchema = (qs: QuestionnaireQuestion[]) => {
    return z.record(z.string(), z.any()).superRefine((data, ctx) => {
      const mergedValues = { ...savedAnswers, ...data };
      const activeIds = new Set<string>();
      const isTopLevelVisible = (question: QuestionnaireQuestion, visiting = new Set<string>()): boolean => {
        if (isQuestionArchived(question) || visiting.has(question.questionId)) return false;
        const rule = question.visibilityRule;
        if (!rule) return true;
        const source = questionIndex.get(rule.sourceQuestionId);
        if (!source || isQuestionArchived(source) || !isTopLevelVisible(source, new Set([...visiting, question.questionId]))) return false;
        const value = mergedValues[rule.sourceQuestionId];
        const values = Array.isArray(value) ? value : [value];
        const allowed = new Set((rule.allowedValues || []).map((item) => String(item).trim().toLowerCase()));
        return values.some((item) => item !== undefined && item !== null && String(item).trim() !== "" && allowed.has(String(item).trim().toLowerCase()));
      };
      for (const question of allQuestions) if (isTopLevelVisible(question)) activeIds.add(question.questionId);
      const validateQuestion = (q: QuestionnaireQuestion) => {
        if (isQuestionArchived(q)) return;
        if (q.visibilityRule && !activeIds.has(q.questionId)) return;
        const val = data[q.questionId];
        const strVal = val !== undefined && val !== null ? String(val).trim() : "";

        const isStep7Addr = isStep7AddressQuestion(q, stepNumber, qs);
        if (isStep7Addr) {
          const cityVal = data[`${q.questionId}_city`];
          const stateVal = data[`${q.questionId}_state`];
          const zipVal = data[`${q.questionId}_zip`];
          const combinedVal = data[q.questionId];
          const parsed = parseAddress(combinedVal);

          const city = (typeof cityVal === "string" ? cityVal : parsed.city).trim();
          const state = (typeof stateVal === "string" ? stateVal : parsed.state).trim();
          const zip = (typeof zipVal === "string" ? zipVal : parsed.zipCode).trim();

          if (q.required) {
            if (!city) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "City is required",
                path: [`${q.questionId}_city`],
              });
            }
            if (!state) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "State is required",
                path: [`${q.questionId}_state`],
              });
            }
            if (!zip) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "ZIP Code is required",
                path: [`${q.questionId}_zip`],
              });
            }
          }

          if (city && city.length > 50) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "City must be 50 characters or fewer",
              path: [`${q.questionId}_city`],
            });
          }

          if (zip) {
            const cleanZip = zip.trim();
            if (!/^\d{5}(-\d{4})?$/.test(cleanZip)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Please enter a valid 5-digit ZIP code",
                path: [`${q.questionId}_zip`],
              });
            }
          }
          return;
        }

        if (isEmailField(q)) {
          if (q.required && !strVal) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Email address is required",
              path: [q.questionId],
            });
          } else if (strVal) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(strVal)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Please enter a valid email address (e.g. name@example.com)",
                path: [q.questionId],
              });
            }
          }
        } else if (isPhoneField(q)) {
          const digits = strVal.replace(/\D/g, "");
          const effectiveDigits = digits.startsWith("1") && digits.length === 11 ? digits.slice(1) : digits;
          if (q.required && !strVal) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Phone number is required",
              path: [q.questionId],
            });
          } else if (strVal) {
            if (effectiveDigits.length < 10) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Please enter a valid 10-digit phone number",
                path: [q.questionId],
              });
            }
          }
        } else if (q.required) {
          if (q.type === "checkbox") {
            const hasOptions = q.options && q.options.length > 0;
            if (hasOptions) {
              const arr = Array.isArray(val) ? val : val ? [val] : [];
              if (arr.length === 0) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: "Please select at least one option",
                  path: [q.questionId],
                });
              }
            } else {
              if (val !== true && val !== "true" && val !== "Yes") {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: "Must be checked",
                  path: [q.questionId],
                });
              }
            }
          } else if (q.type === "date" || isDateField(q)) {
            if (!val) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "This field is required",
                path: [q.questionId],
              });
            } else if (strVal) {
              const parsed = parseStrictDate(strVal);
              if (!(parsed instanceof Date) || isNaN(parsed.getTime())) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  message: "Please enter a valid date (MM/DD/YYYY)",
                  path: [q.questionId],
                });
              }
            }
          } else {
            if (!strVal) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "This field is required",
                path: [q.questionId],
              });
            }
          }
        }

        // Check and validate conditional questions if active
        if (q.conditionalLogic && Array.isArray(q.conditionalLogic)) {
          q.conditionalLogic.forEach((cond) => {
            const triggerVal = cond.triggerValue ?? cond.dependsOnValue;
            const isTriggerMatch =
              val !== undefined &&
              val !== null &&
              val !== "" &&
              triggerVal !== undefined &&
              triggerVal !== null &&
              (Array.isArray(val)
                ? val.some((v) => String(v).trim().toLowerCase() === String(triggerVal).trim().toLowerCase())
                : String(triggerVal).trim().toLowerCase() === String(val).trim().toLowerCase());

            if (isTriggerMatch && cond.questions && Array.isArray(cond.questions)) {
              cond.questions.forEach(validateQuestion);
            }
          });
        }
      };

      qs.forEach(validateQuestion);
    });
  };

  const dynamicSchema = generateSchema(questions);

  const buildInitialValues = (rawInitial?: Record<string, any>) => {
    const defaults: Record<string, any> = { ...(rawInitial || {}) };
    for (const q of questions) {
      if (isStep7AddressQuestion(q, stepNumber, questions)) {
        const raw = defaults[q.questionId];
        const parsed = parseAddress(raw);
        if (defaults[`${q.questionId}_city`] === undefined || defaults[`${q.questionId}_city`] === "") {
          defaults[`${q.questionId}_city`] = parsed.city;
        }
        if (defaults[`${q.questionId}_state`] === undefined || defaults[`${q.questionId}_state`] === "") {
          defaults[`${q.questionId}_state`] = parsed.state;
        }
        if (defaults[`${q.questionId}_zip`] === undefined || defaults[`${q.questionId}_zip`] === "") {
          defaults[`${q.questionId}_zip`] = parsed.zipCode;
        }
        if (!defaults[q.questionId] && (parsed.city || parsed.state || parsed.zipCode)) {
          defaults[q.questionId] = formatCombinedAddress(parsed.city, parsed.state, parsed.zipCode);
        }
      }
    }
    return defaults;
  };

  const form = useForm<Record<string, any>>({
    resolver: zodResolver(dynamicSchema),
    defaultValues: buildInitialValues(initialValues),
    reValidateMode: "onChange",
  });

  // Sync form values whenever initial values load or change
  useEffect(() => {
    if (initialValues && Object.keys(initialValues).length > 0) {
      const currentValues = form.getValues();
      const nextValues = buildInitialValues({ ...initialValues });
      for (const [key, val] of Object.entries(currentValues)) {
        if (val !== undefined && val !== null && val !== "") {
          nextValues[key] = val;
        }
      }
      form.reset(nextValues);
    }
  }, [initialValues, form]);

  const currentFormValues = useWatch({ control: form.control });
  const combinedValues = { ...savedAnswers, ...currentFormValues };
  const isTopLevelVisible = (question: QuestionnaireQuestion, visiting = new Set<string>()): boolean => {
    if (isQuestionArchived(question) || visiting.has(question.questionId)) return false;
    const rule = question.visibilityRule;
    if (!rule) return true;
    const source = questionIndex.get(rule.sourceQuestionId);
    if (!source || isQuestionArchived(source) || !isTopLevelVisible(source, new Set([...visiting, question.questionId]))) return false;
    const raw = combinedValues[rule.sourceQuestionId];
    const values = Array.isArray(raw) ? raw : [raw];
    const allowed = new Set((rule.allowedValues || []).map((value) => String(value).trim().toLowerCase()));
    return values.some((value) => value !== undefined && value !== null && String(value).trim() !== "" && allowed.has(String(value).trim().toLowerCase()));
  };

  // Recursively collect visible questions, including inline follow-ups.
  const getVisibleQuestions = (qs: QuestionnaireQuestion[]): QuestionnaireQuestion[] => {
    const list: QuestionnaireQuestion[] = [];

    const collect = (q: QuestionnaireQuestion) => {
      if (q.visibilityRule && !isTopLevelVisible(q)) return;
      if (isQuestionArchived(q)) return;
      list.push(q);

      const val = combinedValues[q.questionId];
      if (q.conditionalLogic && hasAnswer(val)) {
        const activeConditions = q.conditionalLogic.filter((cond) => {
          const triggerVal = cond.triggerValue ?? cond.dependsOnValue;
          if (triggerVal === undefined || triggerVal === null) return false;
          if (Array.isArray(val)) {
            return val.some((v) => String(v).trim().toLowerCase() === String(triggerVal).trim().toLowerCase());
          }
          return String(triggerVal).trim().toLowerCase() === String(val).trim().toLowerCase();
        });

        activeConditions.forEach((cond) => {
          if (cond.questions && Array.isArray(cond.questions)) {
            cond.questions.forEach(collect);
          }
        });
      }
    };

    qs.forEach(collect);
    return list;
  };

  const visibleQuestions = getVisibleQuestions(questions);
  const hasRuleControlledQuestions = questions.some((question) => !isQuestionArchived(question) && Boolean(question.visibilityRule));
  const hasUnconditionalQuestions = questions.some((question) => !isQuestionArchived(question) && !question.visibilityRule);
  const shouldSkipHiddenSection = visibleQuestions.length === 0 && hasRuleControlledQuestions && !hasUnconditionalQuestions;
  const skipSubmitted = useRef(false);

  useEffect(() => {
    if (shouldSkipHiddenSection && !skipSubmitted.current) {
      skipSubmitted.current = true;
      onSkipHiddenSection();
    }
  }, [shouldSkipHiddenSection, onSkipHiddenSection]);

  const getFilteredValues = (rawValues: Record<string, any>) => {
    const visibleIds = new Set(visibleQuestions.map((q) => q.questionId));
    const filtered: Record<string, any> = {};
    for (const q of visibleQuestions) {
      const key = q.questionId;
      const isStep7Addr = isStep7AddressQuestion(q, stepNumber, questions);
      if (isStep7Addr) {
        const city = (rawValues[`${key}_city`] || parseAddress(rawValues[key]).city || "").trim();
        const state = (rawValues[`${key}_state`] || parseAddress(rawValues[key]).state || "").trim();
        const zip = (rawValues[`${key}_zip`] || parseAddress(rawValues[key]).zipCode || "").trim();
        const combined = formatCombinedAddress(city, state, zip);
        if (combined) {
          filtered[key] = combined;
        }
        continue;
      }
      if (visibleIds.has(key) && rawValues[key] !== undefined && rawValues[key] !== null) {
        let val = rawValues[key];
        if (isApplicableNumericField(q)) {
          const clean = String(val).replace(/[$,]/g, "").trim();
          if (clean !== "") {
            const num = Number(clean);
            val = !isNaN(num) && q.type === "number" ? num : clean;
          }
        } else if (isDateField(q)) {
          if (val) {
            const parsed = typeof val === "string" ? parseStrictDate(val) : val;
            if (parsed instanceof Date && !isNaN(parsed.getTime())) {
              val = parsed.toISOString();
            }
          }
        }
        filtered[key] = val;
      }
    }
    const result = questions.filter((question) => visibleIds.has(question.questionId)).map((question) => {
      const answer: any = { questionId: question.questionId };
      if (rawValues[question.questionId] !== undefined) answer.value = rawValues[question.questionId];
      const nested = getVisibleQuestions(question.conditionalLogic?.flatMap((logic) => logic.questions || []) || []);
      if (nested.length) answer.conditionalAnswers = nested
        .filter((item) => rawValues[item.questionId] !== undefined)
        .map((item) => ({ questionId: item.questionId, value: rawValues[item.questionId] }));
      if (filtered[question.questionId] !== undefined) answer.value = filtered[question.questionId];
      return answer;
    });
    return result as any;
  };

  const onSubmit = (data: any) => {
    onComplete(getFilteredValues(data));
  };

  const handleSaveDraft = () => {
    onSaveDraft(getFilteredValues(form.getValues()));
  };

  const renderField = (q: QuestionnaireQuestion) => {
    const isDisabled = isQuestionArchived(q);
    const isStep7Addr = isStep7AddressQuestion(q, stepNumber, questions);

    if (isStep7Addr) {
      const cityVal = form.watch(`${q.questionId}_city`) ?? "";
      const stateVal = form.watch(`${q.questionId}_state`) ?? "";
      const zipVal = form.watch(`${q.questionId}_zip`) ?? "";

      const cityError = form.formState.errors[`${q.questionId}_city`]?.message as string | undefined;
      const stateError = form.formState.errors[`${q.questionId}_state`]?.message as string | undefined;
      const zipError = form.formState.errors[`${q.questionId}_zip`]?.message as string | undefined;

      const handleAddressChange = (newCity: string, newState: string, newZip: string) => {
        form.setValue(`${q.questionId}_city`, newCity, { shouldValidate: true, shouldDirty: true });
        form.setValue(`${q.questionId}_state`, newState, { shouldValidate: true, shouldDirty: true });
        form.setValue(`${q.questionId}_zip`, newZip, { shouldValidate: true, shouldDirty: true });
        const combined = formatCombinedAddress(newCity, newState, newZip);
        form.setValue(q.questionId, combined, { shouldValidate: true, shouldDirty: true });
      };

      return (
        <div
          key={q.questionId}
          className={cn(
            "flex flex-col gap-3 w-full min-w-0 max-w-full animate-in fade-in zoom-in-95 duration-200",
            isDisabled && "opacity-60 pointer-events-none select-none"
          )}
        >
          {/* Complete Address Section Labeled Primary Residence */}
          <div className="flex flex-col gap-1 w-full min-h-[44px] justify-end pb-1">
            <div className="text-white font-medium text-[16px] leading-[22px] break-words">
              Primary Residence
              {q.required && !isDisabled && (
                <span className="text-[#D11D21] select-none whitespace-nowrap">{"\u00A0"}*</span>
              )}
              {isDisabled && (
                <span className="ml-2 text-xs font-normal text-white/60 bg-white/10 px-2 py-0.5 rounded-[4px] select-none border border-white/10 whitespace-nowrap align-middle">
                  Archived
                </span>
              )}
            </div>
            <p className="text-white/70 text-xs leading-[18px]">
              Please provide your primary home address (not a vacation property or secondary residence).
            </p>
          </div>

          {/* Three Separate Fields: City, State, ZIP Code */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full">
            {/* City */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${q.questionId}_city`} className="text-xs font-medium text-[#E0E0E0] break-words">
                City{q.required && !isDisabled && <span className="text-[#D11D21] select-none whitespace-nowrap">{"\u00A0"}*</span>}
              </label>
              <Input
                id={`${q.questionId}_city`}
                type="text"
                placeholder="e.g. Austin"
                maxLength={50}
                value={cityVal}
                onChange={(e) => handleAddressChange(e.target.value.slice(0, 50), stateVal, zipVal)}
                disabled={isDisabled}
                className={cn(
                  "bg-white/15 border-none rounded-[7px] text-white font-medium placeholder:text-white/50 h-[40px]! w-full",
                  cityError && "ring-1 ring-red-400",
                  isDisabled && "cursor-not-allowed opacity-60"
                )}
              />
              {cityError && <p className="text-red-400 text-xs mt-0.5">{cityError}</p>}
            </div>

            {/* State */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${q.questionId}_state`} className="text-xs font-medium text-[#E0E0E0] break-words">
                State{q.required && !isDisabled && <span className="text-[#D11D21] select-none whitespace-nowrap">{"\u00A0"}*</span>}
              </label>
              <Select
                value={stateVal || ""}
                onValueChange={(val) => handleAddressChange(cityVal, val, zipVal)}
                disabled={isDisabled}
              >
                <SelectTrigger
                  id={`${q.questionId}_state`}
                  className={cn(
                    "bg-white/15 border-none rounded-[7px] text-white h-[40px]! w-full [&_svg]:text-white",
                    stateError && "ring-1 ring-red-400",
                    isDisabled && "cursor-not-allowed opacity-60"
                  )}
                >
                  <SelectValue placeholder="Select State" className="text-white" />
                </SelectTrigger>
                <SelectContent
                  alignItemWithTrigger={false}
                  side="bottom"
                  align="start"
                  sideOffset={4}
                  className="bg-[#034593] text-white border border-white/20 max-h-[260px] shadow-2xl"
                >
                  {US_STATES.map((state) => (
                    <SelectItem
                      key={state.value}
                      value={state.value}
                      className="cursor-pointer text-white"
                    >
                      {state.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {stateError && <p className="text-red-400 text-xs mt-0.5">{stateError}</p>}
            </div>

            {/* ZIP Code */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${q.questionId}_zip`} className="text-xs font-medium text-[#E0E0E0] break-words">
                ZIP Code{q.required && !isDisabled && <span className="text-[#D11D21] select-none whitespace-nowrap">{"\u00A0"}*</span>}
              </label>
              <Input
                id={`${q.questionId}_zip`}
                type="text"
                inputMode="numeric"
                placeholder="e.g. 78701"
                maxLength={10}
                value={zipVal}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^\d-]/g, "");
                  handleAddressChange(cityVal, stateVal, cleaned);
                }}
                disabled={isDisabled}
                className={cn(
                  "bg-white/15 border-none rounded-[7px] text-white font-medium placeholder:text-white/50 h-[40px]! w-full",
                  zipError && "ring-1 ring-red-400",
                  isDisabled && "cursor-not-allowed opacity-60"
                )}
              />
              {zipError && <p className="text-red-400 text-xs mt-0.5">{zipError}</p>}
            </div>
          </div>
        </div>
      );
    }

    const isCitizenship = isCitizenshipField(q);
    const options = isCitizenship ? CITIZENSHIP_OPTIONS : normalizeOptions(q.options);

    return (
      <div
        key={q.questionId}
        className={cn(
          "flex flex-col gap-[8px] w-full min-w-0 max-w-full animate-in fade-in zoom-in-95 duration-200",
          isDisabled && "opacity-60 pointer-events-none select-none"
        )}
      >
        <FormField
          control={form.control}
          name={q.questionId}
          render={({ field }) => (
            <FormItem
              className={
                q.type === "checkbox" && options.length === 0
                  ? "flex flex-row items-center justify-start space-x-3 space-y-0 pt-6 min-w-0 max-w-full"
                  : "flex flex-col min-w-0 max-w-full"
              }
            >
              {(q.type !== "checkbox" || options.length > 0) && (
                <FormLabel className="text-white font-medium text-[16px] leading-[22px] min-h-[44px] flex items-end pb-[6px] w-full min-w-0">
                  <span className="break-words">
                    {q.text}
                    {q.required && !isDisabled && (
                      <span className="text-[#D11D21] select-none whitespace-nowrap">{"\u00A0"}*</span>
                    )}
                    {isDisabled && (
                      <span className="ml-2 text-xs font-normal text-white/60 bg-white/10 px-2 py-0.5 rounded-[4px] select-none border border-white/10 whitespace-nowrap align-middle">
                        Archived
                      </span>
                    )}
                  </span>
                </FormLabel>
              )}

              {/* Email Input */}
              {isEmailField(q) && (
                <FormControl>
                  <div className="relative w-full">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50 pointer-events-none" />
                    <Input
                      type="email"
                      placeholder={q.hintText || "name@example.com"}
                      {...field}
                      disabled={isDisabled}
                      value={typeof field.value === "string" ? field.value : ""}
                      className={cn(
                        "bg-white/15 border-none rounded-[7px] text-white placeholder:text-white/50 h-[40px]! w-full min-w-0 max-w-full pl-9",
                        isDisabled && "cursor-not-allowed opacity-60"
                      )}
                    />
                  </div>
                </FormControl>
              )}

              {/* Phone Input */}
              {isPhoneField(q) && (
                <FormControl>
                  <div className="relative w-full min-w-0">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50 pointer-events-none" />
                    <Input
                      type="tel"
                      placeholder={q.hintText || "+1 (555) 000-0000"}
                      {...field}
                      disabled={isDisabled}
                      value={typeof field.value === "string" ? field.value : ""}
                      onChange={(e) => {
                        if (isDisabled) return;
                        const formatted = formatPhoneNumber(e.target.value);
                        field.onChange(formatted);
                      }}
                      className={cn(
                        "bg-white/15 border-none rounded-[7px] text-white placeholder:text-white/50 h-[40px]! w-full min-w-0 max-w-full pl-9 font-medium",
                        isDisabled && "cursor-not-allowed opacity-60"
                      )}
                    />
                  </div>
                </FormControl>
              )}

              {/* Text / Number / Monetary Input */}
              {!isEmailField(q) &&
                !isPhoneField(q) &&
                !isDateField(q) &&
                !isCitizenship &&
                q.type !== "radio" &&
                q.type !== "chips" &&
                q.type !== "select" &&
                q.type !== "dropdown" &&
                q.type !== "checkbox" &&
                q.type !== "textarea" &&
                (q.type === "text" || q.type === "number" || isApplicableNumericField(q)) && (
                <FormControl>
                  {isApplicableNumericField(q) ? (
                    <FormattedNumberInput
                      id={q.questionId}
                      disabled={isDisabled}
                      placeholder={q.hintText || (isMonetaryField(q) ? "$0.00" : "Enter number")}
                      isCurrency={isMonetaryField(q)}
                      value={field.value}
                      onChange={(cleanVal) => {
                        if (isDisabled) return;
                        field.onChange(cleanVal);
                      }}
                      onBlur={field.onBlur}
                      hasError={!!form.formState.errors[q.questionId]}
                    />
                  ) : (
                    <Input
                      type={q.type === "number" ? "number" : "text"}
                      placeholder={q.hintText || "Enter answer"}
                      {...field}
                      disabled={isDisabled}
                      value={typeof field.value === "string" || typeof field.value === "number" ? field.value : ""}
                      className={cn(
                        "bg-white/15 border-none rounded-[7px] text-white font-medium placeholder:text-white/50 h-[40px]! w-full min-w-0 max-w-full",
                        isDisabled && "cursor-not-allowed opacity-60"
                      )}
                    />
                  )}
                </FormControl>
              )}

              {/* Radio Group / Pills */}
              {q.type === "radio" && (
                <FormControl>
                  <div className="flex flex-wrap items-center gap-[10px] min-w-0 max-w-full">
                    {options.map((opt, i) => {
                      const isSelected = String(field.value ?? "").toLowerCase() === String(opt.value).toLowerCase();
                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => !isDisabled && field.onChange(opt.value)}
                          className={cn(
                            "min-h-[40px] py-2 px-5 rounded-[7px] text-[14px] font-medium transition-all flex items-center justify-center border max-w-full text-center break-words",
                            isDisabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                            isSelected
                              ? "bg-[#2186FF] text-white border-[#2186FF] shadow-[0px_0px_15px_rgba(33,134,255,0.4)]"
                              : "bg-white/15 text-white border-transparent hover:bg-white/20"
                          )}
                        >
                          <span className="break-words max-w-full">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </FormControl>
              )}

              {/* Chips / Multi-choice Pills */}
              {q.type === "chips" && (
                <FormControl>
                  <div className="flex flex-wrap items-center gap-[10px] min-w-0 max-w-full">
                    {options.map((opt, i) => {
                      const isSelected = String(field.value ?? "").toLowerCase() === String(opt.value).toLowerCase();
                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => !isDisabled && field.onChange(opt.value)}
                          className={cn(
                            "min-h-[36px] py-1.5 px-4 rounded-[20px] text-[13px] font-medium transition-all flex items-center justify-center border max-w-full text-center break-words",
                            isDisabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                            isSelected
                              ? "bg-[#2186FF] text-white border-[#2186FF] shadow-[0px_0px_15px_rgba(33,134,255,0.4)]"
                              : "bg-white/15 text-white border-transparent hover:bg-white/20"
                          )}
                        >
                          <span className="break-words max-w-full">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </FormControl>
              )}

              {/* Select / Dropdown */}
              {(q.type === "select" || q.type === "dropdown" || isCitizenship) && (
                <Select onValueChange={field.onChange} value={field.value || ""} disabled={isDisabled}>
                  <FormControl>
                    <SelectTrigger className={cn(
                      "bg-white/15 border-none rounded-[7px] text-white h-[40px]! w-full min-w-0 max-w-full [&_svg]:text-white",
                      isDisabled && "cursor-not-allowed opacity-60"
                    )}>
                      <SelectValue placeholder={q.hintText || (isCitizenship ? "Select Citizenship" : "Select")} className="text-white truncate" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent
                    alignItemWithTrigger={false}
                    side="bottom"
                    align="start"
                    sideOffset={4}
                    className="bg-[#034593] text-white border border-white/20 max-h-[260px] shadow-2xl"
                  >
                    {options.map((opt, i) => (
                      <SelectItem
                        key={i}
                        value={opt.value}
                        className="cursor-pointer text-white break-words"
                      >
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {/* Date */}
              {isDateField(q) && (
                <FormControl>
                  <DateInput
                    id={q.questionId}
                    isDob={isDobQuestion(q)}
                    disabled={isDisabled}
                    placeholder={q.hintText || "MM/DD/YYYY"}
                    value={field.value}
                    onChange={(date, str) => {
                      if (isDisabled) return;
                      if (date && !isNaN(date.getTime())) {
                        field.onChange(date.toISOString());
                      } else if (str) {
                        field.onChange(str);
                      } else {
                        field.onChange("");
                      }
                    }}
                    onBlur={field.onBlur}
                    hasError={!!form.formState.errors[q.questionId]}
                    className="h-[40px]! px-3"
                    calendarDisabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                  />
                </FormControl>
              )}

              {/* Checkbox Group */}
              {q.type === "checkbox" && options.length > 0 && (
                <FormControl>
                  <div className="flex flex-wrap items-center gap-[15px] pt-1">
                    {options.map((opt, i) => {
                      const currentValues: string[] = Array.isArray(field.value)
                        ? field.value
                        : field.value
                          ? [String(field.value)]
                          : [];
                      const isChecked = currentValues.some(
                        (v) => String(v).trim().toLowerCase() === String(opt.value).trim().toLowerCase()
                      );

                      return (
                        <label
                          key={i}
                          className={cn(
                            "flex items-center gap-2 select-none max-w-full min-w-0",
                            isDisabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                          )}
                        >
                          <Checkbox
                            checked={isChecked}
                            disabled={isDisabled}
                            onCheckedChange={(checked) => {
                              if (isDisabled) return;
                              let nextValues: string[];
                              if (checked) {
                                nextValues = [...currentValues, String(opt.value)];
                              } else {
                                nextValues = currentValues.filter(
                                  (v) => String(v).trim().toLowerCase() !== String(opt.value).trim().toLowerCase()
                                );
                              }
                              field.onChange(nextValues);
                            }}
                            className="bg-transparent border-white/30 data-checked:!bg-[#2186FF] data-checked:!border-[#2186FF] data-checked:text-white rounded-[4px] shrink-0 disabled:cursor-not-allowed"
                          />
                          <span className="text-[#E0E0E0] text-[14px] font-medium leading-[21px] break-words min-w-0">
                            {opt.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </FormControl>
              )}

              {/* Single Boolean Checkbox */}
              {q.type === "checkbox" && options.length === 0 && (
                <>
                  <FormControl>
                    <Checkbox
                      checked={field.value === true || field.value === "true" || field.value === "Yes" || Boolean(field.value)}
                      disabled={isDisabled}
                      onCheckedChange={(checked) => {
                        if (isDisabled) return;
                        field.onChange(checked);
                      }}
                      className="bg-transparent border-white/30 data-checked:!bg-[#2186FF] data-checked:!border-[#2186FF] data-checked:text-white rounded-[4px] shrink-0 disabled:cursor-not-allowed"
                    />
                  </FormControl>
                  <FormLabel className={cn(
                    "text-[#E0E0E0] font-medium text-[14px] leading-[21px] min-w-0",
                    isDisabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                  )}>
                    <span className="break-words">
                      {q.text}
                      {q.required && !isDisabled && (
                        <span className="text-[#D11D21] select-none whitespace-nowrap">{"\u00A0"}*</span>
                      )}
                      {isDisabled && (
                        <span className="ml-2 text-xs font-normal text-white/60 bg-white/10 px-2 py-0.5 rounded-[4px] select-none border border-white/10 whitespace-nowrap align-middle">
                          Archived
                        </span>
                      )}
                    </span>
                  </FormLabel>
                </>
              )}

              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    );
  };

  return (
    <div className="w-[90%] lg:w-[80%] mt-[30px] z-10">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="w-full flex flex-col gap-[30px]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-[30px] gap-y-[30px] w-full min-w-0">
            {visibleQuestions.map(renderField)}
          </div>

          {/* Bottom Actions */}
          <div className="max-w-full mr-auto flex flex-col items-start gap-[40px]">
            <div className="flex flex-row gap-[15px] items-center">
              <Dialog open={isSaveDialogOpen} onOpenChange={setIsSaveDialogOpen}>
                <DialogTrigger>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-[167px] h-[42px] rounded-[96px] bg-white/15 border-none text-white hover:bg-white/20 font-bold text-[14px]"
                  >
                    Save & Exit
                  </Button>
                </DialogTrigger>
                <DialogContent showCloseButton={false} className="w-[343px] h-[340px] bg-gradient-to-b from-[#034593] to-[#01152D] rounded-[32px] border-none p-0 flex flex-col items-center">
                  <div className="w-[67px] h-[67px] mt-[39px] bg-white/15 rounded-full flex items-center justify-center">
                    <Check size={40} strokeWidth={3} className="text-white" />
                  </div>
                  <div className="flex flex-col items-center mt-[8px] w-[314px] px-2">
                    <h2 className="font-semibold text-[22px] leading-[33px] text-white text-center">Save & Exit</h2>
                    <p className="text-[13px] leading-[160%] text-[#E0E0E0] text-center mt-[5px] max-w-[243px]">
                      Your progress will be saved. You can continue from where you left off anytime.
                    </p>
                  </div>
                  <div className="absolute bottom-[39px] flex flex-row items-center gap-[5px] w-[289px] justify-center">
                    <DialogClose>
                      <button className="w-[142px] h-[51px] bg-white/15 rounded-[73px] flex items-center justify-center text-[14px] text-white hover:bg-white/20 transition">
                        Cancel
                      </button>
                    </DialogClose>
                    <button
                      type="button"
                      onClick={() => {
                        handleSaveDraft();
                        setIsSaveDialogOpen(false);
                      }}
                      className="w-[142px] h-[51px] bg-gradient-to-br from-[#2186FF] to-[rgba(33,134,255,0.15)] rounded-[73px] flex items-center justify-center text-[14px] text-white hover:opacity-90 transition"
                    >
                      Save & Exit
                    </button>
                  </div>
                </DialogContent>
              </Dialog>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-[167px] h-[42px] rounded-[96px] bg-gradient-to-br from-[#2186FF] to-[rgba(33,134,255,0.15)] text-[#DDEBF8] hover:opacity-90 font-bold text-[14px] border-none disabled:opacity-50"
              >
                {isSubmitting ? "Submitting..." : "Continue"}
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
};
