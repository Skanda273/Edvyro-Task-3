const { parsePositiveIntId } = require("./internship.validator");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[+\d\s()-]{7,20}$/;

function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (trimmed.length < 10 || trimmed.length > 300) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function validateApplicationPayload(body) {
  const errors = [];

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      errors: [{ field: "body", message: "Request body must be a JSON object." }],
      data: null,
    };
  }

  const internshipId = parsePositiveIntId(body.internshipId);
  if (!internshipId) {
    errors.push({
      field: "internshipId",
      message: "internshipId must be a valid positive integer.",
    });
  }

  let applicantName = "";
  if (typeof body.applicantName !== "string") {
    errors.push({ field: "applicantName", message: "Full name is required." });
  } else {
    applicantName = body.applicantName.trim();
    if (applicantName.length < 2 || applicantName.length > 80) {
      errors.push({
        field: "applicantName",
        message: "Full name must be between 2 and 80 characters.",
      });
    }
  }

  let applicantEmail = "";
  if (typeof body.applicantEmail !== "string") {
    errors.push({ field: "applicantEmail", message: "Email address is required." });
  } else {
    applicantEmail = body.applicantEmail.trim().toLowerCase();
    if (
      applicantEmail.length < 5 ||
      applicantEmail.length > 120 ||
      !EMAIL_PATTERN.test(applicantEmail)
    ) {
      errors.push({
        field: "applicantEmail",
        message: "Provide a valid email address.",
      });
    }
  }

  let phone = "";
  if (typeof body.phone !== "string") {
    errors.push({ field: "phone", message: "Phone number is required." });
  } else {
    phone = body.phone.trim();
    const digitCount = phone.replace(/\D/g, "").length;
    if (!PHONE_PATTERN.test(phone) || digitCount < 7) {
      errors.push({
        field: "phone",
        message: "Provide a valid phone number (7–20 digits/characters).",
      });
    }
  }

  let portfolioUrl = "";
  if (typeof body.portfolioUrl !== "string" || !isSafeHttpUrl(body.portfolioUrl)) {
    errors.push({
      field: "portfolioUrl",
      message: "Provide a valid http:// or https:// portfolio or GitHub URL.",
    });
  } else {
    portfolioUrl = body.portfolioUrl.trim();
  }

  let coverNote = "";
  if (typeof body.coverNote !== "string") {
    errors.push({ field: "coverNote", message: "Cover note is required." });
  } else {
    coverNote = body.coverNote.trim();
    if (coverNote.length < 20 || coverNote.length > 1000) {
      errors.push({
        field: "coverNote",
        message: "Cover note must be between 20 and 1000 characters.",
      });
    }
  }

  if (body.consentAccepted !== true) {
    errors.push({
      field: "consentAccepted",
      message: "You must confirm that your application details are accurate.",
    });
  }

  return {
    errors,
    data: {
      internshipId,
      applicantName,
      applicantEmail,
      phone,
      portfolioUrl,
      coverNote,
      consentAccepted: true,
    },
  };
}

module.exports = {
  validateApplicationPayload,
  isSafeHttpUrl,
};
