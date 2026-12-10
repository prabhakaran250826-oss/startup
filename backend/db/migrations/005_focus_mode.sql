CREATE TABLE IF NOT EXISTS focus_sessions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  creator_id INT UNSIGNED NOT NULL,
  group_id INT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL,
  starts_at DATETIME NOT NULL,
  duration_minutes SMALLINT UNSIGNED NOT NULL,
  status ENUM('open','archived') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_focus_group (group_id,status,starts_at),
  CONSTRAINT fk_focus_creator FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_focus_group FOREIGN KEY (group_id) REFERENCES class_groups(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS focus_participants (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  focus_session_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  status ENUM('active','completed') NOT NULL DEFAULT 'active',
  UNIQUE KEY uq_focus_participant (focus_session_id,user_id),
  INDEX idx_focus_participant_user (user_id,status),
  CONSTRAINT fk_focus_participant_session FOREIGN KEY (focus_session_id) REFERENCES focus_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_focus_participant_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
