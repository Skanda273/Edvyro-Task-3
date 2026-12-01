const { mapRowToInternship } = require("../db/database");
const { AppError } = require("../middleware/errorHandler");
const {
  parsePositiveIntId,
  validateInternshipPayload,
  validateListQuery,
} = require("../validators/internship.validator");

const SORT_CLAUSES = {
  featured: "featured DESC, stipend DESC, id DESC",
  newest: "id DESC",
  stipend_desc: "stipend DESC, id DESC",
  stipend_asc: "stipend ASC, id ASC",
  deadline_asc: "deadline ASC, id ASC",
};

const FIELD_TO_COLUMN = {
  title: "title",
  company: "company",
  domain: "domain",
  workMode: "work_mode",
  location: "location",
  stipend: "stipend",
  durationMonths: "duration_months",
  deadline: "deadline",
  status: "status",
  featured: "featured",
  skills: "skills",
  responsibilities: "responsibilities",
  requirements: "requirements",
  summary: "summary",
};

const JSON_ARRAY_FIELDS = new Set(["skills", "responsibilities", "requirements"]);

function escapeLikePattern(text) {
  return text.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function getValidatedId(rawId) {
  const id = parsePositiveIntId(rawId);
  if (!id) {
    throw new AppError(
      400,
      "INVALID_ID",
      "Internship id must be a positive integer."
    );
  }
  return id;
}

function createInternshipsController(db) {
  const getByIdStmt = db.prepare("SELECT * FROM internships WHERE id = ?");

  const insertStmt = db.prepare(`
    INSERT INTO internships (
      title, company, domain, work_mode, location, stipend,
      duration_months, deadline, status, featured,
      skills, responsibilities, requirements, summary
    ) VALUES (
      @title, @company, @domain, @workMode, @location, @stipend,
      @durationMonths, @deadline, @status, @featured,
      @skills, @responsibilities, @requirements, @summary
    )
  `);

  const deleteStmt = db.prepare("DELETE FROM internships WHERE id = ?");

  function listInternships(req, res) {
    const { errors, filters } = validateListQuery(req.query);
    if (errors.length > 0) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid query parameters.",
        errors
      );
    }

    const conditions = [];
    const params = [];

    if (filters.domain) {
      conditions.push("domain = ?");
      params.push(filters.domain);
    }

    if (filters.workMode) {
      conditions.push("work_mode = ?");
      params.push(filters.workMode);
    }

    if (filters.status) {
      conditions.push("status = ?");
      params.push(filters.status);
    }

    if (filters.search) {
      const pattern = `%${escapeLikePattern(filters.search)}%`;
      conditions.push(
        "(title LIKE ? ESCAPE '\\' OR company LIKE ? ESCAPE '\\' OR location LIKE ? ESCAPE '\\' OR summary LIKE ? ESCAPE '\\' OR skills LIKE ? ESCAPE '\\')"
      );
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const orderBy = SORT_CLAUSES[filters.sort] || SORT_CLAUSES.featured;
    const offset = (filters.page - 1) * filters.limit;

    const { total } = db
      .prepare(`SELECT COUNT(*) AS total FROM internships ${whereClause}`)
      .get(...params);

    const rows = db
      .prepare(
        `SELECT * FROM internships ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`
      )
      .all(...params, filters.limit, offset);

    const totalPages = Math.ceil(total / filters.limit);

    res.status(200).json({
      success: true,
      data: rows.map(mapRowToInternship),
      meta: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages,
        hasNextPage: filters.page < totalPages,
        hasPrevPage: filters.page > 1 && totalPages > 0,
      },
    });
  }

  function getInternshipById(req, res) {
    const id = getValidatedId(req.params.id);
    const row = getByIdStmt.get(id);
    if (!row) {
      throw new AppError(
        404,
        "NOT_FOUND",
        `Internship with id ${id} was not found.`
      );
    }

    res.status(200).json({
      success: true,
      data: mapRowToInternship(row),
    });
  }

  function createInternship(req, res) {
    const { errors, data } = validateInternshipPayload(req.body, {
      partial: false,
    });
    if (errors.length > 0) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid internship payload.",
        errors
      );
    }

    const info = insertStmt.run({
      ...data,
      featured: data.featured ? 1 : 0,
      skills: JSON.stringify(data.skills),
      responsibilities: JSON.stringify(data.responsibilities),
      requirements: JSON.stringify(data.requirements),
    });

    const created = getByIdStmt.get(info.lastInsertRowid);
    res
      .status(201)
      .location(`/api/internships/${created.id}`)
      .json({
        success: true,
        data: mapRowToInternship(created),
      });
  }

  function applyUpdate(req, res, { partial }) {
    const id = getValidatedId(req.params.id);
    const existing = getByIdStmt.get(id);
    if (!existing) {
      throw new AppError(
        404,
        "NOT_FOUND",
        `Internship with id ${id} was not found.`
      );
    }

    const { errors, data } = validateInternshipPayload(req.body, { partial });
    if (errors.length > 0) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid internship update payload.",
        errors
      );
    }

    const assignments = [];
    const params = [];

    for (const [key, value] of Object.entries(data)) {
      const column = FIELD_TO_COLUMN[key];
      if (!column) continue;
      assignments.push(`${column} = ?`);
      if (key === "featured") {
        params.push(value ? 1 : 0);
      } else if (JSON_ARRAY_FIELDS.has(key)) {
        params.push(JSON.stringify(value));
      } else {
        params.push(value);
      }
    }

    assignments.push("updated_at = datetime('now')");
    params.push(id);

    db.prepare(
      `UPDATE internships SET ${assignments.join(", ")} WHERE id = ?`
    ).run(...params);

    const updated = getByIdStmt.get(id);
    res.status(200).json({
      success: true,
      data: mapRowToInternship(updated),
    });
  }

  function replaceInternship(req, res) {
    return applyUpdate(req, res, { partial: false });
  }

  function patchInternship(req, res) {
    return applyUpdate(req, res, { partial: true });
  }

  function deleteInternship(req, res) {
    const id = getValidatedId(req.params.id);
    const result = deleteStmt.run(id);
    if (result.changes === 0) {
      throw new AppError(
        404,
        "NOT_FOUND",
        `Internship with id ${id} was not found.`
      );
    }

    res.status(200).json({
      success: true,
      data: {
        id,
        deleted: true,
      },
    });
  }

  return {
    listInternships,
    getInternshipById,
    createInternship,
    replaceInternship,
    patchInternship,
    deleteInternship,
  };
}

module.exports = {
  createInternshipsController,
};
