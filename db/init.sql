CREATE TABLE IF NOT EXISTS clients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE
);

INSERT IGNORE INTO clients (full_name, email) VALUES
('Aya Demo', 'aya@example.test'),
('Youssef Demo', 'youssef@example.test'),
('Sara Demo', 'sara@example.test');
