-- Production SQLite Schema for InternBoard Capstone

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS internships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 120),
  company TEXT NOT NULL CHECK (length(trim(company)) BETWEEN 2 AND 100),
  domain TEXT NOT NULL CHECK (
    domain IN (
      'Engineering',
      'Design',
      'Data & AI',
      'Product',
      'Marketing',
      'Cybersecurity'
    )
  ),
  work_mode TEXT NOT NULL CHECK (work_mode IN ('Remote', 'Hybrid', 'On-site')),
  location TEXT NOT NULL CHECK (length(trim(location)) BETWEEN 2 AND 120),
  stipend INTEGER NOT NULL CHECK (stipend >= 0),
  duration_months INTEGER NOT NULL CHECK (duration_months BETWEEN 1 AND 24),
  deadline TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  skills TEXT NOT NULL DEFAULT '[]',
  responsibilities TEXT NOT NULL DEFAULT '[]',
  requirements TEXT NOT NULL DEFAULT '[]',
  summary TEXT NOT NULL CHECK (length(trim(summary)) BETWEEN 10 AND 1000),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  internship_id INTEGER NOT NULL,
  applicant_name TEXT NOT NULL CHECK (length(trim(applicant_name)) BETWEEN 2 AND 80),
  applicant_email TEXT NOT NULL CHECK (length(trim(applicant_email)) BETWEEN 5 AND 120),
  phone TEXT NOT NULL CHECK (length(trim(phone)) BETWEEN 7 AND 20),
  portfolio_url TEXT NOT NULL CHECK (length(trim(portfolio_url)) BETWEEN 10 AND 300),
  cover_note TEXT NOT NULL CHECK (length(trim(cover_note)) BETWEEN 20 AND 1000),
  consent_accepted INTEGER NOT NULL CHECK (consent_accepted = 1),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (internship_id) REFERENCES internships (id) ON DELETE CASCADE,
  UNIQUE (internship_id, applicant_email)
);

CREATE INDEX IF NOT EXISTS idx_internships_domain ON internships (domain);
CREATE INDEX IF NOT EXISTS idx_internships_work_mode ON internships (work_mode);
CREATE INDEX IF NOT EXISTS idx_internships_status ON internships (status);
CREATE INDEX IF NOT EXISTS idx_internships_deadline ON internships (deadline);
CREATE INDEX IF NOT EXISTS idx_applications_internship_id ON applications (internship_id);
