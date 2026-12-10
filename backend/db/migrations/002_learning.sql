CREATE TABLE IF NOT EXISTS learning_sessions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  group_id INT UNSIGNED NOT NULL,
  teacher_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  topic VARCHAR(200) NOT NULL,
  study_material MEDIUMTEXT NULL,
  resource_url VARCHAR(1000) NULL,
  learning_methods_json JSON NOT NULL,
  starts_at DATETIME NULL,
  duration_minutes SMALLINT UNSIGNED NULL,
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_learning_sessions_group (group_id,status,starts_at),
  CONSTRAINT fk_learning_sessions_group FOREIGN KEY (group_id) REFERENCES class_groups(id) ON DELETE CASCADE,
  CONSTRAINT fk_learning_sessions_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS learning_progress (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  status ENUM('not_started','in_progress','completed') NOT NULL DEFAULT 'not_started',
  started_at DATETIME NULL,
  completed_at DATETIME NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_learning_progress (session_id,user_id),
  INDEX idx_learning_progress_user (user_id,status),
  CONSTRAINT fk_learning_progress_session FOREIGN KEY (session_id) REFERENCES learning_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_learning_progress_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS personal_learning_sessions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  subject VARCHAR(160) NOT NULL,
  topic VARCHAR(240) NOT NULL,
  difficulty ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',
  method ENUM('story','real_world','notes','practice','animation','simulation') NOT NULL,
  explanation_language VARCHAR(40) NOT NULL DEFAULT 'English',
  question_language VARCHAR(40) NOT NULL DEFAULT 'English',
  duration_minutes SMALLINT UNSIGNED NULL,
  goal VARCHAR(300) NULL,
  source_notes MEDIUMTEXT NULL,
  generated_content_json JSON NOT NULL,
  status ENUM('active','completed') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_personal_learning_user (user_id,created_at),
  CONSTRAINT fk_personal_learning_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS personal_learning_messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id INT UNSIGNED NOT NULL,
  role ENUM('student','assistant') NOT NULL,
  message MEDIUMTEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_personal_learning_messages (session_id,created_at),
  CONSTRAINT fk_personal_learning_messages_session FOREIGN KEY (session_id) REFERENCES personal_learning_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB;
