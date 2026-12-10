ALTER TABLE formal_exam_questions
  MODIFY COLUMN question_type ENUM('multiple_choice','multiple_select','true_false','fill_blank','short_answer','descriptive','math','programming','diagram') NOT NULL DEFAULT 'descriptive';
