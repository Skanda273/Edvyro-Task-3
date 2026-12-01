const VALID_DOMAINS = [
  "Engineering",
  "Design",
  "Data & AI",
  "Product",
  "Marketing",
  "Cybersecurity",
];

const VALID_WORK_MODES = ["Remote", "Hybrid", "On-site"];
const VALID_STATUSES = ["open", "closed"];
const VALID_SORTS = [
  "featured",
  "newest",
  "stipend_desc",
  "stipend_asc",
  "deadline_asc",
];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function parsePositiveIntId(rawId) {
  if (!/^\d+$/.test(String(rawId))) {
    return null;
  }
  const parsed = Number(rawId);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function validateStringField(value, field, min, max, errors) {
  if (typeof value !== "string") {
    errors.push({ field, message: `${field} must be a string.` });
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    errors.push({
      field,
      message: `${field} must be between ${min} and ${max} characters.`,
    });
    return null;
  }
  return trimmed;
}

function validateEnumField(value, field, allowed, errors) {
  if (typeof value !== "string" || !allowed.includes(value)) {
    errors.push({
      field,
      message: `${field} must be one of: ${allowed.join(", ")}.`,
    });
    return null;
  }
  return value;
}

function validateIntRange(value, field, min, max, errors) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    errors.push({
      field,
      message: `${field} must be an integer between ${min} and ${max}.`,
    });
    return null;
  }
  return value;
}

function validateStringArray(value, field, maxItems, maxItemLen, errors) {
  if (!Array.isArray(value)) {
    errors.push({ field, message: `${field} must be an array of strings.` });
    return null;
  }
  if (value.length > maxItems) {
    errors.push({
      field,
      message: `${field} cannot contain more than ${maxItems} items.`,
    });
    return null;
  }
  const cleaned = [];
  for (let i = 0; i < value.length; i += 1) {
    if (typeof value[i] !== "string") {
      errors.push({ field, message: `${field}[${i}] must be a string.` });
      return null;
    }
    const item = value[i].trim();
    if (item.length < 1 || item.length > maxItemLen) {
      errors.push({
        field,
        message: `${field}[${i}] must be between 1 and ${maxItemLen} characters.`,
      });
      return null;
    }
    cleaned.push(item);
  }
  return cleaned;
}

function validateInternshipPayload(body, { partial = false } = {}) {
  const errors = [];

  if (!isPlainObject(body)) {
    return {
      errors: [{ field: "body", message: "Request body must be a JSON object." }],
      data: null,
    };
  }

  const data = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);

  const checkRequiredOrPresent = (key, validator) => {
    if (has(key)) {
      const result = validator(body[key]);
      if (result !== null) data[key] = result;
    } else if (!partial) {
      errors.push({ field: key, message: `${key} is required.` });
    }
  };

  checkRequiredOrPresent("title", (v) =>
    validateStringField(v, "title", 2, 120, errors)
  );
  checkRequiredOrPresent("company", (v) =>
    validateStringField(v, "company", 2, 100, errors)
  );
  checkRequiredOrPresent("domain", (v) =>
    validateEnumField(v, "domain", VALID_DOMAINS, errors)
  );
  checkRequiredOrPresent("workMode", (v) =>
    validateEnumField(v, "workMode", VALID_WORK_MODES, errors)
  );
  checkRequiredOrPresent("location", (v) =>
    validateStringField(v, "location", 2, 120, errors)
  );
  checkRequiredOrPresent("stipend", (v) =>
    validateIntRange(v, "stipend", 0, 1000000, errors)
  );
  checkRequiredOrPresent("durationMonths", (v) =>
    validateIntRange(v, "durationMonths", 1, 24, errors)
  );
  checkRequiredOrPresent("deadline", (v) => {
    if (!isValidIsoDate(v)) {
      errors.push({
        field: "deadline",
        message: "deadline must be a valid calendar date in YYYY-MM-DD format.",
      });
      return null;
    }
    return v;
  });
  checkRequiredOrPresent("summary", (v) =>
    validateStringField(v, "summary", 10, 1000, errors)
  );

  if (has("status")) {
    const status = validateEnumField(body.status, "status", VALID_STATUSES, errors);
    if (status !== null) data.status = status;
  } else if (!partial) {
    data.status = "open";
  }

  if (has("featured")) {
    if (typeof body.featured !== "boolean") {
      errors.push({ field: "featured", message: "featured must be a boolean." });
    } else {
      data.featured = body.featured;
    }
  } else if (!partial) {
    data.featured = false;
  }

  const arrayFields = [
    ["skills", 15, 40],
    ["responsibilities", 10, 240],
    ["requirements", 10, 240],
  ];
  for (const [field, maxItems, maxItemLen] of arrayFields) {
    if (has(field)) {
      const parsed = validateStringArray(
        body[field],
        field,
        maxItems,
        maxItemLen,
        errors
      );
      if (parsed !== null) data[field] = parsed;
    } else if (!partial) {
      data[field] = [];
    }
  }

  if (partial && Object.keys(data).length === 0 && errors.length === 0) {
    errors.push({
      field: "body",
      message: "Provide at least one valid internship field to update.",
    });
  }

  return { errors, data };
}

function validateListQuery(query) {
  const errors = [];
  const filters = {
    page: 1,
    limit: 6,
    search: "",
    domain: null,
    workMode: null,
    status: null,
    sort: "featured",
  };

  if (query.page !== undefined) {
    const page = Number(query.page);
    if (!Number.isInteger(page) || page < 1) {
      errors.push({ field: "page", message: "page must be an integer >= 1." });
    } else {
      filters.page = page;
    }
  }

  if (query.limit !== undefined) {
    const limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      errors.push({
        field: "limit",
        message: "limit must be an integer between 1 and 50.",
      });
    } else {
      filters.limit = limit;
    }
  }

  if (query.search !== undefined) {
    if (typeof query.search !== "string" || query.search.trim().length > 80) {
      errors.push({
        field: "search",
        message: "search must be a string up to 80 characters.",
      });
    } else {
      filters.search = query.search.trim();
    }
  }

  if (query.domain !== undefined && query.domain !== "") {
    if (!VALID_DOMAINS.includes(query.domain)) {
      errors.push({
        field: "domain",
        message: `domain must be one of: ${VALID_DOMAINS.join(", ")}.`,
      });
    } else {
      filters.domain = query.domain;
    }
  }

  if (query.workMode !== undefined && query.workMode !== "") {
    if (!VALID_WORK_MODES.includes(query.workMode)) {
      errors.push({
        field: "workMode",
        message: `workMode must be one of: ${VALID_WORK_MODES.join(", ")}.`,
      });
    } else {
      filters.workMode = query.workMode;
    }
  }

  if (query.status !== undefined && query.status !== "") {
    if (!VALID_STATUSES.includes(query.status)) {
      errors.push({
        field: "status",
        message: `status must be one of: ${VALID_STATUSES.join(", ")}.`,
      });
    } else {
      filters.status = query.status;
    }
  }

  if (query.sort !== undefined && query.sort !== "") {
    if (!VALID_SORTS.includes(query.sort)) {
      errors.push({
        field: "sort",
        message: `sort must be one of: ${VALID_SORTS.join(", ")}.`,
      });
    } else {
      filters.sort = query.sort;
    }
  }

  return { errors, filters };
}

module.exports = {
  VALID_DOMAINS,
  VALID_WORK_MODES,
  VALID_STATUSES,
  VALID_SORTS,
  parsePositiveIntId,
  validateInternshipPayload,
  validateListQuery,
};
