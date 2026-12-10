ALTER TABLE users
  ADD COLUMN account_status ENUM('active','suspended') NOT NULL DEFAULT 'active' AFTER role,
  ADD INDEX idx_users_account_status (account_status);
