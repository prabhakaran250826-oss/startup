CREATE TABLE IF NOT EXISTS practical_modules (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category VARCHAR(120) NOT NULL,
  level ENUM('beginner','intermediate','advanced') NOT NULL DEFAULT 'beginner',
  module_order SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  title VARCHAR(200) NOT NULL,
  short_explanation TEXT NOT NULL,
  code_example TEXT NULL,
  steps_json JSON NOT NULL,
  task_prompt TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pmod_cat (category, level, module_order)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS practical_submissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  module_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  submission_url VARCHAR(500) NULL,
  code_or_notes MEDIUMTEXT NOT NULL,
  file_name VARCHAR(255) NULL,
  status ENUM('submitted','reviewed','needs_work') NOT NULL DEFAULT 'submitted',
  feedback TEXT NULL,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_pmod_user (module_id, user_id),
  CONSTRAINT fk_psub_mod FOREIGN KEY (module_id) REFERENCES practical_modules(id) ON DELETE CASCADE,
  CONSTRAINT fk_psub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS project_assessment_submissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  github_url VARCHAR(500) NULL,
  live_url VARCHAR(500) NULL,
  zip_file VARCHAR(255) NULL,
  explanation TEXT NOT NULL,
  auto_score TINYINT UNSIGNED NOT NULL DEFAULT 0,
  final_score TINYINT UNSIGNED NULL,
  evaluation_status ENUM('pending_review','passed','needs_revision') NOT NULL DEFAULT 'pending_review',
  reviewer_feedback TEXT NULL,
  badge_awarded VARCHAR(120) NULL,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pas_assess FOREIGN KEY (assessment_id) REFERENCES skill_assessments(id) ON DELETE CASCADE,
  CONSTRAINT fk_pas_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS competitions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  skill_category VARCHAR(120) NOT NULL,
  technologies_json JSON NOT NULL,
  eligibility VARCHAR(240) NOT NULL DEFAULT 'Verified College Students',
  challenge_details TEXT NOT NULL,
  location VARCHAR(120) NOT NULL DEFAULT 'Remote',
  deadline DATE NOT NULL,
  status ENUM('open','judging','closed') NOT NULL DEFAULT 'open',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_comp_cat (skill_category, status, deadline),
  CONSTRAINT fk_comp_company FOREIGN KEY (company_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS competition_applications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  competition_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  submission_url VARCHAR(500) NULL,
  submission_notes TEXT NULL,
  status ENUM('registered','submitted','shortlisted','interview','selected','not_selected') NOT NULL DEFAULT 'registered',
  company_feedback TEXT NULL,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_comp_app (competition_id, student_id),
  CONSTRAINT fk_capp_comp FOREIGN KEY (competition_id) REFERENCES competitions(id) ON DELETE CASCADE,
  CONSTRAINT fk_capp_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
