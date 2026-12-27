param(
  [int]$Port = 8765
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Add-Type -ReferencedAssemblies @("System.Web.Extensions") -TypeDefinition @"
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

public class NotivaAuthServer {
    private static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        { ".html", "text/html; charset=utf-8" },
        { ".css",  "text/css; charset=utf-8" },
        { ".js",   "application/javascript; charset=utf-8" },
        { ".json", "application/json; charset=utf-8" },
        { ".svg",  "image/svg+xml" },
        { ".png",   "image/png" },
        { ".jpg",   "image/jpeg" },
        { ".ico",   "image/x-icon" },
        { ".woff2", "font/woff2" },
        { ".apk",   "application/vnd.android.package-archive" },
        { ".exe",   "application/vnd.microsoft.portable-executable" },
        { ".zip",   "application/zip" }
    };

    private class OAuthState {
        public DateTime ExpiresUtc;
        public string RedirectUri;
        public string Origin;
        public string AppCode;
    }

    private class AppAuthResult {
        public DateTime ExpiresUtc;
        public string Token;
        public SessionUser User;
    }

    private class SessionUser {
        public string sub;
        public string name;
        public string email;
        public string picture;
        public string provider;
        public bool verified;
        public long createdAt;
    }

    private static readonly ConcurrentDictionary<string, OAuthState> PendingStates = new ConcurrentDictionary<string, OAuthState>();
    private static readonly ConcurrentDictionary<string, AppAuthResult> AppAuthResults = new ConcurrentDictionary<string, AppAuthResult>();
    private static readonly ConcurrentDictionary<string, SessionUser> Sessions = new ConcurrentDictionary<string, SessionUser>();
    private static readonly object FileLock = new object();

    private static string RootDir;
    private static string DataDir;
    private static string OAuthConfigPath;
    private static string SessionsPath;
    private static string UsersDir;

    public static void Start(string rootDir, int port) {
        ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | SecurityProtocolType.Tls12;

        RootDir = Path.GetFullPath(rootDir);
        DataDir = Path.Combine(RootDir, ".server-data");
        OAuthConfigPath = Path.Combine(DataDir, "oauth.json");
        SessionsPath = Path.Combine(DataDir, "sessions.json");
        UsersDir = Path.Combine(DataDir, "users");

        Directory.CreateDirectory(DataDir);
        Directory.CreateDirectory(UsersDir);
        LoadSessions();

        var listener = new TcpListener(IPAddress.Any, port);
        listener.Start();
        Console.WriteLine("Notiva full OAuth + multi-threaded server running at http://localhost:" + port + "/");
        Console.WriteLine("Public origin: https://notiva.trqsh.uz");
        Console.WriteLine("Google callback URL: https://notiva.trqsh.uz/api/auth/google/callback");

        while (true) {
            var client = listener.AcceptTcpClient();
            ThreadPool.QueueUserWorkItem(_ => HandleClient(client));
        }
    }

    private static JavaScriptSerializer NewJson() {
        var js = new JavaScriptSerializer();
        js.MaxJsonLength = 8 * 1024 * 1024;
        return js;
    }

    private static Dictionary<string, object> LoadOAuthConfig() {
        var cfg = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);
        cfg["publicOrigin"] = "https://notiva.trqsh.uz";
        cfg["callbackPath"] = "/api/auth/google/callback";
        cfg["clientId"] = Environment.GetEnvironmentVariable("GOOGLE_CLIENT_ID") ?? "";
        cfg["clientSecret"] = Environment.GetEnvironmentVariable("GOOGLE_CLIENT_SECRET") ?? "";

        try {
            if (File.Exists(OAuthConfigPath)) {
                string raw = File.ReadAllText(OAuthConfigPath, Encoding.UTF8);
                var parsed = NewJson().Deserialize<Dictionary<string, object>>(raw);
                if (parsed != null) {
                    foreach (var kv in parsed) {
                        if (kv.Value != null && !string.IsNullOrWhiteSpace(kv.Value.ToString())) {
                            cfg[kv.Key] = kv.Value.ToString().Trim();
                        }
                    }
                }
            }
        } catch (Exception ex) {
            Console.WriteLine("[OAuth Config Warning] " + ex.Message);
        }
        return cfg;
    }

    private static void LoadSessions() {
        try {
            if (!File.Exists(SessionsPath)) return;
            string raw = File.ReadAllText(SessionsPath, Encoding.UTF8);
            var parsed = NewJson().Deserialize<Dictionary<string, SessionUser>>(raw);
            if (parsed != null) {
                foreach (var kv in parsed) {
                    if (kv.Value != null && !string.IsNullOrEmpty(kv.Value.email)) {
                        Sessions[kv.Key] = kv.Value;
                    }
                }
            }
        } catch { }
    }

    private static void SaveSessions() {
        lock (FileLock) {
            try {
                var snap = new Dictionary<string, SessionUser>();
                foreach (var kv in Sessions) snap[kv.Key] = kv.Value;
                string json = NewJson().Serialize(snap);
                string tmp = SessionsPath + ".tmp";
                File.WriteAllText(tmp, json, Encoding.UTF8);
                if (File.Exists(SessionsPath)) File.Delete(SessionsPath);
                File.Move(tmp, SessionsPath);
            } catch { }
        }
    }

    private static string RandomHex(int byteCount) {
        byte[] buf = new byte[byteCount];
        using (var rng = new RNGCryptoServiceProvider()) rng.GetBytes(buf);
        var sb = new StringBuilder(byteCount * 2);
        foreach (byte b in buf) sb.Append(b.ToString("x2"));
        return sb.ToString();
    }

    private static string Sha256Hex(string input) {
        using (var sha = SHA256.Create()) {
            byte[] hash = sha.ComputeHash(Encoding.UTF8.GetBytes(input ?? ""));
            var sb = new StringBuilder(hash.Length * 2);
            foreach (byte b in hash) sb.Append(b.ToString("x2"));
            return sb.ToString();
        }
    }

    private static Dictionary<string, string> ParseQuery(string query) {
        var res = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrEmpty(query)) return res;
        if (query.StartsWith("?")) query = query.Substring(1);
        foreach (string part in query.Split('&')) {
            if (string.IsNullOrEmpty(part)) continue;
            int eq = part.IndexOf('=');
            if (eq >= 0) {
                string k = Uri.UnescapeDataString(part.Substring(0, eq).Replace('+', ' '));
                string v = Uri.UnescapeDataString(part.Substring(eq + 1).Replace('+', ' '));
                res[k] = v;
            } else {
                res[Uri.UnescapeDataString(part.Replace('+', ' '))] = "";
            }
        }
        return res;
    }

    private static Dictionary<string, string> ParseCookies(Dictionary<string, string> headers) {
        var res = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        string cookieHdr;
        if (!headers.TryGetValue("Cookie", out cookieHdr) || string.IsNullOrEmpty(cookieHdr)) return res;
        foreach (string pair in cookieHdr.Split(';')) {
            int eq = pair.IndexOf('=');
            if (eq <= 0) continue;
            string k = pair.Substring(0, eq).Trim();
            string v = pair.Substring(eq + 1).Trim();
            res[k] = v;
        }
        return res;
    }

    private static string ResolveOrigin(Dictionary<string, string> headers, Dictionary<string, object> cfg) {
        string publicOrigin = cfg["publicOrigin"].ToString().TrimEnd('/');
        string host = "";
        if (headers.ContainsKey("X-Forwarded-Host") && !string.IsNullOrWhiteSpace(headers["X-Forwarded-Host"])) {
            host = headers["X-Forwarded-Host"].Split(',')[0].Trim();
        } else if (headers.ContainsKey("Host")) {
            host = headers["Host"].Trim();
        }

        string lowerHost = host.ToLowerInvariant();
        if (lowerHost == "notiva.trqsh.uz" || lowerHost.EndsWith(".trqsh.uz")) {
            return "https://" + host;
        }
        if (lowerHost.StartsWith("localhost:") || lowerHost == "localhost" || lowerHost.StartsWith("127.0.0.1:")) {
            string portPart = host.Contains(":") ? host.Substring(host.IndexOf(':')) : ":8765";
            return "http://localhost" + portPart;
        }
        string proto = headers.ContainsKey("X-Forwarded-Proto") ? headers["X-Forwarded-Proto"].Split(',')[0].Trim().ToLowerInvariant() : "";
        if (!string.IsNullOrEmpty(host) && proto == "https") {
            return "https://" + host;
        }
        return publicOrigin;
    }

    private static SessionUser GetAuthenticatedUser(Dictionary<string, string> headers, out string sid) {
        sid = null;
        string authHdr;
        if (headers.TryGetValue("Authorization", out authHdr) && !string.IsNullOrEmpty(authHdr)) {
            if (authHdr.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)) {
                string bearer = authHdr.Substring(7).Trim();
                SessionUser u;
                if (!string.IsNullOrEmpty(bearer) && Sessions.TryGetValue(bearer, out u)) {
                    sid = bearer;
                    return u;
                }
            }
        }
        var cookies = ParseCookies(headers);
        if (!cookies.TryGetValue("notiva_sid", out sid) || string.IsNullOrEmpty(sid)) return null;
        SessionUser user;
        if (Sessions.TryGetValue(sid, out user)) return user;
        return null;
    }

    private static List<string> CorsHeaders(List<string> extra) {
        var list = extra != null ? new List<string>(extra) : new List<string>();
        list.Add("Access-Control-Allow-Origin: *");
        list.Add("Access-Control-Allow-Methods: GET, POST, OPTIONS");
        list.Add("Access-Control-Allow-Headers: Authorization, Content-Type");
        return list;
    }

    private static string HttpPostForm(string url, Dictionary<string, string> formFields) {
        var sb = new StringBuilder();
        bool first = true;
        foreach (var kv in formFields) {
            if (!first) sb.Append('&');
            first = false;
            sb.Append(Uri.EscapeDataString(kv.Key)).Append('=').Append(Uri.EscapeDataString(kv.Value ?? ""));
        }
        byte[] payload = Encoding.UTF8.GetBytes(sb.ToString());

        var req = (HttpWebRequest)WebRequest.Create(url);
        req.Method = "POST";
        req.ContentType = "application/x-www-form-urlencoded";
        req.ContentLength = payload.Length;
        req.Timeout = 15000;
        using (var rs = req.GetRequestStream()) rs.Write(payload, 0, payload.Length);

        using (var resp = (HttpWebResponse)req.GetResponse())
        using (var reader = new StreamReader(resp.GetResponseStream(), Encoding.UTF8)) {
            return reader.ReadToEnd();
        }
    }

    private static string HttpGetBearer(string url, string accessToken) {
        var req = (HttpWebRequest)WebRequest.Create(url);
        req.Method = "GET";
        req.Headers.Add("Authorization", "Bearer " + accessToken);
        req.Timeout = 15000;

        using (var resp = (HttpWebResponse)req.GetResponse())
        using (var reader = new StreamReader(resp.GetResponseStream(), Encoding.UTF8)) {
            return reader.ReadToEnd();
        }
    }

    private static void SendResponse(NetworkStream stream, int statusCode, string statusText, string contentType, byte[] body, List<string> extraHeaders) {
        var sb = new StringBuilder();
        sb.Append("HTTP/1.1 ").Append(statusCode).Append(' ').Append(statusText).Append("\r\n");
        if (!string.IsNullOrEmpty(contentType)) {
            sb.Append("Content-Type: ").Append(contentType).Append("\r\n");
        }
        sb.Append("Content-Length: ").Append(body != null ? body.Length : 0).Append("\r\n");
        sb.Append("Cache-Control: no-store, no-cache\r\n");
        if (extraHeaders != null) {
            foreach (string h in extraHeaders) sb.Append(h).Append("\r\n");
        }
        sb.Append("Connection: close\r\n\r\n");

        byte[] hdrBytes = Encoding.ASCII.GetBytes(sb.ToString());
        stream.Write(hdrBytes, 0, hdrBytes.Length);
        if (body != null && body.Length > 0) {
            stream.Write(body, 0, body.Length);
        }
        stream.Flush();
    }

    private static void SendJson(NetworkStream stream, int statusCode, string statusText, object obj, List<string> extraHeaders) {
        string json = NewJson().Serialize(obj);
        SendResponse(stream, statusCode, statusText, "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json), extraHeaders);
    }

    private static void SendRedirect(NetworkStream stream, string location, List<string> extraHeaders) {
        var hdrs = extraHeaders != null ? new List<string>(extraHeaders) : new List<string>();
        hdrs.Add("Location: " + location);
        SendResponse(stream, 302, "Found", "text/plain; charset=utf-8", new byte[0], hdrs);
    }

    private static int FindHeaderEnd(byte[] buf, int len) {
        for (int i = 0; i <= len - 4; i++) {
            if (buf[i] == 13 && buf[i + 1] == 10 && buf[i + 2] == 13 && buf[i + 3] == 10) return i;
        }
        return -1;
    }

    private static void HandleClient(TcpClient client) {
        using (client) {
            try {
                client.ReceiveTimeout = 8000;
                client.SendTimeout = 10000;
                using (var stream = client.GetStream()) {
                    var ms = new MemoryStream();
                    byte[] tmp = new byte[4096];
                    int headerEnd = -1;
                    while (headerEnd < 0) {
                        int n = stream.Read(tmp, 0, tmp.Length);
                        if (n <= 0) return;
                        ms.Write(tmp, 0, n);
                        if (ms.Length > 65536) return;
                        byte[] cur = ms.GetBuffer();
                        headerEnd = FindHeaderEnd(cur, (int)ms.Length);
                    }

                    byte[] allRead = ms.ToArray();
                    string headerBlock = Encoding.UTF8.GetString(allRead, 0, headerEnd);
                    string[] lines = headerBlock.Split(new[] { "\r\n" }, StringSplitOptions.None);
                    if (lines.Length == 0 || string.IsNullOrWhiteSpace(lines[0])) return;

                    string[] reqParts = lines[0].Split(' ');
                    string method = reqParts.Length >= 1 ? reqParts[0].ToUpperInvariant() : "GET";
                    string rawUrl = reqParts.Length >= 2 ? reqParts[1] : "/";

                    var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                    for (int i = 1; i < lines.Length; i++) {
                        int col = lines[i].IndexOf(':');
                        if (col > 0) {
                            headers[lines[i].Substring(0, col).Trim()] = lines[i].Substring(col + 1).Trim();
                        }
                    }

                    int contentLength = 0;
                    if (headers.ContainsKey("Content-Length")) int.TryParse(headers["Content-Length"], out contentLength);
                    if (contentLength > 2 * 1024 * 1024) {
                        SendJson(stream, 413, "Payload Too Large", new { error = "payload_too_large" }, null);
                        return;
                    }

                    int bodyStart = headerEnd + 4;
                    int alreadyBodyLen = Math.Max(0, allRead.Length - bodyStart);
                    byte[] bodyBytes = new byte[contentLength];
                    if (contentLength > 0) {
                        int toCopy = Math.Min(alreadyBodyLen, contentLength);
                        if (toCopy > 0) Buffer.BlockCopy(allRead, bodyStart, bodyBytes, 0, toCopy);
                        int offset = toCopy;
                        while (offset < contentLength) {
                            int n = stream.Read(bodyBytes, offset, contentLength - offset);
                            if (n <= 0) break;
                            offset += n;
                        }
                    }

                    int qIdx = rawUrl.IndexOf('?');
                    string pathOnly = qIdx >= 0 ? rawUrl.Substring(0, qIdx) : rawUrl;
                    string queryStr = qIdx >= 0 ? rawUrl.Substring(qIdx + 1) : "";
                    var query = ParseQuery(queryStr);

                    // API Routing
                    if (pathOnly.StartsWith("/api/", StringComparison.OrdinalIgnoreCase)) {
                        HandleApi(stream, method, pathOnly, query, headers, bodyBytes);
                        return;
                    }

                    // Static File Serving (strictly blocking dotfiles / .server-data / .ps1)
                    string relPath = Uri.UnescapeDataString(pathOnly).TrimStart('/');
                    if (string.IsNullOrEmpty(relPath)) relPath = "index.html";
                    string[] segments = relPath.Split(new[] { '/', '\\' }, StringSplitOptions.RemoveEmptyEntries);
                    foreach (string seg in segments) {
                        if (seg.StartsWith(".") || seg == "..") {
                            SendResponse(stream, 403, "Forbidden", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Forbidden"), null);
                            return;
                        }
                    }
                    if (relPath.EndsWith(".ps1", StringComparison.OrdinalIgnoreCase)
                        || relPath.EndsWith(".py", StringComparison.OrdinalIgnoreCase)
                        || relPath.EndsWith(".pem", StringComparison.OrdinalIgnoreCase)
                        || relPath.EndsWith(".key", StringComparison.OrdinalIgnoreCase)
                        || relPath.EndsWith(".sh", StringComparison.OrdinalIgnoreCase)) {
                        SendResponse(stream, 403, "Forbidden", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Forbidden"), null);
                        return;
                    }

                    string filePath = Path.GetFullPath(Path.Combine(RootDir, relPath.Replace('/', Path.DirectorySeparatorChar)));
                    if (!filePath.StartsWith(RootDir, StringComparison.OrdinalIgnoreCase)) {
                        SendResponse(stream, 403, "Forbidden", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Forbidden"), null);
                        return;
                    }

                    if (File.Exists(filePath)) {
                        string ext = Path.GetExtension(filePath);
                        string ct = Mime.ContainsKey(ext) ? Mime[ext] : "application/octet-stream";
                        byte[] body = File.ReadAllBytes(filePath);
                        List<string> extra = null;
                        if (relPath.StartsWith("downloads/", StringComparison.OrdinalIgnoreCase)) {
                            extra = new List<string> { "Content-Disposition: attachment; filename=\"" + Path.GetFileName(filePath) + "\"" };
                        }
                        SendResponse(stream, 200, "OK", ct, body, extra);
                    } else {
                        SendResponse(stream, 404, "Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Not Found"), null);
                    }
                }
            } catch {
                // Ignore client disconnect / aborted sockets
            }
        }
    }

    private static void HandleApi(NetworkStream stream, string method, string path, Dictionary<string, string> query, Dictionary<string, string> headers, byte[] bodyBytes) {
        if (method == "OPTIONS") {
            SendResponse(stream, 204, "No Content", null, new byte[0], CorsHeaders(null));
            return;
        }

        var cfg = LoadOAuthConfig();
        string clientId = cfg["clientId"].ToString();
        string clientSecret = cfg["clientSecret"].ToString();
        string callbackPath = cfg["callbackPath"].ToString();
        string origin = ResolveOrigin(headers, cfg);
        bool isHttps = origin.StartsWith("https://", StringComparison.OrdinalIgnoreCase);
        bool isConfigured = !string.IsNullOrWhiteSpace(clientId) && !string.IsNullOrWhiteSpace(clientSecret);

        // 0. GET /api/app/auth/poll?code=<app_code> — Native App OAuth Handoff Poll
        if (path.Equals("/api/app/auth/poll", StringComparison.OrdinalIgnoreCase) && method == "GET") {
            string appCode = query.ContainsKey("code") ? query["code"].Trim() : "";
            DateTime now = DateTime.UtcNow;
            foreach (var kv in AppAuthResults) {
                if (kv.Value.ExpiresUtc < now) { AppAuthResult rm; AppAuthResults.TryRemove(kv.Key, out rm); }
            }
            AppAuthResult ready;
            if (!string.IsNullOrEmpty(appCode) && AppAuthResults.TryRemove(appCode, out ready) && ready.ExpiresUtc >= now) {
                SendJson(stream, 200, "OK", new { ready = true, token = ready.Token, user = ready.User }, CorsHeaders(null));
                return;
            }
            SendJson(stream, 200, "OK", new { ready = false }, CorsHeaders(null));
            return;
        }

        // 1. GET /api/auth/me
        if (path.Equals("/api/auth/me", StringComparison.OrdinalIgnoreCase) && method == "GET") {
            string sid;
            var user = GetAuthenticatedUser(headers, out sid);
            SendJson(stream, 200, "OK", new {
                configured = isConfigured,
                publicOrigin = cfg["publicOrigin"].ToString(),
                callbackUrl = cfg["publicOrigin"].ToString().TrimEnd('/') + callbackPath,
                authenticated = user != null,
                user = user
            }, CorsHeaders(null));
            return;
        }

        // 2. GET /api/auth/google — Start Google OAuth 2.0 Authorization Code Flow
        if (path.Equals("/api/auth/google", StringComparison.OrdinalIgnoreCase) && method == "GET") {
            if (!isConfigured) {
                SendRedirect(stream, "/?auth_error=not_configured", null);
                return;
            }

            // Cleanup expired states
            DateTime now = DateTime.UtcNow;
            foreach (var kv in PendingStates) {
                if (kv.Value.ExpiresUtc < now) { OAuthState removed; PendingStates.TryRemove(kv.Key, out removed); }
            }

            string appCode = query.ContainsKey("app_code") ? query["app_code"].Trim() : "";
            if (appCode.Length > 64) appCode = appCode.Substring(0, 64);

            string state = RandomHex(24);
            string configuredRedirect = cfg.ContainsKey("redirectUri") ? cfg["redirectUri"].ToString().Trim() : "";
            string redirectUri = !string.IsNullOrEmpty(configuredRedirect)
                ? configuredRedirect
                : (origin.TrimEnd('/') + callbackPath);
            string targetOrigin = redirectUri.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
                ? cfg["publicOrigin"].ToString().TrimEnd('/')
                : origin;
            PendingStates[state] = new OAuthState {
                ExpiresUtc = now.AddMinutes(10),
                RedirectUri = redirectUri,
                Origin = targetOrigin,
                AppCode = appCode
            };

            string googleAuthUrl = "https://accounts.google.com/o/oauth2/v2/auth"
                + "?client_id=" + Uri.EscapeDataString(clientId)
                + "&redirect_uri=" + Uri.EscapeDataString(redirectUri)
                + "&response_type=code"
                + "&scope=" + Uri.EscapeDataString("openid email profile")
                + "&state=" + Uri.EscapeDataString(state)
                + "&prompt=select_account"
                + "&access_type=online";

            string stateCookie = "notiva_oauth_state=" + state + "; Path=" + callbackPath + "; HttpOnly; SameSite=Lax; Max-Age=600" + (isHttps ? "; Secure" : "");
            SendRedirect(stream, googleAuthUrl, new List<string> { "Set-Cookie: " + stateCookie });
            return;
        }

        // 3. GET /api/auth/google/callback — Exchange Authorization Code for Real Google Profile
        if (path.Equals(callbackPath, StringComparison.OrdinalIgnoreCase) && method == "GET") {
            if (query.ContainsKey("error") && !string.IsNullOrEmpty(query["error"])) {
                SendRedirect(stream, "/?auth_error=cancelled", null);
                return;
            }
            if (!isConfigured) {
                SendRedirect(stream, "/?auth_error=not_configured", null);
                return;
            }

            string code = query.ContainsKey("code") ? query["code"] : "";
            string state = query.ContainsKey("state") ? query["state"] : "";
            var cookies = ParseCookies(headers);
            string cookieState = cookies.ContainsKey("notiva_oauth_state") ? cookies["notiva_oauth_state"] : "";

            OAuthState savedState;
            if (string.IsNullOrEmpty(code) || string.IsNullOrEmpty(state) || !PendingStates.TryRemove(state, out savedState) || savedState.ExpiresUtc < DateTime.UtcNow) {
                SendRedirect(stream, "/?auth_error=invalid_state", null);
                return;
            }
            if (!string.IsNullOrEmpty(cookieState) && cookieState != state) {
                SendRedirect(stream, "/?auth_error=invalid_state", null);
                return;
            }

            try {
                // Exchange code for access token using Client ID + Client Secret
                string tokenJson = HttpPostForm("https://oauth2.googleapis.com/token", new Dictionary<string, string> {
                    { "code", code },
                    { "client_id", clientId },
                    { "client_secret", clientSecret },
                    { "redirect_uri", savedState.RedirectUri },
                    { "grant_type", "authorization_code" }
                });

                var tokenObj = NewJson().Deserialize<Dictionary<string, object>>(tokenJson);
                if (tokenObj == null || !tokenObj.ContainsKey("access_token")) {
                    SendRedirect(stream, "/?auth_error=token_failed", null);
                    return;
                }
                string accessToken = tokenObj["access_token"].ToString();

                // Fetch real verified Google profile
                string userInfoJson = HttpGetBearer("https://openidconnect.googleapis.com/v1/userinfo", accessToken);
                var profile = NewJson().Deserialize<Dictionary<string, object>>(userInfoJson);
                if (profile == null || !profile.ContainsKey("email")) {
                    SendRedirect(stream, "/?auth_error=profile_failed", null);
                    return;
                }

                string email = profile["email"].ToString().Trim().ToLowerInvariant();
                string sub = profile.ContainsKey("sub") ? profile["sub"].ToString() : email;
                string name = profile.ContainsKey("name") && profile["name"] != null ? profile["name"].ToString() : email.Split('@')[0];
                string picture = profile.ContainsKey("picture") && profile["picture"] != null ? profile["picture"].ToString() : "";

                string sid = RandomHex(32);
                Sessions[sid] = new SessionUser {
                    sub = sub,
                    name = name,
                    email = email,
                    picture = picture,
                    provider = "google",
                    verified = true,
                    createdAt = DateTimeOffset.UtcNow.ToUnixTimeSeconds()
                };
                SaveSessions();

                bool cbHttps = savedState.Origin.StartsWith("https://", StringComparison.OrdinalIgnoreCase);
                string sidCookie = "notiva_sid=" + sid + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000" + (cbHttps ? "; Secure" : "");
                string clearStateCookie = "notiva_oauth_state=; Path=" + callbackPath + "; HttpOnly; SameSite=Lax; Max-Age=0" + (cbHttps ? "; Secure" : "");

                Console.WriteLine("[OAuth Login] " + email + " (" + name + ")");
                if (!string.IsNullOrEmpty(savedState.AppCode)) {
                    AppAuthResults[savedState.AppCode] = new AppAuthResult {
                        ExpiresUtc = DateTime.UtcNow.AddMinutes(5),
                        Token = sid,
                        User = Sessions[sid]
                    };
                    string deepLink = "notiva://auth?token=" + Uri.EscapeDataString(sid);
                    string safeName = name.Replace("<", "&lt;").Replace(">", "&gt;");
                    string html = "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Notiva</title>"
                        + "<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#09090C;color:#F4F4F7;font-family:system-ui,-apple-system,sans-serif;padding:20px;}"
                        + ".card{max-width:420px;width:100%;background:#121216;border:1.5px solid rgba(255,255,255,0.12);border-radius:16px;padding:28px;text-align:center;}"
                        + ".badge{display:inline-block;background:#B8EF43;color:#102A43;font-weight:800;font-size:12px;padding:4px 12px;border-radius:999px;margin-bottom:14px;}"
                        + "h1{margin:0 0 10px;font-size:22px;}p{margin:0 0 20px;color:#9393A3;font-size:14px;line-height:1.5;}"
                        + ".btn{display:inline-block;background:#D92B6B;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;font-size:14px;}</style></head>"
                        + "<body><div class='card'><span class='badge'>NOTIVA</span><h1>Xush kelibsiz, " + safeName + "!</h1>"
                        + "<p>Google hisobingiz muvaffaqiyatli ulandi. Endi Notiva ilovasiga qaytishingiz mumkin — ma’lumotlaringiz avtomatik sinxronlanadi.</p>"
                        + "<a class='btn' href='" + deepLink + "'>Notiva ilovasini ochish</a></div>"
                        + "<script>setTimeout(function(){ window.location.href='" + deepLink + "'; }, 250);</script></body></html>";
                    SendResponse(stream, 200, "OK", "text/html; charset=utf-8", Encoding.UTF8.GetBytes(html), new List<string> { "Set-Cookie: " + sidCookie, "Set-Cookie: " + clearStateCookie });
                    return;
                }
                SendRedirect(stream, "/", new List<string> { "Set-Cookie: " + sidCookie, "Set-Cookie: " + clearStateCookie });
                return;
            } catch (WebException wex) {
                string errBody = "";
                try {
                    if (wex.Response != null) {
                        using (var sr = new StreamReader(wex.Response.GetResponseStream(), Encoding.UTF8)) errBody = sr.ReadToEnd();
                    }
                } catch { }
                Console.WriteLine("[OAuth WebException] " + wex.Message + " | " + errBody);
                SendRedirect(stream, "/?auth_error=oauth_failed", null);
                return;
            } catch (Exception ex) {
                Console.WriteLine("[OAuth Error] " + ex.Message);
                SendRedirect(stream, "/?auth_error=oauth_failed", null);
                return;
            }
        }

        // 4. POST /api/auth/logout
        if (path.Equals("/api/auth/logout", StringComparison.OrdinalIgnoreCase) && method == "POST") {
            string sid;
            var user = GetAuthenticatedUser(headers, out sid);
            if (!string.IsNullOrEmpty(sid)) {
                SessionUser removed;
                if (Sessions.TryRemove(sid, out removed)) SaveSessions();
            }
            string clearCookie = "notiva_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" + (isHttps ? "; Secure" : "");
            SendJson(stream, 200, "OK", new { ok = true }, CorsHeaders(new List<string> { "Set-Cookie: " + clearCookie }));
            return;
        }

        // 5. GET /api/user/data & POST /api/user/data — Cross-Device Sync for Authenticated Google User
        if (path.Equals("/api/user/data", StringComparison.OrdinalIgnoreCase)) {
            string sid;
            var user = GetAuthenticatedUser(headers, out sid);
            if (user == null) {
                SendJson(stream, 401, "Unauthorized", new { error = "unauthorized" }, CorsHeaders(null));
                return;
            }
            string userFile = Path.Combine(UsersDir, Sha256Hex(user.sub) + ".json");

            if (method == "GET") {
                lock (FileLock) {
                    if (!File.Exists(userFile)) {
                        SendJson(stream, 200, "OK", new { hasData = false }, CorsHeaders(null));
                        return;
                    }
                    string raw = File.ReadAllText(userFile, Encoding.UTF8);
                    string wrapped = "{\"hasData\":true,\"data\":" + raw + "}";
                    SendResponse(stream, 200, "OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(wrapped), CorsHeaders(null));
                    return;
                }
            }

            if (method == "POST") {
                string bodyText = Encoding.UTF8.GetString(bodyBytes);
                try {
                    // Validate valid JSON object before writing
                    var parsed = NewJson().Deserialize<Dictionary<string, object>>(bodyText);
                    if (parsed == null) {
                        SendJson(stream, 400, "Bad Request", new { error = "invalid_json" }, CorsHeaders(null));
                        return;
                    }
                    lock (FileLock) {
                        string tmp = userFile + ".tmp";
                        File.WriteAllText(tmp, bodyText, Encoding.UTF8);
                        if (File.Exists(userFile)) File.Delete(userFile);
                        File.Move(tmp, userFile);
                    }
                    SendJson(stream, 200, "OK", new { ok = true }, CorsHeaders(null));
                    return;
                } catch {
                    SendJson(stream, 400, "Bad Request", new { error = "invalid_json" }, CorsHeaders(null));
                    return;
                }
            }
        }

        SendJson(stream, 404, "Not Found", new { error = "not_found" }, CorsHeaders(null));
    }
}
"@

[NotivaAuthServer]::Start($root, $Port)
