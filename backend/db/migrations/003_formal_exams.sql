CREATE TABLE IF NOT EXISTS formal_exams (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  teacher_id INT UNSIGNED NOT NULL,
  group_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(160) NOT NULL,
  instructions TEXT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  duration_minutes SMALLINT UNSIGNED NOT NULL,
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_formal_exams_group (group_id,status,starts_at),
  INDEX idx_formal_exams_teacher (teacher_id,status),
  CONSTRAINT fk_formal_exams_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_formal_exams_group FOREIGN KEY (group_id) REFERENCES class_groups(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS formal_exam_questions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id INT UNSIGNED NOT NULL,
  question_order SMALLINT UNSIGNED NOT NULL,
  question_type ENUM('multiple_choice','true_false','short_answer','descriptive','math','programming','diagram') NOT NULL DEFAULT 'descriptive',
  question_text TEXT NOT NULL,
  options_json JSON NULL,
  expected_answer MEDIUMTEXT NOT NULL,
  rubric_json JSON NOT NULL,
  maximum_marks DECIMAL(6,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_formal_exam_question_order (exam_id,question_order),
  CONSTRAINT fk_formal_exam_questions_exam FOREIGN KEY (exam_id) REFERENCES formal_exams(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS formal_exam_attempts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exam_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  status ENUM('in_progress','submitted','review','finalized') NOT NULL DEFAULT 'in_progress',
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at DATETIME NULL,
  finalized_at DATETIME NULL,
  awarded_marks DECIMAL(7,2) NULL,
  maximum_marks DECIMAL(7,2) NOT NULL,
  percentage DECIMAL(5,2) NULL,
  UNIQUE KEY uq_formal_attempt_student (exam_id,student_id),
  INDEX idx_formal_attempts_student (student_id,status),
  CONSTRAINT fk_formal_attempt_exam FOREIGN KEY (exam_id) REFERENCES formal_exams(id) ON DELETE CASCADE,
  CONSTRAINT fk_formal_attempt_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS formal_exam_answers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  answer_text MEDIUMTEXT NULL,
  submitted_at DATETIME NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_formal_answer (attempt_id,question_id),
  CONSTRAINT fk_formal_answers_attempt FOREIGN KEY (attempt_id) REFERENCES formal_exam_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_formal_answers_question FOREIGN KEY (question_id) REFERENCES formal_exam_questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS formal_exam_grades (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  ai_marks DECIMAL(6,2) NOT NULL,
  final_marks DECIMAL(6,2) NULL,
  criteria_json JSON NOT NULL,
  expected_answer_snapshot MEDIUMTEXT NULL,
  feedback TEXT NULL,
  confidence ENUM('low','medium','high') NOT NULL DEFAULT 'low',
  manual_review TINYINT(1) NOT NULL DEFAULT 1,
  reviewer_id INT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  UNIQUE KEY uq_formal_grade_question (attempt_id,question_id),
  CONSTRAINT fk_formal_grades_attempt FOREIGN KEY (attempt_id) REFERENCES formal_exam_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_formal_grades_question FOREIGN KEY (question_id) REFERENCES formal_exam_questions(id) ON DELETE CASCADE,
  CONSTRAINT fk_formal_grades_reviewer FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS formal_teacher_reviews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  teacher_id INT UNSIGNED NOT NULL,
  previous_marks DECIMAL(6,2) NULL,
  final_marks DECIMAL(6,2) NOT NULL,
  feedback TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_formal_teacher_reviews_attempt (attempt_id,created_at),
  CONSTRAINT fk_formal_reviews_attempt FOREIGN KEY (attempt_id) REFERENCES formal_exam_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_formal_reviews_question FOREIGN KEY (question_id) REFERENCES formal_exam_questions(id) ON DELETE CASCADE,
  CONSTRAINT fk_formal_reviews_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
