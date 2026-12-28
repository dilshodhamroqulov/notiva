#!/usr/bin/env python3
"""Notiva — Hardened Production Multi-Threaded Web + SQLite + OAuth 2.0 + Password Auth Server."""

import argparse
import hashlib
import hmac
import html
import json
import os
import re
import secrets
import signal
import sqlite3
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".apk": "application/vnd.android.package-archive",
    ".exe": "application/vnd.microsoft.portable-executable",
    ".zip": "application/zip",
}

BLOCKED_EXTS = {
    ".ps1", ".py", ".pem", ".key", ".sh",
    ".db", ".sqlite", ".sqlite3", ".wal", ".shm", ".env", ".log",
}

MAX_BODY_BYTES = 2 * 1024 * 1024
SESSION_TTL_SECONDS = 30 * 24 * 3600
SETUP_SESSION_TTL_SECONDS = 3600
RATE_WINDOW_SECONDS = 15 * 60
MAX_AUTH_ATTEMPTS = 8

EMAIL_RE = re.compile(r"^[a-z0-9._%+\-]{1,64}@[a-z0-9.\-]{1,180}\.[a-z]{2,24}$")


def sha256_hex(value: str) -> str:
    return hashlib.sha256((value or "").encode("utf-8")).hexdigest()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt$16384$8$1${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        parts = (stored_hash or "").split("$")
        if len(parts) != 6 or parts[0] != "scrypt":
            return False
        n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
        salt = bytes.fromhex(parts[4])
        expected = bytes.fromhex(parts[5])
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=len(expected))
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


DUMMY_HASH = hash_password("NotivaDummyTimingGuard2026!")


def validate_password_strength(password: str):
    if not isinstance(password, str) or len(password) < 8 or len(password) > 128:
        return "weak_password"
    has_letter = any(ch.isalpha() for ch in password)
    has_digit = any(ch.isdigit() for ch in password)
    if not (has_letter and has_digit):
        return "weak_password"
    return None


class NotivaDB:
    def __init__(self, root_dir: str):
        self.root_dir = os.path.abspath(root_dir)
        self.data_dir = os.path.join(self.root_dir, ".server-data")
        self.oauth_config_path = os.path.join(self.data_dir, "oauth.json")
        self.db_path = os.path.join(self.data_dir, "notiva.db")
        self.legacy_sessions_path = os.path.join(self.data_dir, "sessions.json")
        self.legacy_users_dir = os.path.join(self.data_dir, "users")

        os.makedirs(self.data_dir, exist_ok=True)
        self.lock = threading.RLock()
        self.pending_states = {}
        self.app_auth_results = {}

        self._init_schema()
        self._migrate_legacy_json()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=10.0, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        conn.execute("PRAGMA busy_timeout=5000;")
        return conn

    def _init_schema(self) -> None:
        with self.lock:
            conn = self._connect()
            try:
                conn.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS users (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                        name TEXT NOT NULL,
                        picture TEXT NOT NULL DEFAULT '',
                        google_sub TEXT UNIQUE,
                        password_hash TEXT,
                        has_password INTEGER NOT NULL DEFAULT 0,
                        provider TEXT NOT NULL DEFAULT 'password',
                        verified INTEGER NOT NULL DEFAULT 1,
                        created_at INTEGER NOT NULL,
                        updated_at INTEGER NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS sessions (
                        token_hash TEXT PRIMARY KEY,
                        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        needs_password_setup INTEGER NOT NULL DEFAULT 0,
                        created_at INTEGER NOT NULL,
                        expires_at INTEGER NOT NULL,
                        ip_hash TEXT NOT NULL DEFAULT ''
                    );
                    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
                    CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions(expires_at);

                    CREATE TABLE IF NOT EXISTS workspaces (
                        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                        data_json TEXT NOT NULL,
                        updated_at INTEGER NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS auth_attempts (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        key TEXT NOT NULL,
                        attempted_at INTEGER NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_attempts_key_time ON auth_attempts(key, attempted_at);
                    """
                )
            finally:
                conn.close()
            try:
                os.chmod(self.db_path, 0o600)
            except OSError:
                pass

    def _migrate_legacy_json(self) -> None:
        """One-time migration of pre-SQLite sessions.json & users/*.json if present."""
        if not os.path.isfile(self.legacy_sessions_path):
            return
        with self.lock:
            try:
                with open(self.legacy_sessions_path, "r", encoding="utf-8-sig") as f:
                    legacy_sessions = json.load(f)
                if not isinstance(legacy_sessions, dict):
                    return
                now = int(time.time())
                conn = self._connect()
                try:
                    for _, u in legacy_sessions.items():
                        if not isinstance(u, dict) or not u.get("email"):
                            continue
                        email = str(u["email"]).strip().lower()
                        sub = str(u.get("sub") or email)
                        name = str(u.get("name") or email.split("@")[0])[:80]
                        picture = str(u.get("picture") or "")
                        row = conn.execute(
                            "SELECT id FROM users WHERE email = ?", (email,)
                        ).fetchone()
                        if not row:
                            cur = conn.execute(
                                """INSERT INTO users (email, name, picture, google_sub, has_password, provider, verified, created_at, updated_at)
                                   VALUES (?, ?, ?, ?, 0, 'google', 1, ?, ?)""",
                                (email, name, picture, sub, now, now),
                            )
                            user_id = cur.lastrowid
                        else:
                            user_id = row["id"]
                        legacy_file = os.path.join(self.legacy_users_dir, sha256_hex(sub) + ".json")
                        if os.path.isfile(legacy_file):
                            with open(legacy_file, "r", encoding="utf-8-sig") as wf:
                                raw_ws = wf.read()
                            conn.execute(
                                """INSERT OR IGNORE INTO workspaces (user_id, data_json, updated_at)
                                   VALUES (?, ?, ?)""",
                                (user_id, raw_ws, now),
                            )
                finally:
                    conn.close()
            except Exception as exc:
                print(f"[Migration Warning] {exc}", file=sys.stderr, flush=True)

    def load_oauth_config(self) -> dict:
        cfg = {
            "publicOrigin": "https://notiva.noty.uz",
            "callbackPath": "/api/auth/google/callback",
            "clientId": os.environ.get("GOOGLE_CLIENT_ID", ""),
            "clientSecret": os.environ.get("GOOGLE_CLIENT_SECRET", ""),
        }
        try:
            if os.path.isfile(self.oauth_config_path):
                with open(self.oauth_config_path, "r", encoding="utf-8-sig") as f:
                    parsed = json.load(f)
                if isinstance(parsed, dict):
                    for k, v in parsed.items():
                        if v is not None and str(v).strip():
                            cfg[k] = str(v).strip()
        except Exception as exc:
            print(f"[OAuth Config Warning] {exc}", file=sys.stderr, flush=True)
        return cfg

    def is_rate_limited(self, keys) -> int:
        now = int(time.time())
        cutoff = now - RATE_WINDOW_SECONDS
        with self.lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM auth_attempts WHERE attempted_at < ?", (cutoff,))
                for k in keys:
                    if not k:
                        continue
                    row = conn.execute(
                        "SELECT COUNT(*) AS cnt, MIN(attempted_at) AS oldest FROM auth_attempts WHERE key = ? AND attempted_at >= ?",
                        (k, cutoff),
                    ).fetchone()
                    if row and row["cnt"] >= MAX_AUTH_ATTEMPTS:
                        retry_after = max(1, (row["oldest"] + RATE_WINDOW_SECONDS) - now)
                        return retry_after
                return 0
            finally:
                conn.close()

    def record_auth_failure(self, keys) -> None:
        now = int(time.time())
        with self.lock:
            conn = self._connect()
            try:
                for k in keys:
                    if k:
                        conn.execute(
                            "INSERT INTO auth_attempts (key, attempted_at) VALUES (?, ?)",
                            (k, now),
                        )
            finally:
                conn.close()

    def clear_auth_failures(self, key: str) -> None:
        if not key:
            return
        with self.lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM auth_attempts WHERE key = ?", (key,))
            finally:
                conn.close()

    def find_user_by_email(self, email: str):
        with self.lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT * FROM users WHERE email = ?", (email.strip().lower(),)
                ).fetchone()
                return dict(row) if row else None
            finally:
                conn.close()

    def find_user_by_google_or_email(self, google_sub: str, email: str):
        with self.lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT * FROM users WHERE google_sub = ? OR email = ? LIMIT 1",
                    (google_sub, email.strip().lower()),
                ).fetchone()
                return dict(row) if row else None
            finally:
                conn.close()

    def create_user(self, email: str, name: str, password_hash=None, google_sub=None, picture="", provider="password"):
        now = int(time.time())
        has_pw = 1 if password_hash else 0
        with self.lock:
            conn = self._connect()
            try:
                cur = conn.execute(
                    """INSERT INTO users (email, name, picture, google_sub, password_hash, has_password, provider, verified, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)""",
                    (email.strip().lower(), name.strip()[:80], picture, google_sub, password_hash, has_pw, provider, now, now),
                )
                row = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
                return dict(row)
            finally:
                conn.close()

    def find_user_by_id(self, user_id: int):
        with self.lock:
            conn = self._connect()
            try:
                row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                return dict(row) if row else None
            finally:
                conn.close()

    def update_user_profile(self, user_id: int, name=None, picture=None):
        now = int(time.time())
        with self.lock:
            conn = self._connect()
            try:
                row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                if not row:
                    return None
                next_name = row["name"] if name is None else name.strip()[:80]
                next_pic = row["picture"] if picture is None else picture
                conn.execute(
                    "UPDATE users SET name = ?, picture = ?, updated_at = ? WHERE id = ?",
                    (next_name, next_pic, now, user_id),
                )
                updated = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                return dict(updated) if updated else None
            finally:
                conn.close()

    def set_user_password(self, user_id: int, password_hash: str):
        now = int(time.time())
        with self.lock:
            conn = self._connect()
            try:
                conn.execute(
                    "UPDATE users SET password_hash = ?, has_password = 1, updated_at = ? WHERE id = ?",
                    (password_hash, now, user_id),
                )
                row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                return dict(row) if row else None
            finally:
                conn.close()

    def create_session(self, user_id: int, needs_password_setup: bool = False, ip: str = "") -> str:
        raw_token = secrets.token_hex(32)
        token_hash = sha256_hex(raw_token)
        now = int(time.time())
        ttl = SETUP_SESSION_TTL_SECONDS if needs_password_setup else SESSION_TTL_SECONDS
        with self.lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))
                conn.execute(
                    """INSERT INTO sessions (token_hash, user_id, needs_password_setup, created_at, expires_at, ip_hash)
                       VALUES (?, ?, ?, ?, ?, ?)""",
                    (token_hash, user_id, 1 if needs_password_setup else 0, now, now + ttl, sha256_hex(ip)[:16]),
                )
            finally:
                conn.close()
        return raw_token

    def get_session(self, raw_token: str):
        if not raw_token or len(raw_token) < 32:
            return None
        token_hash = sha256_hex(raw_token)
        now = int(time.time())
        with self.lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    """SELECT s.token_hash, s.needs_password_setup, s.expires_at,
                              u.id, u.email, u.name, u.picture, u.google_sub, u.has_password, u.provider, u.verified
                       FROM sessions s
                       JOIN users u ON u.id = s.user_id
                       WHERE s.token_hash = ? AND s.expires_at > ?""",
                    (token_hash, now),
                ).fetchone()
                return dict(row) if row else None
            finally:
                conn.close()

    def delete_session(self, raw_token: str) -> None:
        if not raw_token:
            return
        with self.lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM sessions WHERE token_hash = ?", (sha256_hex(raw_token),))
            finally:
                conn.close()

    def delete_user_sessions(self, user_id: int) -> None:
        with self.lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
            finally:
                conn.close()

    def get_workspace(self, user_id: int):
        with self.lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT data_json FROM workspaces WHERE user_id = ?", (user_id,)
                ).fetchone()
                return row["data_json"] if row else None
            finally:
                conn.close()

    def save_workspace(self, user_id: int, data_json: str) -> None:
        now = int(time.time())
        with self.lock:
            conn = self._connect()
            try:
                conn.execute(
                    """INSERT INTO workspaces (user_id, data_json, updated_at)
                       VALUES (?, ?, ?)
                       ON CONFLICT(user_id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at""",
                    (user_id, data_json, now),
                )
            finally:
                conn.close()

    def public_user_dict(self, row: dict) -> dict:
        return {
            "sub": row.get("google_sub") or f"usr_{row['id']}",
            "name": row["name"],
            "email": row["email"],
            "picture": row.get("picture") or "",
            "provider": row.get("provider") or "password",
            "verified": bool(row.get("verified", 1)),
            "hasPassword": bool(row.get("has_password", 0)),
        }


def http_post_form(url: str, fields: dict) -> dict:
    data = urllib.parse.urlencode(fields).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def http_get_bearer(url: str, access_token: str) -> dict:
    req = urllib.request.Request(
        url,
        method="GET",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def make_handler(db: NotivaDB):
    class NotivaHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt, *args):
            sys.stdout.write(f"[Notiva] {self._client_ip()} - {fmt % args}\n")
            sys.stdout.flush()

        def _client_ip(self) -> str:
            cf_ip = self.headers.get("CF-Connecting-IP", "").strip()
            if cf_ip:
                return cf_ip
            xff = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
            if xff:
                return xff
            return self.address_string()

        def _parse_cookies(self) -> dict:
            raw = self.headers.get("Cookie", "")
            if not raw:
                return {}
            c = SimpleCookie()
            try:
                c.load(raw)
            except Exception:
                return {}
            return {k: morsel.value for k, morsel in c.items()}

        def _resolve_origin(self, cfg: dict) -> str:
            public_origin = str(cfg.get("publicOrigin", "https://notiva.noty.uz")).rstrip("/")
            fwd_host = self.headers.get("X-Forwarded-Host", "").split(",")[0].strip()
            host = fwd_host or self.headers.get("Host", "").strip()
            lower_host = host.lower()

            if lower_host == "notiva.noty.uz" or lower_host.endswith(".noty.uz"):
                return f"https://{host}"
            if lower_host.startswith("localhost:") or lower_host == "localhost" or lower_host.startswith("127.0.0.1"):
                return f"http://{host}"

            proto = self.headers.get("X-Forwarded-Proto", "").split(",")[0].strip().lower()
            cf_visitor = self.headers.get("CF-Visitor", "")
            if '"scheme":"https"' in cf_visitor or proto == "https":
                if host:
                    return f"https://{host}"
            if host:
                return f"http://{host}"
            return public_origin

        def _is_csrf_safe(self, cfg: dict) -> bool:
            """Protect state-changing browser POST requests against cross-site CSRF."""
            auth_hdr = self.headers.get("Authorization", "")
            if auth_hdr.lower().startswith("bearer "):
                return True

            req_with = self.headers.get("X-Requested-With", "").strip()
            origin = self.headers.get("Origin", "").strip().rstrip("/")
            referer = self.headers.get("Referer", "").strip()
            expected_origin = self._resolve_origin(cfg).rstrip("/")
            public_origin = str(cfg.get("publicOrigin", "https://notiva.noty.uz")).rstrip("/")
            allowed = {
                expected_origin,
                public_origin,
                "http://localhost:8765",
                "http://127.0.0.1:8765",
                "https://appassets.androidplatform.net",
            }

            if origin == "null" and req_with == "NotivaApp":
                return True
            if origin:
                if origin not in allowed:
                    return False
                return True
            if referer:
                parsed_ref = urllib.parse.urlsplit(referer)
                ref_origin = f"{parsed_ref.scheme}://{parsed_ref.netloc}"
                if ref_origin not in allowed:
                    return False
                return True
            return req_with == "NotivaApp"

        def _get_session_from_request(self):
            auth_hdr = self.headers.get("Authorization", "")
            if auth_hdr.lower().startswith("bearer "):
                token = auth_hdr[7:].strip()
                sess = db.get_session(token)
                if sess:
                    return sess, token
            cookies = self._parse_cookies()
            sid = cookies.get("notiva_sid", "").strip()
            if sid:
                sess = db.get_session(sid)
                if sess:
                    return sess, sid
            return None, None

        def _security_headers(self, is_https: bool):
            hdrs = [
                ("X-Content-Type-Options", "nosniff"),
                ("X-Frame-Options", "DENY"),
                ("Referrer-Policy", "strict-origin-when-cross-origin"),
                ("Permissions-Policy", "camera=(), microphone=(), geolocation=()"),
                (
                    "Content-Security-Policy",
                    "default-src 'self'; "
                    "script-src 'self' 'unsafe-inline'; "
                    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                    "font-src 'self' https://fonts.gstatic.com data:; "
                    "img-src 'self' data: https:; "
                    "connect-src 'self' https://notiva.noty.uz https://fonts.googleapis.com https://fonts.gstatic.com; "
                    "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
                ),
            ]
            if is_https:
                hdrs.append(("Strict-Transport-Security", "max-age=31536000; includeSubDomains"))
            return hdrs

        def _cors_headers(self, cfg: dict, extra=None):
            hdrs = list(extra) if extra else []
            req_origin = self.headers.get("Origin", "").strip().rstrip("/")
            public_origin = str(cfg.get("publicOrigin", "https://notiva.noty.uz")).rstrip("/")
            allowed = {
                public_origin,
                "http://localhost:8765",
                "http://127.0.0.1:8765",
                "https://appassets.androidplatform.net",
            }
            if req_origin in allowed:
                hdrs.append(("Access-Control-Allow-Origin", req_origin))
                hdrs.append(("Vary", "Origin"))
            elif req_origin == "null":
                hdrs.append(("Access-Control-Allow-Origin", "*"))
            hdrs.append(("Access-Control-Allow-Methods", "GET, POST, OPTIONS"))
            hdrs.append(("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Requested-With, X-Notiva-Client"))
            return hdrs

        def _send_bytes(
            self,
            status: int,
            content_type: str,
            body: bytes,
            extra_headers=None,
            cache_control: str = "no-store, no-cache",
            is_https: bool = False,
        ):
            self.send_response(status)
            if content_type:
                self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", cache_control)
            for k, v in self._security_headers(is_https):
                self.send_header(k, v)
            if extra_headers:
                for k, v in extra_headers:
                    self.send_header(k, v)
            self.send_header("Connection", "close")
            self.end_headers()
            if body and self.command != "HEAD":
                self.wfile.write(body)

        def _send_json(self, status: int, obj, extra_headers=None, is_https: bool = False):
            body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self._send_bytes(status, "application/json; charset=utf-8", body, extra_headers, is_https=is_https)

        def _send_redirect(self, location: str, extra_headers=None, is_https: bool = False):
            hdrs = list(extra_headers) if extra_headers else []
            hdrs.append(("Location", location))
            self._send_bytes(302, "text/plain; charset=utf-8", b"", hdrs, is_https=is_https)

        def _read_json_body(self):
            try:
                length = int(self.headers.get("Content-Length", "0") or "0")
            except ValueError:
                return None, 400
            if length < 0 or length > MAX_BODY_BYTES:
                return None, 413
            if length == 0:
                return {}, 200
            raw = self.rfile.read(length)
            try:
                parsed = json.loads(raw.decode("utf-8"))
                if not isinstance(parsed, dict):
                    return None, 400
                return parsed, 200
            except Exception:
                return None, 400

        def do_OPTIONS(self):
            cfg = db.load_oauth_config()
            parsed = urllib.parse.urlsplit(self.path)
            if parsed.path.lower().startswith("/api/"):
                self._send_bytes(204, "", b"", self._cors_headers(cfg))
            else:
                self._send_bytes(405, "text/plain; charset=utf-8", b"Method Not Allowed")

        def do_HEAD(self):
            self._dispatch("HEAD")

        def do_GET(self):
            self._dispatch("GET")

        def do_POST(self):
            self._dispatch("POST")

        def _dispatch(self, method: str):
            req_host = (
                self.headers.get("X-Forwarded-Host") or self.headers.get("Host") or ""
            ).split(",")[0].strip().lower()
            if "trqsh.uz" in req_host:
                self._send_bytes(404, "text/plain; charset=utf-8", b"Domain disabled")
                return

            parsed = urllib.parse.urlsplit(self.path)
            path_only = parsed.path
            query = {
                k: v[0] if v else ""
                for k, v in urllib.parse.parse_qs(parsed.query, keep_blank_values=True).items()
            }

            if path_only.lower().startswith("/api/"):
                self._handle_api(method, path_only, query)
                return

            if method not in ("GET", "HEAD"):
                self._send_bytes(405, "text/plain; charset=utf-8", b"Method Not Allowed")
                return

            self._handle_static(path_only)

        def _handle_static(self, path_only: str):
            cfg = db.load_oauth_config()
            is_https = self._resolve_origin(cfg).lower().startswith("https://")
            rel = urllib.parse.unquote(path_only).lstrip("/")
            if not rel:
                rel = "index.html"

            segments = [s for s in rel.replace("\\", "/").split("/") if s]
            for seg in segments:
                if seg.startswith(".") or seg == "..":
                    self._send_bytes(403, "text/plain; charset=utf-8", b"Forbidden", is_https=is_https)
                    return

            _, ext = os.path.splitext(rel.lower())
            if ext in BLOCKED_EXTS:
                self._send_bytes(403, "text/plain; charset=utf-8", b"Forbidden", is_https=is_https)
                return

            full_path = os.path.abspath(os.path.join(db.root_dir, *segments))
            if os.path.commonpath([db.root_dir, full_path]) != db.root_dir:
                self._send_bytes(403, "text/plain; charset=utf-8", b"Forbidden", is_https=is_https)
                return

            if not os.path.isfile(full_path):
                self._send_bytes(404, "text/plain; charset=utf-8", b"Not Found", is_https=is_https)
                return

            ct = MIME_TYPES.get(ext, "application/octet-stream")
            extra = []
            if segments and segments[0].lower() == "downloads":
                extra.append(
                    ("Content-Disposition", f'attachment; filename="{os.path.basename(full_path)}"')
                )

            with open(full_path, "rb") as f:
                data = f.read()

            cache = "no-store, no-cache" if rel in ("index.html", "sw.js") else "public, max-age=300"
            self._send_bytes(200, ct, data, extra, cache_control=cache, is_https=is_https)

        def _make_sid_cookie(self, sid: str, is_https: bool, max_age: int = SESSION_TTL_SECONDS) -> str:
            sec = "; Secure" if is_https else ""
            return f"notiva_sid={sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age={max_age}{sec}"

        def _handle_api(self, method: str, path: str, query: dict):
            cfg = db.load_oauth_config()
            client_id = str(cfg.get("clientId", "")).strip()
            client_secret = str(cfg.get("clientSecret", "")).strip()
            callback_path = str(cfg.get("callbackPath", "/api/auth/google/callback")).strip()
            public_origin = str(cfg.get("publicOrigin", "https://notiva.noty.uz")).rstrip("/")
            origin = self._resolve_origin(cfg)
            is_https = origin.lower().startswith("https://")
            is_configured = bool(client_id and client_secret)
            lower_path = path.lower()
            ip = self._client_ip()
            cors = self._cors_headers(cfg)

            # Health check
            if lower_path == "/api/health" and method == "GET":
                self._send_json(200, {"ok": True, "db": "sqlite", "status": "healthy"}, cors, is_https=is_https)
                return

            # 0. GET /api/app/auth/poll?code=<app_code>
            if lower_path == "/api/app/auth/poll" and method == "GET":
                app_code = query.get("code", "").strip()
                now = time.time()
                ready = None
                with db.lock:
                    expired = [k for k, v in db.app_auth_results.items() if v["expires"] < now]
                    for k in expired:
                        db.app_auth_results.pop(k, None)
                    if app_code and app_code in db.app_auth_results:
                        item = db.app_auth_results.pop(app_code)
                        if item["expires"] >= now:
                            ready = item
                if ready:
                    self._send_json(
                        200,
                        {"ready": True, "token": ready["token"], "user": ready["user"]},
                        cors,
                        is_https=is_https,
                    )
                    return
                self._send_json(200, {"ready": False}, cors, is_https=is_https)
                return

            # 1. GET /api/auth/me
            if lower_path == "/api/auth/me" and method == "GET":
                sess, _ = self._get_session_from_request()
                if not sess:
                    self._send_json(
                        200,
                        {
                            "configured": is_configured,
                            "publicOrigin": public_origin,
                            "callbackUrl": public_origin + callback_path,
                            "authenticated": False,
                            "needsPasswordSetup": False,
                            "user": None,
                        },
                        cors,
                        is_https=is_https,
                    )
                    return
                needs_pw = bool(sess["needs_password_setup"]) or not bool(sess["has_password"])
                self._send_json(
                    200,
                    {
                        "configured": is_configured,
                        "publicOrigin": public_origin,
                        "callbackUrl": public_origin + callback_path,
                        "authenticated": not needs_pw,
                        "needsPasswordSetup": needs_pw,
                        "user": db.public_user_dict(sess),
                    },
                    cors,
                    is_https=is_https,
                )
                return

            # 2. POST /api/auth/register — Email + Password Sign Up
            if lower_path == "/api/auth/register" and method == "POST":
                if not self._is_csrf_safe(cfg):
                    self._send_json(403, {"error": "csrf_blocked"}, cors, is_https=is_https)
                    return

                body, status = self._read_json_body()
                if status != 200:
                    self._send_json(status, {"error": "invalid_json"}, cors, is_https=is_https)
                    return

                name = str(body.get("name", "")).strip()
                email = str(body.get("email", "")).strip().lower()
                password = str(body.get("password", ""))

                retry = db.is_rate_limited([f"ip:{ip}", f"reg:{email}"])
                if retry > 0:
                    self._send_json(
                        429,
                        {"error": "rate_limited", "retryAfter": retry},
                        cors + [("Retry-After", str(retry))],
                        is_https=is_https,
                    )
                    return

                if len(name) < 2 or len(name) > 80:
                    self._send_json(400, {"error": "invalid_name"}, cors, is_https=is_https)
                    return
                if not EMAIL_RE.match(email):
                    self._send_json(400, {"error": "invalid_email"}, cors, is_https=is_https)
                    return
                pw_err = validate_password_strength(password)
                if pw_err:
                    self._send_json(400, {"error": pw_err}, cors, is_https=is_https)
                    return

                existing = db.find_user_by_email(email)
                if existing:
                    db.record_auth_failure([f"ip:{ip}", f"reg:{email}"])
                    self._send_json(409, {"error": "account_exists"}, cors, is_https=is_https)
                    return

                pw_hash = hash_password(password)
                user_row = db.create_user(email=email, name=name, password_hash=pw_hash, provider="password")
                sid = db.create_session(user_row["id"], needs_password_setup=False, ip=ip)
                db.clear_auth_failures(f"reg:{email}")

                print(f"[Password Register] {email}", flush=True)
                resp_obj = {"ok": True, "user": db.public_user_dict(user_row)}
                if self.headers.get("X-Notiva-Client", "").strip() == "mobile-app":
                    resp_obj["token"] = sid
                self._send_json(
                    201,
                    resp_obj,
                    cors + [("Set-Cookie", self._make_sid_cookie(sid, is_https))],
                    is_https=is_https,
                )
                return

            # 3. POST /api/auth/login — Email + Password Sign In (works for both Email & Google accounts with password)
            if lower_path == "/api/auth/login" and method == "POST":
                if not self._is_csrf_safe(cfg):
                    self._send_json(403, {"error": "csrf_blocked"}, cors, is_https=is_https)
                    return

                body, status = self._read_json_body()
                if status != 200:
                    self._send_json(status, {"error": "invalid_json"}, cors, is_https=is_https)
                    return

                email = str(body.get("email", "")).strip().lower()
                password = str(body.get("password", ""))

                retry = db.is_rate_limited([f"ip:{ip}", f"login:{email}"])
                if retry > 0:
                    self._send_json(
                        429,
                        {"error": "rate_limited", "retryAfter": retry},
                        cors + [("Retry-After", str(retry))],
                        is_https=is_https,
                    )
                    return

                if not EMAIL_RE.match(email) or not password:
                    db.record_auth_failure([f"ip:{ip}"])
                    self._send_json(401, {"error": "invalid_credentials"}, cors, is_https=is_https)
                    return

                user_row = db.find_user_by_email(email)
                if not user_row:
                    # Constant-time dummy verify to prevent user-existence timing leaks
                    verify_password(password, DUMMY_HASH)
                    db.record_auth_failure([f"ip:{ip}", f"login:{email}"])
                    self._send_json(401, {"error": "invalid_credentials"}, cors, is_https=is_https)
                    return

                if not user_row.get("has_password") or not user_row.get("password_hash"):
                    self._send_json(403, {"error": "password_not_set"}, cors, is_https=is_https)
                    return

                if not verify_password(password, user_row["password_hash"]):
                    db.record_auth_failure([f"ip:{ip}", f"login:{email}"])
                    self._send_json(401, {"error": "invalid_credentials"}, cors, is_https=is_https)
                    return

                db.clear_auth_failures(f"login:{email}")
                sid = db.create_session(user_row["id"], needs_password_setup=False, ip=ip)
                print(f"[Password Login] {email}", flush=True)
                resp_obj = {"ok": True, "user": db.public_user_dict(user_row)}
                if self.headers.get("X-Notiva-Client", "").strip() == "mobile-app":
                    resp_obj["token"] = sid
                self._send_json(
                    200,
                    resp_obj,
                    cors + [("Set-Cookie", self._make_sid_cookie(sid, is_https))],
                    is_https=is_https,
                )
                return

            # 4. POST /api/auth/set-password — Mandatory Password Setup after New Google Account Creation
            if lower_path == "/api/auth/set-password" and method == "POST":
                if not self._is_csrf_safe(cfg):
                    self._send_json(403, {"error": "csrf_blocked"}, cors, is_https=is_https)
                    return

                sess, old_token = self._get_session_from_request()
                if not sess:
                    self._send_json(401, {"error": "unauthorized"}, cors, is_https=is_https)
                    return

                body, status = self._read_json_body()
                if status != 200:
                    self._send_json(status, {"error": "invalid_json"}, cors, is_https=is_https)
                    return

                password = str(body.get("password", ""))
                confirm = str(body.get("confirmPassword", ""))
                pw_err = validate_password_strength(password)
                if pw_err:
                    self._send_json(400, {"error": pw_err}, cors, is_https=is_https)
                    return
                if password != confirm:
                    self._send_json(400, {"error": "password_mismatch"}, cors, is_https=is_https)
                    return

                pw_hash = hash_password(password)
                updated_user = db.set_user_password(sess["id"], pw_hash)
                # Rotate session token to prevent session fixation
                db.delete_session(old_token)
                new_sid = db.create_session(sess["id"], needs_password_setup=False, ip=ip)
                print(f"[Password Set] {updated_user['email']}", flush=True)
                resp_obj = {"ok": True, "user": db.public_user_dict(updated_user)}
                if self.headers.get("X-Notiva-Client", "").strip() == "mobile-app":
                    resp_obj["token"] = new_sid

                self._send_json(
                    200,
                    resp_obj,
                    cors + [("Set-Cookie", self._make_sid_cookie(new_sid, is_https))],
                    is_https=is_https,
                )
                return

            # 4b. POST /api/auth/change-password — Change existing password securely (rotates sessions)
            if lower_path == "/api/auth/change-password" and method == "POST":
                if not self._is_csrf_safe(cfg):
                    self._send_json(403, {"error": "csrf_blocked"}, cors, is_https=is_https)
                    return

                sess, _ = self._get_session_from_request()
                if not sess or sess["needs_password_setup"] or not sess["has_password"]:
                    self._send_json(401, {"error": "unauthorized"}, cors, is_https=is_https)
                    return

                retry = db.is_rate_limited([f"ip:{ip}", f"chpw:{sess['email']}"])
                if retry > 0:
                    self._send_json(
                        429,
                        {"error": "rate_limited", "retryAfter": retry},
                        cors + [("Retry-After", str(retry))],
                        is_https=is_https,
                    )
                    return

                body, status = self._read_json_body()
                if status != 200:
                    self._send_json(status, {"error": "invalid_json"}, cors, is_https=is_https)
                    return

                cur_pw = str(body.get("currentPassword", ""))
                new_pw = str(body.get("newPassword", ""))
                confirm_pw = str(body.get("confirmPassword", ""))

                user_row = db.find_user_by_id(sess["id"])
                if not user_row or not user_row.get("password_hash") or not verify_password(cur_pw, user_row["password_hash"]):
                    db.record_auth_failure([f"ip:{ip}", f"chpw:{sess['email']}"])
                    self._send_json(401, {"error": "wrong_current_password"}, cors, is_https=is_https)
                    return

                pw_err = validate_password_strength(new_pw)
                if pw_err:
                    self._send_json(400, {"error": pw_err}, cors, is_https=is_https)
                    return
                if new_pw != confirm_pw:
                    self._send_json(400, {"error": "password_mismatch"}, cors, is_https=is_https)
                    return

                db.clear_auth_failures(f"chpw:{sess['email']}")
                updated_user = db.set_user_password(sess["id"], hash_password(new_pw))
                db.delete_user_sessions(sess["id"])
                new_sid = db.create_session(sess["id"], needs_password_setup=False, ip=ip)
                print(f"[Password Changed] {updated_user['email']}", flush=True)

                resp_obj = {"ok": True, "user": db.public_user_dict(updated_user)}
                if self.headers.get("X-Notiva-Client", "").strip() == "mobile-app":
                    resp_obj["token"] = new_sid
                self._send_json(
                    200,
                    resp_obj,
                    cors + [("Set-Cookie", self._make_sid_cookie(new_sid, is_https))],
                    is_https=is_https,
                )
                return

            # 4c. POST /api/user/profile — Update Display Name & Profile Photo (safe JPEG/PNG/WebP data URL)
            if lower_path == "/api/user/profile" and method == "POST":
                if not self._is_csrf_safe(cfg):
                    self._send_json(403, {"error": "csrf_blocked"}, cors, is_https=is_https)
                    return

                sess, _ = self._get_session_from_request()
                if not sess or sess["needs_password_setup"] or not sess["has_password"]:
                    self._send_json(401, {"error": "unauthorized"}, cors, is_https=is_https)
                    return

                body, status = self._read_json_body()
                if status != 200:
                    self._send_json(status, {"error": "invalid_json"}, cors, is_https=is_https)
                    return

                name = None
                if "name" in body:
                    raw_name = str(body.get("name", "")).strip()
                    if len(raw_name) < 2 or len(raw_name) > 80:
                        self._send_json(400, {"error": "invalid_name"}, cors, is_https=is_https)
                        return
                    name = raw_name

                picture = None
                if "picture" in body:
                    raw_pic = str(body.get("picture", "")).strip()
                    if raw_pic == "":
                        picture = ""
                    elif raw_pic.startswith(("data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,")):
                        if len(raw_pic) > 220 * 1024:
                            self._send_json(400, {"error": "image_too_large"}, cors, is_https=is_https)
                            return
                        picture = raw_pic
                    elif raw_pic.startswith("https://") and len(raw_pic) <= 512:
                        picture = raw_pic
                    else:
                        self._send_json(400, {"error": "invalid_image"}, cors, is_https=is_https)
                        return

                updated_user = db.update_user_profile(sess["id"], name=name, picture=picture)
                print(f"[Profile Updated] {updated_user['email']}", flush=True)
                self._send_json(200, {"ok": True, "user": db.public_user_dict(updated_user)}, cors, is_https=is_https)
                return

            # 5. GET /api/auth/google — Start Google OAuth 2.0 Authorization Code Flow
            if lower_path == "/api/auth/google" and method == "GET":
                if not is_configured:
                    self._send_redirect("/?auth_error=not_configured#/login", is_https=is_https)
                    return

                now = time.time()
                app_code = query.get("app_code", "").strip()[:64]
                state_tok = secrets.token_hex(24)
                configured_redirect = str(cfg.get("redirectUri", "")).strip()
                redirect_uri = configured_redirect or (origin.rstrip("/") + callback_path)
                target_origin = (
                    public_origin if redirect_uri.lower().startswith("https://") else origin
                )

                with db.lock:
                    expired = [k for k, v in db.pending_states.items() if v["expires"] < now]
                    for k in expired:
                        db.pending_states.pop(k, None)
                    db.pending_states[state_tok] = {
                        "expires": now + 600,
                        "redirectUri": redirect_uri,
                        "origin": target_origin,
                        "appCode": app_code,
                    }

                qs = urllib.parse.urlencode(
                    {
                        "client_id": client_id,
                        "redirect_uri": redirect_uri,
                        "response_type": "code",
                        "scope": "openid email profile",
                        "state": state_tok,
                        "prompt": "select_account",
                        "access_type": "online",
                    }
                )
                google_url = f"https://accounts.google.com/o/oauth2/v2/auth?{qs}"
                sec = "; Secure" if is_https else ""
                cookie = (
                    f"notiva_oauth_state={state_tok}; Path={callback_path}; "
                    f"HttpOnly; SameSite=Lax; Max-Age=600{sec}"
                )
                self._send_redirect(google_url, [("Set-Cookie", cookie)], is_https=is_https)
                return

            # 6. GET /api/auth/google/callback
            if lower_path == callback_path.lower() and method == "GET":
                if query.get("error"):
                    self._send_redirect("/?auth_error=cancelled#/login", is_https=is_https)
                    return
                if not is_configured:
                    self._send_redirect("/?auth_error=not_configured#/login", is_https=is_https)
                    return

                code = query.get("code", "")
                state_tok = query.get("state", "")
                cookies = self._parse_cookies()
                cookie_state = cookies.get("notiva_oauth_state", "")

                with db.lock:
                    saved = db.pending_states.pop(state_tok, None) if state_tok else None

                if not code or not saved or saved["expires"] < time.time():
                    self._send_redirect("/?auth_error=invalid_state#/login", is_https=is_https)
                    return
                if cookie_state and cookie_state != state_tok:
                    self._send_redirect("/?auth_error=invalid_state#/login", is_https=is_https)
                    return

                try:
                    token_obj = http_post_form(
                        "https://oauth2.googleapis.com/token",
                        {
                            "code": code,
                            "client_id": client_id,
                            "client_secret": client_secret,
                            "redirect_uri": saved["redirectUri"],
                            "grant_type": "authorization_code",
                        },
                    )
                    access_token = token_obj.get("access_token")
                    if not access_token:
                        self._send_redirect("/?auth_error=token_failed#/login", is_https=is_https)
                        return

                    profile = http_get_bearer(
                        "https://openidconnect.googleapis.com/v1/userinfo", access_token
                    )
                    email = str(profile.get("email", "")).strip().lower()
                    if not email or not EMAIL_RE.match(email):
                        self._send_redirect("/?auth_error=profile_failed#/login", is_https=is_https)
                        return

                    sub = str(profile.get("sub") or email)
                    name = str(profile.get("name") or email.split("@")[0])[:80]
                    picture = str(profile.get("picture") or "")

                    cb_https = saved["origin"].lower().startswith("https://")
                    sec = "; Secure" if cb_https else ""
                    clear_state = (
                        f"notiva_oauth_state=; Path={callback_path}; "
                        f"HttpOnly; SameSite=Lax; Max-Age=0{sec}"
                    )

                    existing = db.find_user_by_google_or_email(sub, email)

                    # Native app deep-link handoff
                    if saved["appCode"]:
                        if not existing:
                            existing = db.create_user(
                                email=email, name=name, google_sub=sub, picture=picture, provider="google"
                            )
                        sid = db.create_session(existing["id"], needs_password_setup=False, ip=ip)
                        with db.lock:
                            db.app_auth_results[saved["appCode"]] = {
                                "expires": time.time() + 300,
                                "token": sid,
                                "user": db.public_user_dict(existing),
                            }
                        deep_link = "notiva://auth?token=" + urllib.parse.quote(sid, safe="")
                        safe_name = html.escape(name)
                        page = (
                            "<!doctype html><html><head><meta charset='utf-8'>"
                            "<meta name='viewport' content='width=device-width,initial-scale=1'>"
                            "<title>Notiva</title>"
                            "<style>body{margin:0;min-height:100vh;display:flex;align-items:center;"
                            "justify-content:center;background:#09090C;color:#F4F4F7;"
                            "font-family:system-ui,-apple-system,sans-serif;padding:20px;}"
                            ".card{max-width:420px;width:100%;background:#121216;"
                            "border:1.5px solid rgba(255,255,255,0.12);border-radius:16px;"
                            "padding:28px;text-align:center;}"
                            ".badge{display:inline-block;background:#B8EF43;color:#102A43;"
                            "font-weight:800;font-size:12px;padding:4px 12px;border-radius:999px;"
                            "margin-bottom:14px;}h1{margin:0 0 10px;font-size:22px;}"
                            "p{margin:0 0 20px;color:#9393A3;font-size:14px;line-height:1.5;}"
                            ".btn{display:inline-block;background:#D92B6B;color:#fff;"
                            "text-decoration:none;font-weight:700;padding:12px 22px;"
                            "border-radius:10px;font-size:14px;}</style></head><body>"
                            f"<div class='card'><span class='badge'>NOTIVA</span>"
                            f"<h1>Xush kelibsiz, {safe_name}!</h1>"
                            "<p>Google hisobingiz muvaffaqiyatli ulandi. Endi Notiva ilovasiga qaytishingiz mumkin.</p>"
                            f"<a class='btn' href='{deep_link}'>Notiva ilovasini ochish</a></div>"
                            f"<script>setTimeout(function(){{window.location.href='{deep_link}';}},250);</script>"
                            "</body></html>"
                        )
                        self._send_bytes(
                            200,
                            "text/html; charset=utf-8",
                            page.encode("utf-8"),
                            [("Set-Cookie", self._make_sid_cookie(sid, cb_https)), ("Set-Cookie", clear_state)],
                            is_https=cb_https,
                        )
                        return

                    # Case A: Account ALREADY EXISTS with a password -> require password login!
                    if existing and existing.get("has_password"):
                        print(f"[OAuth Blocked - Account Exists] {email}", flush=True)
                        enc_email = urllib.parse.quote(email, safe="")
                        self._send_redirect(
                            f"/?auth_error=account_exists&email={enc_email}#/login",
                            [("Set-Cookie", clear_state)],
                            is_https=cb_https,
                        )
                        return

                    # Case B: Brand-new Google user (or unfinished password setup) -> create profile & require setting a password!
                    if not existing:
                        user_row = db.create_user(
                            email=email, name=name, google_sub=sub, picture=picture, provider="google"
                        )
                    else:
                        user_row = existing

                    setup_sid = db.create_session(user_row["id"], needs_password_setup=True, ip=ip)
                    print(f"[OAuth New Account -> Password Setup] {email}", flush=True)
                    self._send_redirect(
                        "/#/set-password",
                        [
                            ("Set-Cookie", self._make_sid_cookie(setup_sid, cb_https, SETUP_SESSION_TTL_SECONDS)),
                            ("Set-Cookie", clear_state),
                        ],
                        is_https=cb_https,
                    )
                    return
                except urllib.error.HTTPError as exc:
                    err_body = ""
                    try:
                        err_body = exc.read().decode("utf-8", errors="replace")
                    except Exception:
                        pass
                    print(f"[OAuth HTTPError] {exc} | {err_body}", file=sys.stderr, flush=True)
                    self._send_redirect("/?auth_error=oauth_failed#/login", is_https=is_https)
                    return
                except Exception as exc:
                    print(f"[OAuth Error] {exc}", file=sys.stderr, flush=True)
                    self._send_redirect("/?auth_error=oauth_failed#/login", is_https=is_https)
                    return

            # 7. POST /api/auth/logout
            if lower_path == "/api/auth/logout" and method == "POST":
                if not self._is_csrf_safe(cfg):
                    self._send_json(403, {"error": "csrf_blocked"}, cors, is_https=is_https)
                    return
                _, raw_tok = self._get_session_from_request()
                if raw_tok:
                    db.delete_session(raw_tok)
                clear_cookie = self._make_sid_cookie("", is_https, max_age=0)
                self._send_json(200, {"ok": True}, cors + [("Set-Cookie", clear_cookie)], is_https=is_https)
                return

            # 8. GET / POST /api/user/data — Protected Cloud Sync (SQLite workspaces table)
            if lower_path == "/api/user/data":
                sess, _ = self._get_session_from_request()
                if not sess or sess["needs_password_setup"] or not sess["has_password"]:
                    self._send_json(401, {"error": "unauthorized"}, cors, is_https=is_https)
                    return

                if method == "GET":
                    raw_ws = db.get_workspace(sess["id"])
                    if not raw_ws:
                        self._send_json(200, {"hasData": False}, cors, is_https=is_https)
                        return
                    wrapped = ('{"hasData":true,"data":' + raw_ws + "}").encode("utf-8")
                    self._send_bytes(200, "application/json; charset=utf-8", wrapped, cors, is_https=is_https)
                    return

                if method == "POST":
                    if not self._is_csrf_safe(cfg):
                        self._send_json(403, {"error": "csrf_blocked"}, cors, is_https=is_https)
                        return
                    body, status = self._read_json_body()
                    if status != 200:
                        self._send_json(status, {"error": "invalid_json"}, cors, is_https=is_https)
                        return
                    db.save_workspace(sess["id"], json.dumps(body, ensure_ascii=False))
                    self._send_json(200, {"ok": True}, cors, is_https=is_https)
                    return

            self._send_json(404, {"error": "not_found"}, cors, is_https=is_https)

    return NotivaHandler


def main():
    parser = argparse.ArgumentParser(description="Notiva Hardened SQLite + OAuth Server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--root", default=os.path.dirname(os.path.abspath(__file__)))
    args = parser.parse_args()

    db = NotivaDB(args.root)
    server = ThreadingHTTPServer((args.host, args.port), make_handler(db))
    server.daemon_threads = True

    def _stop(signum, frame):
        threading.Thread(target=server.shutdown, daemon=True).start()

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)

    print(
        f"Notiva hardened SQLite server listening on http://{args.host}:{args.port}/ (root={db.root_dir})",
        flush=True,
    )
    try:
        server.serve_forever()
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
