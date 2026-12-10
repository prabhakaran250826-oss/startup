CREATE TABLE IF NOT EXISTS learning_activities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  method ENUM('story','real_world','notes','practice','animation','simulation') NOT NULL,
  explanation_language VARCHAR(40) NOT NULL,
  generated_content_json JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_learning_activities_student (session_id,user_id,created_at),
  CONSTRAINT fk_learning_activities_session FOREIGN KEY (session_id) REFERENCES learning_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_learning_activities_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
