CREATE TABLE IF NOT EXISTS syllabuses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  board_or_university VARCHAR(160) NOT NULL,
  academic_level VARCHAR(100) NULL,
  subject VARCHAR(160) NOT NULL,
  version_label VARCHAR(80) NULL,
  official_url VARCHAR(1000) NOT NULL,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_syllabus_browse (subject,academic_level),
  CONSTRAINT fk_syllabus_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS study_resources (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(240) NOT NULL,
  description VARCHAR(2000) NULL,
  category ENUM('syllabus','notes','textbook','reference','past_paper','practice','video') NOT NULL,
  subject VARCHAR(160) NOT NULL,
  academic_level VARCHAR(100) NULL,
  chapter VARCHAR(200) NULL,
  source_name VARCHAR(160) NOT NULL,
  resource_url VARCHAR(1000) NOT NULL,
  license_label VARCHAR(160) NULL,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_resources_subject_category (subject,category),
  FULLTEXT KEY ft_resources_search (title,description,chapter,source_name),
  CONSTRAINT fk_resources_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS resource_bookmarks (
  user_id INT UNSIGNED NOT NULL,
  resource_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id,resource_id),
  CONSTRAINT fk_resource_bookmarks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_resource_bookmarks_resource FOREIGN KEY (resource_id) REFERENCES study_resources(id) ON DELETE CASCADE
) ENGINE=InnoDB;
