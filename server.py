#!/usr/bin/env python3
"""Notiva — Production Multi-Threaded Web + Google OAuth 2.0 + Cloud Sync Server."""

import argparse
import hashlib
import html
import json
import os
import secrets
import signal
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

BLOCKED_EXTS = {".ps1", ".py", ".pem", ".key", ".sh"}
MAX_BODY_BYTES = 2 * 1024 * 1024


class NotivaState:
    def __init__(self, root_dir: str):
        self.root_dir = os.path.abspath(root_dir)
        self.data_dir = os.path.join(self.root_dir, ".server-data")
        self.oauth_config_path = os.path.join(self.data_dir, "oauth.json")
        self.sessions_path = os.path.join(self.data_dir, "sessions.json")
        self.users_dir = os.path.join(self.data_dir, "users")

        os.makedirs(self.data_dir, exist_ok=True)
        os.makedirs(self.users_dir, exist_ok=True)

        self.lock = threading.RLock()
        self.pending_states = {}
        self.app_auth_results = {}
        self.sessions = {}
        self.load_sessions()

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

    def load_sessions(self) -> None:
        with self.lock:
            try:
                if not os.path.isfile(self.sessions_path):
                    return
                with open(self.sessions_path, "r", encoding="utf-8-sig") as f:
                    parsed = json.load(f)
                if isinstance(parsed, dict):
                    for sid, user in parsed.items():
                        if isinstance(user, dict) and user.get("email"):
                            self.sessions[sid] = user
            except Exception as exc:
                print(f"[Sessions Load Warning] {exc}", file=sys.stderr, flush=True)

    def save_sessions(self) -> None:
        with self.lock:
            try:
                tmp_path = self.sessions_path + ".tmp"
                with open(tmp_path, "w", encoding="utf-8") as f:
                    json.dump(self.sessions, f, ensure_ascii=False)
                os.replace(tmp_path, self.sessions_path)
            except Exception as exc:
                print(f"[Sessions Save Warning] {exc}", file=sys.stderr, flush=True)


def sha256_hex(value: str) -> str:
    return hashlib.sha256((value or "").encode("utf-8")).hexdigest()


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


def make_handler(app_state: NotivaState):
    class NotivaHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, fmt, *args):
            # Keep journald logs clean and concise
            sys.stdout.write(f"[Notiva] {self.address_string()} - {fmt % args}\n")
            sys.stdout.flush()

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

        def _get_auth_user(self):
            auth_hdr = self.headers.get("Authorization", "")
            if auth_hdr.lower().startswith("bearer "):
                token = auth_hdr[7:].strip()
                if token:
                    with app_state.lock:
                        user = app_state.sessions.get(token)
                    if user:
                        return user, token

            cookies = self._parse_cookies()
            sid = cookies.get("notiva_sid", "").strip()
            if sid:
                with app_state.lock:
                    user = app_state.sessions.get(sid)
                if user:
                    return user, sid
            return None, None

        def _send_bytes(
            self,
            status: int,
            content_type: str,
            body: bytes,
            extra_headers=None,
            cache_control: str = "no-store, no-cache",
        ):
            self.send_response(status)
            if content_type:
                self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", cache_control)
            if extra_headers:
                for k, v in extra_headers:
                    self.send_header(k, v)
            self.send_header("Connection", "close")
            self.end_headers()
            if body and self.command != "HEAD":
                self.wfile.write(body)

        def _cors_headers(self, extra=None):
            hdrs = list(extra) if extra else []
            hdrs.extend(
                [
                    ("Access-Control-Allow-Origin", "*"),
                    ("Access-Control-Allow-Methods", "GET, POST, OPTIONS"),
                    ("Access-Control-Allow-Headers", "Authorization, Content-Type"),
                ]
            )
            return hdrs

        def _send_json(self, status: int, obj, extra_headers=None):
            body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self._send_bytes(status, "application/json; charset=utf-8", body, extra_headers)

        def _send_redirect(self, location: str, extra_headers=None):
            hdrs = list(extra_headers) if extra_headers else []
            hdrs.append(("Location", location))
            self._send_bytes(302, "text/plain; charset=utf-8", b"", hdrs)

        def _read_body(self):
            try:
                length = int(self.headers.get("Content-Length", "0") or "0")
            except ValueError:
                return None, 400
            if length < 0 or length > MAX_BODY_BYTES:
                return None, 413
            if length == 0:
                return b"", 200
            return self.rfile.read(length), 200

        def do_OPTIONS(self):
            parsed = urllib.parse.urlsplit(self.path)
            if parsed.path.lower().startswith("/api/"):
                self._send_bytes(204, "", b"", self._cors_headers())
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
            rel = urllib.parse.unquote(path_only).lstrip("/")
            if not rel:
                rel = "index.html"

            segments = [s for s in rel.replace("\\", "/").split("/") if s]
            for seg in segments:
                if seg.startswith(".") or seg == "..":
                    self._send_bytes(403, "text/plain; charset=utf-8", b"Forbidden")
                    return

            _, ext = os.path.splitext(rel.lower())
            if ext in BLOCKED_EXTS:
                self._send_bytes(403, "text/plain; charset=utf-8", b"Forbidden")
                return

            full_path = os.path.abspath(os.path.join(app_state.root_dir, *segments))
            if os.path.commonpath([app_state.root_dir, full_path]) != app_state.root_dir:
                self._send_bytes(403, "text/plain; charset=utf-8", b"Forbidden")
                return

            if not os.path.isfile(full_path):
                self._send_bytes(404, "text/plain; charset=utf-8", b"Not Found")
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
            self._send_bytes(200, ct, data, extra, cache_control=cache)

        def _handle_api(self, method: str, path: str, query: dict):
            cfg = app_state.load_oauth_config()
            client_id = str(cfg.get("clientId", "")).strip()
            client_secret = str(cfg.get("clientSecret", "")).strip()
            callback_path = str(cfg.get("callbackPath", "/api/auth/google/callback")).strip()
            public_origin = str(cfg.get("publicOrigin", "https://notiva.noty.uz")).rstrip("/")
            origin = self._resolve_origin(cfg)
            is_https = origin.lower().startswith("https://")
            is_configured = bool(client_id and client_secret)
            lower_path = path.lower()

            # 0. GET /api/app/auth/poll?code=<app_code>
            if lower_path == "/api/app/auth/poll" and method == "GET":
                app_code = query.get("code", "").strip()
                now = time.time()
                ready = None
                with app_state.lock:
                    expired = [k for k, v in app_state.app_auth_results.items() if v["expires"] < now]
                    for k in expired:
                        app_state.app_auth_results.pop(k, None)
                    if app_code and app_code in app_state.app_auth_results:
                        item = app_state.app_auth_results.pop(app_code)
                        if item["expires"] >= now:
                            ready = item
                if ready:
                    self._send_json(
                        200,
                        {"ready": True, "token": ready["token"], "user": ready["user"]},
                        self._cors_headers(),
                    )
                    return
                self._send_json(200, {"ready": False}, self._cors_headers())
                return

            # 1. GET /api/auth/me
            if lower_path == "/api/auth/me" and method == "GET":
                user, _ = self._get_auth_user()
                self._send_json(
                    200,
                    {
                        "configured": is_configured,
                        "publicOrigin": public_origin,
                        "callbackUrl": public_origin + callback_path,
                        "authenticated": user is not None,
                        "user": user,
                    },
                    self._cors_headers(),
                )
                return

            # 2. GET /api/auth/google
            if lower_path == "/api/auth/google" and method == "GET":
                if not is_configured:
                    self._send_redirect("/?auth_error=not_configured")
                    return

                now = time.time()
                app_code = query.get("app_code", "").strip()[:64]
                state_tok = secrets.token_hex(24)
                configured_redirect = str(cfg.get("redirectUri", "")).strip()
                redirect_uri = configured_redirect or (origin.rstrip("/") + callback_path)
                target_origin = (
                    public_origin if redirect_uri.lower().startswith("https://") else origin
                )

                with app_state.lock:
                    expired = [k for k, v in app_state.pending_states.items() if v["expires"] < now]
                    for k in expired:
                        app_state.pending_states.pop(k, None)
                    app_state.pending_states[state_tok] = {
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
                self._send_redirect(google_url, [("Set-Cookie", cookie)])
                return

            # 3. GET /api/auth/google/callback
            if lower_path == callback_path.lower() and method == "GET":
                if query.get("error"):
                    self._send_redirect("/?auth_error=cancelled")
                    return
                if not is_configured:
                    self._send_redirect("/?auth_error=not_configured")
                    return

                code = query.get("code", "")
                state_tok = query.get("state", "")
                cookies = self._parse_cookies()
                cookie_state = cookies.get("notiva_oauth_state", "")

                with app_state.lock:
                    saved = app_state.pending_states.pop(state_tok, None) if state_tok else None

                if not code or not saved or saved["expires"] < time.time():
                    self._send_redirect("/?auth_error=invalid_state")
                    return
                if cookie_state and cookie_state != state_tok:
                    self._send_redirect("/?auth_error=invalid_state")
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
                        self._send_redirect("/?auth_error=token_failed")
                        return

                    profile = http_get_bearer(
                        "https://openidconnect.googleapis.com/v1/userinfo", access_token
                    )
                    email = str(profile.get("email", "")).strip().lower()
                    if not email:
                        self._send_redirect("/?auth_error=profile_failed")
                        return

                    sub = str(profile.get("sub") or email)
                    name = str(profile.get("name") or email.split("@")[0])
                    picture = str(profile.get("picture") or "")

                    sid = secrets.token_hex(32)
                    session_user = {
                        "sub": sub,
                        "name": name,
                        "email": email,
                        "picture": picture,
                        "provider": "google",
                        "verified": True,
                        "createdAt": int(time.time()),
                    }
                    with app_state.lock:
                        app_state.sessions[sid] = session_user
                    app_state.save_sessions()

                    cb_https = saved["origin"].lower().startswith("https://")
                    sec = "; Secure" if cb_https else ""
                    sid_cookie = f"notiva_sid={sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000{sec}"
                    clear_state = (
                        f"notiva_oauth_state=; Path={callback_path}; "
                        f"HttpOnly; SameSite=Lax; Max-Age=0{sec}"
                    )
                    cookie_hdrs = [("Set-Cookie", sid_cookie), ("Set-Cookie", clear_state)]
                    print(f"[OAuth Login] {email} ({name})", flush=True)

                    if saved["appCode"]:
                        with app_state.lock:
                            app_state.app_auth_results[saved["appCode"]] = {
                                "expires": time.time() + 300,
                                "token": sid,
                                "user": session_user,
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
                            "<p>Google hisobingiz muvaffaqiyatli ulandi. Endi Notiva ilovasiga "
                            "qaytishingiz mumkin — ma’lumotlaringiz avtomatik sinxronlanadi.</p>"
                            f"<a class='btn' href='{deep_link}'>Notiva ilovasini ochish</a></div>"
                            f"<script>setTimeout(function(){{window.location.href='{deep_link}';}},250);</script>"
                            "</body></html>"
                        )
                        self._send_bytes(200, "text/html; charset=utf-8", page.encode("utf-8"), cookie_hdrs)
                        return

                    self._send_redirect("/", cookie_hdrs)
                    return
                except urllib.error.HTTPError as exc:
                    err_body = ""
                    try:
                        err_body = exc.read().decode("utf-8", errors="replace")
                    except Exception:
                        pass
                    print(f"[OAuth HTTPError] {exc} | {err_body}", file=sys.stderr, flush=True)
                    self._send_redirect("/?auth_error=oauth_failed")
                    return
                except Exception as exc:
                    print(f"[OAuth Error] {exc}", file=sys.stderr, flush=True)
                    self._send_redirect("/?auth_error=oauth_failed")
                    return

            # 4. POST /api/auth/logout
            if lower_path == "/api/auth/logout" and method == "POST":
                _, sid = self._get_auth_user()
                if sid:
                    with app_state.lock:
                        removed = app_state.sessions.pop(sid, None)
                    if removed is not None:
                        app_state.save_sessions()
                sec = "; Secure" if is_https else ""
                clear_cookie = f"notiva_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0{sec}"
                self._send_json(
                    200,
                    {"ok": True},
                    self._cors_headers([("Set-Cookie", clear_cookie)]),
                )
                return

            # 5. GET / POST /api/user/data
            if lower_path == "/api/user/data":
                user, _ = self._get_auth_user()
                if not user:
                    self._send_json(401, {"error": "unauthorized"}, self._cors_headers())
                    return

                user_file = os.path.join(app_state.users_dir, sha256_hex(user.get("sub", "")) + ".json")

                if method == "GET":
                    with app_state.lock:
                        if not os.path.isfile(user_file):
                            self._send_json(200, {"hasData": False}, self._cors_headers())
                            return
                        with open(user_file, "r", encoding="utf-8-sig") as f:
                            raw = f.read()
                    wrapped = ('{"hasData":true,"data":' + raw + "}").encode("utf-8")
                    self._send_bytes(
                        200, "application/json; charset=utf-8", wrapped, self._cors_headers()
                    )
                    return

                if method == "POST":
                    body_bytes, status = self._read_body()
                    if status != 200:
                        self._send_json(status, {"error": "payload_too_large"}, self._cors_headers())
                        return
                    try:
                        body_text = body_bytes.decode("utf-8")
                        parsed = json.loads(body_text)
                        if not isinstance(parsed, dict):
                            raise ValueError("not an object")
                        with app_state.lock:
                            tmp_path = user_file + ".tmp"
                            with open(tmp_path, "w", encoding="utf-8") as f:
                                f.write(body_text)
                            os.replace(tmp_path, user_file)
                        self._send_json(200, {"ok": True}, self._cors_headers())
                        return
                    except Exception:
                        self._send_json(400, {"error": "invalid_json"}, self._cors_headers())
                        return

            self._send_json(404, {"error": "not_found"}, self._cors_headers())

    return NotivaHandler


def main():
    parser = argparse.ArgumentParser(description="Notiva Web + OAuth Server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--root", default=os.path.dirname(os.path.abspath(__file__)))
    args = parser.parse_args()

    app_state = NotivaState(args.root)
    server = ThreadingHTTPServer((args.host, args.port), make_handler(app_state))
    server.daemon_threads = True

    def _stop(signum, frame):
        threading.Thread(target=server.shutdown, daemon=True).start()

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)

    print(
        f"Notiva server listening on http://{args.host}:{args.port}/ (root={app_state.root_dir})",
        flush=True,
    )
    try:
        server.serve_forever()
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
