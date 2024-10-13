export interface AdmissionForm {
  course: string;
  intake: string;
  pointOfEntry: number;
  firstName: string;
  lastName: string;
  gender: string;
  DOB: string;
  ethnicity: string;
  email: string;
  contactNumber: string;
  homeAddress: string;
  postcode: string;
  county: string;
  countryOfBirth: string;
  legalNationality: string;
  dualNationality: string;
  countryOfResidence: string;
  disability: string;
  additionalSupport: string;
  feePaymentMethod: string;
  englishQualifications: EnglishQualificationsEntity[] | null;
  qualifications?: QualificationsEntity[] | null;
  workExperience?: WorkExperienceEntity[] | null;
  referenceDetails: string;
  personalStatement: string;
  declaration: boolean;
  declarationDate: string;
}

export interface EnglishQualificationsEntity {
  awardingBody: string;
  dateOfCompletion: string;
  institute: string;
  level: string;
}

export interface QualificationsEntity {
  institute: string;
  qualification: string;
  subject: string;
  country: string;
  dateOfCompletion: string;
}
export interface WorkExperienceEntity {
  from: string;
  to: string;
  employer: string;
  position: string;
  responsibilities: string;
}
