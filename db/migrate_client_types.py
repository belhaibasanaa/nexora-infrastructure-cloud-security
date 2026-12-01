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
    cursor.execute("""
        SELECT COUNT(*)
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'clients'
          AND COLUMN_NAME = 'client_type'
    """)

    if cursor.fetchone()[0] == 0:
        cursor.execute("""
            ALTER TABLE clients
            ADD COLUMN client_type VARCHAR(30) NOT NULL
            DEFAULT 'Unclassified'
        """)
        print("Added client_type column.")

    # Preserve old records without assuming they are companies.
    cursor.execute("""
        UPDATE clients
        SET client_type = 'Unclassified'
        WHERE is_demo = 0
    """)

    companies = [
        ("Atlas Digital", "Yassine El Amrani"),
        ("Maghreb Finance", "Salma Bennani"),
        ("Oceanic Logistics", "Hamza Idrissi"),
        ("GreenTech Maroc", "Imane Alaoui"),
        ("MedCare Group", "Omar Tazi"),
        ("Nova Retail", "Lina Berrada"),
        ("Sahara Telecom", "Mehdi Fassi"),
        ("BlueWave Consulting", "Sara Mansouri"),
        ("Agadir Hospitality", "Anas Chraibi"),
        ("SmartBuild", "Mariam El Fadili")
    ]

    for company, contact in companies:
        cursor.execute("""
            UPDATE clients
            SET client_type = 'Company',
                company_name = %s,
                contact_name = %s
            WHERE full_name = %s
              AND is_demo = 1
        """, (company, contact, company))

        if cursor.rowcount != 1:
            raise Exception(
                "Expected exactly one demo company: " + company
            )

    conn.commit()

    cursor.execute("""
        SELECT id, client_type, company_name, contact_name, industry
        FROM clients
        ORDER BY id
    """)

    print("\nCLIENT DIRECTORY:")
    for row in cursor.fetchall():
        print(row)

    cursor.execute("""
        SELECT COUNT(*)
        FROM clients
        WHERE client_type = 'Company'
    """)
    print("\nTotal companies:", cursor.fetchone()[0])

except Exception:
    conn.rollback()
    raise

finally:
    cursor.close()
    conn.close()
