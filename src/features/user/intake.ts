export type IntakeFormStatus = "draft" | "in_progress" | "completed" | "submitted";

export type IntakeYesNo = "yes" | "no";

export interface UserIntakeFormData {
  personalInfo?: {
    mailingCity?: string;
    mailingState?: string;
    mailingZipCode?: string;
    residentialAddress?: string;
    dateOfBirth?: string;
    gender?: string;
    maritalStatus?: string;
    nationality?: string;
    ethnicOrigin?: string;
    homePhone?: string;
    officePhone?: string;
    email?: string;
    height?: string;
  };
  spiritualExperience?: {
    bornAgain?: IntakeYesNo;
    bornAgainWhen?: string;
    bornAgainWhere?: string;
    holyGhostBaptized?: IntakeYesNo;
    holyGhostWhen?: string;
    holyGhostWhere?: string;
    waterImmersionBaptized?: IntakeYesNo;
    waterImmersionWhen?: string;
    waterImmersionWhere?: string;
    churchName?: string;
    churchLocation?: string;
    pastorName?: string;
  };
  educationalExperience?: {
    schoolsAttended?: string;
    dates?: string;
    qualificationsObtained?: string;
  };
  employmentStatus?: {
    status?: "Employed" | "Unemployed" | "Retired";
    familyAnnualIncome?: string;
  };
  declaration?: {
    agreed?: boolean;
    name?: string;
    address?: string;
    signatureDate?: string;
  };
}

const isFilled = (value: unknown) => {
  if (typeof value === "boolean") return value;
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return true;
};

export const calculateIntakeProgress = (intakeFormData?: UserIntakeFormData) => {
  if (!intakeFormData) return 0;

  const personal = intakeFormData.personalInfo || {};
  const spiritual = intakeFormData.spiritualExperience || {};
  const education = intakeFormData.educationalExperience || {};
  const employment = intakeFormData.employmentStatus || {};
  const declaration = intakeFormData.declaration || {};

  const requiredChecks: unknown[] = [
    personal.mailingCity,
    personal.mailingState,
    personal.mailingZipCode,
    personal.residentialAddress,
    personal.dateOfBirth,
    personal.gender,
    personal.maritalStatus,
    personal.nationality,
    personal.ethnicOrigin,
    personal.homePhone,
    personal.officePhone,
    personal.email,
    personal.height,
    spiritual.bornAgain,
    spiritual.holyGhostBaptized,
    spiritual.waterImmersionBaptized,
    spiritual.churchName,
    spiritual.churchLocation,
    spiritual.pastorName,
    education.schoolsAttended,
    education.dates,
    education.qualificationsObtained,
    employment.status,
    employment.familyAnnualIncome,
    declaration.agreed,
  ];

  const completed = requiredChecks.filter(isFilled).length;
  return Math.round((completed / requiredChecks.length) * 100);
};

export const resolveIntakeState = (intakeFormData?: UserIntakeFormData) => {
  const progress = calculateIntakeProgress(intakeFormData);
  const status: IntakeFormStatus = progress >= 100 ? "completed" : "in_progress";

  return {
    progress,
    status,
    intakeCompletedAt: progress >= 100 ? new Date() : null,
  };
};

export const hasCompletedIntake = (params: {
  intakeFormStatus?: IntakeFormStatus;
  intakeFormProgress?: number;
}) =>
  params.intakeFormStatus === "completed" ||
  params.intakeFormStatus === "submitted" ||
  (params.intakeFormProgress || 0) >= 100;
