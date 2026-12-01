
from flask import (
    Flask, jsonify, render_template, request,
    redirect, url_for, session, flash
)
from functools import wraps
from werkzeug.security import generate_password_hash, check_password_hash
from flask_wtf.csrf import CSRFProtect, generate_csrf, CSRFError
import os
import json
import re
from pathlib import Path
import mysql.connector

app = Flask(__name__)

# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

app.config["SECRET_KEY"] = os.environ["FLASK_SECRET_KEY"]

app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = False  # True uniquement avec HTTPS

csrf = CSRFProtect(app)


# --------------------------------------------------
# DATABASE
# --------------------------------------------------

def get_db():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "db"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        database=os.getenv("DB_NAME")
    )


def close_db(cursor=None, conn=None):
    if cursor:
        cursor.close()

    if conn and conn.is_connected():
        conn.close()


# --------------------------------------------------
# AUTHENTICATION
# --------------------------------------------------

def login_required(route):
    @wraps(route)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            if request.path.startswith("/api/"):
                return jsonify({
                    "success": False,
                    "message": "Authentication required."
                }), 401

            return redirect(url_for("login"))

        return route(*args, **kwargs)

    return wrapper


def initialize_admin():
    conn = get_db()
    cursor = conn.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                email VARCHAR(150) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS client_servers (
                id INT AUTO_INCREMENT PRIMARY KEY,
                client_id INT NOT NULL,
                server_name VARCHAR(120) NOT NULL,
                hostname VARCHAR(150) DEFAULT NULL,
                server_type VARCHAR(40) NOT NULL DEFAULT 'Application',
                environment VARCHAR(40) NOT NULL DEFAULT 'Development',
                status VARCHAR(30) NOT NULL DEFAULT 'Running',
                cpu_cores INT NOT NULL DEFAULT 2,
                memory_gb INT NOT NULL DEFAULT 4,
                storage_gb INT NOT NULL DEFAULT 50,
                notes TEXT DEFAULT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP,
                CONSTRAINT fk_client_servers_client
                    FOREIGN KEY (client_id)
                    REFERENCES clients(id)
                    ON DELETE CASCADE
            ) ENGINE=InnoDB
        """)

        admin_email = os.environ["ADMIN_EMAIL"].strip().lower()
        admin_password = os.environ["ADMIN_PASSWORD"]

        cursor.execute(
            "SELECT id FROM users WHERE email = %s",
            (admin_email,)
        )

        if cursor.fetchone() is None:
            password_hash = generate_password_hash(admin_password)

            cursor.execute(
                "INSERT INTO users (email, password_hash) VALUES (%s, %s)",
                (admin_email, password_hash)
            )

        conn.commit()

    finally:
        close_db(cursor, conn)


# --------------------------------------------------
# CSRF ERROR HANDLING
# --------------------------------------------------

@app.errorhandler(CSRFError)
def handle_csrf_error(error):
    if request.path.startswith("/api/"):
        return jsonify({
            "success": False,
            "message": "Security token invalid or expired. Please refresh and try again."
        }), 400

    return "Security token invalid or expired. Please refresh the page.", 400


# --------------------------------------------------
# AUTHENTICATION API FOR REACT
# --------------------------------------------------

@app.route("/api/auth/csrf", methods=["GET"])
def api_csrf_token():
    return jsonify({
        "csrf_token": generate_csrf()
    })


@app.route("/api/auth/session", methods=["GET"])
def api_auth_session():
    if "user_id" not in session:
        return jsonify({
            "authenticated": False
        }), 200

    return jsonify({
        "authenticated": True,
        "user": {
            "id": session["user_id"],
            "email": session.get("user_email", ""),
            "role": "Administrator"
        }
    })


@app.route("/api/auth/login", methods=["POST"])
def api_auth_login():
    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not email or not password:
        return jsonify({
            "success": False,
            "message": "Please enter your email and password."
        }), 400

    conn = None
    cursor = None

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT id, email, password_hash
            FROM users
            WHERE email = %s
            """,
            (email,)
        )

        user = cursor.fetchone()

        if not user or not check_password_hash(
            user["password_hash"], password
        ):
            return jsonify({
                "success": False,
                "message": "Invalid email or password."
            }), 401

        session.clear()
        session["user_id"] = user["id"]
        session["user_email"] = user["email"]

        return jsonify({
            "success": True,
            "message": "Authentication successful.",
            "user": {
                "id": user["id"],
                "email": user["email"],
                "role": "Administrator"
            }
        })

    except Exception:
        app.logger.exception("Authentication service error")

        return jsonify({
            "success": False,
            "message": "Login service unavailable. Please try again."
        }), 503

    finally:
        close_db(cursor, conn)


@app.route("/api/auth/logout", methods=["POST"])
def api_auth_logout():
    if "user_id" not in session:
        return jsonify({
            "success": True,
            "authenticated": False
        })

    session.clear()

    return jsonify({
        "success": True,
        "authenticated": False
    })


# --------------------------------------------------
# ORIGINAL WEB LOGIN
# --------------------------------------------------

@app.route("/login", methods=["GET", "POST"])
def login():
    if "user_id" in session:
        return redirect(url_for("home"))

    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")

        conn = None
        cursor = None

        try:
            conn = get_db()
            cursor = conn.cursor(dictionary=True)

            cursor.execute(
                """
                SELECT id, email, password_hash
                FROM users
                WHERE email = %s
                """,
                (email,)
            )

            user = cursor.fetchone()

            if user and check_password_hash(
                user["password_hash"], password
            ):
                session.clear()
                session["user_id"] = user["id"]
                session["user_email"] = user["email"]

                return redirect(url_for("home"))

            flash("Invalid email or password.", "error")

        except Exception:
            app.logger.exception("Web login error")
            flash("Login service unavailable. Please try again.", "error")

        finally:
            close_db(cursor, conn)

    return render_template("login.html")


@app.route("/logout", methods=["POST"])
@login_required
def logout():
    session.clear()
    return redirect(url_for("login"))


# --------------------------------------------------
# DASHBOARD
# --------------------------------------------------

@app.route("/")
@login_required
def home():
    clients_list = []
    total_clients = 0
    database_status = "Unavailable"

    conn = None
    cursor = None

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT id, full_name, email
            FROM clients
            ORDER BY id DESC
            LIMIT 5
            """
        )
        clients_list = cursor.fetchall()

        cursor.execute("SELECT COUNT(*) AS total FROM clients")
        total_clients = cursor.fetchone()["total"]

        database_status = "Connected"

    except Exception:
        app.logger.exception("Dashboard database error")
        database_status = "Unavailable"

    finally:
        close_db(cursor, conn)

    return render_template(
        "dashboard.html",
        clients=clients_list,
        total_clients=total_clients,
        database_status=database_status
    )


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.route("/health")
def health():
    conn = None

    try:
        conn = get_db()
        conn.close()

        return jsonify({
            "status": "healthy",
            "database": "connected"
        })

    except Exception:
        return jsonify({
            "status": "unhealthy",
            "database": "unavailable"
        }), 503

    finally:
        if conn and conn.is_connected():
            conn.close()


# --------------------------------------------------
# DOCKER MONITORING API
# --------------------------------------------------

@app.route("/docker/containers")
def docker_containers():
    metrics_file = Path("/docker-metrics/containers.json")

    try:
        with metrics_file.open("r", encoding="utf-8-sig") as file:
            data = json.load(file)

        return jsonify(data)

    except FileNotFoundError:
        return jsonify({
            "status": "unavailable",
            "message": "Docker metrics file not found",
            "count": 0,
            "containers": []
        }), 503

    except (json.JSONDecodeError, OSError):
        return jsonify({
            "status": "unavailable",
            "message": "Docker metrics file unavailable",
            "count": 0,
            "containers": []
        }), 503


# --------------------------------------------------
# CLIENTS API - COMPANY MANAGEMENT
# --------------------------------------------------

@app.route("/clients", methods=["GET", "POST"])
@login_required
def clients():

    # ----------------------------------------------
    # CREATE CLIENT
    # ----------------------------------------------

    if request.method == "POST":

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "success": False,
                "error": "Invalid JSON request."
            }), 400

        company_name = str(data.get("company_name") or "").strip()
        contact_name = str(data.get("contact_name") or "").strip()
        email = str(data.get("email") or "").strip().lower()
        industry = str(data.get("industry") or "").strip()
        phone = str(data.get("phone") or "").strip()
        address = str(data.get("address") or "").strip()

        if not company_name or not contact_name or not email:
            return jsonify({
                "success": False,
                "error": "Company name, contact name and email are required."
            }), 400

        email_pattern = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

        if not re.match(email_pattern, email):
            return jsonify({
                "success": False,
                "error": "Please provide a valid email address."
            }), 400

        if len(company_name) > 150:
            return jsonify({
                "success": False,
                "error": "Company name must not exceed 150 characters."
            }), 400

        if len(contact_name) > 100:
            return jsonify({
                "success": False,
                "error": "Contact name must not exceed 100 characters."
            }), 400

        if len(email) > 150:
            return jsonify({
                "success": False,
                "error": "Email must not exceed 150 characters."
            }), 400

        if len(industry) > 100:
            return jsonify({
                "success": False,
                "error": "Industry must not exceed 100 characters."
            }), 400

        if len(phone) > 30:
            return jsonify({
                "success": False,
                "error": "Phone must not exceed 30 characters."
            }), 400

        if len(address) > 255:
            return jsonify({
                "success": False,
                "error": "Address must not exceed 255 characters."
            }), 400

        conn = None
        cursor = None

        try:
            conn = get_db()
            cursor = conn.cursor(dictionary=True)

            cursor.execute(
                """
                INSERT INTO clients (
                    full_name,
                    email,
                    company_name,
                    industry,
                    contact_name,
                    phone,
                    address,
                    status,
                    is_demo,
                    client_type
                )
                VALUES (
                    %s, %s, %s, %s, %s, %s, %s,
                    'Active', 0, 'Company'
                )
                """,
                (
                    contact_name,
                    email,
                    company_name,
                    industry or None,
                    contact_name,
                    phone or None,
                    address or None
                )
            )

            conn.commit()
            new_client_id = cursor.lastrowid

            cursor.execute(
                """
                SELECT
                    id,
                    company_name,
                    industry,
                    contact_name,
                    email,
                    phone,
                    address,
                    status
                FROM clients
                WHERE id = %s
                """,
                (new_client_id,)
            )

            new_client = cursor.fetchone()

            return jsonify({
                "success": True,
                "message": "Client created successfully.",
                "client": new_client
            }), 201

        except mysql.connector.IntegrityError:
            if conn:
                conn.rollback()

            return jsonify({
                "success": False,
                "error": "This email address is already registered."
            }), 409

        except Exception:
            if conn:
                conn.rollback()

            app.logger.exception("Create client API error")

            return jsonify({
                "success": False,
                "error": "Unable to create client. Please try again."
            }), 500

        finally:
            close_db(cursor, conn)

    # ----------------------------------------------
    # GET CLIENTS
    # ----------------------------------------------

    conn = None
    cursor = None

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                id,
                company_name,
                industry,
                contact_name,
                email,
                phone,
                address,
                status
            FROM clients
            WHERE client_type = 'Company'
            ORDER BY company_name ASC
        """)

        result = cursor.fetchall()

        return jsonify(result)

    except Exception:
        app.logger.exception("Clients API error")

        return jsonify({
            "error": "Database unavailable"
        }), 503

    finally:
        close_db(cursor, conn)


# --------------------------------------------------
# EDIT / DELETE CLIENT API
# --------------------------------------------------

@app.route("/clients/<int:client_id>", methods=["PATCH", "DELETE"])
@login_required
def manage_client(client_id):

    conn = None
    cursor = None

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        # Verify that the company exists
        cursor.execute(
            """
            SELECT id, company_name, industry, contact_name,
                   email, phone, address, status
            FROM clients
            WHERE id = %s AND client_type = 'Company'
            """,
            (client_id,)
        )

        client = cursor.fetchone()

        if not client:
            return jsonify({
                "success": False,
                "error": "Company not found."
            }), 404

        # ------------------------------------------
        # DELETE CLIENT - SAFE DELETION
        # ------------------------------------------

        if request.method == "DELETE":

            cursor.execute(
                """
                SELECT COUNT(*) AS total
                FROM client_servers
                WHERE client_id = %s
                """,
                (client_id,)
            )

            server_count = cursor.fetchone()["total"]

            if server_count > 0:
                return jsonify({
                    "success": False,
                    "error": (
                        f"This company has {server_count} infrastructure "
                        "server(s). Remove or reassign them before deleting."
                    )
                }), 409

            cursor.execute(
                """
                DELETE FROM clients
                WHERE id = %s AND client_type = 'Company'
                """,
                (client_id,)
            )

            conn.commit()

            return jsonify({
                "success": True,
                "message": "Company deleted successfully."
            }), 200

        # ------------------------------------------
        # UPDATE CLIENT
        # ------------------------------------------

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "success": False,
                "error": "Invalid JSON request."
            }), 400

        company_name = str(
            data.get("company_name", client["company_name"]) or ""
        ).strip()

        contact_name = str(
            data.get("contact_name", client["contact_name"]) or ""
        ).strip()

        email = str(
            data.get("email", client["email"]) or ""
        ).strip().lower()

        industry = str(
            data.get("industry", client["industry"] or "") or ""
        ).strip()

        phone = str(
            data.get("phone", client["phone"] or "") or ""
        ).strip()

        address = str(
            data.get("address", client["address"] or "") or ""
        ).strip()

        status = str(
            data.get("status", client["status"] or "Active") or ""
        ).strip()

        # Required fields
        if not company_name or not contact_name or not email:
            return jsonify({
                "success": False,
                "error": "Company name, contact name and email are required."
            }), 400

        # Email validation
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            return jsonify({
                "success": False,
                "error": "Please provide a valid email address."
            }), 400

        # Field length validation
        limits = {
            "Company name": (company_name, 150),
            "Contact name": (contact_name, 100),
            "Email": (email, 150),
            "Industry": (industry, 100),
            "Phone": (phone, 30),
            "Address": (address, 255)
        }

        for field, (value, maximum) in limits.items():
            if len(value) > maximum:
                return jsonify({
                    "success": False,
                    "error": f"{field} must not exceed {maximum} characters."
                }), 400

        # Status validation
        if status not in ["Active", "Inactive"]:
            return jsonify({
                "success": False,
                "error": "Status must be Active or Inactive."
            }), 400

        # Update company
        cursor.execute(
            """
            UPDATE clients
            SET
                company_name = %s,
                full_name = %s,
                contact_name = %s,
                email = %s,
                industry = %s,
                phone = %s,
                address = %s,
                status = %s
            WHERE id = %s AND client_type = 'Company'
            """,
            (
                company_name,
                contact_name,
                contact_name,
                email,
                industry or None,
                phone or None,
                address or None,
                status,
                client_id
            )
        )

        conn.commit()

        # Return updated company
        cursor.execute(
            """
            SELECT id, company_name, industry, contact_name,
                   email, phone, address, status
            FROM clients
            WHERE id = %s
            """,
            (client_id,)
        )

        updated_client = cursor.fetchone()

        return jsonify({
            "success": True,
            "message": "Company updated successfully.",
            "client": updated_client
        }), 200

    except mysql.connector.IntegrityError:
        if conn:
            conn.rollback()

        return jsonify({
            "success": False,
            "error": "This email is already registered or the company has related records."
        }), 409

    except Exception:
        if conn:
            conn.rollback()

        app.logger.exception("Manage client API error")

        return jsonify({
            "success": False,
            "error": "Unable to process the client request."
        }), 500

    finally:
        close_db(cursor, conn)


# --------------------------------------------------
# CLIENT INFRASTRUCTURE API
# --------------------------------------------------

@app.route("/client-servers", methods=["GET", "POST"])
@login_required
def client_servers():
    conn = None
    cursor = None

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        if request.method == "GET":
            client_id = request.args.get("client_id")

            query = """
                SELECT
                    s.id, s.client_id, c.company_name,
                    s.server_name, s.hostname, s.server_type,
                    s.environment, s.status, s.cpu_cores,
                    s.memory_gb, s.storage_gb, s.notes,
                    s.created_at, s.updated_at
                FROM client_servers s
                INNER JOIN clients c ON c.id = s.client_id
            """

            params = ()

            if client_id:
                try:
                    client_id = int(client_id)
                except (TypeError, ValueError):
                    return jsonify({
                        "success": False,
                        "error": "Invalid client ID."
                    }), 400

                query += " WHERE s.client_id = %s"
                params = (client_id,)

            query += " ORDER BY s.created_at DESC"
            cursor.execute(query, params)

            return jsonify(cursor.fetchall())

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "success": False,
                "error": "Invalid JSON request."
            }), 400

        try:
            client_id = int(data.get("client_id"))
            cpu_cores = int(data.get("cpu_cores", 2))
            memory_gb = int(data.get("memory_gb", 4))
            storage_gb = int(data.get("storage_gb", 50))
        except (TypeError, ValueError):
            return jsonify({
                "success": False,
                "error": "Resource values must be valid numbers."
            }), 400

        server_name = str(data.get("server_name") or "").strip()
        hostname = str(data.get("hostname") or "").strip()
        server_type = str(data.get("server_type") or "Application").strip()
        environment = str(data.get("environment") or "Development").strip()
        status = str(data.get("status") or "Running").strip()
        notes = str(data.get("notes") or "").strip()

        if not server_name:
            return jsonify({
                "success": False,
                "error": "Server name is required."
            }), 400

        if len(server_name) > 120 or len(hostname) > 150:
            return jsonify({
                "success": False,
                "error": "Server name or hostname is too long."
            }), 400

        if server_type not in [
            "Web", "Application", "Database", "Storage", "Other"
        ]:
            return jsonify({
                "success": False,
                "error": "Invalid server type."
            }), 400

        if environment not in ["Development", "Testing", "Production"]:
            return jsonify({
                "success": False,
                "error": "Invalid environment."
            }), 400

        if status not in ["Running", "Stopped", "Maintenance"]:
            return jsonify({
                "success": False,
                "error": "Invalid server status."
            }), 400

        if not (
            1 <= cpu_cores <= 256
            and 1 <= memory_gb <= 4096
            and 1 <= storage_gb <= 100000
        ):
            return jsonify({
                "success": False,
                "error": "Resource values are outside the allowed range."
            }), 400

        cursor.execute(
            """
            SELECT id FROM clients
            WHERE id = %s AND client_type = 'Company'
            """,
            (client_id,)
        )

        if not cursor.fetchone():
            return jsonify({
                "success": False,
                "error": "Selected client company was not found."
            }), 404

        cursor.execute("""
            INSERT INTO client_servers (
                client_id, server_name, hostname, server_type,
                environment, status, cpu_cores, memory_gb,
                storage_gb, notes
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (
            client_id, server_name, hostname or None,
            server_type, environment, status, cpu_cores,
            memory_gb, storage_gb, notes or None
        ))

        conn.commit()
        new_server_id = cursor.lastrowid

        cursor.execute("""
            SELECT
                s.id, s.client_id, c.company_name,
                s.server_name, s.hostname, s.server_type,
                s.environment, s.status, s.cpu_cores,
                s.memory_gb, s.storage_gb, s.notes,
                s.created_at, s.updated_at
            FROM client_servers s
            INNER JOIN clients c ON c.id = s.client_id
            WHERE s.id = %s
        """, (new_server_id,))

        return jsonify({
            "success": True,
            "message": "Infrastructure resource created successfully.",
            "server": cursor.fetchone()
        }), 201

    except Exception:
        if conn:
            conn.rollback()

        app.logger.exception("Client infrastructure API error")

        return jsonify({
            "success": False,
            "error": "Unable to process infrastructure request."
        }), 500

    finally:
        close_db(cursor, conn)


@app.route("/client-servers/<int:server_id>", methods=["PATCH", "DELETE"])
@login_required
def client_server_detail(server_id):
    conn = None
    cursor = None

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            "SELECT id FROM client_servers WHERE id = %s",
            (server_id,)
        )

        if not cursor.fetchone():
            return jsonify({
                "success": False,
                "error": "Infrastructure resource not found."
            }), 404

        if request.method == "DELETE":
            cursor.execute(
                "DELETE FROM client_servers WHERE id = %s",
                (server_id,)
            )
            conn.commit()

            return jsonify({
                "success": True,
                "message": "Infrastructure resource deleted."
            })

        data = request.get_json(silent=True) or {}
        status = str(data.get("status") or "").strip()

        if status not in ["Running", "Stopped", "Maintenance"]:
            return jsonify({
                "success": False,
                "error": "Invalid server status."
            }), 400

        cursor.execute("""
            UPDATE client_servers
            SET status = %s
            WHERE id = %s
        """, (status, server_id))

        conn.commit()

        return jsonify({
            "success": True,
            "message": "Server status updated."
        })

    except Exception:
        if conn:
            conn.rollback()

        app.logger.exception("Update client infrastructure error")

        return jsonify({
            "success": False,
            "error": "Unable to update infrastructure resource."
        }), 500

    finally:
        close_db(cursor, conn)


# --------------------------------------------------
# CUSTOMER MANAGEMENT - ORIGINAL WEB ROUTES
# --------------------------------------------------

@app.route("/customers", methods=["GET", "POST"])
@login_required
def customers():
    message = ""

    if request.method == "POST":
        full_name = request.form.get("full_name", "").strip()
        email = request.form.get("email", "").strip()

        if not full_name or not email:
            message = "Please fill in all fields."

        else:
            conn = None
            cursor = None

            try:
                conn = get_db()
                cursor = conn.cursor()

                cursor.execute(
                    """
                    INSERT INTO clients (full_name, email)
                    VALUES (%s, %s)
                    """,
                    (full_name, email)
                )

                conn.commit()
                message = "Customer added successfully!"

            except mysql.connector.IntegrityError:
                message = "This email is already registered."

            except Exception:
                app.logger.exception("Customer creation error")
                message = "Unable to save customer. Please try again."

            finally:
                close_db(cursor, conn)

    clients_list = []
    total_clients = 0

    conn = None
    cursor = None

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT id, full_name, email
            FROM clients
            ORDER BY id DESC
            """
        )

        clients_list = cursor.fetchall()
        total_clients = len(clients_list)

    except Exception:
        app.logger.exception("Customer list error")
        message = "Database unavailable. Please try again later."

    finally:
        close_db(cursor, conn)

    return render_template(
        "customers.html",
        clients=clients_list,
        total_clients=total_clients,
        message=message
    )


@app.route("/customers/delete/<int:client_id>", methods=["POST"])
@login_required
def delete_customer(client_id):
    conn = None
    cursor = None

    try:
        conn = get_db()
        cursor = conn.cursor()

        cursor.execute(
            "DELETE FROM clients WHERE id = %s",
            (client_id,)
        )

        conn.commit()

    except Exception:
        app.logger.exception("Customer deletion error")
        flash("Unable to delete customer.", "error")

    finally:
        close_db(cursor, conn)

    return redirect(url_for("customers"))


@app.route("/customers/edit/<int:client_id>", methods=["GET", "POST"])
@login_required
def edit_customer(client_id):
    conn = None
    cursor = None
    message = ""

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        if request.method == "POST":
            full_name = request.form.get("full_name", "").strip()
            email = request.form.get("email", "").strip()

            if not full_name or not email:
                message = "Please fill in all fields."

            else:
                cursor.execute(
                    """
                    UPDATE clients
                    SET full_name = %s, email = %s
                    WHERE id = %s
                    """,
                    (full_name, email, client_id)
                )

                conn.commit()
                return redirect(url_for("customers"))

        cursor.execute(
            """
            SELECT id, full_name, email
            FROM clients
            WHERE id = %s
            """,
            (client_id,)
        )

        client = cursor.fetchone()

        if not client:
            return "Customer not found", 404

        return render_template(
            "edit_customer.html",
            client=client,
            message=message
        )

    except mysql.connector.IntegrityError:
        if conn:
            conn.rollback()

        if cursor:
            cursor.execute(
                """
                SELECT id, full_name, email
                FROM clients
                WHERE id = %s
                """,
                (client_id,)
            )
            client = cursor.fetchone()

            if client:
                return render_template(
                    "edit_customer.html",
                    client=client,
                    message="This email is already registered."
                )

        return "Customer not found", 404

    except Exception:
        app.logger.exception("Customer update error")
        return "Unable to update customer.", 500

    finally:
        close_db(cursor, conn)


# --------------------------------------------------
# APPLICATION START
# --------------------------------------------------

if __name__ == "__main__":
    initialize_admin()
    app.run(host=os.getenv("FLASK_HOST", "127.0.0.1"), port=5000)
