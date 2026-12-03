"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuestions, useOnboardingProgress, useCompleteQuestionnaireStep, useSaveQuestionnaireDraft, isAllOnboardingComplete } from "@/features/onboarding";
import { QuestionnaireLayout } from "./questionnaire-layout";
import { DynamicFormRenderer } from "./dynamic-form-renderer";
import { Skeleton } from "@/components/ui/skeleton";
import { QuestionnaireSubstep, QuestionnaireAnswer, QuestionnaireQuestion } from "@/features/onboarding/types/onboarding.types";
import { Suspense, useEffect, useMemo } from "react";
import { ClipboardList, HelpCircle, RotateCw } from "lucide-react";
import { useGetMe } from "@/features/users/api/users.queries";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { useProgressStore } from "../store/progress.store";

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

const getProfileValueForQuestion = (q: QuestionnaireQuestion, user: any): any => {
  if (!user) return undefined;

  const qId = (q.questionId || "").toLowerCase();
  const qText = (q.text || "").toLowerCase();
  const qHint = (q.hintText || "").toLowerCase();
  const qType = (q.type || "").toLowerCase().trim();

  // Direct property name match on user object
  if (user[q.questionId] !== undefined && user[q.questionId] !== null && user[q.questionId] !== "") {
    return user[q.questionId];
  }

  // First Name
  if (
    qId.includes("first_name") ||
    qId.includes("firstname") ||
    qText.includes("first name") ||
    qHint.includes("first name")
  ) {
    return user.firstName;
  }

  // Last Name
  if (
    qId.includes("last_name") ||
    qId.includes("lastname") ||
    qText.includes("last name") ||
    qHint.includes("last name")
  ) {
    return user.lastName;
  }

  // Full Name
  if (
    qId === "name" ||
    qId.includes("full_name") ||
    qId.includes("fullname") ||
    qText.includes("full name") ||
    (qText.includes("name") && !qText.includes("first") && !qText.includes("last") && !qText.includes("user"))
  ) {
    const fullName = user.name || [user.firstName, user.lastName].filter(Boolean).join(" ");
    return fullName || undefined;
  }

  // Email
  if (
    qType === "email" ||
    qId.includes("email") ||
    qText.includes("email") ||
    qHint.includes("email")
  ) {
    return user.email;
  }

  // Phone
  if (
    qType === "phone" ||
    qType === "tel" ||
    qId.includes("phone") ||
    qId.includes("mobile") ||
    qId.includes("cell") ||
    qId.includes("telephone") ||
    qText.includes("phone") ||
    qText.includes("mobile") ||
    qText.includes("cell")
  ) {
    return user.phone;
  }

  // Date of Birth / DOB
  if (
    (qType === "date" && (qText.includes("birth") || qText.includes("dob") || qId.includes("dob") || qId.includes("birth"))) ||
    qText.includes("date of birth") ||
    qText.includes("birth date") ||
    qText.includes("dob") ||
    qId.includes("dob") ||
    qId.includes("date_of_birth") ||
    qId.includes("birth_date")
  ) {
    return user.dob;
  }

  // Address
  if (
    qId.includes("primaryaddress") ||
    qId.includes("primary_address") ||
    qId.includes("address") ||
    qText.includes("primary address") ||
    qText.includes("street address") ||
    qText.includes("home address") ||
    qText.includes("residential address") ||
    (qText.includes("address") && !qText.includes("email"))
  ) {
    return user.primaryAddress || user.address;
  }

  // Citizenship
  if (qId.includes("citizen") || qText.includes("citizen")) {
    return user.citizenship || user.citizen;
  }

  return undefined;
};

const DynamicQuestionnaireContent = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const stepParam = searchParams.get("step");
  const isMovingBackward = searchParams.get("direction") === "back";

  const { data: questionsResponse, isLoading: isLoadingQuestions, refetch: refetchQuestions } = useQuestions();
  const { data: progressResponse, isLoading: isLoadingProgress } = useOnboardingProgress();
  const { data: userResponse } = useGetMe();
  const user = userResponse?.data;
  const completeMutation = useCompleteQuestionnaireStep();
  const draftMutation = useSaveQuestionnaireDraft();

  const isLoading = isLoadingQuestions || isLoadingProgress;

  const responseQuestionsData = questionsResponse?.data;
  const onboardingQuestions = useMemo(() => {
    const data: any = progressResponse?.data;
    const onboarding = data?.onboarding || data;
    const configuredSteps = data?.questionnaireSteps || onboarding?.questionnaireSteps;
    const list = Array.isArray(configuredSteps) ? configuredSteps : [];
    return list;
  }, [progressResponse]);
  const rawQuestionsData = onboardingQuestions.length ? onboardingQuestions : responseQuestionsData;

  // Filter substeps to only those that are active and contain at least one non-archived question
  const substeps: QuestionnaireSubstep[] = useMemo(() => {
    const rawList: QuestionnaireSubstep[] = Array.isArray(rawQuestionsData)
      ? rawQuestionsData
      : Array.isArray(rawQuestionsData?.substeps)
        ? rawQuestionsData.substeps
        : Array.isArray(rawQuestionsData?.questions)
          ? rawQuestionsData.questions
          : [];

    return rawList
      .filter((step) => {
        if (step.isActive === false) return false;
        if (!Array.isArray(step.questions) || step.questions.length === 0) return false;
        return step.questions.some((q) => !isQuestionArchived(q));
      })
      .sort((a, b) => (a.order ?? a.stepNumber ?? 0) - (b.order ?? b.stepNumber ?? 0));
  }, [rawQuestionsData]);

  const maxStep = substeps.length;
  const rawStepParam = stepParam ? parseInt(stepParam, 10) : 1;
  const currentStep = maxStep > 0 ? Math.min(Math.max(1, isNaN(rawStepParam) ? 1 : rawStepParam), maxStep) : 1;
  const activeSubstep = substeps[currentStep - 1];

  const totalQuestionsCount = substeps.reduce((acc, step) => {
    return acc + (Array.isArray(step.questions) ? step.questions.length : 0);
  }, 0);

  // Extract previously saved answers (from draft or submitted steps) into a key-value dictionary
  const rawData: any = progressResponse?.data;
  const onboardingData = rawData?.onboarding || rawData;
  const savedAnswersList = onboardingData?.questionnaire?.answers || [];

  const isAllStepsCompleted = isAllOnboardingComplete(onboardingData);

  useEffect(() => {
    if (!isLoadingProgress && isAllStepsCompleted) {
      router.replace("/dashboard/questionnaire/completed");
    }
  }, [isLoadingProgress, isAllStepsCompleted, router]);

  const savedAnswersMap = useMemo(() => {
    const map: Record<string, any> = {};
    if (!Array.isArray(savedAnswersList)) return map;

    const extract = (item: any) => {
      if (!item || !item.questionId) return;
      map[item.questionId] = item.value;
      if (Array.isArray(item.conditionalAnswers)) {
        item.conditionalAnswers.forEach(extract);
      }
    };

    savedAnswersList.forEach(extract);
    return map;
  }, [savedAnswersList]);

  const formatAnswers = (data: any): QuestionnaireAnswer[] => Array.isArray(data)
    ? data
    : Object.keys(data || {}).map((key) => ({ questionId: key, value: data[key] }));

  const currentStepNumber = activeSubstep?.stepNumber ?? activeSubstep?.substepNumber ?? currentStep;
  const isStep1 = currentStep === 1 || currentStepNumber === 1;
  const isStep7 = currentStep === 7 || currentStepNumber === 7;

  const initialFormValues = useMemo(() => {
    const values: Record<string, any> = { ...savedAnswersMap };

    if ((isStep1 || isStep7) && user && activeSubstep?.questions) {
      activeSubstep.questions.forEach((q) => {
        const existingVal = values[q.questionId];
        if (existingVal === undefined || existingVal === null || existingVal === "") {
          const profileVal = getProfileValueForQuestion(q, user);
          if (profileVal !== undefined && profileVal !== null && profileVal !== "") {
            values[q.questionId] = profileVal;
          }
        }
      });
    }

    return values;
  }, [savedAnswersMap, isStep1, isStep7, user, activeSubstep]);

  const allQuestionnaireSteps = onboardingQuestions.length ? onboardingQuestions : substeps;

  const handleComplete = (data: any) => {
    if (!activeSubstep) return;
    completeMutation.mutate({
      substepNumber: currentStepNumber,
      answers: formatAnswers(data),
    }, {
      onSuccess: (response: any) => {
        const returned = response?.data?.onboarding || response?.data;
        if (returned?.questionnaire) {
          queryClient.setQueryData(["onboarding", "progress"], response);
        }
        const status = returned?.questionnaire?.status;
        if (status === "completed") {
          router.push("/dashboard/questionnaire/completed");
          return;
        }
        if (isMovingBackward && currentStep > 1) {
          router.push(`/dashboard/questionnaire/form?step=${currentStep - 1}&direction=back`);
          return;
        }
        useProgressStore.getState().unlockStep(currentStep + 1);
        router.push(`/dashboard/questionnaire/form?step=${Math.min(currentStep + 1, maxStep)}`);
      },
      onError: (error: any) => {
        const response = error?.response?.data;
        if (error?.response?.status === 422) {
          const missing = Array.isArray(response?.missingQuestions) ? response.missingQuestions : [];
          const first = missing[0];
          toast.error(response?.message || "Answer the required visible questions before continuing.");
          if (first?.stepNumber) {
            const targetStep = substeps.findIndex((step) => step.stepNumber === first.stepNumber) + 1;
            if (targetStep > 0 && targetStep !== currentStep) router.push(`/dashboard/questionnaire/form?step=${targetStep}`);
          }
        } else if (error?.response?.status === 409) {
          queryClient.invalidateQueries({ queryKey: ["onboarding", "progress"] });
        }
      }
    });
  };

  const handleSaveDraft = (data: any) => {
    if (!activeSubstep) return;
    draftMutation.mutate({
      substepNumber: currentStepNumber,
      currentSubstep: currentStepNumber,
      answers: formatAnswers(data),
    }, {
      onSuccess: (response: any) => {
        const returned = response?.data?.onboarding || response?.data;
        if (returned?.questionnaire) queryClient.setQueryData(["onboarding", "progress"], response);
        router.push("/dashboard");
      },
      onError: (error: any) => {
        if (error?.response?.status === 409) queryClient.invalidateQueries({ queryKey: ["onboarding", "progress"] });
      }
    });
  };

  const handleBack = () => {
    if (currentStep > 1) {
      router.push(`/dashboard/questionnaire/form?step=${currentStep - 1}&direction=back`);
      return;
    }
    router.back();
  };

  const handleSkipHiddenSection = () => {
    if (isMovingBackward) {
      if (currentStep > 1) {
        router.replace(`/dashboard/questionnaire/form?step=${currentStep - 1}&direction=back`);
      } else {
        router.replace("/dashboard/questionnaire/start");
      }
      return;
    }

    const nextStep = currentStep + 1;
    if (nextStep <= maxStep) {
      router.replace(`/dashboard/questionnaire/form?step=${nextStep}`);
    } else {
      router.replace("/dashboard/questionnaire/completed");
    }
  };

  if (isLoading || isAllStepsCompleted) {
    return (
      <QuestionnaireLayout currentStep={currentStep} totalSteps={maxStep || 4}>
        <div className="w-[90%] lg:w-[80%] mt-[30px] z-10 flex flex-col gap-[30px]">
          <Skeleton className="w-1/3 h-[40px] rounded-[7px] bg-white/10" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-[30px] gap-y-[30px] w-full">
            {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="w-full h-[70px] rounded-[7px] bg-white/10" />)}
          </div>
        </div>
      </QuestionnaireLayout>
    );
  }

  // Entire questionnaire has no questions configured
  if (substeps.length === 0 || totalQuestionsCount === 0) {
    return (
      <div className="w-full min-h-screen bg-gradient-to-b from-[#034593] to-[#01152D] relative overflow-hidden flex flex-col items-center justify-center px-4 py-12">
        {/* Background Blobs */}
        <div className="absolute -top-[189px] left-[calc(50%-451px/2-738px)] w-[451px] h-[492px] bg-[#2186FF] opacity-45 blur-[203px] rounded-full pointer-events-none" />
        <div className="absolute -bottom-[170px] right-[-206px] w-[451px] h-[492px] bg-[#2186FF] opacity-45 blur-[203px] rounded-full pointer-events-none" />

        {/* Card */}
        <div className="w-full max-w-[540px] bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-8 md:p-10 flex flex-col items-center text-center z-10 shadow-[0_8px_32px_rgba(0,0,0,0.25)]">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#2186FF] to-[rgba(33,134,255,0.25)] flex items-center justify-center mb-6 shadow-lg shadow-[#2186FF]/20 ring-4 ring-white/10">
            <ClipboardList className="w-8 h-8 text-white" />
          </div>

          <h2 className="text-white font-semibold text-2xl md:text-3xl tracking-tight mb-3">
            No Questions Available
          </h2>

          <p className="text-[#E0E0E0] text-sm md:text-base leading-relaxed mb-8 max-w-[420px]">
            There are currently no questionnaire steps or questions configured. Please check back shortly or return to your dashboard.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full justify-center">
            <button
              onClick={() => router.push("/dashboard")}
              className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#2186FF] hover:bg-[#1a73e8] text-white text-sm font-semibold transition-all shadow-md hover:shadow-lg cursor-pointer"
            >
              Back to Dashboard
            </button>
            <button
              onClick={() => refetchQuestions()}
              className="w-full sm:w-auto px-6 py-3 rounded-full bg-white/15 hover:bg-white/20 border border-white/20 text-white text-sm font-medium transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Active step has no questions configured
  if (!activeSubstep || !Array.isArray(activeSubstep.questions) || activeSubstep.questions.length === 0) {
    return (
      <QuestionnaireLayout currentStep={currentStep} totalSteps={maxStep || 4}>
        <div className="w-full max-w-[540px] bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-8 md:p-10 flex flex-col items-center text-center z-10 mt-10 shadow-[0_8px_32px_rgba(0,0,0,0.25)]">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#2186FF] to-[rgba(33,134,255,0.2)] flex items-center justify-center mb-5 ring-4 ring-white/10">
            <HelpCircle className="w-7 h-7 text-white" />
          </div>
          <h3 className="text-white font-semibold text-xl md:text-2xl mb-2">
            No Questions Configured
          </h3>
          <p className="text-[#E0E0E0] text-sm leading-relaxed mb-6">
            There are no questions configured for this step yet.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/dashboard")}
              className="px-5 py-2.5 rounded-full bg-[#2186FF] hover:bg-[#1a73e8] text-white text-sm font-semibold transition cursor-pointer"
            >
              Dashboard
            </button>
            {currentStep < maxStep && (
              <button
                onClick={() => {
                  useProgressStore.getState().unlockStep(currentStep + 1);
                  router.push(`/dashboard/questionnaire/form?step=${currentStep + 1}`);
                }}
                className="px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/20 border border-white/20 text-white text-sm font-medium transition cursor-pointer"
              >
                Next Step
              </button>
            )}
          </div>
        </div>
      </QuestionnaireLayout>
    );
  }

  return (
      <QuestionnaireLayout currentStep={currentStep} totalSteps={maxStep} onBack={handleBack}>
      <div className="mt-[50px] text-[#FFFFFF] font-medium text-[14px] leading-[21px] tracking-[-0.01em] uppercase z-10 text-center max-w-full break-words [overflow-wrap:anywhere] break-all px-4">
        {activeSubstep.stepName || activeSubstep.title}
      </div>
      <DynamicFormRenderer
        key={currentStepNumber}
        questions={activeSubstep.questions}
        stepNumber={currentStepNumber}
        initialValues={initialFormValues}
        allSteps={allQuestionnaireSteps}
        savedAnswers={savedAnswersMap}
        onComplete={handleComplete}
        onSaveDraft={handleSaveDraft}
        onSkipHiddenSection={handleSkipHiddenSection}
        isSubmitting={completeMutation.isPending}
      />
    </QuestionnaireLayout>
  );
};

export const DynamicQuestionnaire = () => (
  <Suspense fallback={<div className="w-full min-h-screen bg-gradient-to-b from-[#034593] to-[#01152D]" />}>
    <DynamicQuestionnaireContent />
  </Suspense>
);
