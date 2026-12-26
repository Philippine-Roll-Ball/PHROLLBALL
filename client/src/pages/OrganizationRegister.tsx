import { useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Plus,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { auth } from "@/config/firebase";
import { formatFileSize, getApiErrorMessage, getTodayDateInputValue } from "@/lib/apiError";
import {
  APPLICATION_FILE_ACCEPT,
  validateApplicationFile,
} from "@/lib/applicationDocuments";
import {
  createApplication,
  getOwnApplication,
  submitApplication,
  updateApplication,
  uploadApplicationDocument,
  type OrganizationApplicationPayload,
} from "@/services/applicationService";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RequiredDocKey = "secDti" | "permit" | "representativeId";

const REQUIRED_DOCUMENTS: Array<{
  key: RequiredDocKey;
  label: string;
  description: string;
}> = [
  {
    key: "secDti",
    label: "SEC / DTI Registration",
    description: "Certificate of registration for the organization.",
  },
  {
    key: "permit",
    label: "Mayor's / Business Permit",
    description: "Current mayor's permit or proof of operations.",
  },
  {
    key: "representativeId",
    label: "Representative Valid ID",
    description: "Government-issued ID of the authorized representative.",
  },
];

const STEPS = [
  { number: 1, label: "Account" },
  { number: 2, label: "Organization" },
  { number: 3, label: "Representative" },
  { number: 4, label: "Documents" },
];

type ExtraDocument = {
  id: number;
  documentType: string;
  file: File | null;
};

function cleanOptional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

const inputClass =
  "w-full px-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

const fileInputClass =
  "block w-full text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium file:text-secondary-foreground hover:file:bg-secondary/80 disabled:opacity-60";

export default function OrganizationRegister() {
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const [account, setAccount] = useState({
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [organization, setOrganization] = useState({
    name: "",
    acronym: "",
    address: "",
    contactEmail: "",
    contactPhone: "",
    description: "",
    logoUrl: "",
  });

  const [representative, setRepresentative] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    suffix: "",
    contactNumber: "",
    birthDate: "",
    address: "",
    sex: "",
    educationalAttainment: "",
    nationality: "",
    occupation: "",
    otherSports: "",
  });

  const [requiredFiles, setRequiredFiles] = useState<Record<RequiredDocKey, File | null>>({
    secDti: null,
    permit: null,
    representativeId: null,
  });
  const [extraDocs, setExtraDocs] = useState<ExtraDocument[]>([]);
  const extraDocIdRef = useRef(0);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [applicationId, setApplicationId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitProgress, setSubmitProgress] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const updateAccount = (field: keyof typeof account, value: string) => {
    setAccount((prev) => ({ ...prev, [field]: value }));
  };

  const updateOrganization = (field: keyof typeof organization, value: string) => {
    setOrganization((prev) => ({ ...prev, [field]: value }));
  };

  const updateRepresentative = (field: keyof typeof representative, value: string) => {
    setRepresentative((prev) => ({ ...prev, [field]: value }));
  };

  const validateStep = (stepNumber: number): string | null => {
    if (stepNumber === 1) {
      const email = account.email.trim();
      if (!email) return "Email is required.";
      if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address.";
      if (account.password.length < 6) return "Password must be at least 6 characters.";
      if (account.password !== account.confirmPassword) return "Passwords do not match.";
      return null;
    }

    if (stepNumber === 2) {
      if (!organization.name.trim()) return "Organization name is required.";
      if (!organization.address.trim()) return "Organization address is required.";
      if (!organization.contactEmail.trim()) return "Organization contact email is required.";
      if (!EMAIL_PATTERN.test(organization.contactEmail.trim())) {
        return "Enter a valid organization contact email address.";
      }
      if (!organization.contactPhone.trim()) return "Organization contact phone is required.";
      return null;
    }

    if (stepNumber === 3) {
      const requiredFields: Array<[keyof typeof representative, string]> = [
        ["firstName", "First name"],
        ["middleName", "Middle name"],
        ["lastName", "Last name"],
        ["contactNumber", "Contact number"],
        ["address", "Address"],
        ["sex", "Sex"],
        ["educationalAttainment", "Educational attainment"],
        ["nationality", "Nationality"],
        ["occupation", "Occupation"],
      ];

      for (const [field, label] of requiredFields) {
        if (!representative[field].trim()) {
          return `${label} is required.`;
        }
      }

      if (!representative.birthDate) return "Birth date is required.";
      const birthDate = new Date(`${representative.birthDate}T00:00:00`);
      if (Number.isNaN(birthDate.getTime()) || birthDate.getTime() > Date.now()) {
        return "Birth date must be a valid date that is not in the future.";
      }
      return null;
    }

    for (const document of REQUIRED_DOCUMENTS) {
      const file = requiredFiles[document.key];
      if (!file) return `${document.label} is required.`;
      const fileError = validateApplicationFile(file);
      if (fileError) return `${document.label}: ${fileError}`;
    }

    for (let index = 0; index < extraDocs.length; index += 1) {
      const extra = extraDocs[index];
      const hasType = extra.documentType.trim() !== "";
      const hasFile = extra.file !== null;
      if (!hasType && !hasFile) continue;
      if (!hasType) return `Enter a document type for additional document ${index + 1}.`;
      if (!hasFile) return `Choose a file for "${extra.documentType.trim()}" or remove the row.`;
      if (extra.documentType.trim().length > 50) {
        return "Document type must be 50 characters or fewer.";
      }
      const fileError = validateApplicationFile(extra.file);
      if (fileError) return `${extra.documentType.trim()}: ${fileError}`;
    }

    return null;
  };

  const buildPayload = (): OrganizationApplicationPayload => ({
    organization: {
      name: organization.name.trim(),
      acronym: cleanOptional(organization.acronym),
      address: organization.address.trim(),
      contactEmail: organization.contactEmail.trim(),
      contactPhone: organization.contactPhone.trim(),
      description: cleanOptional(organization.description),
      logoUrl: cleanOptional(organization.logoUrl),
    },
    representative: {
      firstName: representative.firstName.trim(),
      middleName: representative.middleName.trim(),
      lastName: representative.lastName.trim(),
      suffix: cleanOptional(representative.suffix),
      contactNumber: representative.contactNumber.trim(),
      birthDate: representative.birthDate,
      address: representative.address.trim(),
      sex: representative.sex.trim(),
      educationalAttainment: representative.educationalAttainment.trim(),
      nationality: representative.nationality.trim(),
      occupation: representative.occupation.trim(),
      otherSports: representative.otherSports
        .split(",")
        .map((sport) => sport.trim())
        .filter(Boolean),
    },
  });

  const buildDocumentRequests = (): Array<{ documentType: string; file: File }> => {
    const documents: Array<{ documentType: string; file: File }> = [];

    for (const document of REQUIRED_DOCUMENTS) {
      const file = requiredFiles[document.key];
      if (file) documents.push({ documentType: document.label, file });
    }

    for (const extra of extraDocs) {
      const documentType = extra.documentType.trim();
      if (documentType && extra.file) {
        documents.push({ documentType, file: extra.file });
      }
    }

    return documents;
  };

  const handleRequiredFileChange = (
    key: RequiredDocKey,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setRequiredFiles((prev) => ({ ...prev, [key]: null }));
      return;
    }

    const fileError = validateApplicationFile(file);
    if (fileError) {
      setError(fileError);
      event.target.value = "";
      setRequiredFiles((prev) => ({ ...prev, [key]: null }));
      return;
    }

    setError(null);
    setRequiredFiles((prev) => ({ ...prev, [key]: file }));
  };

  const handleExtraFileChange = (id: number, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (file) {
      const fileError = validateApplicationFile(file);
      if (fileError) {
        setError(fileError);
        event.target.value = "";
        return;
      }
    }

    setError(null);
    setExtraDocs((prev) => prev.map((doc) => (doc.id === id ? { ...doc, file } : doc)));
  };

  const addExtraDoc = () => {
    extraDocIdRef.current += 1;
    setExtraDocs((prev) => [
      ...prev,
      { id: extraDocIdRef.current, documentType: "", file: null },
    ]);
  };

  const removeExtraDoc = (id: number) => {
    setExtraDocs((prev) => prev.filter((doc) => doc.id !== id));
  };

  const goToPreviousStep = () => {
    if (submitting) return;
    setError(null);
    setStep((prev) => Math.max(1, prev - 1));
  };

  const completeSubmission = async (submittedApplicationId: number) => {
    setApplicationId(submittedApplicationId);
    try {
      await signOut(auth);
    } catch (signOutError) {
      console.error("Failed to sign out after organization submission:", signOutError);
    }
    setFirebaseUser(null);
    setSubmitted(true);
  };

  const handleFinalSubmit = async () => {
    setSubmitError(null);
    setError(null);

    for (let stepNumber = 1; stepNumber <= 4; stepNumber += 1) {
      const validationError = validateStep(stepNumber);
      if (validationError) {
        setStep(stepNumber);
        setError(validationError);
        return;
      }
    }

    setSubmitting(true);

    let user = firebaseUser;
    let createdAccountNow = false;
    const payload = buildPayload();
    const documentsToUpload = buildDocumentRequests();

    try {
      if (!user) {
        setSubmitProgress("Creating your account...");
        const credential = await createUserWithEmailAndPassword(
          auth,
          account.email.trim(),
          account.password
        );
        user = credential.user;
        createdAccountNow = true;
        setFirebaseUser(user);
      }

      let token = await user.getIdToken();
      let appId = applicationId;
      const uploadedKeys = new Set<string>();

      if (appId === null) {
        setSubmitProgress("Saving your application draft...");
        try {
          const draft = await createApplication(
            { type: "Organization", payload, submit: false },
            token
          );
          appId = draft.applicationID;
          setApplicationId(appId);
        } catch (draftError) {
          if (createdAccountNow && user) {
            try {
              await deleteUser(user);
            } catch (cleanupError) {
              console.error("Failed to remove Firebase account after draft error:", cleanupError);
            }
            try {
              await signOut(auth);
            } catch (signOutError) {
              console.error("Failed to sign out after draft error:", signOutError);
            }
            setFirebaseUser(null);
          }
          throw draftError;
        }
      } else {
        const existing = await getOwnApplication(appId, token);
        if (existing.status === "Submitted" || existing.status === "UnderReview") {
          await completeSubmission(appId);
          return;
        }
        if (existing.status !== "Draft" && existing.status !== "NeedsRevision") {
          setSubmitError(
            `This application has already been ${String(existing.status).toLowerCase()}.`
          );
          return;
        }

        setSubmitProgress("Updating your application draft...");
        token = await user.getIdToken();
        await updateApplication(appId, payload, token);
        for (const document of existing.documents) {
          uploadedKeys.add(`${document.documentType}::${document.originalFileName}`);
        }
      }

      for (const document of documentsToUpload) {
        const key = `${document.documentType}::${document.file.name}`;
        if (uploadedKeys.has(key)) continue;

        setSubmitProgress(`Uploading ${document.file.name}...`);
        await uploadApplicationDocument(
          appId,
          { file: document.file, documentType: document.documentType },
          token
        );
        uploadedKeys.add(key);
      }

      setSubmitProgress("Submitting your application...");
      await submitApplication(appId, token);
      await completeSubmission(appId);
    } catch (submitFailure) {
      setSubmitError(
        getApiErrorMessage(
          submitFailure,
          "Unable to submit your organization application. Please try again."
        )
      );
    } finally {
      setSubmitting(false);
      setSubmitProgress("");
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    if (step < 4) {
      const validationError = validateStep(step);
      if (validationError) {
        setError(validationError);
        return;
      }
      setError(null);
      setStep((prev) => Math.min(4, prev + 1));
      return;
    }

    void handleFinalSubmit();
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 py-8 px-4">
        <div className="w-full max-w-xl bg-card border border-border rounded-xl p-8 shadow-sm text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl text-foreground">Application Submitted</h1>
          <p className="text-sm text-muted-foreground mt-2">
            {applicationId !== null
              ? `Your organization application (#${applicationId}) has been received and is now pending review by the PRBA Super Administrator.`
              : "Your organization application has been received and is now pending review by the PRBA Super Administrator."}
          </p>

          <div className="mt-5 rounded-lg border border-border bg-muted/40 p-4 text-left text-sm text-muted-foreground">
            <p className="font-medium text-foreground">What happens next?</p>
            <ul className="mt-2 list-disc pl-5 space-y-1">
              <li>
                PRBA will review your organization details and submitted documents.
              </li>
              <li>
                Once approved, your account ({account.email.trim()}) becomes an Organization
                Administrator account linked to your organization.
              </li>
              <li>
                You can then log in with the email and password you just created to manage your
                organization profile.
              </li>
            </ul>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/login">
              <Button type="button" className="w-full sm:w-auto">
                Go to Login
              </Button>
            </Link>
            <Link to="/">
              <Button type="button" variant="outline" className="w-full sm:w-auto">
                Back to Home
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 py-8 px-4">
      <div className="w-full max-w-3xl bg-card border border-border rounded-xl p-6 sm:p-8 shadow-sm">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to home
        </Link>

        <div className="text-center mb-5">
          <div className="w-12 h-12 mx-auto rounded-full gradient-hero flex items-center justify-center mb-3">
            <Building2 className="w-6 h-6 text-white" aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-foreground">
            Register an Organization
          </h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-xl mx-auto">
            Apply to become a PRBA-affiliated organization. Complete your organization and
            representative details, upload the required documents, and submit your application
            for review.
          </p>
        </div>

        {/* Stepper */}
        <ol className="flex items-start justify-between gap-1 mb-6" aria-label="Registration steps">
          {STEPS.map((item, index) => {
            const active = step >= item.number;
            return (
              <li key={item.number} className="flex-1 flex items-center">
                <div className="flex flex-col items-center w-full min-w-0">
                  <div
                    className={`flex items-center justify-center w-8 h-8 rounded-full border-2 text-sm font-bold transition-colors duration-300 ${
                      active
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-muted text-muted-foreground"
                    }`}
                    aria-current={step === item.number ? "step" : undefined}
                  >
                    {item.number}
                  </div>
                  <span
                    className={`mt-1 text-[11px] sm:text-xs text-center leading-tight ${
                      step === item.number
                        ? "text-foreground font-medium"
                        : "text-muted-foreground"
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
                {index < STEPS.length - 1 && (
                  <div
                    className={`h-1 w-full max-w-16 mx-1 sm:mx-2 rounded transition-colors duration-300 ${
                      step > item.number ? "bg-primary" : "bg-muted"
                    }`}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 mb-4"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-5" noValidate>
          {/* Step 1: Account */}
          {step === 1 && (
            <section className="space-y-4" aria-labelledby="org-step-account">
              <div>
                <h2 id="org-step-account" className="text-lg font-semibold text-foreground">
                  Step 1: Account Credentials
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Create the login account for your organization&apos;s representative. This
                  account will become the Organization Administrator once your application is
                  approved.
                </p>
              </div>

              <div>
                <label htmlFor="org-reg-email" className="block text-sm font-medium text-foreground mb-1">
                  Email Address <span className="text-destructive">*</span>
                </label>
                <input
                  id="org-reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={account.email}
                  onChange={(event) => updateAccount("email", event.target.value)}
                  disabled={submitting}
                  className={inputClass}
                  placeholder="organization@example.com"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="org-reg-password" className="block text-sm font-medium text-foreground mb-1">
                    Password <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="org-reg-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={account.password}
                      onChange={(event) => updateAccount("password", event.target.value)}
                      disabled={submitting}
                      className={`${inputClass} pr-10`}
                      placeholder="At least 6 characters"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center justify-center w-10 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="org-reg-confirm-password"
                    className="block text-sm font-medium text-foreground mb-1"
                  >
                    Confirm Password <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="org-reg-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={account.confirmPassword}
                      onChange={(event) => updateAccount("confirmPassword", event.target.value)}
                      disabled={submitting}
                      className={`${inputClass} pr-10`}
                      placeholder="Re-enter password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center justify-center w-10 text-muted-foreground hover:text-foreground"
                      aria-label={showConfirmPassword ? "Hide password confirmation" : "Show password confirmation"}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Step 2: Organization */}
          {step === 2 && (
            <section className="space-y-4" aria-labelledby="org-step-organization">
              <div>
                <h2 id="org-step-organization" className="text-lg font-semibold text-foreground">
                  Step 2: Organization Details
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Provide the official information for your organization. Approved organizations
                  are listed on the public PRBA website.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="org-reg-name" className="block text-sm font-medium text-foreground mb-1">
                    Organization Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="org-reg-name"
                    type="text"
                    required
                    maxLength={150}
                    value={organization.name}
                    onChange={(event) => updateOrganization("name", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                    placeholder="e.g. Manila Roll Ball Association"
                  />
                </div>
                <div>
                  <label htmlFor="org-reg-acronym" className="block text-sm font-medium text-foreground mb-1">
                    Acronym
                  </label>
                  <input
                    id="org-reg-acronym"
                    type="text"
                    maxLength={30}
                    value={organization.acronym}
                    onChange={(event) => updateOrganization("acronym", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                    placeholder="e.g. MRBA"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="org-reg-address" className="block text-sm font-medium text-foreground mb-1">
                  Address <span className="text-destructive">*</span>
                </label>
                <input
                  id="org-reg-address"
                  type="text"
                  required
                  maxLength={250}
                  value={organization.address}
                  onChange={(event) => updateOrganization("address", event.target.value)}
                  disabled={submitting}
                  className={inputClass}
                  placeholder="Complete office or headquarters address"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="org-reg-contact-email"
                    className="block text-sm font-medium text-foreground mb-1"
                  >
                    Organization Contact Email <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="org-reg-contact-email"
                    type="email"
                    required
                    maxLength={100}
                    value={organization.contactEmail}
                    onChange={(event) => updateOrganization("contactEmail", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                    placeholder="contact@organization.example"
                  />
                </div>
                <div>
                  <label
                    htmlFor="org-reg-contact-phone"
                    className="block text-sm font-medium text-foreground mb-1"
                  >
                    Organization Contact Phone <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="org-reg-contact-phone"
                    type="tel"
                    required
                    maxLength={20}
                    value={organization.contactPhone}
                    onChange={(event) => updateOrganization("contactPhone", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                    placeholder="e.g. 09123456789"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="org-reg-description"
                  className="block text-sm font-medium text-foreground mb-1"
                >
                  Description
                </label>
                <textarea
                  id="org-reg-description"
                  rows={3}
                  maxLength={1000}
                  value={organization.description}
                  onChange={(event) => updateOrganization("description", event.target.value)}
                  disabled={submitting}
                  className={`${inputClass} resize-y`}
                  placeholder="Brief description of your organization, programs, and activities"
                />
              </div>

              <div>
                <label htmlFor="org-reg-logo" className="block text-sm font-medium text-foreground mb-1">
                  Logo URL
                </label>
                <input
                  id="org-reg-logo"
                  type="url"
                  maxLength={500}
                  value={organization.logoUrl}
                  onChange={(event) => updateOrganization("logoUrl", event.target.value)}
                  disabled={submitting}
                  className={inputClass}
                  placeholder="https://example.com/logo.png"
                />
              </div>
            </section>
          )}

          {/* Step 3: Representative */}
          {step === 3 && (
            <section className="space-y-4" aria-labelledby="org-step-representative">
              <div>
                <h2
                  id="org-step-representative"
                  className="text-lg font-semibold text-foreground"
                >
                  Step 3: Authorized Representative
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  The representative will be the primary contact and Organization Administrator
                  for the organization once approved.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="rep-first-name" className="block text-sm font-medium text-foreground mb-1">
                    First Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="rep-first-name"
                    type="text"
                    required
                    maxLength={50}
                    value={representative.firstName}
                    onChange={(event) => updateRepresentative("firstName", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="rep-middle-name" className="block text-sm font-medium text-foreground mb-1">
                    Middle Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="rep-middle-name"
                    type="text"
                    required
                    maxLength={50}
                    value={representative.middleName}
                    onChange={(event) => updateRepresentative("middleName", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="rep-last-name" className="block text-sm font-medium text-foreground mb-1">
                    Last Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="rep-last-name"
                    type="text"
                    required
                    maxLength={50}
                    value={representative.lastName}
                    onChange={(event) => updateRepresentative("lastName", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="rep-suffix" className="block text-sm font-medium text-foreground mb-1">
                    Suffix
                  </label>
                  <input
                    id="rep-suffix"
                    type="text"
                    maxLength={5}
                    value={representative.suffix}
                    onChange={(event) => updateRepresentative("suffix", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                    placeholder="e.g. Jr., Sr."
                  />
                </div>
                <div>
                  <label htmlFor="rep-contact" className="block text-sm font-medium text-foreground mb-1">
                    Contact Number <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="rep-contact"
                    type="tel"
                    required
                    maxLength={11}
                    value={representative.contactNumber}
                    onChange={(event) => updateRepresentative("contactNumber", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                    placeholder="e.g. 09123456789"
                  />
                </div>
                <div>
                  <label htmlFor="rep-birth-date" className="block text-sm font-medium text-foreground mb-1">
                    Birth Date <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="rep-birth-date"
                    type="date"
                    required
                    max={getTodayDateInputValue()}
                    value={representative.birthDate}
                    onChange={(event) => updateRepresentative("birthDate", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="rep-sex" className="block text-sm font-medium text-foreground mb-1">
                    Sex <span className="text-destructive">*</span>
                  </label>
                  <select
                    id="rep-sex"
                    required
                    value={representative.sex}
                    onChange={(event) => updateRepresentative("sex", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  >
                    <option value="" disabled>
                      Select sex
                    </option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rep-nationality" className="block text-sm font-medium text-foreground mb-1">
                    Nationality <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="rep-nationality"
                    type="text"
                    required
                    maxLength={15}
                    value={representative.nationality}
                    onChange={(event) => updateRepresentative("nationality", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="rep-education" className="block text-sm font-medium text-foreground mb-1">
                    Educational Attainment <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="rep-education"
                    type="text"
                    required
                    maxLength={30}
                    value={representative.educationalAttainment}
                    onChange={(event) =>
                      updateRepresentative("educationalAttainment", event.target.value)
                    }
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="rep-occupation" className="block text-sm font-medium text-foreground mb-1">
                    Occupation <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="rep-occupation"
                    type="text"
                    required
                    maxLength={30}
                    value={representative.occupation}
                    onChange={(event) => updateRepresentative("occupation", event.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="rep-address" className="block text-sm font-medium text-foreground mb-1">
                  Address <span className="text-destructive">*</span>
                </label>
                <input
                  id="rep-address"
                  type="text"
                  required
                  maxLength={100}
                  value={representative.address}
                  onChange={(event) => updateRepresentative("address", event.target.value)}
                  disabled={submitting}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="rep-other-sports" className="block text-sm font-medium text-foreground mb-1">
                  Other Sports
                </label>
                <input
                  id="rep-other-sports"
                  type="text"
                  value={representative.otherSports}
                  onChange={(event) => updateRepresentative("otherSports", event.target.value)}
                  disabled={submitting}
                  className={inputClass}
                  placeholder="Comma-separated, e.g. Roll Ball, Basketball"
                />
              </div>
            </section>
          )}

          {/* Step 4: Documents */}
          {step === 4 && (
            <section className="space-y-5" aria-labelledby="org-step-documents">
              <div>
                <h2 id="org-step-documents" className="text-lg font-semibold text-foreground">
                  Step 4: Required Documents
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Upload clear copies of the required documents. Accepted formats are PDF, JPEG,
                  and PNG, up to 10 MB per file.
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm">
                <p className="font-medium text-foreground">Application Summary</p>
                <dl className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
                  <div>
                    <dt className="inline">Organization: </dt>
                    <dd className="inline text-foreground">{organization.name.trim() || "—"}</dd>
                  </div>
                  <div>
                    <dt className="inline">Representative: </dt>
                    <dd className="inline text-foreground">
                      {[representative.firstName, representative.middleName, representative.lastName]
                        .map((part) => part.trim())
                        .filter(Boolean)
                        .join(" ") || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Account Email: </dt>
                    <dd className="inline text-foreground break-all">
                      {account.email.trim() || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Selected Documents: </dt>
                    <dd className="inline text-foreground">
                      {buildDocumentRequests().length}
                    </dd>
                  </div>
                </dl>
                {applicationId !== null && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Draft application #{applicationId} is saved. You can adjust your details or
                    documents and submit again.
                  </p>
                )}
              </div>

              <div className="space-y-4">
                {REQUIRED_DOCUMENTS.map((document) => {
                  const selectedFile = requiredFiles[document.key];
                  return (
                    <div key={document.key} className="rounded-lg border border-border p-4">
                      <label
                        htmlFor={`org-doc-${document.key}`}
                        className="block text-sm font-medium text-foreground"
                      >
                        {document.label} <span className="text-destructive">*</span>
                      </label>
                      <p className="text-xs text-muted-foreground mt-0.5 mb-2">
                        {document.description}
                      </p>
                      <input
                        id={`org-doc-${document.key}`}
                        type="file"
                        accept={APPLICATION_FILE_ACCEPT}
                        disabled={submitting}
                        onChange={(event) =>
                          handleRequiredFileChange(document.key, event)
                        }
                        className={fileInputClass}
                      />
                      {selectedFile && (
                        <p className="mt-2 flex items-center gap-2 text-xs text-emerald-700">
                          <FileText className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                          <span className="break-all">
                            {selectedFile.name} ({formatFileSize(selectedFile.size)})
                          </span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium text-foreground">Additional Documents</h3>
                    <p className="text-xs text-muted-foreground">
                      Optional supporting documents (PDF, JPEG, or PNG, up to 10 MB each).
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addExtraDoc}
                    disabled={submitting || extraDocs.length >= 8}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Add Document
                  </Button>
                </div>

                {extraDocs.map((extra, index) => (
                  <div
                    key={extra.id}
                    className="rounded-lg border border-border p-4 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end"
                  >
                    <div>
                      <label
                        htmlFor={`extra-doc-type-${extra.id}`}
                        className="block text-sm font-medium text-foreground mb-1"
                      >
                        Document Type
                      </label>
                      <input
                        id={`extra-doc-type-${extra.id}`}
                        type="text"
                        maxLength={50}
                        value={extra.documentType}
                        disabled={submitting}
                        onChange={(event) => {
                          const value = event.target.value;
                          setExtraDocs((prev) =>
                            prev.map((doc) =>
                              doc.id === extra.id ? { ...doc, documentType: value } : doc
                            )
                          );
                        }}
                        className={inputClass}
                        placeholder="e.g. Endorsement Letter"
                        aria-label={`Document type for additional document ${index + 1}`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`extra-doc-file-${extra.id}`}
                        className="block text-sm font-medium text-foreground mb-1"
                      >
                        File
                      </label>
                      <input
                        id={`extra-doc-file-${extra.id}`}
                        type="file"
                        accept={APPLICATION_FILE_ACCEPT}
                        disabled={submitting}
                        onChange={(event) => handleExtraFileChange(extra.id, event)}
                        className={fileInputClass}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeExtraDoc(extra.id)}
                      disabled={submitting}
                      aria-label={`Remove additional document ${index + 1}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      Remove
                    </Button>
                    {extra.file && (
                      <p className="sm:col-span-3 flex items-center gap-2 text-xs text-emerald-700">
                        <FileText className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                        <span className="break-all">
                          {extra.file.name} ({formatFileSize(extra.file.size)})
                        </span>
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              )}

              {submitting && submitProgress && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground"
                >
                  <UploadCloud className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                  <span>{submitProgress}</span>
                </div>
              )}
            </section>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
            {step > 1 && (
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={goToPreviousStep}
                disabled={submitting}
              >
                Back
              </Button>
            )}
            <Button type="submit" className="w-full sm:flex-1" disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {step < 4
                ? "Next Step"
                : submitting
                ? submitProgress || "Submitting..."
                : applicationId !== null
                ? "Retry Submission"
                : "Submit Application"}
            </Button>
          </div>
        </form>

        <div className="mt-6 border-t border-border pt-4 text-center text-sm text-muted-foreground space-y-1">
          <p>
            Already have an account?{" "}
            <Link to="/login" className="text-primary underline hover:text-primary/90">
              Login here
            </Link>
          </p>
          <p>
            Registering as a player or coach?{" "}
            <Link to="/register" className="text-primary underline hover:text-primary/90">
              Use the member registration form
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
