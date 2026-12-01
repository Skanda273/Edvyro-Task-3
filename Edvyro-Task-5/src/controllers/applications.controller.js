const { AppError } = require("../middleware/errorHandler");
const {
  validateApplicationPayload,
} = require("../validators/application.validator");

function createApplicationsController(db) {
  const findInternshipStmt = db.prepare(
    "SELECT id, title, company, status FROM internships WHERE id = ?"
  );

  const insertApplicationStmt = db.prepare(`
    INSERT INTO applications (
      internship_id, applicant_name, applicant_email, phone,
      portfolio_url, cover_note, consent_accepted
    ) VALUES (
      @internshipId, @applicantName, @applicantEmail, @phone,
      @portfolioUrl, @coverNote, @consentAccepted
    )
  `);

  const getReceiptStmt = db.prepare(
    "SELECT id, internship_id, created_at FROM applications WHERE id = ?"
  );

  function submitApplication(req, res) {
    const body = {
      ...(req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body
        : {}),
    };

    if (req.params.id !== undefined && body.internshipId === undefined) {
      body.internshipId = req.params.id;
    }

    const { errors, data } = validateApplicationPayload(body);
    if (errors.length > 0) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Please fix the highlighted application fields.",
        errors
      );
    }

    const internship = findInternshipStmt.get(data.internshipId);
    if (!internship) {
      throw new AppError(
        404,
        "INTERNSHIP_NOT_FOUND",
        `Internship with id ${data.internshipId} was not found.`
      );
    }

    if (internship.status !== "open") {
      throw new AppError(
        409,
        "ROLE_CLOSED",
        "This internship is no longer accepting applications."
      );
    }

    try {
      const info = insertApplicationStmt.run({
        internshipId: data.internshipId,
        applicantName: data.applicantName,
        applicantEmail: data.applicantEmail,
        phone: data.phone,
        portfolioUrl: data.portfolioUrl,
        coverNote: data.coverNote,
        consentAccepted: 1,
      });

      const receipt = getReceiptStmt.get(info.lastInsertRowid);

      return res.status(201).json({
        success: true,
        data: {
          applicationId: receipt.id,
          internshipId: receipt.internship_id,
          roleTitle: internship.title,
          company: internship.company,
          submittedAt: receipt.created_at,
        },
      });
    } catch (err) {
      if (
        err &&
        typeof err.code === "string" &&
        err.code.startsWith("SQLITE_CONSTRAINT")
      ) {
        throw new AppError(
          409,
          "DUPLICATE_APPLICATION",
          "An application with this email has already been submitted for this internship."
        );
      }
      throw err;
    }
  }

  return {
    submitApplication,
  };
}

module.exports = {
  createApplicationsController,
};
