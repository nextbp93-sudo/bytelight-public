FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd --create-home corvid && mkdir -p /data && chown -R corvid:corvid /app /data
USER corvid
ENV DATABASE_URL=sqlite:////data/corvid.db
EXPOSE 8000
CMD ["uvicorn","corvid_service.app:app","--host","0.0.0.0","--port","8000"]
