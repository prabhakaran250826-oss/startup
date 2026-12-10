CREATE TABLE IF NOT EXISTS learning_session_materials (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id INT UNSIGNED NOT NULL,
  uploader_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  file_type ENUM('pdf','docx','pptx','txt','png','jpg','jpeg') NOT NULL,
  storage_key VARCHAR(500) NOT NULL,
  file_size INT UNSIGNED NOT NULL,
  extracted_text MEDIUMTEXT NULL,
  extraction_warning VARCHAR(300) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_learning_material_session (session_id,created_at),
  CONSTRAINT fk_learning_material_session FOREIGN KEY (session_id) REFERENCES learning_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_learning_material_uploader FOREIGN KEY (uploader_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
