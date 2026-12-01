import os
import mysql.connector

conn = mysql.connector.connect(
    host=os.getenv("DB_HOST"),
    user=os.getenv("DB_USER"),
    password=os.getenv("DB_PASSWORD"),
    database=os.getenv("DB_NAME")
)

cursor = conn.cursor()

try:
    # Add new columns only when they do not already exist.
    columns = {
        "company_name": "VARCHAR(150) NULL",
        "industry": "VARCHAR(100) NULL",
        "contact_name": "VARCHAR(100) NULL",
        "phone": "VARCHAR(30) NULL",
        "address": "VARCHAR(255) NULL",
        "status": "VARCHAR(30) NOT NULL DEFAULT 'Active'",
        "created_at": "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP",
        "is_demo": "TINYINT(1) NOT NULL DEFAULT 0"
    }

    for name, definition in columns.items():
        cursor.execute("""
            SELECT COUNT(*)
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'clients'
              AND COLUMN_NAME = %s
        """, (name,))

        if cursor.fetchone()[0] == 0:
            cursor.execute(
                f"ALTER TABLE clients ADD COLUMN `{name}` {definition}"
            )
            print("Added column:", name)

    demo_clients = [
        ("Atlas Digital", "Technology", "Demo Contact", "atlas@example.test"),
        ("Maghreb Finance", "Finance", "Demo Contact", "finance@example.test"),
        ("Oceanic Logistics", "Logistics", "Demo Contact", "oceanic@example.test"),
        ("GreenTech Maroc", "Energy", "Demo Contact", "greentech@example.test"),
        ("MedCare Group", "Healthcare", "Demo Contact", "medcare@example.test"),
        ("Nova Retail", "Retail", "Demo Contact", "nova@example.test"),
        ("Sahara Telecom", "Telecommunications", "Demo Contact", "sahara@example.test"),
        ("BlueWave Consulting", "Consulting", "Demo Contact", "bluewave@example.test"),
        ("Agadir Hospitality", "Hospitality", "Demo Contact", "agadir@example.test"),
        ("SmartBuild", "Construction", "Demo Contact", "smartbuild@example.test")
    ]

    added = 0

    for company, industry, contact, email in demo_clients:
        cursor.execute(
            "SELECT id FROM clients WHERE email = %s",
            (email,)
        )

        if cursor.fetchone() is None:
            cursor.execute("""
                INSERT INTO clients
                (full_name, email, company_name, industry,
                 contact_name, status, is_demo)
                VALUES (%s, %s, %s, %s, %s, 'Active', 1)
            """, (company, email, company, industry, contact))
            added += 1

    conn.commit()

    cursor.execute("SELECT COUNT(*) FROM clients")
    total = cursor.fetchone()[0]

    print("Migration completed successfully.")
    print("New demo clients added:", added)
    print("Total clients:", total)

    cursor.execute("""
        SELECT id, COALESCE(company_name, full_name), industry, is_demo
        FROM clients
        ORDER BY id
    """)

    print("\nCLIENT DIRECTORY:")
    for row in cursor.fetchall():
        print(row)

except Exception:
    conn.rollback()
    raise

finally:
    cursor.close()
    conn.close()
