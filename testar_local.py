#!/usr/bin/env python3
"""
NOVA RESULTS · Servidor Local + Mock Realista da API (SQLite + EZ Chat Mock + Ileva Mock)
Espelha o contrato de api.php?action=... para desenvolvimento e testes 100% locais.
Porta padrão: http://127.0.0.1:8081
"""

import hashlib
import json
import os
import random
import secrets
import sqlite3
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STORAGE_DIR = os.path.join(BASE_DIR, "storage")
DIST_DIR = os.path.join(BASE_DIR, "frontend", "dist")
DB_PATH = os.path.join(STORAGE_DIR, "novaresults.sqlite")
ENV_PATH = os.path.join(BASE_DIR, "config", ".env")
ILEVA_TOKEN_CACHE = os.path.join(STORAGE_DIR, "ileva_token_cache.json")
PORT = int(os.environ.get("NOVA_RESULTS_PORT", "8081"))

os.makedirs(STORAGE_DIR, exist_ok=True)


def load_env() -> dict:
    env: dict[str, str] = {}
    if os.path.isfile(ENV_PATH):
        with open(ENV_PATH, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                v = v.strip().strip('"').strip("'")
                env[k.strip()] = v
    return env


ENV = load_env()


def env_val(key: str, default: str = "") -> str:
    return ENV.get(key) or os.environ.get(key) or default


def http_json(url: str, method: str = "GET", headers: dict | None = None, body: dict | None = None, timeout: int = 25) -> tuple[int, dict]:
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    hdrs = {"Accept": "application/json", "User-Agent": "NovaResults-Local/1.0"}
    if body is not None:
        hdrs["Content-Type"] = "application/json"
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method.upper())
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            try:
                return resp.status, json.loads(raw)
            except Exception:
                return resp.status, {"raw": raw}
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"error": raw[:300]}
    except Exception as e:
        return 0, {"error": str(e)}


def get_ileva_token(force_refresh: bool = False) -> str | None:
    if not force_refresh and os.path.isfile(ILEVA_TOKEN_CACHE):
        try:
            with open(ILEVA_TOKEN_CACHE, "r", encoding="utf-8") as f:
                cached = json.load(f)
            tok = cached.get("access_token")
            cached_at = int(cached.get("cached_at") or 0)
            expires_in = int(cached.get("expires_in") or 86400)
            if tok and (cached_at == 0 or (time.time() - cached_at) < (expires_in - 900)):
                return str(tok)
        except Exception:
            pass

    base_url = env_val("ILEVA_BASE_URL", "https://api.ileva.com.br").rstrip("/")
    app_key = env_val("ILEVA_APP_KEY")
    username = env_val("ILEVA_USERNAME")
    password = env_val("ILEVA_PASSWORD")
    if not app_key or not username or not password:
        return None

    st, data = http_json(
        f"{base_url}/oauth/token",
        method="POST",
        headers={"app_key": app_key},
        body={"username": username, "password": password},
    )
    if st == 200 and data.get("access_token"):
        data["cached_at"] = int(time.time())
        with open(ILEVA_TOKEN_CACHE, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        return str(data["access_token"])
    return None


def ileva_request(endpoint: str, method: str = "GET", body: dict | None = None) -> tuple[int, dict]:
    token = get_ileva_token(False)
    if not token:
        return 401, {"error": "Não foi possível autenticar na API do Ileva. Verifique config/.env."}
    base_url = env_val("ILEVA_BASE_URL", "https://api.ileva.com.br").rstrip("/")
    url = f"{base_url}/{endpoint.lstrip('/')}"
    headers = {"Authorization": f"Bearer {token}", "access_token": token}
    st, data = http_json(url, method=method, headers=headers, body=body)
    if st == 401:
        new_tok = get_ileva_token(True)
        if new_tok:
            headers = {"Authorization": f"Bearer {new_tok}", "access_token": new_tok}
            st, data = http_json(url, method=method, headers=headers, body=body)
    return st, data

INITIAL_DEPTS = [
    "Recebíveis",
    "Cadastro",
    "Retenção",
    "Marketing",
    "Sinistro",
    "Qualidade",
    "Ouvidoria",
]

SIN_STAGES = [
    "Comunicado",
    "Regulagem",
    "Sindicância",
    "Compras",
    "Etapa em Oficina",
]

ALL_PERMISSIONS = [
    "Dashboard",
    "Indicadores",
    "ServicePulse",
    "Relatorios",
    "Ranking",
    *[f"Departamento:{d}" for d in INITIAL_DEPTS],
    "Documentos",
    "Academia",
    "Equipe",
    "Configuracoes",
    "Integracoes",
]

SOURCE_INDICATORS = {
    "Ouvidoria": [
        {"name": "Tempo médio de atendimento de ouvidoria", "unit": "horas", "target": 24, "direction": "lower", "targetLabel": "24 horas", "actual": 18.6},
        {"name": "Satisfação do associado", "unit": "%", "target": 85, "direction": "higher", "targetLabel": "85%", "actual": 91.2},
        {"name": "Tempo médio de experiência do associado", "unit": "horas", "target": 48, "direction": "lower", "targetLabel": "48 horas", "actual": 31.5},
        {"name": "Tempo médio em fila", "unit": "minutos", "target": 3, "direction": "lower", "targetLabel": "3 minutos", "actual": 2.4},
        {"name": "Reputação Reclame AQUI", "unit": "qualitativo", "target": None, "direction": "qualitative", "targetLabel": "Ótimo", "actualText": "Ótimo"},
    ],
    "Compras": [
        {"name": "Tempo médio de etapa", "unit": "horas", "target": 48, "direction": "lower", "targetLabel": "48 horas", "actual": 42},
        {"name": "Custo médio envolvido", "unit": "R$", "target": 5200, "direction": "lower", "targetLabel": "R$ 5.200", "actual": 4870},
        {"name": "Custo médio de vidros e periféricos", "unit": "R$", "target": 510, "direction": "lower", "targetLabel": "R$ 510", "actual": 468},
        {"name": "Índice de economia", "unit": "%", "target": 20, "direction": "higher", "targetLabel": "20%", "actual": 23.6},
    ],
    "Cadastro": [
        {"name": "Tempo médio de cadastro", "unit": "horas", "target": 24, "direction": "lower", "targetLabel": "24 horas", "actual": 21.6},
        {"name": "Tempo médio em fila", "unit": "minutos", "target": 3, "direction": "lower", "targetLabel": "3 minutos", "actual": 2.7},
        {"name": "Percentual de leads arquivados", "unit": "%", "target": 1.5, "direction": "lower", "targetLabel": "1,50%", "actual": 1.18},
    ],
    "Recebíveis": [
        {"name": "Fideliza+", "unit": "%", "target": 3, "direction": "higher", "targetLabel": "3%", "actual": 2.64},
        {"name": "1ª fase de cobrança", "unit": "%", "target": 3.5, "direction": "higher", "targetLabel": "3,5%", "actual": 3.4},
        {"name": "Campanha de negociação", "unit": "%", "target": 7, "direction": "higher", "targetLabel": "7%", "actual": 6.72},
    ],
    "Regulagem": [
        {"name": "Conformidade de danos", "unit": "%", "target": 95, "direction": "higher", "targetLabel": "95%", "actual": 97.2},
        {"name": "Tempo médio", "unit": "dias", "target": 2, "direction": "lower", "targetLabel": "2 dias", "actual": 1.7},
        {"name": "Taxa de complemento", "unit": "%", "target": 5, "direction": "lower", "targetLabel": "5%", "actual": 3.8},
    ],
    "Sindicância": [
        {"name": "Taxa de indeferimento", "unit": "%", "target": 16, "direction": "lower", "targetLabel": "16%", "actual": 14.8},
        {"name": "Tempo de análise de processo", "unit": "dias", "target": 2, "direction": "lower", "targetLabel": "2 dias", "actual": 1.6},
        {"name": "Economia", "unit": "R$", "target": 950000, "direction": "higher", "targetLabel": "R$ 950 mil", "actual": 1025000},
        {"name": "Taxa de erro", "unit": "%", "target": 2, "direction": "lower", "targetLabel": "2%", "actual": 1.4},
    ],
    "Comunicado": [
        {"name": "Tempo de etapa comunicado", "unit": "horas", "target": 40, "direction": "lower", "targetLabel": "40 horas", "actual": 36.5},
        {"name": "CSAT", "unit": "%", "target": 85, "direction": "higher", "targetLabel": "85%", "actual": 89.4},
        {"name": "Tempo de espera", "unit": "horas", "target": 3, "direction": "lower", "targetLabel": "3 horas", "actual": 2.6},
    ],
    "Retenção": [
        {"name": "Tempo médio em fila", "unit": "minutos", "target": 3, "direction": "lower", "targetLabel": "Até 3 minutos", "actual": 2.4},
        {"name": "Churn", "unit": "%", "target": 1.5, "direction": "lower", "targetLabel": "1,50%", "actual": 1.62},
        {"name": "Retenção", "unit": "%", "target": 85, "direction": "higher", "targetLabel": "85%", "actual": 87.0},
        {"name": "Satisfação", "unit": "%", "target": 90, "direction": "higher", "targetLabel": "90%", "actual": 92.0},
    ],
    "Marketing": [
        {"name": "Crescimento das redes sociais", "unit": "%", "target": 2, "direction": "higher", "targetLabel": "2% mensal", "actual": 2.8},
        {"name": "Engajamento", "unit": "%", "target": 60, "direction": "higher", "targetLabel": "> 60%", "actual": 63.5},
        {"name": "Retorno obtido com campanhas de anúncios (ROAS)", "unit": "%", "target": 65, "direction": "higher", "targetLabel": "65%", "actual": 68.4},
        {"name": "Planejamento executado", "unit": "%", "target": 10, "direction": "higher", "targetLabel": "10%", "actual": 9.2},
    ],
    "Qualidade": [
        {"name": "Satisfação via chat", "unit": "%", "target": 95, "direction": "higher", "targetLabel": "> 95%", "description": "Satisfação dos atendimentos.", "actual": 96.4},
        {"name": "Satisfação via WeHelp", "unit": "%", "target": 95, "direction": "higher", "targetLabel": "> 95%", "description": "Com adesão mínima de 40% às pesquisas enviadas.", "actual": 94.2},
        {"name": "Tempo em fila", "unit": "minutos", "target": 3, "direction": "lower", "targetLabel": "< 3 min", "description": "Tempo médio geral de espera.", "actual": 2.6},
        {"name": "Reclame Aqui", "unit": "nota", "target": 9.5, "direction": "higher", "targetLabel": "> 9,5", "description": "Status ÓTIMO.", "actual": 9.7},
        {"name": "Blitz da Qualidade", "unit": "nota", "target": 9.5, "direction": "higher", "targetLabel": "> 9,5", "description": "Nota das avaliações de qualidade.", "actual": 9.4},
        {"name": "Ligações perdidas", "unit": "%", "target": 0, "direction": "lower", "targetLabel": "0%", "description": "Nenhuma ligação recebida perdida.", "actual": 0.0},
        {"name": "Treinamentos", "unit": "unidades/mês", "target": 3, "direction": "higher", "targetLabel": "≥ 3/mês", "description": "Treinamentos mensais com departamentos.", "actual": 4.0},
        {"name": "Efetividade das NCs", "unit": "%", "target": 95, "direction": "higher", "targetLabel": "≥ 95%", "description": "Não conformidades corrigidas e validadas no prazo.", "actual": 93.0},
        {"name": "TMA Reclame Aqui", "unit": "horas", "target": 48, "direction": "lower", "targetLabel": "< 48 horas", "description": "Tempo médio de atendimento deve ser inferior a 48 horas.", "actual": 36.0},
        {"name": "Reincidência de não conformidades", "unit": "%", "target": 5, "direction": "lower", "targetLabel": "≤ 5%", "description": "Indicador complementar para verificar se as falhas corrigidas voltam a ocorrer.", "actual": 3.8},
    ],
}

DEFAULT_LESSONS = [
    {
        "department": "Cadastro",
        "type": "Videoaula",
        "title": "Como acessar a intranet e manuseá-la",
        "description": "Apresentação orientativa para localizar a intranet da Nova Proteção, navegar pelas áreas disponíveis e utilizar seus recursos no dia a dia.",
        "url": "https://drive.google.com/file/d/1K4kbqHA_Wv6xwcKnysoLD2XtzvzubFxy/preview",
    },
    {
        "department": "Cadastro",
        "type": "Videoaula",
        "title": "Como manusear a ferramenta Ileva — Gestão do associado, veículo e atendimento",
        "description": "Orientação sobre a navegação no Ileva e consulta/gestão dos cadastros de associados, veículos e informações relacionadas ao atendimento.",
        "url": "https://drive.google.com/file/d/1zET8rYnoglddrHOeL40yAmlSwRdGolBg/preview",
    },
    {
        "department": "Recebíveis",
        "type": "Videoaula",
        "title": "Como realizar o processo de desfiliação no sistema Ileva",
        "description": "Orientação prática para localizar o cadastro no Ileva e conduzir o fluxo sistêmico de desfiliação.",
        "url": "https://drive.google.com/file/d/1iA_s-aN_TDjuFd3gaeTQnYdhUQ4aXvya/preview",
    },
    {
        "department": "Sinistro",
        "type": "Videoaula",
        "title": "Como realizar a leitura de um evento/sinistro dentro do sistema Ileva",
        "description": "Apresentação de como consultar e interpretar as informações de um evento/sinistro registradas no Ileva.",
        "url": "https://drive.google.com/file/d/1WNbZWio8L8MsQ94hEbmxHeCguhWSyXmE/preview",
    },
]


def hash_password(pwd: str) -> str:
    salt = "novaresults_local_v1"
    return hashlib.sha256(f"{salt}:{pwd}".encode("utf-8")).hexdigest()


def now_str() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA busy_timeout = 5000;")
    return conn


def init_db():
    conn = get_db()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'Colaborador',
            department TEXT NOT NULL DEFAULT 'Todos',
            permissions_json TEXT NOT NULL DEFAULT '[]',
            active INTEGER NOT NULL DEFAULT 1,
            photo TEXT DEFAULT '',
            created_at TEXT,
            updated_at TEXT
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            created_at TEXT,
            expires_at TEXT
        );

        CREATE TABLE IF NOT EXISTS departments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            is_default INTEGER NOT NULL DEFAULT 0,
            has_stages INTEGER NOT NULL DEFAULT 0,
            stages_json TEXT NOT NULL DEFAULT '[]',
            created_at TEXT
        );

        CREATE TABLE IF NOT EXISTS indicators (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            department TEXT NOT NULL,
            stage TEXT,
            name TEXT NOT NULL,
            unit TEXT NOT NULL DEFAULT '%',
            target REAL,
            target_label TEXT,
            direction TEXT NOT NULL DEFAULT 'higher',
            description TEXT DEFAULT '',
            actual REAL,
            actual_text TEXT,
            origin TEXT DEFAULT 'padrao',
            updated_at TEXT
        );

        CREATE TABLE IF NOT EXISTS indicator_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            indicator_id INTEGER NOT NULL,
            year INTEGER NOT NULL,
            month INTEGER NOT NULL,
            value REAL,
            updated_by TEXT,
            updated_at TEXT,
            UNIQUE(indicator_id, year, month)
        );

        CREATE TABLE IF NOT EXISTS action_plans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            indicator_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            owner TEXT NOT NULL DEFAULT 'Liderança do departamento',
            due_date TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Em andamento',
            evidence TEXT DEFAULT '',
            created_by TEXT,
            updated_at TEXT
        );

        CREATE TABLE IF NOT EXISTS oficina_aging (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            total INTEGER NOT NULL DEFAULT 42,
            up_to_30 INTEGER NOT NULL DEFAULT 18,
            from_30_to_40 INTEGER NOT NULL DEFAULT 15,
            over_40 INTEGER NOT NULL DEFAULT 9,
            notes TEXT DEFAULT '',
            updated_at TEXT
        );

        CREATE TABLE IF NOT EXISTS operational_docs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            department TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            version TEXT DEFAULT '1.0',
            url TEXT DEFAULT '',
            date TEXT,
            created_by TEXT
        );

        CREATE TABLE IF NOT EXISTS academy_lessons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            department TEXT NOT NULL DEFAULT 'Geral',
            type TEXT NOT NULL DEFAULT 'Videoaula',
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            url TEXT DEFAULT '',
            created_by TEXT
        );

        CREATE TABLE IF NOT EXISTS manual_adjustments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            value TEXT NOT NULL,
            department TEXT DEFAULT 'Geral',
            reason TEXT DEFAULT '',
            created_by TEXT,
            updated_at TEXT
        );

        CREATE TABLE IF NOT EXISTS service_pulse_tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_date TEXT NOT NULL,
            team TEXT NOT NULL,
            agent TEXT NOT NULL,
            queue TEXT NOT NULL,
            status TEXT NOT NULL,
            channel TEXT NOT NULL,
            rating TEXT NOT NULL,
            subject TEXT NOT NULL,
            segment TEXT NOT NULL,
            duration_sec INTEGER NOT NULL,
            first_response_sec INTEGER NOT NULL,
            queue_wait_sec INTEGER NOT NULL,
            survey_answered INTEGER NOT NULL DEFAULT 0,
            satisfaction_score REAL,
            fcr INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS kv_settings (
            skey TEXT PRIMARY KEY,
            sval TEXT NOT NULL,
            updated_at TEXT
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_name TEXT NOT NULL,
            action TEXT NOT NULL,
            entity TEXT NOT NULL,
            details TEXT DEFAULT '',
            created_at TEXT
        );

        CREATE TABLE IF NOT EXISTS ileva_regions (
            cod INTEGER PRIMARY KEY,
            nome TEXT NOT NULL,
            status TEXT DEFAULT 'ATIVO',
            updated_at TEXT
        );
        """
    )

    # Seed users if empty
    if cur.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        ts = now_str()
        cur.execute(
            """INSERT INTO users (name, username, password_hash, role, department, permissions_json, active, photo, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, 1, '', ?, ?)""",
            ("Administrador", "admin", hash_password("nova123"), "Diretoria", "Todos", json.dumps(ALL_PERMISSIONS, ensure_ascii=False), ts, ts),
        )
        cur.execute(
            """INSERT INTO users (name, username, password_hash, role, department, permissions_json, active, photo, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, 1, '', ?, ?)""",
            (
                "Mariana Silva",
                "cadastro",
                hash_password("nova123"),
                "Gerente",
                "Cadastro",
                json.dumps(["Dashboard", "Indicadores", "ServicePulse", "Relatorios", "Ranking", "Departamento:Cadastro", "Documentos", "Academia"], ensure_ascii=False),
                ts,
                ts,
            ),
        )
        cur.execute(
            """INSERT INTO users (name, username, password_hash, role, department, permissions_json, active, photo, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, 1, '', ?, ?)""",
            (
                "Carlos Eduardo",
                "sinistro",
                hash_password("nova123"),
                "Supervisor",
                "Sinistro",
                json.dumps(["Dashboard", "Indicadores", "Relatorios", "Ranking", "Departamento:Sinistro", "Documentos"], ensure_ascii=False),
                ts,
                ts,
            ),
        )

    # Seed departments if empty
    if cur.execute("SELECT COUNT(*) FROM departments").fetchone()[0] == 0:
        ts = now_str()
        for d in INITIAL_DEPTS:
            is_sin = 1 if d == "Sinistro" else 0
            cur.execute(
                "INSERT INTO departments (name, is_default, has_stages, stages_json, created_at) VALUES (?, 1, ?, ?, ?)",
                (d, is_sin, json.dumps(SIN_STAGES if is_sin else [], ensure_ascii=False), ts),
            )

    # Seed indicators & 2026 monthly history if empty
    if cur.execute("SELECT COUNT(*) FROM indicators").fetchone()[0] == 0:
        ts = now_str()
        wave = [-0.085, -0.052, -0.031, 0.012, 0.038, -0.018, 0.026, 0.061, -0.044, 0.019, 0.047]
        for key, items in SOURCE_INDICATORS.items():
            dept = "Sinistro" if key in SIN_STAGES else key
            stage = key if key in SIN_STAGES else None
            for idx, item in enumerate(items):
                actual = item.get("actual")
                actual_text = item.get("actualText")
                cur.execute(
                    """INSERT INTO indicators (department, stage, name, unit, target, target_label, direction, description, actual, actual_text, origin, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'padrao', ?)""",
                    (
                        dept,
                        stage,
                        item["name"],
                        item["unit"],
                        item.get("target"),
                        item.get("targetLabel", ""),
                        item["direction"],
                        item.get("description", ""),
                        actual,
                        actual_text,
                        ts,
                    ),
                )
                ind_id = cur.lastrowid
                if actual is not None and item["direction"] != "qualitative":
                    scale = max(abs(float(actual)), 1.0)
                    for m in range(12):
                        if m == 11:
                            val = float(actual)
                        else:
                            val = round(max(0.0, float(actual) + scale * wave[m] + ((idx % 3) - 1) * scale * 0.008), 2)
                        cur.execute(
                            "INSERT INTO indicator_history (indicator_id, year, month, value, updated_by, updated_at) VALUES (?, 2026, ?, ?, 'Mock Seed', ?)",
                            (ind_id, m, val, ts),
                        )

    # Seed oficina aging
    if cur.execute("SELECT COUNT(*) FROM oficina_aging").fetchone()[0] == 0:
        cur.execute(
            """INSERT INTO oficina_aging (id, total, up_to_30, from_30_to_40, over_40, notes, updated_at)
               VALUES (1, 42, 18, 15, 9, 'Priorizar os 9 veículos acima de 40 dias com alinhamento semanal junto às oficinas credenciadas.', ?)""",
            (now_str(),),
        )

    # Seed operational docs
    if cur.execute("SELECT COUNT(*) FROM operational_docs").fetchone()[0] == 0:
        cur.execute(
            """INSERT INTO operational_docs (department, title, description, version, url, date, created_by)
               VALUES ('Cadastro', 'Procedimento de conferência cadastral e vistorias', 'Fluxo padrão de conferência documental, validação de placa e aceite de termo no Ileva.', '2.1', 'https://drive.google.com/', '22/12/2026', 'Administrador')"""
        )
        cur.execute(
            """INSERT INTO operational_docs (department, title, description, version, url, date, created_by)
               VALUES ('Qualidade', 'Manual da Blitz da Qualidade e Tratativa de NCs', 'Critérios de avaliação de atendimentos, registro de não conformidades e validação de eficácia.', '1.4', 'https://drive.google.com/', '22/12/2026', 'Administrador')"""
        )

    # Seed academy lessons
    if cur.execute("SELECT COUNT(*) FROM academy_lessons").fetchone()[0] == 0:
        for l in DEFAULT_LESSONS:
            cur.execute(
                "INSERT INTO academy_lessons (department, type, title, description, url, created_by) VALUES (?, ?, ?, ?, ?, 'Administrador')",
                (l["department"], l["type"], l["title"], l["description"], l["url"]),
            )

    # Seed Service Pulse / EZ Chat mock tickets (720 realistic tickets across Oct-Dec 2026)
    if cur.execute("SELECT COUNT(*) FROM service_pulse_tickets").fetchone()[0] == 0:
        seed_service_pulse_tickets(cur, count=720)

    # Seed mock integration metadata
    if cur.execute("SELECT COUNT(*) FROM kv_settings WHERE skey = 'last_mock_sync'").fetchone()[0] == 0:
        cur.execute(
            "INSERT INTO kv_settings (skey, sval, updated_at) VALUES ('last_mock_sync', ?, ?)",
            (now_str(), now_str()),
        )

    conn.commit()
    conn.close()


def seed_service_pulse_tickets(cur: sqlite3.Cursor, count: int = 720, start_offset_days: int = 55):
    rng = random.Random(20261222 + count)
    teams_agents = {
        "Cadastro": ["Ana Clara Souza", "Lucas Ferreira", "Beatriz Lima"],
        "Recebíveis": ["Rafael Mendes", "Juliana Costa", "Pedro Henrique"],
        "Retenção": ["Camila Rocha", "Thiago Alves", "Larissa Martins"],
        "Sinistro": ["Bruno Oliveira", "Fernanda Dias", "Gustavo Ramos"],
        "Ouvidoria": ["Patrícia Gomes", "Marcos Paulo"],
        "Qualidade": ["Aline Barbosa", "Diego Santos"],
    }
    team_weights = [26, 22, 18, 16, 10, 8]
    teams = list(teams_agents.keys())
    queues = ["Geral", "Associados", "Financeiro", "Sinistro", "Comercial"]
    statuses = ["Concluído", "Em andamento", "Pendente", "Abandonado"]
    status_weights = [78, 12, 7, 3]
    channels = ["WhatsApp", "Chat", "Telefone", "E-mail"]
    channel_weights = [68, 19, 9, 4]
    ratings = ["Positiva", "Neutra", "Negativa", "Sem avaliação"]
    rating_weights = [64, 5, 4, 27]
    subjects = ["Dúvidas", "Cadastro", "Boleto", "Evento / Sinistro", "Cancelamento", "Assistência 24h"]
    segments = ["Associado", "Terceiro", "Consultor", "Interessado"]

    base_date = datetime(2026, 12, 22)
    rows = []
    for _ in range(count):
        day_offset = rng.randint(0, start_offset_days)
        t_date = (base_date - timedelta(days=day_offset)).strftime("%Y-%m-%d")
        team = rng.choices(teams, weights=team_weights, k=1)[0]
        agent = rng.choice(teams_agents[team])
        queue = rng.choice(queues)
        status = rng.choices(statuses, weights=status_weights, k=1)[0]
        channel = rng.choices(channels, weights=channel_weights, k=1)[0]
        rating = rng.choices(ratings, weights=rating_weights, k=1)[0]
        subject = rng.choice(subjects)
        segment = rng.choice(segments)

        # Agent-specific slight skill factor so ranking podiums are realistic and stable
        agent_seed = sum(ord(c) for c in agent) % 10
        duration = max(120, int(rng.gauss(390 - agent_seed * 12, 95)))
        first_resp = max(12, int(rng.gauss(48 - agent_seed * 2, 18)))
        queue_wait = max(15, int(rng.gauss(125 - agent_seed * 6, 45)))
        survey_answered = 1 if rating != "Sem avaliação" else 0
        sat_score = 96.0 - (agent_seed % 4) * 1.4 if rating == "Positiva" else (72.0 if rating == "Neutra" else (35.0 if rating == "Negativa" else None))
        fcr = 1 if (status == "Concluído" and rng.random() < 0.85) else 0

        rows.append((t_date, team, agent, queue, status, channel, rating, subject, segment, duration, first_resp, queue_wait, survey_answered, sat_score, fcr))

    cur.executemany(
        """INSERT INTO service_pulse_tickets
           (ticket_date, team, agent, queue, status, channel, rating, subject, segment, duration_sec, first_response_sec, queue_wait_sec, survey_answered, satisfaction_score, fcr)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        rows,
    )


def log_audit(conn: sqlite3.Connection, user_name: str, action: str, entity: str, details: str = ""):
    conn.execute(
        "INSERT INTO audit_logs (user_name, action, entity, details, created_at) VALUES (?, ?, ?, ?, ?)",
        (user_name, action, entity, details, now_str()),
    )


def serialize_user(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "username": row["username"],
        "role": row["role"],
        "department": row["department"],
        "permissions": json.loads(row["permissions_json"] or "[]"),
        "active": bool(row["active"]),
        "photo": row["photo"] or "",
        "createdAt": row["created_at"],
    }


def get_auth_user(conn: sqlite3.Connection, headers) -> dict | None:
    token = headers.get("X-Auth-Token") or ""
    if not token:
        auth = headers.get("Authorization") or ""
        if auth.lower().startswith("bearer "):
            token = auth[7:].strip()
    if not token:
        return None
    row = conn.execute(
        """SELECT u.* FROM sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.token = ? AND u.active = 1""",
        (token,),
    ).fetchone()
    return serialize_user(row) if row else None


def get_kv(conn: sqlite3.Connection, key: str, default=None):
    row = conn.execute("SELECT sval FROM kv_settings WHERE skey = ?", (key,)).fetchone()
    if not row:
        return default
    try:
        return json.loads(row["sval"])
    except Exception:
        return row["sval"]


def set_kv(conn: sqlite3.Connection, key: str, val):
    sval = val if isinstance(val, str) else json.dumps(val, ensure_ascii=False)
    conn.execute(
        "INSERT INTO kv_settings (skey, sval, updated_at) VALUES (?, ?, ?) ON CONFLICT(skey) DO UPDATE SET sval=excluded.sval, updated_at=excluded.updated_at",
        (key, sval, now_str()),
    )


def sync_ileva_real(conn: sqlite3.Connection, user_name: str, date_from: str, date_to: str, apply_to_indicators: bool = True) -> dict:
    ts = now_str()

    # 1. Regionais
    st_r, d_r = ileva_request("/lead/regionais")
    if st_r != 200:
        raise RuntimeError(f"Falha ao consultar /lead/regionais no Ileva (HTTP {st_r}): {d_r}")
    regionais = d_r.get("regionais") or []
    for r in regionais:
        cod = int(r.get("cod") or r.get("id") or 0)
        nome = str(r.get("nome") or r.get("regional") or "").strip()
        if cod and nome:
            conn.execute(
                "INSERT INTO ileva_regions (cod, nome, status, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(cod) DO UPDATE SET nome=excluded.nome, status=excluded.status, updated_at=excluded.updated_at",
                (cod, nome, str(r.get("status") or "ATIVO"), ts),
            )

    def fetch_total(ep: str) -> int:
        st, d = ileva_request(ep)
        if st == 200 and isinstance(d, dict):
            return int(d.get("total_encontrados") or d.get("total") or 0)
        return 0

    equipes_total = fetch_total("/equipe/listar?inicio_paginacao=0&quantidade_por_pagina=1")
    consultores_total = fetch_total("/consultor/listar?inicio_paginacao=0&quantidade_por_pagina=1")
    associados_total = fetch_total("/associado/listar?inicio_paginacao=0&quantidade_por_pagina=1")
    veiculos_total = fetch_total("/veiculo/listar?inicio_paginacao=0&quantidade_por_pagina=1")
    eventos_total = fetch_total("/evento/listar?inicio_paginacao=0&quantidade_por_pagina=1")

    # Leads do período selecionado por classificação
    pendentes = fetch_total(f"/lead/listar?inicio_paginacao=0&quantidade_por_pagina=1&classificacao=pendente&dt_criacao_de={date_from}&dt_criacao_ate={date_to}")
    ativados = fetch_total(f"/lead/listar?inicio_paginacao=0&quantidade_por_pagina=1&classificacao=ativada&dt_criacao_de={date_from}&dt_criacao_ate={date_to}")
    arquivados = fetch_total(f"/lead/listar?inicio_paginacao=0&quantidade_por_pagina=1&classificacao=arquivada&dt_criacao_de={date_from}&dt_criacao_ate={date_to}")
    leads_periodo = pendentes + ativados + arquivados

    pct_arquivados = round((arquivados / leads_periodo) * 100, 2) if leads_periodo > 0 else 0.0
    taxa_conversao = round((ativados / leads_periodo) * 100, 2) if leads_periodo > 0 else 0.0

    summary = {
        "syncedAt": ts,
        "period": {"from": date_from, "to": date_to},
        "regionais": len(regionais),
        "equipes": equipes_total,
        "consultores": consultores_total,
        "associados": associados_total,
        "veiculos": veiculos_total,
        "eventos": eventos_total,
        "leadsPeriodoTotal": leads_periodo,
        "leadsPendentes": pendentes,
        "leadsAtivados": ativados,
        "leadsArquivados": arquivados,
        "pctArquivados": pct_arquivados,
        "taxaConversao": taxa_conversao,
    }
    set_kv(conn, "ileva_real_summary", summary)

    # Atualiza indicador real de Cadastro: Percentual de leads arquivados (opcional)
    updated_indicators = []
    if apply_to_indicators and leads_periodo > 0:
        ind_row = conn.execute(
            "SELECT id, name FROM indicators WHERE department = 'Cadastro' AND LOWER(name) LIKE '%arquivado%' LIMIT 1"
        ).fetchone()
        if ind_row:
            ref_dt = datetime.strptime(date_to, "%Y-%m-%d")
            conn.execute(
                "UPDATE indicators SET actual = ?, origin = 'ileva_api', updated_at = ? WHERE id = ?",
                (pct_arquivados, ts, ind_row["id"]),
            )
            conn.execute(
                """INSERT INTO indicator_history (indicator_id, year, month, value, updated_by, updated_at)
                   VALUES (?, ?, ?, ?, 'API Ileva SGA', ?)
                   ON CONFLICT(indicator_id, year, month) DO UPDATE SET value=excluded.value, updated_by=excluded.updated_by, updated_at=excluded.updated_at""",
                (ind_row["id"], ref_dt.year, ref_dt.month - 1, pct_arquivados, ts),
            )
            updated_indicators.append({"name": ind_row["name"], "value": pct_arquivados})

    log_audit(
        conn,
        user_name,
        "SYNC_ILEVA",
        "API Ileva SGA",
        f"Período {date_from}..{date_to} · {leads_periodo} leads ({ativados} ativ., {arquivados} arq.), {eventos_total} eventos, {len(regionais)} regionais",
    )
    return {"summary": summary, "updatedIndicators": updated_indicators}


def build_ileva_mock(conn: sqlite3.Connection) -> dict:
    last_mock_row = conn.execute("SELECT sval FROM kv_settings WHERE skey = 'last_mock_sync'").fetchone()
    last_mock = last_mock_row["sval"] if last_mock_row else now_str()
    ticket_count = conn.execute("SELECT COUNT(*) FROM service_pulse_tickets").fetchone()[0]

    has_ileva_creds = bool(env_val("ILEVA_APP_KEY") and env_val("ILEVA_USERNAME") and env_val("ILEVA_PASSWORD"))
    ileva_summary = get_kv(conn, "ileva_real_summary", None)
    regions_rows = conn.execute("SELECT cod, nome, status FROM ileva_regions ORDER BY nome ASC").fetchall()
    regions = [{"cod": r["cod"], "nome": r["nome"], "status": r["status"]} for r in regions_rows]

    ileva_live = has_ileva_creds and isinstance(ileva_summary, dict)
    if ileva_live:
        ileva_resources = [
            {"name": "Regionais", "endpoint": "GET /lead/regionais", "status": "Conectado (Real)", "records": ileva_summary.get("regionais", len(regions))},
            {"name": "Leads (Período)", "endpoint": "GET /lead/listar", "status": "Conectado (Real)", "records": ileva_summary.get("leadsPeriodoTotal", 0)},
            {"name": "Equipes", "endpoint": "GET /equipe/listar", "status": "Conectado (Real)", "records": ileva_summary.get("equipes", 0)},
            {"name": "Consultores", "endpoint": "GET /consultor/listar", "status": "Conectado (Real)", "records": ileva_summary.get("consultores", 0)},
            {"name": "Eventos / Sinistros", "endpoint": "GET /evento/listar", "status": "Conectado (Real)", "records": ileva_summary.get("eventos", 0)},
            {"name": "Associados", "endpoint": "GET /associado/listar", "status": "Conectado (Real)", "records": ileva_summary.get("associados", 0)},
            {"name": "Veículos", "endpoint": "GET /veiculo/listar", "status": "Conectado (Real)", "records": ileva_summary.get("veiculos", 0)},
        ]
    else:
        ileva_resources = [
            {"name": "Regionais", "endpoint": "GET /lead/regionais", "status": "Pronto p/ sincronizar" if has_ileva_creds else "Simulado", "records": len(regions)},
            {"name": "Leads", "endpoint": "GET /lead/listar", "status": "Pronto p/ sincronizar" if has_ileva_creds else "Simulado", "records": 0},
            {"name": "Equipes e Consultores", "endpoint": "GET /consultor/listar", "status": "Pronto p/ sincronizar" if has_ileva_creds else "Simulado", "records": 0},
            {"name": "Eventos / Sinistros", "endpoint": "GET /evento/listar", "status": "Pronto p/ sincronizar" if has_ileva_creds else "Simulado", "records": 0},
        ]

    return {
        "mode": "hybrid" if has_ileva_creds else "mock",
        "lastSync": ileva_summary.get("syncedAt") if ileva_live else last_mock,
        "ileva": {
            "status": "connected" if ileva_live else ("configured" if has_ileva_creds else "mock_active"),
            "username": env_val("ILEVA_USERNAME", ""),
            "baseUrl": env_val("ILEVA_BASE_URL", "https://api.ileva.com.br"),
            "lastSync": ileva_summary.get("syncedAt") if ileva_live else None,
            "summary": ileva_summary if ileva_live else None,
            "regions": regions,
            "resources": ileva_resources,
        },
        "ezchat": {
            "status": "mock_active",
            "baseUrl": "https://api.ezchatbot.ai/partners/v1 (Simulado Localmente)",
            "ticketsSynced": ticket_count,
        },
    }


def build_bootstrap(conn: sqlite3.Connection, user: dict) -> dict:
    depts_rows = conn.execute("SELECT * FROM departments ORDER BY is_default DESC, id ASC").fetchall()
    departments = [
        {
            "id": r["id"],
            "name": r["name"],
            "isDefault": bool(r["is_default"]),
            "hasStages": bool(r["has_stages"]),
            "stages": json.loads(r["stages_json"] or "[]"),
        }
        for r in depts_rows
    ]

    ind_rows = conn.execute("SELECT * FROM indicators ORDER BY id ASC").fetchall()
    hist_rows = conn.execute("SELECT * FROM indicator_history ORDER BY year ASC, month ASC").fetchall()
    plan_rows = conn.execute("SELECT * FROM action_plans ORDER BY id DESC").fetchall()

    hist_map: dict[int, dict[str, list]] = {}
    for h in hist_rows:
        iid = h["indicator_id"]
        yr = str(h["year"])
        hist_map.setdefault(iid, {}).setdefault(yr, [None] * 12)[h["month"]] = h["value"]

    plans_map: dict[int, list] = {}
    for p in plan_rows:
        plans_map.setdefault(p["indicator_id"], []).append(
            {
                "id": p["id"],
                "indicatorId": p["indicator_id"],
                "title": p["title"],
                "description": p["description"],
                "owner": p["owner"],
                "dueDate": p["due_date"],
                "status": p["status"],
                "evidence": p["evidence"],
                "createdBy": p["created_by"],
                "updatedAt": p["updated_at"],
            }
        )

    indicators = []
    for r in ind_rows:
        iid = r["id"]
        h_by_year = hist_map.get(iid, {})
        indicators.append(
            {
                "id": iid,
                "department": r["department"],
                "stage": r["stage"],
                "name": r["name"],
                "unit": r["unit"],
                "target": r["target"],
                "targetLabel": r["target_label"] or "",
                "direction": r["direction"],
                "description": r["description"] or "",
                "actual": r["actual_text"] if r["direction"] == "qualitative" else r["actual"],
                "origin": r["origin"] or "padrao",
                "historyByYear": h_by_year,
                "actionPlans": plans_map.get(iid, []),
                "updatedAt": r["updated_at"],
            }
        )

    oficina_row = conn.execute("SELECT * FROM oficina_aging WHERE id = 1").fetchone()
    oficina_aging = (
        {
            "total": oficina_row["total"],
            "upTo30": oficina_row["up_to_30"],
            "from30To40": oficina_row["from_30_to_40"],
            "over40": oficina_row["over_40"],
            "notes": oficina_row["notes"] or "",
            "updatedAt": oficina_row["updated_at"],
        }
        if oficina_row
        else {"total": 42, "upTo30": 18, "from30To40": 15, "over40": 9, "notes": ""}
    )

    docs = [
        {
            "id": r["id"],
            "department": r["department"],
            "title": r["title"],
            "description": r["description"],
            "version": r["version"],
            "url": r["url"],
            "date": r["date"],
            "createdBy": r["created_by"],
        }
        for r in conn.execute("SELECT * FROM operational_docs ORDER BY id DESC").fetchall()
    ]

    lessons = [
        {
            "id": r["id"],
            "department": r["department"],
            "type": r["type"],
            "title": r["title"],
            "description": r["description"],
            "url": r["url"],
            "createdBy": r["created_by"],
        }
        for r in conn.execute("SELECT * FROM academy_lessons ORDER BY id ASC").fetchall()
    ]

    adjustments = [
        {
            "id": r["id"],
            "name": r["name"],
            "value": r["value"],
            "department": r["department"],
            "reason": r["reason"],
            "createdBy": r["created_by"],
            "updatedAt": r["updated_at"],
        }
        for r in conn.execute("SELECT * FROM manual_adjustments ORDER BY id DESC").fetchall()
    ]

    audits = [
        {
            "id": r["id"],
            "userName": r["user_name"],
            "action": r["action"],
            "entity": r["entity"],
            "details": r["details"],
            "createdAt": r["created_at"],
        }
        for r in conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40").fetchall()
    ]

    users_list = []
    if "Equipe" in user.get("permissions", []) or user.get("role") == "Diretoria":
        users_list = [serialize_user(r) for r in conn.execute("SELECT * FROM users ORDER BY id ASC").fetchall()]

    return {
        "ok": True,
        "mode": "mock",
        "user": user,
        "departments": departments,
        "indicators": indicators,
        "oficinaAging": oficina_aging,
        "operationalDocs": docs,
        "academyLessons": lessons,
        "manualAdjustments": adjustments,
        "integrations": build_ileva_mock(conn),
        "auditLogs": audits,
        "users": users_list,
    }


def query_service_pulse(conn: sqlite3.Connection, params: dict) -> dict:
    clauses = ["1=1"]
    args = []

    start = params.get("start", "")
    end = params.get("end", "")
    if start:
        clauses.append("ticket_date >= ?")
        args.append(start)
    if end:
        clauses.append("ticket_date <= ?")
        args.append(end)

    for param_key, col in [
        ("team", "team"),
        ("agent", "agent"),
        ("queue", "queue"),
        ("status", "status"),
        ("channel", "channel"),
        ("rating", "rating"),
        ("subject", "subject"),
        ("segment", "segment"),
    ]:
        val = params.get(param_key, "")
        if val and val not in ("Todos", "Todas"):
            clauses.append(f"{col} = ?")
            args.append(val)

    where_sql = " AND ".join(clauses)
    rows = conn.execute(f"SELECT * FROM service_pulse_tickets WHERE {where_sql} ORDER BY ticket_date ASC", args).fetchall()

    total = len(rows)
    avg_duration = round(sum(r["duration_sec"] for r in rows) / total) if total else 0
    avg_first_resp = round(sum(r["first_response_sec"] for r in rows) / total) if total else 0
    sat_vals = [r["satisfaction_score"] for r in rows if r["satisfaction_score"] is not None]
    csat = round(sum(sat_vals) / len(sat_vals), 1) if sat_vals else 0.0
    fcr_rate = round((sum(r["fcr"] for r in rows) / total) * 100, 1) if total else 0.0
    abandoned_count = sum(1 for r in rows if r["status"] == "Abandonado")
    abandon_rate = round((abandoned_count / total) * 100, 1) if total else 0.0

    # Daily volume series
    by_day: dict[str, dict] = {}
    for r in rows:
        d = r["ticket_date"]
        entry = by_day.setdefault(d, {"date": d, "label": f"{d[8:10]}/{d[5:7]}", "received": 0, "completed": 0})
        entry["received"] += 1
        if r["status"] == "Concluído":
            entry["completed"] += 1

    # Status distribution
    status_counts = {"Concluído": 0, "Em andamento": 0, "Pendente": 0, "Abandonado": 0}
    team_counts: dict[str, int] = {}
    channel_counts: dict[str, int] = {}
    for r in rows:
        status_counts[r["status"]] = status_counts.get(r["status"], 0) + 1
        team_counts[r["team"]] = team_counts.get(r["team"], 0) + 1
        channel_counts[r["channel"]] = channel_counts.get(r["channel"], 0) + 1

    status_dist = [
        {"name": k, "count": v, "pct": round((v / total) * 100, 1) if total else 0.0}
        for k, v in status_counts.items()
    ]
    by_team = sorted(
        [{"name": k, "count": v} for k, v in team_counts.items()],
        key=lambda x: x["count"],
        reverse=True,
    )
    by_channel = sorted(
        [{"name": k, "count": v, "pct": round((v / total) * 100, 1) if total else 0.0} for k, v in channel_counts.items()],
        key=lambda x: x["count"],
        reverse=True,
    )

    # Distinct filter options from full table
    def distinct(col: str):
        return [r[0] for r in conn.execute(f"SELECT DISTINCT {col} FROM service_pulse_tickets ORDER BY {col} ASC").fetchall()]

    return {
        "ok": True,
        "mode": "mock",
        "kpis": {
            "total": total,
            "avgDurationSec": avg_duration,
            "avgFirstResponseSec": avg_first_resp,
            "csat": csat,
            "fcrRate": fcr_rate,
            "abandonRate": abandon_rate,
        },
        "dailyVolume": list(by_day.values()),
        "statusDistribution": status_dist,
        "byTeam": by_team,
        "byChannel": by_channel,
        "options": {
            "teams": distinct("team"),
            "agents": distinct("agent"),
            "queues": distinct("queue"),
            "statuses": distinct("status"),
            "channels": distinct("channel"),
            "ratings": distinct("rating"),
            "subjects": distinct("subject"),
            "segments": distinct("segment"),
        },
    }


def query_ranking_individual(conn: sqlite3.Connection, params: dict) -> dict:
    clauses = ["1=1"]
    args = []
    dept = params.get("department", "Todos")
    start = params.get("start", "")
    end = params.get("end", "")

    if dept and dept != "Todos":
        clauses.append("team = ?")
        args.append(dept)
    if start:
        clauses.append("ticket_date >= ?")
        args.append(start)
    if end:
        clauses.append("ticket_date <= ?")
        args.append(end)

    rows = conn.execute(
        f"SELECT * FROM service_pulse_tickets WHERE {' AND '.join(clauses)}",
        args,
    ).fetchall()

    grouped: dict[str, dict] = {}
    for r in rows:
        key = f"{r['agent']}|{r['team']}"
        g = grouped.setdefault(
            key,
            {
                "name": r["agent"],
                "department": r["team"],
                "records": 0,
                "queueSum": 0,
                "talkSum": 0,
                "surveys": 0,
                "satVals": [],
                "lastDate": "",
            },
        )
        g["records"] += 1
        g["queueSum"] += r["queue_wait_sec"]
        g["talkSum"] += r["duration_sec"]
        g["surveys"] += r["survey_answered"]
        if r["satisfaction_score"] is not None:
            g["satVals"].append(r["satisfaction_score"])
        if r["ticket_date"] > g["lastDate"]:
            g["lastDate"] = r["ticket_date"]

    people = []
    for g in grouped.values():
        people.append(
            {
                "name": g["name"],
                "department": g["department"],
                "records": g["records"],
                "date": g["lastDate"],
                "queue": round(g["queueSum"] / g["records"], 1) if g["records"] else None,
                "surveys": g["surveys"],
                "satisfaction": round(sum(g["satVals"]) / len(g["satVals"]), 1) if g["satVals"] else None,
                "talk": round(g["talkSum"] / g["records"], 1) if g["records"] else None,
            }
        )

    def rank_by(key: str, reverse: bool):
        valid = [p for p in people if p[key] is not None]
        return sorted(valid, key=lambda x: x[key], reverse=reverse)

    return {
        "ok": True,
        "mode": "mock",
        "peopleCount": len(people),
        "recordsCount": len(rows),
        "rankings": {
            "queue": rank_by("queue", reverse=False),
            "surveys": rank_by("surveys", reverse=True),
            "satisfaction": rank_by("satisfaction", reverse=True),
            "talk": rank_by("talk", reverse=False),
        },
    }


class NovaResultsHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        sys.stdout.write(f"[{datetime.now().strftime('%H:%M:%S')}] {format % args}\n")

    def send_json(self, payload: dict, status: int = 200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Auth-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Auth-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()

    def read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8", errors="replace")
        try:
            return json.loads(raw)
        except Exception:
            return {}

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path.endswith("/api.php") or parsed.path == "/api.php":
            self.handle_api("GET", parsed)
            return
        self.serve_static(parsed.path)

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path.endswith("/api.php") or parsed.path == "/api.php":
            self.handle_api("POST", parsed)
            return
        self.send_json({"ok": False, "error": "Rota não encontrada"}, 404)

    def serve_static(self, req_path: str):
        if not os.path.isdir(DIST_DIR):
            self.send_json({"ok": True, "service": "NOVA RESULTS Local Mock API", "hint": "Use o Vite dev server em http://127.0.0.1:5174"}, 200)
            return
        rel = req_path.lstrip("/") or "index.html"
        file_path = os.path.join(DIST_DIR, rel)
        if not os.path.isfile(file_path):
            file_path = os.path.join(DIST_DIR, "index.html")
        ext = os.path.splitext(file_path)[1].lower()
        mime = {
            ".html": "text/html; charset=utf-8",
            ".js": "application/javascript; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".png": "image/png",
            ".jpg": "image/jpeg",
            ".svg": "image/svg+xml",
            ".json": "application/json",
        }.get(ext, "application/octet-stream")
        with open(file_path, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def handle_api(self, method: str, parsed):
        qs = {k: v[0] for k, v in parse_qs(parsed.query).items()}
        body = self.read_json_body() if method == "POST" else {}
        action = qs.get("action") or body.get("action") or "status"

        conn = get_db()
        try:
            if action == "status":
                self.send_json(
                    {
                        "ok": True,
                        "mode": "mock",
                        "serverTime": now_str(),
                        "integrations": build_ileva_mock(conn),
                    }
                )
                return

            if action == "login":
                username = str(body.get("username") or "").strip()
                password = str(body.get("password") or "")
                row = conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
                if not row or row["password_hash"] != hash_password(password):
                    self.send_json({"ok": False, "error": "Usuário ou senha inválidos."}, 401)
                    return
                if not row["active"]:
                    self.send_json({"ok": False, "error": "Acesso inativado. Procure a administração."}, 403)
                    return
                token = secrets.token_hex(24)
                ts = now_str()
                exp = (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d %H:%M:%S")
                conn.execute("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)", (token, row["id"], ts, exp))
                log_audit(conn, row["name"], "LOGIN", "Sessão", f"Login local realizado ({username})")
                conn.commit()
                self.send_json({"ok": True, "token": token, "user": serialize_user(row)})
                return

            if action == "logout":
                token = self.headers.get("X-Auth-Token") or ""
                if token:
                    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                    conn.commit()
                self.send_json({"ok": True})
                return

            user = get_auth_user(conn, self.headers)
            if not user:
                self.send_json({"ok": False, "error": "Sessão expirada ou não autenticada."}, 401)
                return

            if action == "me":
                self.send_json({"ok": True, "user": user})
                return

            if action == "bootstrap":
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "service_pulse":
                self.send_json(query_service_pulse(conn, qs))
                return

            if action == "ranking_individual":
                self.send_json(query_ranking_individual(conn, qs))
                return

            if action == "save_indicator_result":
                ind_id = int(body.get("indicatorId") or 0)
                direction = str(body.get("direction") or "higher")
                target = body.get("target")
                actual = body.get("actual")
                year = int(body.get("year") or 2026)
                month = int(body.get("month") if body.get("month") is not None else 11)

                row = conn.execute("SELECT * FROM indicators WHERE id = ?", (ind_id,)).fetchone()
                if not row:
                    self.send_json({"ok": False, "error": "Indicador não encontrado."}, 404)
                    return

                ts = now_str()
                if direction == "qualitative":
                    conn.execute(
                        "UPDATE indicators SET actual_text = ?, direction = ?, updated_at = ? WHERE id = ?",
                        (str(actual or ""), direction, ts, ind_id),
                    )
                else:
                    num_actual = float(actual)
                    num_target = float(target) if target not in (None, "") else row["target"]
                    conn.execute(
                        "UPDATE indicators SET actual = ?, target = ?, direction = ?, updated_at = ? WHERE id = ?",
                        (num_actual, num_target, direction, ts, ind_id),
                    )
                    conn.execute(
                        """INSERT INTO indicator_history (indicator_id, year, month, value, updated_by, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?)
                           ON CONFLICT(indicator_id, year, month) DO UPDATE SET value=excluded.value, updated_by=excluded.updated_by, updated_at=excluded.updated_at""",
                        (ind_id, year, month, num_actual, user["name"], ts),
                    )
                log_audit(conn, user["name"], "UPDATE_RESULT", row["name"], f"Valor={actual}, Ref={month+1:02d}/{year}")
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "add_department":
                name = str(body.get("name") or "").strip()
                if not name:
                    self.send_json({"ok": False, "error": "Informe o nome do departamento."}, 400)
                    return
                exists = conn.execute("SELECT id FROM departments WHERE LOWER(name) = LOWER(?)", (name,)).fetchone()
                if exists:
                    self.send_json({"ok": False, "error": "Este departamento já existe."}, 409)
                    return
                conn.execute(
                    "INSERT INTO departments (name, is_default, has_stages, stages_json, created_at) VALUES (?, 0, 0, '[]', ?)",
                    (name, now_str()),
                )
                # Grant creator access automatically
                u_row = conn.execute("SELECT permissions_json FROM users WHERE id = ?", (user["id"],)).fetchone()
                perms = json.loads(u_row["permissions_json"] or "[]")
                perm_key = f"Departamento:{name}"
                if perm_key not in perms:
                    perms.append(perm_key)
                    conn.execute("UPDATE users SET permissions_json = ? WHERE id = ?", (json.dumps(perms, ensure_ascii=False), user["id"]))
                    user["permissions"] = perms
                log_audit(conn, user["name"], "CREATE_DEPT", name, "Departamento personalizado criado")
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "add_indicator":
                dept_or_stage = str(body.get("department") or "").strip()
                name = str(body.get("name") or "").strip()
                unit = str(body.get("unit") or "%").strip()
                direction = str(body.get("direction") or "higher").strip()
                target = body.get("target")
                target_label = str(body.get("targetLabel") or "").strip()
                description = str(body.get("description") or "").strip()

                if not name or not dept_or_stage:
                    self.send_json({"ok": False, "error": "Preencha departamento e nome do indicador."}, 400)
                    return

                dept = "Sinistro" if dept_or_stage in SIN_STAGES else dept_or_stage
                stage = dept_or_stage if dept_or_stage in SIN_STAGES else None
                num_target = float(target) if (direction != "qualitative" and target not in (None, "")) else None

                conn.execute(
                    """INSERT INTO indicators (department, stage, name, unit, target, target_label, direction, description, origin, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'cadastro', ?)""",
                    (dept, stage, name, unit, num_target, target_label, direction, description, now_str()),
                )
                log_audit(conn, user["name"], "CREATE_INDICATOR", name, f"{dept}{(' / ' + stage) if stage else ''}")
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "save_action_plan":
                plan_id = body.get("id")
                ind_id = int(body.get("indicatorId") or 0)
                title = str(body.get("title") or "").strip()
                description = str(body.get("description") or "").strip()
                owner = str(body.get("owner") or "Liderança do departamento").strip()
                due_date = str(body.get("dueDate") or "").strip()
                status = str(body.get("status") or "Em andamento").strip()
                evidence = str(body.get("evidence") or "").strip()

                if not ind_id or not title:
                    self.send_json({"ok": False, "error": "Informe o indicador e o título do plano de ação."}, 400)
                    return

                ts = now_str()
                if plan_id:
                    conn.execute(
                        """UPDATE action_plans SET title=?, description=?, owner=?, due_date=?, status=?, evidence=?, updated_at=? WHERE id=?""",
                        (title, description, owner, due_date, status, evidence, ts, int(plan_id)),
                    )
                else:
                    conn.execute(
                        """INSERT INTO action_plans (indicator_id, title, description, owner, due_date, status, evidence, created_by, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (ind_id, title, description, owner, due_date, status, evidence, user["name"], ts),
                    )
                log_audit(conn, user["name"], "SAVE_ACTION_PLAN", title, f"Status={status}")
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "delete_action_plan":
                plan_id = int(body.get("id") or 0)
                conn.execute("DELETE FROM action_plans WHERE id = ?", (plan_id,))
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "save_oficina_aging":
                up30 = int(body.get("upTo30") or 0)
                mid = int(body.get("from30To40") or 0)
                over = int(body.get("over40") or 0)
                total = up30 + mid + over
                notes = str(body.get("notes") or "")
                conn.execute(
                    "UPDATE oficina_aging SET total=?, up_to_30=?, from_30_to_40=?, over_40=?, notes=?, updated_at=? WHERE id=1",
                    (total, up30, mid, over, notes, now_str()),
                )
                log_audit(conn, user["name"], "UPDATE_OFICINA", "Etapa em Oficina", f"Total={total} (>40d={over})")
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "save_user":
                uid = body.get("id")
                name = str(body.get("name") or "").strip()
                username = str(body.get("username") or "").strip()
                password = str(body.get("password") or "")
                role = str(body.get("role") or "Colaborador").strip()
                department = str(body.get("department") or "Todos").strip()
                permissions = body.get("permissions") or []
                photo = str(body.get("photo") or "")
                active = 1 if body.get("active", True) else 0

                if not name or not username:
                    self.send_json({"ok": False, "error": "Informe nome e login do usuário."}, 400)
                    return

                ts = now_str()
                if uid:
                    if password:
                        conn.execute(
                            """UPDATE users SET name=?, username=?, password_hash=?, role=?, department=?, permissions_json=?, active=?, photo=?, updated_at=? WHERE id=?""",
                            (name, username, hash_password(password), role, department, json.dumps(permissions, ensure_ascii=False), active, photo, ts, int(uid)),
                        )
                    else:
                        conn.execute(
                            """UPDATE users SET name=?, username=?, role=?, department=?, permissions_json=?, active=?, photo=?, updated_at=? WHERE id=?""",
                            (name, username, role, department, json.dumps(permissions, ensure_ascii=False), active, photo, ts, int(uid)),
                        )
                    log_audit(conn, user["name"], "UPDATE_USER", username, f"Perfil={role}, Ativo={bool(active)}")
                else:
                    if not password:
                        self.send_json({"ok": False, "error": "Informe uma senha inicial para o novo usuário."}, 400)
                        return
                    conn.execute(
                        """INSERT INTO users (name, username, password_hash, role, department, permissions_json, active, photo, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (name, username, hash_password(password), role, department, json.dumps(permissions, ensure_ascii=False), active, photo, ts, ts),
                    )
                    log_audit(conn, user["name"], "CREATE_USER", username, f"Perfil={role}")
                conn.commit()
                # Refresh current user if self-edited
                refreshed = get_auth_user(conn, self.headers) or user
                self.send_json(build_bootstrap(conn, refreshed))
                return

            if action == "toggle_user_active":
                uid = int(body.get("id") or 0)
                row = conn.execute("SELECT id, username, active FROM users WHERE id = ?", (uid,)).fetchone()
                if not row:
                    self.send_json({"ok": False, "error": "Usuário não encontrado."}, 404)
                    return
                next_active = 0 if row["active"] else 1
                conn.execute("UPDATE users SET active = ?, updated_at = ? WHERE id = ?", (next_active, now_str(), uid))
                if next_active == 0:
                    conn.execute("DELETE FROM sessions WHERE user_id = ?", (uid,))
                log_audit(conn, user["name"], "TOGGLE_USER", row["username"], f"Ativo={bool(next_active)}")
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "add_doc":
                dept = str(body.get("department") or "Cadastro").strip()
                title = str(body.get("title") or "").strip()
                if not title:
                    self.send_json({"ok": False, "error": "Informe o título do documento."}, 400)
                    return
                conn.execute(
                    """INSERT INTO operational_docs (department, title, description, version, url, date, created_by)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (
                        dept,
                        title,
                        str(body.get("description") or "").strip(),
                        str(body.get("version") or "1.0").strip(),
                        str(body.get("url") or "").strip(),
                        datetime.now().strftime("%d/%m/%Y"),
                        user["name"],
                    ),
                )
                log_audit(conn, user["name"], "CREATE_DOC", title, f"Depto={dept}")
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "delete_doc":
                did = int(body.get("id") or 0)
                conn.execute("DELETE FROM operational_docs WHERE id = ?", (did,))
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "add_lesson":
                title = str(body.get("title") or "").strip()
                if not title:
                    self.send_json({"ok": False, "error": "Informe o título da aula."}, 400)
                    return
                conn.execute(
                    """INSERT INTO academy_lessons (department, type, title, description, url, created_by)
                       VALUES (?, ?, ?, ?, ?, ?)""",
                    (
                        str(body.get("department") or "Geral").strip(),
                        str(body.get("type") or "Videoaula").strip(),
                        title,
                        str(body.get("description") or "").strip(),
                        str(body.get("url") or "").strip(),
                        user["name"],
                    ),
                )
                log_audit(conn, user["name"], "CREATE_LESSON", title, "Nova Academia")
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "delete_lesson":
                lid = int(body.get("id") or 0)
                conn.execute("DELETE FROM academy_lessons WHERE id = ?", (lid,))
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "save_manual_adjustment":
                name = str(body.get("name") or "").strip()
                value = str(body.get("value") or "").strip()
                if not name or not value:
                    self.send_json({"ok": False, "error": "Informe o indicador e o valor manual."}, 400)
                    return
                conn.execute(
                    """INSERT INTO manual_adjustments (name, value, department, reason, created_by, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?)""",
                    (
                        name,
                        value,
                        str(body.get("department") or "Geral").strip(),
                        str(body.get("reason") or "").strip(),
                        user["name"],
                        now_str(),
                    ),
                )
                log_audit(conn, user["name"], "MANUAL_ADJUSTMENT", name, f"Valor={value}")
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "delete_manual_adjustment":
                aid = int(body.get("id") or 0)
                conn.execute("DELETE FROM manual_adjustments WHERE id = ?", (aid,))
                conn.commit()
                self.send_json(build_bootstrap(conn, user))
                return

            if action == "sync_ileva":
                default_from = (datetime.now() - timedelta(days=30)).strftime("%Y-%m-%d")
                default_to = datetime.now().strftime("%Y-%m-%d")
                date_from = str(body.get("dateFrom") or qs.get("date_from") or default_from)
                date_to = str(body.get("dateTo") or qs.get("date_to") or default_to)
                apply_ind = bool(body.get("applyToIndicators", True))
                res = sync_ileva_real(conn, user["name"], date_from, date_to, apply_ind)
                conn.commit()
                payload = build_bootstrap(conn, user)
                payload["ilevaSyncResult"] = res
                self.send_json(payload)
                return

            if action == "sync_mock":
                # Simula chegada de novos atendimentos da API EZ Chat + atualização Ileva
                seed_service_pulse_tickets(conn.cursor(), count=15, start_offset_days=3)
                ts = now_str()
                conn.execute(
                    "INSERT INTO kv_settings (skey, sval, updated_at) VALUES ('last_mock_sync', ?, ?) ON CONFLICT(skey) DO UPDATE SET sval=excluded.sval, updated_at=excluded.updated_at",
                    (ts, ts),
                )
                log_audit(conn, user["name"], "SYNC_MOCK", "EZ Chat & Ileva (Mock)", "+15 atendimentos simulados sincronizados")
                conn.commit()
                payload = build_bootstrap(conn, user)
                payload["syncSummary"] = {"addedTickets": 15, "syncedAt": ts}
                self.send_json(payload)
                return

            self.send_json({"ok": False, "error": f"Ação desconhecida: {action}"}, 404)
        except Exception as e:
            self.send_json({"ok": False, "error": str(e)}, 500)
        finally:
            conn.close()


if __name__ == "__main__":
    init_db()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), NovaResultsHandler)
    print(f"NOVA RESULTS Local Mock API rodando em http://127.0.0.1:{PORT}/api.php?action=status")
    print(f"SQLite local: {DB_PATH}")
    print("Logins de teste: admin/nova123 (Diretoria), cadastro/nova123 (Gerente), sinistro/nova123 (Supervisor)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor encerrado.")
