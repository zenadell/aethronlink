# Knotfy call assistant: voice server (Render, LiveKit Cloud or any Docker host).
FROM python:3.11-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY agent.py .
EXPOSE 8081
CMD ["python", "agent.py", "start"]
