export const shapeUserResponse = (user: any) => {
  if (!user) return null;
  const base = { ...user };

  // If the user is NOT a student (user type), strip student-only fields
  if (user.type !== "user") {
    delete base.intakeFormData;
    delete base.intakeFormStatus;
    delete base.intakeFormProgress;
    delete base.intakeCompletedAt;
    delete base.paymentStatus;
    delete base.matricNumber;
    delete base.admissionYear;
    delete base.admissionSessionId;
    delete base.departmentCode;
  }

  // If the user is NOT a coordinator, strip coordinator-only fields
  if (user.type !== "coordinator") {
    delete base.coordinatorAssignedAt;
    delete base.coordinatorUnassignedAt;
    delete base.coordinatorUnassignedReason;
    delete base.unassignedAt;
  }

  return base;
};
