FROM python:3.12-slim

RUN groupadd -g 10001 notiva \
    && useradd -u 10001 -g 10001 -d /app -s /usr/sbin/nologin notiva

WORKDIR /app

COPY index.html styles.css app.js store.js analytics.js charts.js i18n.js icons.js config.js icon.svg manifest.json sw.js server.py ./
COPY fonts ./fonts
COPY downloads ./downloads

RUN mkdir -p /app/.server-data/users \
    && chown -R notiva:notiva /app \
    && chmod 755 /app/server.py

USER notiva

EXPOSE 8765

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8765/api/auth/me', timeout=3)" || exit 1

CMD ["python3", "/app/server.py", "--host", "0.0.0.0", "--port", "8765", "--root", "/app"]
