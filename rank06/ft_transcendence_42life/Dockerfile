FROM python:3.12-slim
WORKDIR /srv
RUN apt-get update && apt-get install -y --no-install-recommends openssl nodejs && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 runner && mkdir -p /srv/var && chown runner:runner /srv/var
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app app
COPY tools tools
USER runner
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
EXPOSE 8443
CMD ["python","tools/serve.py"]
