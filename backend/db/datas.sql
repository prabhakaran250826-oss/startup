CREATE DATABASE IF NOT EXISTS ai_exam_evaluator CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ai_exam_evaluator;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student','admin') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE password_resets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (token_hash),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE subjects (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL,
  semester TINYINT UNSIGNED NULL,
  course_code VARCHAR(30) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  unit VARCHAR(80) NULL,
  original_filename VARCHAR(255) NOT NULL,
  storage_key VARCHAR(255) NOT NULL,
  file_type VARCHAR(20) NOT NULL,
  file_size INT UNSIGNED NOT NULL,
  processing_status ENUM('pending','processing','ready','failed') DEFAULT 'pending',
  error_message VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id, created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE document_chunks (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  document_id INT UNSIGNED NOT NULL,
  chunk_index INT UNSIGNED NOT NULL,
  page_ref VARCHAR(40) NULL,
  chunk_text MEDIUMTEXT NOT NULL,
  UNIQUE (document_id, chunk_index),
  FULLTEXT (chunk_text),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE questions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  document_id INT UNSIGNED NULL,
  subject_id INT UNSIGNED NULL,
  question_text TEXT NOT NULL,
  question_type ENUM('2','13','16') NOT NULL,
  maximum_marks TINYINT UNSIGNED NOT NULL,
  difficulty ENUM('easy','medium','hard') DEFAULT 'medium',
  question_format VARCHAR(30) NULL,
  topic VARCHAR(160) NULL,
  model_answer MEDIUMTEXT NOT NULL,
  keywords_json JSON NULL,
  marking_rubric_json JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id, topic),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE exams (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  exam_mode ENUM('practice','mock','topic') NOT NULL,
  duration_minutes SMALLINT UNSIGNED NULL,
  status ENUM('draft','in_progress','submitted','evaluated') DEFAULT 'draft',
  started_at DATETIME NULL,
  submitted_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id, status),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE exam_questions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  question_order SMALLINT UNSIGNED NOT NULL,
  maximum_marks TINYINT UNSIGNED NOT NULL,
  UNIQUE (exam_id, question_id),
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE answers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  exam_id INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  answer_text MEDIUMTEXT NULL,
  answer_image_key VARCHAR(255) NULL,
  marked_for_review TINYINT(1) DEFAULT 0,
  submitted_at DATETIME NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (exam_id, question_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE answer_diagrams (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  answer_id INT UNSIGNED NOT NULL,
  diagram_name VARCHAR(120) NOT NULL,
  storage_key VARCHAR(255) NOT NULL,
  json_storage_key VARCHAR(255) NULL,
  diagram_format ENUM('png','svg','json') NOT NULL DEFAULT 'png',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (answer_id),
  FOREIGN KEY (answer_id) REFERENCES answers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE evaluations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  exam_id INT UNSIGNED NULL,
  question_id INT UNSIGNED NOT NULL,
  answer_id INT UNSIGNED NULL,
  sheet_answer_id INT UNSIGNED NULL,
  awarded_marks DECIMAL(5,2) NOT NULL,
  maximum_marks TINYINT UNSIGNED NOT NULL,
  percentage DECIMAL(5,2) NOT NULL,
  criterion_scores_json JSON NOT NULL,
  correct_points_json JSON NULL,
  missing_points_json JSON NULL,
  mistakes_json JSON NULL,
  diagram_feedback_json JSON NULL,
  feedback TEXT NULL,
  model_answer_snapshot MEDIUMTEXT NULL,
  confidence_level ENUM('low','medium','high') DEFAULT 'medium',
  manual_review TINYINT(1) DEFAULT 0,
  input_hash CHAR(64) NULL,
  model_name VARCHAR(80) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CHECK (awarded_marks >= 0 AND awarded_marks <= maximum_marks),
  INDEX (user_id, created_at),
  INDEX (input_hash),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  FOREIGN KEY (answer_id) REFERENCES answers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE exam_results (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  exam_id INT UNSIGNED NOT NULL UNIQUE,
  total_marks DECIMAL(6,2) NOT NULL,
  maximum_marks SMALLINT UNSIGNED NOT NULL,
  percentage DECIMAL(5,2) NOT NULL,
  evaluation_status ENUM('pending','partial','complete') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE answer_sheet_submissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NULL,
  exam_id INT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL,
  question_paper_storage_key VARCHAR(255) NULL,
  status ENUM('uploaded','extracting','review','matching','evaluating','complete','failed') DEFAULT 'uploaded',
  progress TINYINT UNSIGNED DEFAULT 0,
  error_message VARCHAR(255) NULL,
  total_pages SMALLINT UNSIGNED DEFAULT 0,
  total_marks DECIMAL(6,2) NULL,
  maximum_marks SMALLINT UNSIGNED NULL,
  percentage DECIMAL(5,2) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (user_id, status),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE answer_sheet_pages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  submission_id INT UNSIGNED NOT NULL,
  page_number SMALLINT UNSIGNED NOT NULL,
  storage_key VARCHAR(255) NOT NULL,
  content_hash CHAR(64) NULL,
  extracted_text MEDIUMTEXT NULL,
  extraction_status ENUM('pending','done','failed') DEFAULT 'pending',
  confidence_level ENUM('low','medium','high') NULL,
  review_required TINYINT(1) DEFAULT 0,
  quality_warning VARCHAR(160) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (submission_id, page_number),
  FOREIGN KEY (submission_id) REFERENCES answer_sheet_submissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE answer_sheet_answers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  submission_id INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NULL,
  question_number VARCHAR(20) NOT NULL,
  page_start SMALLINT UNSIGNED NULL,
  page_end SMALLINT UNSIGNED NULL,
  extracted_answer MEDIUMTEXT NULL,
  corrected_answer MEDIUMTEXT NULL,
  awarded_marks DECIMAL(5,2) NULL,
  maximum_marks TINYINT UNSIGNED NULL,
  evaluation_status ENUM('pending','mapped','evaluated','manual_review','failed') DEFAULT 'pending',
  confidence_level ENUM('low','medium','high') NULL,
  feedback_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (submission_id),
  FOREIGN KEY (submission_id) REFERENCES answer_sheet_submissions(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE ai_usage (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  purpose VARCHAR(40) NOT NULL,
  input_tokens INT UNSIGNED DEFAULT 0,
  output_tokens INT UNSIGNED DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX (user_id, created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
