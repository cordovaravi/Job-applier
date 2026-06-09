export type RootStackParamList = {
  PhoneAuth: undefined;
  Otp: { phone: string; verificationId?: string };
  ResumeUpload: undefined;
  JobTitles: { titles: string[] } | undefined;
  JobList: { title: string; country: string };
  Applications: undefined;
  Paywall: undefined;
};
