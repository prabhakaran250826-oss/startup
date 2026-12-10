CREATE TABLE IF NOT EXISTS learning_preferences (
  user_id INT UNSIGNED PRIMARY KEY,
  explanation_language VARCHAR(40) NOT NULL DEFAULT 'English',
  question_language VARCHAR(40) NOT NULL DEFAULT 'English',
  difficulty ENUM('easy','medium','hard') NOT NULL DEFAULT 'medium',
  method ENUM('story','real_world','notes','practice','animation','simulation') NOT NULL DEFAULT 'story',
  duration_minutes SMALLINT UNSIGNED NULL,
  learning_goal VARCHAR(300) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_learning_preferences_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
