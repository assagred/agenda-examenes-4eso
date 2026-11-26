from __future__ import annotations

import json
import os
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = Path(os.environ.get("DATA_DIR", str(BASE_DIR / "data")))
DB_FILE = DATA_DIR / "agenda.db"
LEGACY_JSON_FILE = DATA_DIR / "agenda.json"
SECRET_FILE = DATA_DIR / ".secret_key"

DEFAULT_SUBJECTS = [
    {"id": "mat", "name": "Matemáticas", "color": "#4f46e5"},
    {"id": "len", "name": "Lengua Castellana y Literatura", "color": "#e11d48"},
    {"id": "ing", "name": "Inglés", "color": "#0284c7"},
    {"id": "gh", "name": "Geografía e Historia", "color": "#d97706"},
    {"id": "fyq", "name": "Física y Química", "color": "#7c3aed"},
    {"id": "byg", "name": "Biología y Geología", "color": "#16a34a"},
    {"id": "tec", "name": "Tecnología y Digitalización", "color": "#0d9488"},
    {"id": "eco", "name": "Economía / Optativa", "color": "#db2777"},
]


def load_or_create_secret() -> str:
    env_secret = os.environ.get("SECRET_KEY", "").strip()
    if env_secret:
        return env_secret
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if SECRET_FILE.exists():
        key = SECRET_FILE.read_text(encoding="utf-8").strip()
        if key:
            return key
    key = secrets.token_hex(32)
    SECRET_FILE.write_text(key, encoding="utf-8")
    return key


app = Flask(__name__, static_folder=".", static_url_path="")
app.secret_key = load_or_create_secret()
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
)


def get_db() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                theme TEXT NOT NULL DEFAULT 'light',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS subjects (
                id TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                color TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (user_id, id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS exams (
                id TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                subject_id TEXT NOT NULL,
                type TEXT NOT NULL,
                title TEXT NOT NULL,
                date TEXT NOT NULL,
                time TEXT NOT NULL DEFAULT '',
                priority TEXT NOT NULL DEFAULT 'media',
                notes TEXT NOT NULL DEFAULT '',
                completed INTEGER NOT NULL DEFAULT 0,
                grade REAL,
                PRIMARY KEY (user_id, id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS topics (
                id TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                exam_id TEXT NOT NULL,
                text TEXT NOT NULL,
                done INTEGER NOT NULL DEFAULT 0,
                sort_order INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (user_id, id),
                FOREIGN KEY (user_id, exam_id) REFERENCES exams(user_id, id) ON DELETE CASCADE
            );
            """
        )


init_db()


def read_legacy_json() -> dict[str, Any] | None:
    if not LEGACY_JSON_FILE.exists():
        return None
    try:
        data = json.loads(LEGACY_JSON_FILE.read_text(encoding="utf-8"))
        if isinstance(data, dict) and isinstance(data.get("subjects"), list) and isinstance(data.get("exams"), list):
            return {
                "theme": "dark" if data.get("theme") == "dark" else "light",
                "subjects": data["subjects"] or [dict(s) for s in DEFAULT_SUBJECTS],
                "exams": data["exams"],
            }
    except (OSError, json.JSONDecodeError):
        return None
    return None


def save_user_state(conn: sqlite3.Connection, user_id: int, state: dict[str, Any]) -> None:
    theme = "dark" if state.get("theme") == "dark" else "light"
    subjects = state.get("subjects") or [dict(s) for s in DEFAULT_SUBJECTS]
    exams = state.get("exams") or []

    conn.execute("UPDATE users SET theme = ? WHERE id = ?", (theme, user_id))
    conn.execute("DELETE FROM topics WHERE user_id = ?", (user_id,))
    conn.execute("DELETE FROM exams WHERE user_id = ?", (user_id,))
    conn.execute("DELETE FROM subjects WHERE user_id = ?", (user_id,))

    for idx, subj in enumerate(subjects):
        conn.execute(
            "INSERT INTO subjects (id, user_id, name, color, sort_order) VALUES (?, ?, ?, ?, ?)",
            (str(subj["id"]), user_id, str(subj["name"]), str(subj.get("color", "#4f46e5")), idx),
        )

    for ex in exams:
        grade = ex.get("grade")
        grade_val = float(grade) if isinstance(grade, (int, float)) else None
        conn.execute(
            """
            INSERT INTO exams (id, user_id, subject_id, type, title, date, time, priority, notes, completed, grade)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(ex["id"]),
                user_id,
                str(ex["subjectId"]),
                str(ex.get("type", "Parcial")),
                str(ex["title"]),
                str(ex["date"]),
                str(ex.get("time") or ""),
                str(ex.get("priority") or "media"),
                str(ex.get("notes") or ""),
                1 if ex.get("completed") else 0,
                grade_val,
            ),
        )
        for t_idx, topic in enumerate(ex.get("topics") or []):
            conn.execute(
                """
                INSERT INTO topics (id, user_id, exam_id, text, done, sort_order)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    str(topic["id"]),
                    user_id,
                    str(ex["id"]),
                    str(topic["text"]),
                    1 if topic.get("done") else 0,
                    t_idx,
                ),
            )


def load_user_state(conn: sqlite3.Connection, user_id: int) -> dict[str, Any]:
    user_row = conn.execute("SELECT theme FROM users WHERE id = ?", (user_id,)).fetchone()
    theme = user_row["theme"] if user_row else "light"

    subj_rows = conn.execute(
        "SELECT id, name, color FROM subjects WHERE user_id = ? ORDER BY sort_order ASC",
        (user_id,),
    ).fetchall()
    subjects = [{"id": r["id"], "name": r["name"], "color": r["color"]} for r in subj_rows]
    if not subjects:
        subjects = [dict(s) for s in DEFAULT_SUBJECTS]

    exam_rows = conn.execute(
        """
        SELECT id, subject_id, type, title, date, time, priority, notes, completed, grade
        FROM exams WHERE user_id = ?
        """,
        (user_id,),
    ).fetchall()

    topic_rows = conn.execute(
        """
        SELECT id, exam_id, text, done
        FROM topics WHERE user_id = ? ORDER BY sort_order ASC
        """,
        (user_id,),
    ).fetchall()

    topics_by_exam: dict[str, list[dict[str, Any]]] = {}
    for t in topic_rows:
        topics_by_exam.setdefault(t["exam_id"], []).append(
            {"id": t["id"], "text": t["text"], "done": bool(t["done"])}
        )

    exams = [
        {
            "id": e["id"],
            "subjectId": e["subject_id"],
            "type": e["type"],
            "title": e["title"],
            "date": e["date"],
            "time": e["time"],
            "priority": e["priority"],
            "notes": e["notes"],
            "completed": bool(e["completed"]),
            "grade": e["grade"],
            "topics": topics_by_exam.get(e["id"], []),
        }
        for e in exam_rows
    ]

    return {"theme": theme, "subjects": subjects, "exams": exams}


def current_user(conn: sqlite3.Connection) -> sqlite3.Row | None:
    uid = session.get("user_id")
    if not uid:
        return None
    return conn.execute("SELECT id, username FROM users WHERE id = ?", (uid,)).fetchone()


def normalize_username(raw: Any) -> str:
    return str(raw or "").strip().lower()


@app.get("/")
def index():
    return send_from_directory(BASE_DIR, "index.html")


@app.get("/api/me")
def api_me():
    with get_db() as conn:
        user = current_user(conn)
        has_users = conn.execute("SELECT 1 FROM users LIMIT 1").fetchone() is not None
        if not user:
            return jsonify({"authenticated": False, "hasUsers": has_users})
        return jsonify({"authenticated": True, "username": user["username"], "hasUsers": True})


@app.post("/api/register")
def api_register():
    payload = request.get_json(silent=True) or {}
    username = normalize_username(payload.get("username"))
    password = str(payload.get("password") or "")

    if len(username) < 3 or len(username) > 32 or not username.replace("_", "").replace("-", "").isalnum():
        return jsonify({"error": "El usuario debe tener entre 3 y 32 caracteres (letras, números, - o _)."}), 400
    if len(password) < 4:
        return jsonify({"error": "La contraseña debe tener al menos 4 caracteres."}), 400

    with get_db() as conn:
        existing = conn.execute("SELECT id FROM users WHERE username = ?", (username,)).fetchone()
        if existing:
            return jsonify({"error": "Ese nombre de usuario ya existe."}), 409

        user_count = conn.execute("SELECT COUNT(*) AS c FROM users").fetchone()["c"]
        now = datetime.now(timezone.utc).isoformat()
        cur = conn.execute(
            "INSERT INTO users (username, password_hash, theme, created_at) VALUES (?, ?, 'light', ?)",
            (username, generate_password_hash(password), now),
        )
        user_id = cur.lastrowid
        assert user_id is not None

        legacy = read_legacy_json() if user_count == 0 else None
        initial_state = legacy or {
            "theme": "light",
            "subjects": [dict(s) for s in DEFAULT_SUBJECTS],
            "exams": [],
        }
        save_user_state(conn, user_id, initial_state)
        if legacy is not None:
            try:
                LEGACY_JSON_FILE.rename(LEGACY_JSON_FILE.with_suffix(".json.migrated"))
            except OSError:
                pass

    session["user_id"] = user_id
    return jsonify({"authenticated": True, "username": username}), 201


@app.post("/api/login")
def api_login():
    payload = request.get_json(silent=True) or {}
    username = normalize_username(payload.get("username"))
    password = str(payload.get("password") or "")

    with get_db() as conn:
        user = conn.execute(
            "SELECT id, username, password_hash FROM users WHERE username = ?",
            (username,),
        ).fetchone()
        if not user or not check_password_hash(user["password_hash"], password):
            return jsonify({"error": "Usuario o contraseña incorrectos."}), 401

    session["user_id"] = user["id"]
    return jsonify({"authenticated": True, "username": user["username"]})


@app.post("/api/logout")
def api_logout():
    session.clear()
    return jsonify({"ok": True})


@app.get("/api/state")
def get_state():
    with get_db() as conn:
        user = current_user(conn)
        if not user:
            return jsonify({"error": "No autenticado"}), 401
        return jsonify(load_user_state(conn, user["id"]))


@app.put("/api/state")
def put_state():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "JSON inválido"}), 400
    subjects = payload.get("subjects")
    exams = payload.get("exams")
    if not isinstance(subjects, list) or not isinstance(exams, list):
        return jsonify({"error": "Se requieren listas 'subjects' y 'exams'"}), 400

    with get_db() as conn:
        user = current_user(conn)
        if not user:
            return jsonify({"error": "No autenticado"}), 401
        save_user_state(conn, user["id"], payload)

    return jsonify({"ok": True})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    host = "0.0.0.0" if "PORT" in os.environ else "127.0.0.1"
    app.run(host=host, port=port, debug=False)
