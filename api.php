<?php
/**
 * ============================================================================
 * NOVA RESULTS · Nova Proteção — Backend Produção (HostGator cPanel + SQLite)
 * ============================================================================
 * Compatível com PHP 8.x no cPanel (HostGator) usando SQLite (WAL) ou MySQL.
 * Protege credenciais em config/.env e gerencia cache 24h do token Ileva SGA.
 */

declare(strict_types=1);
error_reporting(E_ALL & ~E_NOTICE & ~E_DEPRECATED);
ini_set('display_errors', '0');

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

define('BASE_DIR', __DIR__);
define('STORAGE_DIR', BASE_DIR . DIRECTORY_SEPARATOR . 'storage');
if (!is_dir(STORAGE_DIR)) {
    @mkdir(STORAGE_DIR, 0750, true);
}

/* ==========================================================================
 * 1. CARREGADOR SEGURO DE .ENV
 * ========================================================================== */
function loadEnvConfig(): array {
    $candidates = [
        dirname(BASE_DIR, 2) . DIRECTORY_SEPARATOR . '.env_novaresults',
        dirname(BASE_DIR, 1) . DIRECTORY_SEPARATOR . '.env_novaresults',
        BASE_DIR . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . '.env',
        BASE_DIR . DIRECTORY_SEPARATOR . '.env',
    ];
    $env = [];
    foreach ($candidates as $file) {
        if (is_readable($file)) {
            $lines = file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            if ($lines !== false) {
                foreach ($lines as $line) {
                    $line = trim($line);
                    if ($line === '' || $line[0] === '#') continue;
                    $pos = strpos($line, '=');
                    if ($pos === false) continue;
                    $k = trim(substr($line, 0, $pos));
                    $v = trim(substr($line, $pos + 1));
                    if ((str_starts_with($v, '"') && str_ends_with($v, '"')) || (str_starts_with($v, "'") && str_ends_with($v, "'"))) {
                        $v = substr($v, 1, -1);
                    }
                    $env[$k] = $v;
                }
            }
            break;
        }
    }
    return $env;
}

$ENV = loadEnvConfig();
date_default_timezone_set($ENV['APP_TIMEZONE'] ?? 'America/Sao_Paulo');

function envVal(string $key, string $default = ''): string {
    global $ENV;
    return isset($ENV[$key]) && $ENV[$key] !== '' ? (string)$ENV[$key] : $default;
}

function nowStr(): string {
    return date('Y-m-d H:i:s');
}

function jsonOut(array $payload, int $code = 200): never {
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function readJsonBody(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function getHeaderVal(string $name): string {
    $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    if (!empty($_SERVER[$key])) return (string)$_SERVER[$key];
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strtolower($k) === strtolower($name)) return (string)$v;
        }
    }
    return '';
}

/* ==========================================================================
 * 2. CONSTANTES DE DOMÍNIO & SEED INICIAL
 * ========================================================================== */
const INITIAL_DEPTS = ['Recebíveis', 'Cadastro', 'Retenção', 'Marketing', 'Sinistro', 'Qualidade', 'Ouvidoria'];
const SIN_STAGES = ['Comunicado', 'Regulagem', 'Sindicância', 'Compras', 'Etapa em Oficina'];

function allPermissions(): array {
    $p = ['Dashboard', 'Indicadores', 'ServicePulse', 'Relatorios', 'Ranking'];
    foreach (INITIAL_DEPTS as $d) $p[] = 'Departamento:' . $d;
    return array_merge($p, ['Documentos', 'Academia', 'Equipe', 'Configuracoes', 'Integracoes']);
}

function sourceIndicatorsSeed(): array {
    return [
        'Ouvidoria' => [
            ['name' => 'Tempo médio de atendimento de ouvidoria', 'unit' => 'horas', 'target' => 24, 'direction' => 'lower', 'targetLabel' => '24 horas', 'actual' => 18.6],
            ['name' => 'Satisfação do associado', 'unit' => '%', 'target' => 85, 'direction' => 'higher', 'targetLabel' => '85%', 'actual' => 91.2],
            ['name' => 'Tempo médio de experiência do associado', 'unit' => 'horas', 'target' => 48, 'direction' => 'lower', 'targetLabel' => '48 horas', 'actual' => 31.5],
            ['name' => 'Tempo médio em fila', 'unit' => 'minutos', 'target' => 3, 'direction' => 'lower', 'targetLabel' => '3 minutos', 'actual' => 2.4],
            ['name' => 'Reputação Reclame AQUI', 'unit' => 'qualitativo', 'target' => null, 'direction' => 'qualitative', 'targetLabel' => 'Ótimo', 'actualText' => 'Ótimo'],
        ],
        'Compras' => [
            ['name' => 'Tempo médio de etapa', 'unit' => 'horas', 'target' => 48, 'direction' => 'lower', 'targetLabel' => '48 horas', 'actual' => 42],
            ['name' => 'Custo médio envolvido', 'unit' => 'R$', 'target' => 5200, 'direction' => 'lower', 'targetLabel' => 'R$ 5.200', 'actual' => 4870],
            ['name' => 'Custo médio de vidros e periféricos', 'unit' => 'R$', 'target' => 510, 'direction' => 'lower', 'targetLabel' => 'R$ 510', 'actual' => 468],
            ['name' => 'Índice de economia', 'unit' => '%', 'target' => 20, 'direction' => 'higher', 'targetLabel' => '20%', 'actual' => 23.6],
        ],
        'Cadastro' => [
            ['name' => 'Tempo médio de cadastro', 'unit' => 'horas', 'target' => 24, 'direction' => 'lower', 'targetLabel' => '24 horas', 'actual' => 21.6],
            ['name' => 'Tempo médio em fila', 'unit' => 'minutos', 'target' => 3, 'direction' => 'lower', 'targetLabel' => '3 minutos', 'actual' => 2.7],
            ['name' => 'Percentual de leads arquivados', 'unit' => '%', 'target' => 1.5, 'direction' => 'lower', 'targetLabel' => '1,50%', 'actual' => 1.18],
        ],
        'Recebíveis' => [
            ['name' => 'Fideliza+', 'unit' => '%', 'target' => 3, 'direction' => 'higher', 'targetLabel' => '3%', 'actual' => 2.64],
            ['name' => '1ª fase de cobrança', 'unit' => '%', 'target' => 3.5, 'direction' => 'higher', 'targetLabel' => '3,5%', 'actual' => 3.4],
            ['name' => 'Campanha de negociação', 'unit' => '%', 'target' => 7, 'direction' => 'higher', 'targetLabel' => '7%', 'actual' => 6.72],
        ],
        'Regulagem' => [
            ['name' => 'Conformidade de danos', 'unit' => '%', 'target' => 95, 'direction' => 'higher', 'targetLabel' => '95%', 'actual' => 97.2],
            ['name' => 'Tempo médio', 'unit' => 'dias', 'target' => 2, 'direction' => 'lower', 'targetLabel' => '2 dias', 'actual' => 1.7],
            ['name' => 'Taxa de complemento', 'unit' => '%', 'target' => 5, 'direction' => 'lower', 'targetLabel' => '5%', 'actual' => 3.8],
        ],
        'Sindicância' => [
            ['name' => 'Taxa de indeferimento', 'unit' => '%', 'target' => 16, 'direction' => 'lower', 'targetLabel' => '16%', 'actual' => 14.8],
            ['name' => 'Tempo de análise de processo', 'unit' => 'dias', 'target' => 2, 'direction' => 'lower', 'targetLabel' => '2 dias', 'actual' => 1.6],
            ['name' => 'Economia', 'unit' => 'R$', 'target' => 950000, 'direction' => 'higher', 'targetLabel' => 'R$ 950 mil', 'actual' => 1025000],
            ['name' => 'Taxa de erro', 'unit' => '%', 'target' => 2, 'direction' => 'lower', 'targetLabel' => '2%', 'actual' => 1.4],
        ],
        'Comunicado' => [
            ['name' => 'Tempo de etapa comunicado', 'unit' => 'horas', 'target' => 40, 'direction' => 'lower', 'targetLabel' => '40 horas', 'actual' => 36.5],
            ['name' => 'CSAT', 'unit' => '%', 'target' => 85, 'direction' => 'higher', 'targetLabel' => '85%', 'actual' => 89.4],
            ['name' => 'Tempo de espera', 'unit' => 'horas', 'target' => 3, 'direction' => 'lower', 'targetLabel' => '3 horas', 'actual' => 2.6],
        ],
        'Retenção' => [
            ['name' => 'Tempo médio em fila', 'unit' => 'minutos', 'target' => 3, 'direction' => 'lower', 'targetLabel' => 'Até 3 minutos', 'actual' => 2.4],
            ['name' => 'Churn', 'unit' => '%', 'target' => 1.5, 'direction' => 'lower', 'targetLabel' => '1,50%', 'actual' => 1.62],
            ['name' => 'Retenção', 'unit' => '%', 'target' => 85, 'direction' => 'higher', 'targetLabel' => '85%', 'actual' => 87.0],
            ['name' => 'Satisfação', 'unit' => '%', 'target' => 90, 'direction' => 'higher', 'targetLabel' => '90%', 'actual' => 92.0],
        ],
        'Marketing' => [
            ['name' => 'Crescimento das redes sociais', 'unit' => '%', 'target' => 2, 'direction' => 'higher', 'targetLabel' => '2% mensal', 'actual' => 2.8],
            ['name' => 'Engajamento', 'unit' => '%', 'target' => 60, 'direction' => 'higher', 'targetLabel' => '> 60%', 'actual' => 63.5],
            ['name' => 'Retorno obtido com campanhas de anúncios (ROAS)', 'unit' => '%', 'target' => 65, 'direction' => 'higher', 'targetLabel' => '65%', 'actual' => 68.4],
            ['name' => 'Planejamento executado', 'unit' => '%', 'target' => 10, 'direction' => 'higher', 'targetLabel' => '10%', 'actual' => 9.2],
        ],
        'Qualidade' => [
            ['name' => 'Satisfação via chat', 'unit' => '%', 'target' => 95, 'direction' => 'higher', 'targetLabel' => '> 95%', 'description' => 'Satisfação dos atendimentos.', 'actual' => 96.4],
            ['name' => 'Satisfação via WeHelp', 'unit' => '%', 'target' => 95, 'direction' => 'higher', 'targetLabel' => '> 95%', 'description' => 'Com adesão mínima de 40% às pesquisas enviadas.', 'actual' => 94.2],
            ['name' => 'Tempo em fila', 'unit' => 'minutos', 'target' => 3, 'direction' => 'lower', 'targetLabel' => '< 3 min', 'description' => 'Tempo médio geral de espera.', 'actual' => 2.6],
            ['name' => 'Reclame Aqui', 'unit' => 'nota', 'target' => 9.5, 'direction' => 'higher', 'targetLabel' => '> 9,5', 'description' => 'Status ÓTIMO.', 'actual' => 9.7],
            ['name' => 'Blitz da Qualidade', 'unit' => 'nota', 'target' => 9.5, 'direction' => 'higher', 'targetLabel' => '> 9,5', 'description' => 'Nota das avaliações de qualidade.', 'actual' => 9.4],
            ['name' => 'Ligações perdidas', 'unit' => '%', 'target' => 0, 'direction' => 'lower', 'targetLabel' => '0%', 'description' => 'Nenhuma ligação recebida perdida.', 'actual' => 0.0],
            ['name' => 'Treinamentos', 'unit' => 'unidades/mês', 'target' => 3, 'direction' => 'higher', 'targetLabel' => '≥ 3/mês', 'description' => 'Treinamentos mensais com departamentos.', 'actual' => 4.0],
            ['name' => 'Efetividade das NCs', 'unit' => '%', 'target' => 95, 'direction' => 'higher', 'targetLabel' => '≥ 95%', 'description' => 'Não conformidades corrigidas e validadas no prazo.', 'actual' => 93.0],
            ['name' => 'TMA Reclame Aqui', 'unit' => 'horas', 'target' => 48, 'direction' => 'lower', 'targetLabel' => '< 48 horas', 'description' => 'Tempo médio de atendimento deve ser inferior a 48 horas.', 'actual' => 36.0],
            ['name' => 'Reincidência de não conformidades', 'unit' => '%', 'target' => 5, 'direction' => 'lower', 'targetLabel' => '≤ 5%', 'description' => 'Indicador complementar para verificar se as falhas corrigidas voltam a ocorrer.', 'actual' => 3.8],
        ],
    ];
}

/* ==========================================================================
 * 3. CONEXÃO PDO (SQLITE WAL) & MIGRAÇÃO + SEED
 * ========================================================================== */
function getDb(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;

    $relPath = envVal('DB_SQLITE_PATH', 'storage/novaresults.sqlite');
    $dbFile = (str_starts_with($relPath, '/') || preg_match('/^[A-Za-z]:/', $relPath))
        ? $relPath
        : BASE_DIR . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $relPath);

    $pdo = new PDO('sqlite:' . $dbFile, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA busy_timeout = 5000;');
    initSchema($pdo);
    return $pdo;
}

function initSchema(PDO $pdo): void {
    $pdo->exec("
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
    ");

    $ts = nowStr();

    if ((int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn() === 0) {
        $insU = $pdo->prepare('INSERT INTO users (name, username, password_hash, role, department, permissions_json, active, photo, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, "", ?, ?)');
        $insU->execute(['Administrador', 'admin', password_hash('nova123', PASSWORD_DEFAULT), 'Diretoria', 'Todos', json_encode(allPermissions(), JSON_UNESCAPED_UNICODE), $ts, $ts]);
        $insU->execute(['Mariana Silva', 'cadastro', password_hash('nova123', PASSWORD_DEFAULT), 'Gerente', 'Cadastro', json_encode(['Dashboard', 'Indicadores', 'ServicePulse', 'Relatorios', 'Ranking', 'Departamento:Cadastro', 'Documentos', 'Academia'], JSON_UNESCAPED_UNICODE), $ts, $ts]);
        $insU->execute(['Carlos Eduardo', 'sinistro', password_hash('nova123', PASSWORD_DEFAULT), 'Supervisor', 'Sinistro', json_encode(['Dashboard', 'Indicadores', 'Relatorios', 'Ranking', 'Departamento:Sinistro', 'Documentos'], JSON_UNESCAPED_UNICODE), $ts, $ts]);
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM departments')->fetchColumn() === 0) {
        $insD = $pdo->prepare('INSERT INTO departments (name, is_default, has_stages, stages_json, created_at) VALUES (?, 1, ?, ?, ?)');
        foreach (INITIAL_DEPTS as $d) {
            $isSin = $d === 'Sinistro' ? 1 : 0;
            $insD->execute([$d, $isSin, json_encode($isSin ? SIN_STAGES : [], JSON_UNESCAPED_UNICODE), $ts]);
        }
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM indicators')->fetchColumn() === 0) {
        $wave = [-0.085, -0.052, -0.031, 0.012, 0.038, -0.018, 0.026, 0.061, -0.044, 0.019, 0.047];
        $insI = $pdo->prepare('INSERT INTO indicators (department, stage, name, unit, target, target_label, direction, description, actual, actual_text, origin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "padrao", ?)');
        $insH = $pdo->prepare('INSERT INTO indicator_history (indicator_id, year, month, value, updated_by, updated_at) VALUES (?, 2026, ?, ?, "Seed", ?)');
        foreach (sourceIndicatorsSeed() as $key => $items) {
            $dept = in_array($key, SIN_STAGES, true) ? 'Sinistro' : $key;
            $stage = in_array($key, SIN_STAGES, true) ? $key : null;
            foreach ($items as $idx => $item) {
                $actual = $item['actual'] ?? null;
                $actualText = $item['actualText'] ?? null;
                $insI->execute([
                    $dept,
                    $stage,
                    $item['name'],
                    $item['unit'],
                    $item['target'] ?? null,
                    $item['targetLabel'] ?? '',
                    $item['direction'],
                    $item['description'] ?? '',
                    $actual,
                    $actualText,
                    $ts,
                ]);
                $indId = (int)$pdo->lastInsertId();
                if ($actual !== null && $item['direction'] !== 'qualitative') {
                    $scale = max(abs((float)$actual), 1.0);
                    for ($m = 0; $m < 12; $m++) {
                        $val = $m === 11 ? (float)$actual : round(max(0.0, (float)$actual + $scale * $wave[$m] + (($idx % 3) - 1) * $scale * 0.008), 2);
                        $insH->execute([$indId, $m, $val, $ts]);
                    }
                }
            }
        }
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM oficina_aging')->fetchColumn() === 0) {
        $pdo->prepare('INSERT INTO oficina_aging (id, total, up_to_30, from_30_to_40, over_40, notes, updated_at) VALUES (1, 42, 18, 15, 9, ?, ?)')
            ->execute(['Priorizar os 9 veículos acima de 40 dias com alinhamento semanal junto às oficinas credenciadas.', $ts]);
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM operational_docs')->fetchColumn() === 0) {
        $insDoc = $pdo->prepare('INSERT INTO operational_docs (department, title, description, version, url, date, created_by) VALUES (?, ?, ?, ?, ?, ?, "Administrador")');
        $insDoc->execute(['Cadastro', 'Procedimento de conferência cadastral e vistorias', 'Fluxo padrão de conferência documental, validação de placa e aceite de termo no Ileva.', '2.1', 'https://drive.google.com/', date('d/m/Y')]);
        $insDoc->execute(['Qualidade', 'Manual da Blitz da Qualidade e Tratativa de NCs', 'Critérios de avaliação de atendimentos, registro de não conformidades e validação de eficácia.', '1.4', 'https://drive.google.com/', date('d/m/Y')]);
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM academy_lessons')->fetchColumn() === 0) {
        $insL = $pdo->prepare('INSERT INTO academy_lessons (department, type, title, description, url, created_by) VALUES (?, "Videoaula", ?, ?, ?, "Administrador")');
        $insL->execute(['Cadastro', 'Como acessar a intranet e manuseá-la', 'Apresentação orientativa para localizar a intranet da Nova Proteção e utilizar seus recursos.', 'https://drive.google.com/file/d/1K4kbqHA_Wv6xwcKnysoLD2XtzvzubFxy/preview']);
        $insL->execute(['Cadastro', 'Como manusear a ferramenta Ileva — Gestão do associado, veículo e atendimento', 'Orientação sobre a navegação no Ileva e gestão dos cadastros de associados e veículos.', 'https://drive.google.com/file/d/1zET8rYnoglddrHOeL40yAmlSwRdGolBg/preview']);
        $insL->execute(['Recebíveis', 'Como realizar o processo de desfiliação no sistema Ileva', 'Orientação prática para localizar o cadastro no Ileva e conduzir o fluxo de desfiliação.', 'https://drive.google.com/file/d/1iA_s-aN_TDjuFd3gaeTQnYdhUQ4aXvya/preview']);
        $insL->execute(['Sinistro', 'Como realizar a leitura de um evento/sinistro dentro do sistema Ileva', 'Apresentação de como consultar e interpretar as informações de um evento/sinistro no Ileva.', 'https://drive.google.com/file/d/1WNbZWio8L8MsQ94hEbmxHeCguhWSyXmE/preview']);
    }

    if ((int)$pdo->query('SELECT COUNT(*) FROM service_pulse_tickets')->fetchColumn() === 0) {
        seedServicePulseTickets($pdo, 720, 55);
    }

    if ((int)$pdo->query("SELECT COUNT(*) FROM kv_settings WHERE skey = 'last_mock_sync'")->fetchColumn() === 0) {
        setKv($pdo, 'last_mock_sync', $ts);
    }
}

function seedServicePulseTickets(PDO $pdo, int $count = 720, int $maxDaysAgo = 55): void {
    $teamsAgents = [
        'Cadastro' => ['Ana Clara Souza', 'Lucas Ferreira', 'Beatriz Lima'],
        'Recebíveis' => ['Rafael Mendes', 'Juliana Costa', 'Pedro Henrique'],
        'Retenção' => ['Camila Rocha', 'Thiago Alves', 'Larissa Martins'],
        'Sinistro' => ['Bruno Oliveira', 'Fernanda Dias', 'Gustavo Ramos'],
        'Ouvidoria' => ['Patrícia Gomes', 'Marcos Paulo'],
        'Qualidade' => ['Aline Barbosa', 'Diego Santos'],
    ];
    $teams = array_keys($teamsAgents);
    $queues = ['Geral', 'Associados', 'Financeiro', 'Sinistro', 'Comercial'];
    $statuses = ['Concluído', 'Concluído', 'Concluído', 'Concluído', 'Concluído', 'Concluído', 'Concluído', 'Em andamento', 'Pendente', 'Abandonado'];
    $channels = ['WhatsApp', 'WhatsApp', 'WhatsApp', 'WhatsApp', 'WhatsApp', 'WhatsApp', 'WhatsApp', 'Chat', 'Chat', 'Telefone', 'E-mail'];
    $ratings = ['Positiva', 'Positiva', 'Positiva', 'Positiva', 'Positiva', 'Positiva', 'Neutra', 'Negativa', 'Sem avaliação', 'Sem avaliação'];
    $subjects = ['Dúvidas', 'Cadastro', 'Boleto', 'Evento / Sinistro', 'Cancelamento', 'Assistência 24h'];
    $segments = ['Associado', 'Terceiro', 'Consultor', 'Interessado'];

    $pdo->beginTransaction();
    $stmt = $pdo->prepare('INSERT INTO service_pulse_tickets (ticket_date, team, agent, queue, status, channel, rating, subject, segment, duration_sec, first_response_sec, queue_wait_sec, survey_answered, satisfaction_score, fcr) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for ($i = 0; $i < $count; $i++) {
        $d = date('Y-m-d', strtotime('-' . random_int(0, $maxDaysAgo) . ' days'));
        $team = $teams[array_rand($teams)];
        $agents = $teamsAgents[$team];
        $agent = $agents[array_rand($agents)];
        $status = $statuses[array_rand($statuses)];
        $rating = $ratings[array_rand($ratings)];
        $seed = crc32($agent) % 10;
        $dur = max(120, 390 - $seed * 10 + random_int(-80, 90));
        $first = max(12, 48 - $seed * 2 + random_int(-15, 20));
        $wait = max(15, 125 - $seed * 5 + random_int(-35, 45));
        $survey = $rating !== 'Sem avaliação' ? 1 : 0;
        $sat = $rating === 'Positiva' ? (96.0 - ($seed % 4) * 1.4) : ($rating === 'Neutra' ? 72.0 : ($rating === 'Negativa' ? 35.0 : null));
        $fcr = ($status === 'Concluído' && random_int(1, 100) <= 85) ? 1 : 0;
        $stmt->execute([$d, $team, $agent, $queues[array_rand($queues)], $status, $channels[array_rand($channels)], $rating, $subjects[array_rand($subjects)], $segments[array_rand($segments)], $dur, $first, $wait, $survey, $sat, $fcr]);
    }
    $pdo->commit();
}

function getKv(PDO $pdo, string $key, mixed $default = null): mixed {
    $stmt = $pdo->prepare('SELECT sval FROM kv_settings WHERE skey = ?');
    $stmt->execute([$key]);
    $row = $stmt->fetch();
    if (!$row) return $default;
    $dec = json_decode((string)$row['sval'], true);
    return json_last_error() === JSON_ERROR_NONE ? $dec : $row['sval'];
}

function setKv(PDO $pdo, string $key, mixed $val): void {
    $sval = is_string($val) ? $val : json_encode($val, JSON_UNESCAPED_UNICODE);
    $pdo->prepare('INSERT INTO kv_settings (skey, sval, updated_at) VALUES (?, ?, ?) ON CONFLICT(skey) DO UPDATE SET sval=excluded.sval, updated_at=excluded.updated_at')
        ->execute([$key, $sval, nowStr()]);
}

function logAudit(PDO $pdo, string $userName, string $action, string $entity, string $details = ''): void {
    $pdo->prepare('INSERT INTO audit_logs (user_name, action, entity, details, created_at) VALUES (?, ?, ?, ?, ?)')
        ->execute([$userName, $action, $entity, $details, nowStr()]);
}

/* ==========================================================================
 * 4. CLIENTE HTTP + TOKEN CACHE 24H DA API ILEVA SGA
 * ========================================================================== */
function httpRequest(string $url, string $method = 'GET', array $headers = [], ?array $body = null, int $timeout = 25): array {
    $ch = curl_init($url);
    $fmtHeaders = ['User-Agent: NovaResults-PHP/1.0', 'Accept: application/json'];
    foreach ($headers as $k => $v) $fmtHeaders[] = "{$k}: {$v}";
    if ($body !== null) {
        $fmtHeaders[] = 'Content-Type: application/json';
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE));
    }
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_HTTPHEADER => $fmtHeaders,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $raw = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    if ($raw === false) return ['status' => 0, 'data' => ['error' => $err ?: 'Falha cURL']];
    $dec = json_decode((string)$raw, true);
    return ['status' => $status, 'data' => is_array($dec) ? $dec : ['raw' => $raw]];
}

function getIlevaToken(bool $forceRefresh = false): ?string {
    $cacheFile = STORAGE_DIR . DIRECTORY_SEPARATOR . 'ileva_token_cache.json';
    if (!$forceRefresh && is_readable($cacheFile)) {
        $cached = json_decode((string)file_get_contents($cacheFile), true);
        if (is_array($cached) && !empty($cached['access_token'])) {
            $cachedAt = (int)($cached['cached_at'] ?? 0);
            $expiresIn = (int)($cached['expires_in'] ?? 86400);
            if ($cachedAt === 0 || (time() - $cachedAt) < ($expiresIn - 900)) {
                return (string)$cached['access_token'];
            }
        }
    }

    $baseUrl = rtrim(envVal('ILEVA_BASE_URL', 'https://api.ileva.com.br'), '/');
    $appKey = envVal('ILEVA_APP_KEY');
    $username = envVal('ILEVA_USERNAME');
    $password = envVal('ILEVA_PASSWORD');
    if ($appKey === '' || $username === '' || $password === '') return null;

    $resp = httpRequest("{$baseUrl}/oauth/token", 'POST', ['app_key' => $appKey], [
        'username' => $username,
        'password' => $password,
    ]);
    if ($resp['status'] === 200 && !empty($resp['data']['access_token'])) {
        $tok = $resp['data'];
        $tok['cached_at'] = time();
        file_put_contents($cacheFile, json_encode($tok, JSON_UNESCAPED_UNICODE), LOCK_EX);
        return (string)$tok['access_token'];
    }
    return null;
}

function ilevaRequest(string $endpoint, string $method = 'GET', ?array $body = null): array {
    $token = getIlevaToken(false);
    if (!$token) return ['status' => 401, 'data' => ['error' => 'Não foi possível autenticar na API do Ileva. Verifique config/.env.']];
    $baseUrl = rtrim(envVal('ILEVA_BASE_URL', 'https://api.ileva.com.br'), '/');
    $url = $baseUrl . '/' . ltrim($endpoint, '/');
    $hdr = ['Authorization' => "Bearer {$token}", 'access_token' => $token];
    $resp = httpRequest($url, $method, $hdr, $body);
    if ($resp['status'] === 401) {
        $newTok = getIlevaToken(true);
        if ($newTok) {
            $hdr = ['Authorization' => "Bearer {$newTok}", 'access_token' => $newTok];
            $resp = httpRequest($url, $method, $hdr, $body);
        }
    }
    return $resp;
}

function syncIlevaReal(PDO $pdo, string $userName, string $dateFrom, string $dateTo, bool $applyToIndicators = true): array {
    @set_time_limit(120);
    $ts = nowStr();

    $rResp = ilevaRequest('/lead/regionais');
    if ($rResp['status'] !== 200) {
        throw new RuntimeException("Falha ao consultar /lead/regionais (HTTP {$rResp['status']})");
    }
    $regionais = $rResp['data']['regionais'] ?? [];
    $upReg = $pdo->prepare('INSERT INTO ileva_regions (cod, nome, status, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(cod) DO UPDATE SET nome=excluded.nome, status=excluded.status, updated_at=excluded.updated_at');
    foreach ($regionais as $r) {
        $cod = (int)($r['cod'] ?? $r['id'] ?? 0);
        $nome = trim((string)($r['nome'] ?? $r['regional'] ?? ''));
        if ($cod > 0 && $nome !== '') $upReg->execute([$cod, $nome, (string)($r['status'] ?? 'ATIVO'), $ts]);
    }

    $fetchTotal = function (string $ep): int {
        $res = ilevaRequest($ep);
        if ($res['status'] === 200 && is_array($res['data'])) {
            return (int)($res['data']['total_encontrados'] ?? $res['data']['total'] ?? 0);
        }
        return 0;
    };

    $equipes = $fetchTotal('/equipe/listar?inicio_paginacao=0&quantidade_por_pagina=1');
    $consultores = $fetchTotal('/consultor/listar?inicio_paginacao=0&quantidade_por_pagina=1');
    $associados = $fetchTotal('/associado/listar?inicio_paginacao=0&quantidade_por_pagina=1');
    $veiculos = $fetchTotal('/veiculo/listar?inicio_paginacao=0&quantidade_por_pagina=1');
    $eventos = $fetchTotal('/evento/listar?inicio_paginacao=0&quantidade_por_pagina=1');

    $pendentes = $fetchTotal("/lead/listar?inicio_paginacao=0&quantidade_por_pagina=1&classificacao=pendente&dt_criacao_de={$dateFrom}&dt_criacao_ate={$dateTo}");
    $ativados = $fetchTotal("/lead/listar?inicio_paginacao=0&quantidade_por_pagina=1&classificacao=ativada&dt_criacao_de={$dateFrom}&dt_criacao_ate={$dateTo}");
    $arquivados = $fetchTotal("/lead/listar?inicio_paginacao=0&quantidade_por_pagina=1&classificacao=arquivada&dt_criacao_de={$dateFrom}&dt_criacao_ate={$dateTo}");
    $leadsTotal = $pendentes + $ativados + $arquivados;

    $pctArq = $leadsTotal > 0 ? round(($arquivados / $leadsTotal) * 100, 2) : 0.0;
    $taxaConv = $leadsTotal > 0 ? round(($ativados / $leadsTotal) * 100, 2) : 0.0;

    $summary = [
        'syncedAt' => $ts,
        'period' => ['from' => $dateFrom, 'to' => $dateTo],
        'regionais' => count($regionais),
        'equipes' => $equipes,
        'consultores' => $consultores,
        'associados' => $associados,
        'veiculos' => $veiculos,
        'eventos' => $eventos,
        'leadsPeriodoTotal' => $leadsTotal,
        'leadsPendentes' => $pendentes,
        'leadsAtivados' => $ativados,
        'leadsArquivados' => $arquivados,
        'pctArquivados' => $pctArq,
        'taxaConversao' => $taxaConv,
    ];
    setKv($pdo, 'ileva_real_summary', $summary);

    $updatedInd = [];
    if ($applyToIndicators && $leadsTotal > 0) {
        $ind = $pdo->query("SELECT id, name FROM indicators WHERE department = 'Cadastro' AND LOWER(name) LIKE '%arquivado%' LIMIT 1")->fetch();
        if ($ind) {
            $dt = strtotime($dateTo) ?: time();
            $pdo->prepare('UPDATE indicators SET actual = ?, origin = "ileva_api", updated_at = ? WHERE id = ?')->execute([$pctArq, $ts, $ind['id']]);
            $pdo->prepare('INSERT INTO indicator_history (indicator_id, year, month, value, updated_by, updated_at) VALUES (?, ?, ?, ?, "API Ileva SGA", ?) ON CONFLICT(indicator_id, year, month) DO UPDATE SET value=excluded.value, updated_by=excluded.updated_by, updated_at=excluded.updated_at')
                ->execute([$ind['id'], (int)date('Y', $dt), (int)date('n', $dt) - 1, $pctArq, $ts]);
            $updatedInd[] = ['name' => $ind['name'], 'value' => $pctArq];
        }
    }

    logAudit($pdo, $userName, 'SYNC_ILEVA', 'API Ileva SGA', "Período {$dateFrom}..{$dateTo} · {$leadsTotal} leads, {$eventos} eventos, " . count($regionais) . " regionais");
    return ['summary' => $summary, 'updatedIndicators' => $updatedInd];
}

/* ==========================================================================
 * 5. SERIALIZAÇÃO, AUTENTICAÇÃO E CONSULTAS
 * ========================================================================== */
function serializeUser(array $r): array {
    return [
        'id' => (int)$r['id'],
        'name' => $r['name'],
        'username' => $r['username'],
        'role' => $r['role'],
        'department' => $r['department'],
        'permissions' => json_decode((string)($r['permissions_json'] ?: '[]'), true) ?: [],
        'active' => (bool)$r['active'],
        'photo' => (string)($r['photo'] ?? ''),
        'createdAt' => $r['created_at'],
    ];
}

function getAuthUser(PDO $pdo): ?array {
    $token = trim(getHeaderVal('X-Auth-Token'));
    if ($token === '') {
        $auth = trim(getHeaderVal('Authorization'));
        if (stripos($auth, 'Bearer ') === 0) $token = trim(substr($auth, 7));
    }
    if ($token === '') return null;
    $stmt = $pdo->prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND u.active = 1');
    $stmt->execute([$token]);
    $row = $stmt->fetch();
    return $row ? serializeUser($row) : null;
}

function buildIntegrations(PDO $pdo): array {
    $lastMock = (string)(getKv($pdo, 'last_mock_sync', nowStr()));
    $tickets = (int)$pdo->query('SELECT COUNT(*) FROM service_pulse_tickets')->fetchColumn();
    $hasCreds = envVal('ILEVA_APP_KEY') !== '' && envVal('ILEVA_USERNAME') !== '' && envVal('ILEVA_PASSWORD') !== '';
    $summary = getKv($pdo, 'ileva_real_summary', null);
    $regions = $pdo->query('SELECT cod, nome, status FROM ileva_regions ORDER BY nome ASC')->fetchAll();
    $live = $hasCreds && is_array($summary);

    $resources = $live ? [
        ['name' => 'Regionais', 'endpoint' => 'GET /lead/regionais', 'status' => 'Conectado (Real)', 'records' => (int)($summary['regionais'] ?? count($regions))],
        ['name' => 'Leads (Período)', 'endpoint' => 'GET /lead/listar', 'status' => 'Conectado (Real)', 'records' => (int)($summary['leadsPeriodoTotal'] ?? 0)],
        ['name' => 'Equipes', 'endpoint' => 'GET /equipe/listar', 'status' => 'Conectado (Real)', 'records' => (int)($summary['equipes'] ?? 0)],
        ['name' => 'Consultores', 'endpoint' => 'GET /consultor/listar', 'status' => 'Conectado (Real)', 'records' => (int)($summary['consultores'] ?? 0)],
        ['name' => 'Eventos / Sinistros', 'endpoint' => 'GET /evento/listar', 'status' => 'Conectado (Real)', 'records' => (int)($summary['eventos'] ?? 0)],
        ['name' => 'Associados', 'endpoint' => 'GET /associado/listar', 'status' => 'Conectado (Real)', 'records' => (int)($summary['associados'] ?? 0)],
        ['name' => 'Veículos', 'endpoint' => 'GET /veiculo/listar', 'status' => 'Conectado (Real)', 'records' => (int)($summary['veiculos'] ?? 0)],
    ] : [
        ['name' => 'Regionais', 'endpoint' => 'GET /lead/regionais', 'status' => $hasCreds ? 'Pronto p/ sincronizar' : 'Aguardando .env', 'records' => count($regions)],
        ['name' => 'Leads', 'endpoint' => 'GET /lead/listar', 'status' => $hasCreds ? 'Pronto p/ sincronizar' : 'Aguardando .env', 'records' => 0],
        ['name' => 'Equipes e Consultores', 'endpoint' => 'GET /consultor/listar', 'status' => $hasCreds ? 'Pronto p/ sincronizar' : 'Aguardando .env', 'records' => 0],
        ['name' => 'Eventos / Sinistros', 'endpoint' => 'GET /evento/listar', 'status' => $hasCreds ? 'Pronto p/ sincronizar' : 'Aguardando .env', 'records' => 0],
    ];

    return [
        'mode' => $hasCreds ? 'hybrid' : 'mock',
        'lastSync' => $live ? (string)$summary['syncedAt'] : $lastMock,
        'ileva' => [
            'status' => $live ? 'connected' : ($hasCreds ? 'configured' : 'mock_active'),
            'username' => envVal('ILEVA_USERNAME', ''),
            'baseUrl' => envVal('ILEVA_BASE_URL', 'https://api.ileva.com.br'),
            'lastSync' => $live ? (string)$summary['syncedAt'] : null,
            'summary' => $live ? $summary : null,
            'regions' => $regions,
            'resources' => $resources,
        ],
        'ezchat' => [
            'status' => 'mock_active',
            'baseUrl' => 'https://api.ezchatbot.ai/partners/v1 (Mock)',
            'ticketsSynced' => $tickets,
        ],
    ];
}

function buildBootstrap(PDO $pdo, array $user): array {
    $departments = array_map(fn($r) => [
        'id' => (int)$r['id'],
        'name' => $r['name'],
        'isDefault' => (bool)$r['is_default'],
        'hasStages' => (bool)$r['has_stages'],
        'stages' => json_decode((string)($r['stages_json'] ?: '[]'), true) ?: [],
    ], $pdo->query('SELECT * FROM departments ORDER BY is_default DESC, id ASC')->fetchAll());

    $histMap = [];
    foreach ($pdo->query('SELECT * FROM indicator_history ORDER BY year ASC, month ASC')->fetchAll() as $h) {
        $iid = (int)$h['indicator_id'];
        $yr = (string)$h['year'];
        if (!isset($histMap[$iid][$yr])) $histMap[$iid][$yr] = array_fill(0, 12, null);
        $histMap[$iid][$yr][(int)$h['month']] = $h['value'] !== null ? (float)$h['value'] : null;
    }

    $plansMap = [];
    foreach ($pdo->query('SELECT * FROM action_plans ORDER BY id DESC')->fetchAll() as $p) {
        $plansMap[(int)$p['indicator_id']][] = [
            'id' => (int)$p['id'],
            'indicatorId' => (int)$p['indicator_id'],
            'title' => $p['title'],
            'description' => $p['description'],
            'owner' => $p['owner'],
            'dueDate' => $p['due_date'],
            'status' => $p['status'],
            'evidence' => $p['evidence'],
            'createdBy' => $p['created_by'],
            'updatedAt' => $p['updated_at'],
        ];
    }

    $indicators = array_map(function ($r) use ($histMap, $plansMap) {
        $iid = (int)$r['id'];
        return [
            'id' => $iid,
            'department' => $r['department'],
            'stage' => $r['stage'],
            'name' => $r['name'],
            'unit' => $r['unit'],
            'target' => $r['target'] !== null ? (float)$r['target'] : null,
            'targetLabel' => (string)($r['target_label'] ?? ''),
            'direction' => $r['direction'],
            'description' => (string)($r['description'] ?? ''),
            'actual' => $r['direction'] === 'qualitative' ? $r['actual_text'] : ($r['actual'] !== null ? (float)$r['actual'] : null),
            'origin' => (string)($r['origin'] ?? 'padrao'),
            'historyByYear' => $histMap[$iid] ?? new stdClass(),
            'actionPlans' => $plansMap[$iid] ?? [],
            'updatedAt' => $r['updated_at'],
        ];
    }, $pdo->query('SELECT * FROM indicators ORDER BY id ASC')->fetchAll());

    $of = $pdo->query('SELECT * FROM oficina_aging WHERE id = 1')->fetch();
    $oficina = $of ? [
        'total' => (int)$of['total'],
        'upTo30' => (int)$of['up_to_30'],
        'from30To40' => (int)$of['from_30_to_40'],
        'over40' => (int)$of['over_40'],
        'notes' => (string)$of['notes'],
        'updatedAt' => $of['updated_at'],
    ] : ['total' => 42, 'upTo30' => 18, 'from30To40' => 15, 'over40' => 9, 'notes' => ''];

    $docs = array_map(fn($r) => [
        'id' => (int)$r['id'], 'department' => $r['department'], 'title' => $r['title'],
        'description' => $r['description'], 'version' => $r['version'], 'url' => $r['url'],
        'date' => $r['date'], 'createdBy' => $r['created_by'],
    ], $pdo->query('SELECT * FROM operational_docs ORDER BY id DESC')->fetchAll());

    $lessons = array_map(fn($r) => [
        'id' => (int)$r['id'], 'department' => $r['department'], 'type' => $r['type'],
        'title' => $r['title'], 'description' => $r['description'], 'url' => $r['url'], 'createdBy' => $r['created_by'],
    ], $pdo->query('SELECT * FROM academy_lessons ORDER BY id ASC')->fetchAll());

    $adjustments = array_map(fn($r) => [
        'id' => (int)$r['id'], 'name' => $r['name'], 'value' => $r['value'],
        'department' => $r['department'], 'reason' => $r['reason'], 'createdBy' => $r['created_by'], 'updatedAt' => $r['updated_at'],
    ], $pdo->query('SELECT * FROM manual_adjustments ORDER BY id DESC')->fetchAll());

    $audits = array_map(fn($r) => [
        'id' => (int)$r['id'], 'userName' => $r['user_name'], 'action' => $r['action'],
        'entity' => $r['entity'], 'details' => $r['details'], 'createdAt' => $r['created_at'],
    ], $pdo->query('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40')->fetchAll());

    $usersList = [];
    if (in_array('Equipe', $user['permissions'] ?? [], true) || ($user['role'] ?? '') === 'Diretoria') {
        $usersList = array_map('serializeUser', $pdo->query('SELECT * FROM users ORDER BY id ASC')->fetchAll());
    }

    $integ = buildIntegrations($pdo);
    return [
        'ok' => true,
        'mode' => $integ['mode'],
        'user' => $user,
        'departments' => $departments,
        'indicators' => $indicators,
        'oficinaAging' => $oficina,
        'operationalDocs' => $docs,
        'academyLessons' => $lessons,
        'manualAdjustments' => $adjustments,
        'integrations' => $integ,
        'auditLogs' => $audits,
        'users' => $usersList,
    ];
}

function queryServicePulse(PDO $pdo, array $params): array {
    $clauses = ['1=1'];
    $args = [];
    if (!empty($params['start'])) { $clauses[] = 'ticket_date >= ?'; $args[] = $params['start']; }
    if (!empty($params['end'])) { $clauses[] = 'ticket_date <= ?'; $args[] = $params['end']; }
    foreach (['team', 'agent', 'queue', 'status', 'channel', 'rating', 'subject', 'segment'] as $col) {
        $v = $params[$col] ?? '';
        if ($v !== '' && $v !== 'Todos' && $v !== 'Todas') {
            $clauses[] = "{$col} = ?";
            $args[] = $v;
        }
    }
    $stmt = $pdo->prepare('SELECT * FROM service_pulse_tickets WHERE ' . implode(' AND ', $clauses) . ' ORDER BY ticket_date ASC');
    $stmt->execute($args);
    $rows = $stmt->fetchAll();

    $total = count($rows);
    $durSum = 0; $firstSum = 0; $fcrSum = 0; $aband = 0; $satVals = [];
    $byDay = []; $statusCounts = ['Concluído' => 0, 'Em andamento' => 0, 'Pendente' => 0, 'Abandonado' => 0];
    $teamCounts = []; $channelCounts = [];

    foreach ($rows as $r) {
        $durSum += (int)$r['duration_sec'];
        $firstSum += (int)$r['first_response_sec'];
        $fcrSum += (int)$r['fcr'];
        if ($r['status'] === 'Abandonado') $aband++;
        if ($r['satisfaction_score'] !== null) $satVals[] = (float)$r['satisfaction_score'];

        $d = (string)$r['ticket_date'];
        if (!isset($byDay[$d])) $byDay[$d] = ['date' => $d, 'label' => substr($d, 8, 2) . '/' . substr($d, 5, 2), 'received' => 0, 'completed' => 0];
        $byDay[$d]['received']++;
        if ($r['status'] === 'Concluído') $byDay[$d]['completed']++;

        $statusCounts[$r['status']] = ($statusCounts[$r['status']] ?? 0) + 1;
        $teamCounts[$r['team']] = ($teamCounts[$r['team']] ?? 0) + 1;
        $channelCounts[$r['channel']] = ($channelCounts[$r['channel']] ?? 0) + 1;
    }

    $statusDist = [];
    foreach ($statusCounts as $k => $v) $statusDist[] = ['name' => $k, 'count' => $v, 'pct' => $total ? round(($v / $total) * 100, 1) : 0.0];
    arsort($teamCounts);
    $byTeam = [];
    foreach ($teamCounts as $k => $v) $byTeam[] = ['name' => $k, 'count' => $v];
    arsort($channelCounts);
    $byChannel = [];
    foreach ($channelCounts as $k => $v) $byChannel[] = ['name' => $k, 'count' => $v, 'pct' => $total ? round(($v / $total) * 100, 1) : 0.0];

    $distinct = fn(string $c) => $pdo->query("SELECT DISTINCT {$c} FROM service_pulse_tickets ORDER BY {$c} ASC")->fetchAll(PDO::FETCH_COLUMN);

    return [
        'ok' => true,
        'mode' => 'mock',
        'kpis' => [
            'total' => $total,
            'avgDurationSec' => $total ? (int)round($durSum / $total) : 0,
            'avgFirstResponseSec' => $total ? (int)round($firstSum / $total) : 0,
            'csat' => count($satVals) ? round(array_sum($satVals) / count($satVals), 1) : 0.0,
            'fcrRate' => $total ? round(($fcrSum / $total) * 100, 1) : 0.0,
            'abandonRate' => $total ? round(($aband / $total) * 100, 1) : 0.0,
        ],
        'dailyVolume' => array_values($byDay),
        'statusDistribution' => $statusDist,
        'byTeam' => $byTeam,
        'byChannel' => $byChannel,
        'options' => [
            'teams' => $distinct('team'),
            'agents' => $distinct('agent'),
            'queues' => $distinct('queue'),
            'statuses' => $distinct('status'),
            'channels' => $distinct('channel'),
            'ratings' => $distinct('rating'),
            'subjects' => $distinct('subject'),
            'segments' => $distinct('segment'),
        ],
    ];
}

function queryRankingIndividual(PDO $pdo, array $params): array {
    $clauses = ['1=1']; $args = [];
    if (!empty($params['department']) && $params['department'] !== 'Todos') { $clauses[] = 'team = ?'; $args[] = $params['department']; }
    if (!empty($params['start'])) { $clauses[] = 'ticket_date >= ?'; $args[] = $params['start']; }
    if (!empty($params['end'])) { $clauses[] = 'ticket_date <= ?'; $args[] = $params['end']; }
    $stmt = $pdo->prepare('SELECT * FROM service_pulse_tickets WHERE ' . implode(' AND ', $clauses));
    $stmt->execute($args);
    $rows = $stmt->fetchAll();

    $grouped = [];
    foreach ($rows as $r) {
        $key = $r['agent'] . '|' . $r['team'];
        if (!isset($grouped[$key])) {
            $grouped[$key] = ['name' => $r['agent'], 'department' => $r['team'], 'records' => 0, 'queueSum' => 0, 'talkSum' => 0, 'surveys' => 0, 'satVals' => [], 'lastDate' => ''];
        }
        $g = &$grouped[$key];
        $g['records']++;
        $g['queueSum'] += (int)$r['queue_wait_sec'];
        $g['talkSum'] += (int)$r['duration_sec'];
        $g['surveys'] += (int)$r['survey_answered'];
        if ($r['satisfaction_score'] !== null) $g['satVals'][] = (float)$r['satisfaction_score'];
        if ($r['ticket_date'] > $g['lastDate']) $g['lastDate'] = $r['ticket_date'];
    }
    unset($g);

    $people = [];
    foreach ($grouped as $g) {
        $people[] = [
            'name' => $g['name'],
            'department' => $g['department'],
            'records' => $g['records'],
            'date' => $g['lastDate'],
            'queue' => $g['records'] ? round($g['queueSum'] / $g['records'], 1) : null,
            'surveys' => $g['surveys'],
            'satisfaction' => count($g['satVals']) ? round(array_sum($g['satVals']) / count($g['satVals']), 1) : null,
            'talk' => $g['records'] ? round($g['talkSum'] / $g['records'], 1) : null,
        ];
    }

    $rankBy = function (string $key, bool $desc) use ($people): array {
        $valid = array_values(array_filter($people, fn($p) => $p[$key] !== null));
        usort($valid, fn($a, $b) => $desc ? ($b[$key] <=> $a[$key]) : ($a[$key] <=> $b[$key]));
        return $valid;
    };

    return [
        'ok' => true,
        'mode' => 'mock',
        'peopleCount' => count($people),
        'recordsCount' => count($rows),
        'rankings' => [
            'queue' => $rankBy('queue', false),
            'surveys' => $rankBy('surveys', true),
            'satisfaction' => $rankBy('satisfaction', true),
            'talk' => $rankBy('talk', false),
        ],
    ];
}

/* ==========================================================================
 * 6. ROTEADOR DE AÇÕES
 * ========================================================================== */
try {
    $pdo = getDb();
    $body = $_SERVER['REQUEST_METHOD'] === 'POST' ? readJsonBody() : [];
    $action = (string)($_GET['action'] ?? $body['action'] ?? 'status');

    if ($action === 'status') {
        jsonOut(['ok' => true, 'serverTime' => nowStr(), 'integrations' => buildIntegrations($pdo)]);
    }

    if ($action === 'login') {
        $username = trim((string)($body['username'] ?? ''));
        $password = (string)($body['password'] ?? '');
        $stmt = $pdo->prepare('SELECT * FROM users WHERE username = ?');
        $stmt->execute([$username]);
        $row = $stmt->fetch();
        if (!$row || !password_verify($password, (string)$row['password_hash'])) {
            jsonOut(['ok' => false, 'error' => 'Usuário ou senha inválidos.'], 401);
        }
        if (!(bool)$row['active']) {
            jsonOut(['ok' => false, 'error' => 'Acesso inativado. Procure a administração.'], 403);
        }
        $token = bin2hex(random_bytes(24));
        $pdo->prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
            ->execute([$token, $row['id'], nowStr(), date('Y-m-d H:i:s', strtotime('+7 days'))]);
        logAudit($pdo, $row['name'], 'LOGIN', 'Sessão', "Login realizado ({$username})");
        jsonOut(['ok' => true, 'token' => $token, 'user' => serializeUser($row)]);
    }

    if ($action === 'logout') {
        $token = trim(getHeaderVal('X-Auth-Token'));
        if ($token !== '') $pdo->prepare('DELETE FROM sessions WHERE token = ?')->execute([$token]);
        jsonOut(['ok' => true]);
    }

    $user = getAuthUser($pdo);
    if (!$user) jsonOut(['ok' => false, 'error' => 'Sessão expirada ou não autenticada.'], 401);

    switch ($action) {
        case 'me':
            jsonOut(['ok' => true, 'user' => $user]);
        case 'bootstrap':
            jsonOut(buildBootstrap($pdo, $user));
        case 'service_pulse':
            jsonOut(queryServicePulse($pdo, $_GET));
        case 'ranking_individual':
            jsonOut(queryRankingIndividual($pdo, $_GET));

        case 'save_indicator_result': {
            $indId = (int)($body['indicatorId'] ?? 0);
            $dir = (string)($body['direction'] ?? 'higher');
            $year = (int)($body['year'] ?? date('Y'));
            $month = (int)($body['month'] ?? ((int)date('n') - 1));
            $stmt = $pdo->prepare('SELECT * FROM indicators WHERE id = ?');
            $stmt->execute([$indId]);
            $row = $stmt->fetch();
            if (!$row) jsonOut(['ok' => false, 'error' => 'Indicador não encontrado.'], 404);
            $ts = nowStr();
            if ($dir === 'qualitative') {
                $pdo->prepare('UPDATE indicators SET actual_text = ?, direction = ?, updated_at = ? WHERE id = ?')->execute([(string)($body['actual'] ?? ''), $dir, $ts, $indId]);
            } else {
                $actual = (float)$body['actual'];
                $target = ($body['target'] ?? '') !== '' && $body['target'] !== null ? (float)$body['target'] : $row['target'];
                $pdo->prepare('UPDATE indicators SET actual = ?, target = ?, direction = ?, updated_at = ? WHERE id = ?')->execute([$actual, $target, $dir, $ts, $indId]);
                $pdo->prepare('INSERT INTO indicator_history (indicator_id, year, month, value, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(indicator_id, year, month) DO UPDATE SET value=excluded.value, updated_by=excluded.updated_by, updated_at=excluded.updated_at')
                    ->execute([$indId, $year, $month, $actual, $user['name'], $ts]);
            }
            logAudit($pdo, $user['name'], 'UPDATE_RESULT', $row['name'], "Valor={$body['actual']}, Ref=" . str_pad((string)($month + 1), 2, '0', STR_PAD_LEFT) . "/{$year}");
            jsonOut(buildBootstrap($pdo, $user));
        }

        case 'add_department': {
            $name = trim((string)($body['name'] ?? ''));
            if ($name === '') jsonOut(['ok' => false, 'error' => 'Informe o nome do departamento.'], 400);
            $chk = $pdo->prepare('SELECT id FROM departments WHERE LOWER(name) = LOWER(?)');
            $chk->execute([$name]);
            if ($chk->fetch()) jsonOut(['ok' => false, 'error' => 'Este departamento já existe.'], 409);
            $pdo->prepare('INSERT INTO departments (name, is_default, has_stages, stages_json, created_at) VALUES (?, 0, 0, "[]", ?)')->execute([$name, nowStr()]);
            $perms = $user['permissions'];
            if (!in_array('Departamento:' . $name, $perms, true)) {
                $perms[] = 'Departamento:' . $name;
                $pdo->prepare('UPDATE users SET permissions_json = ? WHERE id = ?')->execute([json_encode($perms, JSON_UNESCAPED_UNICODE), $user['id']]);
                $user['permissions'] = $perms;
            }
            logAudit($pdo, $user['name'], 'CREATE_DEPT', $name, 'Departamento personalizado criado');
            jsonOut(buildBootstrap($pdo, $user));
        }

        case 'add_indicator': {
            $deptOrStage = trim((string)($body['department'] ?? ''));
            $name = trim((string)($body['name'] ?? ''));
            if ($deptOrStage === '' || $name === '') jsonOut(['ok' => false, 'error' => 'Preencha departamento e nome.'], 400);
            $dept = in_array($deptOrStage, SIN_STAGES, true) ? 'Sinistro' : $deptOrStage;
            $stage = in_array($deptOrStage, SIN_STAGES, true) ? $deptOrStage : null;
            $dir = (string)($body['direction'] ?? 'higher');
            $target = ($dir !== 'qualitative' && ($body['target'] ?? '') !== '' && $body['target'] !== null) ? (float)$body['target'] : null;
            $pdo->prepare('INSERT INTO indicators (department, stage, name, unit, target, target_label, direction, description, origin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, "cadastro", ?)')
                ->execute([$dept, $stage, $name, (string)($body['unit'] ?? '%'), $target, (string)($body['targetLabel'] ?? ''), $dir, (string)($body['description'] ?? ''), nowStr()]);
            logAudit($pdo, $user['name'], 'CREATE_INDICATOR', $name, $dept . ($stage ? " / {$stage}" : ''));
            jsonOut(buildBootstrap($pdo, $user));
        }

        case 'save_action_plan': {
            $indId = (int)($body['indicatorId'] ?? 0);
            $title = trim((string)($body['title'] ?? ''));
            if (!$indId || $title === '') jsonOut(['ok' => false, 'error' => 'Informe indicador e título.'], 400);
            $ts = nowStr();
            if (!empty($body['id'])) {
                $pdo->prepare('UPDATE action_plans SET title=?, description=?, owner=?, due_date=?, status=?, evidence=?, updated_at=? WHERE id=?')
                    ->execute([$title, (string)($body['description'] ?? ''), (string)($body['owner'] ?? ''), (string)($body['dueDate'] ?? ''), (string)($body['status'] ?? 'Em andamento'), (string)($body['evidence'] ?? ''), $ts, (int)$body['id']]);
            } else {
                $pdo->prepare('INSERT INTO action_plans (indicator_id, title, description, owner, due_date, status, evidence, created_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                    ->execute([$indId, $title, (string)($body['description'] ?? ''), (string)($body['owner'] ?? ''), (string)($body['dueDate'] ?? ''), (string)($body['status'] ?? 'Em andamento'), (string)($body['evidence'] ?? ''), $user['name'], $ts]);
            }
            logAudit($pdo, $user['name'], 'SAVE_ACTION_PLAN', $title, (string)($body['status'] ?? 'Em andamento'));
            jsonOut(buildBootstrap($pdo, $user));
        }

        case 'delete_action_plan':
            $pdo->prepare('DELETE FROM action_plans WHERE id = ?')->execute([(int)($body['id'] ?? 0)]);
            jsonOut(buildBootstrap($pdo, $user));

        case 'save_oficina_aging': {
            $u30 = (int)($body['upTo30'] ?? 0);
            $mid = (int)($body['from30To40'] ?? 0);
            $o40 = (int)($body['over40'] ?? 0);
            $pdo->prepare('UPDATE oficina_aging SET total=?, up_to_30=?, from_30_to_40=?, over_40=?, notes=?, updated_at=? WHERE id=1')
                ->execute([$u30 + $mid + $o40, $u30, $mid, $o40, (string)($body['notes'] ?? ''), nowStr()]);
            logAudit($pdo, $user['name'], 'UPDATE_OFICINA', 'Etapa em Oficina', 'Total=' . ($u30 + $mid + $o40));
            jsonOut(buildBootstrap($pdo, $user));
        }

        case 'save_user': {
            $uid = !empty($body['id']) ? (int)$body['id'] : null;
            $name = trim((string)($body['name'] ?? ''));
            $uname = trim((string)($body['username'] ?? ''));
            $pwd = (string)($body['password'] ?? '');
            if ($name === '' || $uname === '') jsonOut(['ok' => false, 'error' => 'Informe nome e login.'], 400);
            $perms = json_encode($body['permissions'] ?? [], JSON_UNESCAPED_UNICODE);
            $active = ($body['active'] ?? true) ? 1 : 0;
            $ts = nowStr();
            if ($uid) {
                if ($pwd !== '') {
                    $pdo->prepare('UPDATE users SET name=?, username=?, password_hash=?, role=?, department=?, permissions_json=?, active=?, photo=?, updated_at=? WHERE id=?')
                        ->execute([$name, $uname, password_hash($pwd, PASSWORD_DEFAULT), (string)($body['role'] ?? 'Colaborador'), (string)($body['department'] ?? 'Todos'), $perms, $active, (string)($body['photo'] ?? ''), $ts, $uid]);
                } else {
                    $pdo->prepare('UPDATE users SET name=?, username=?, role=?, department=?, permissions_json=?, active=?, photo=?, updated_at=? WHERE id=?')
                        ->execute([$name, $uname, (string)($body['role'] ?? 'Colaborador'), (string)($body['department'] ?? 'Todos'), $perms, $active, (string)($body['photo'] ?? ''), $ts, $uid]);
                }
            } else {
                if ($pwd === '') jsonOut(['ok' => false, 'error' => 'Informe uma senha inicial.'], 400);
                $pdo->prepare('INSERT INTO users (name, username, password_hash, role, department, permissions_json, active, photo, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                    ->execute([$name, $uname, password_hash($pwd, PASSWORD_DEFAULT), (string)($body['role'] ?? 'Colaborador'), (string)($body['department'] ?? 'Todos'), $perms, $active, (string)($body['photo'] ?? ''), $ts, $ts]);
            }
            $refreshed = getAuthUser($pdo) ?? $user;
            jsonOut(buildBootstrap($pdo, $refreshed));
        }

        case 'toggle_user_active': {
            $uid = (int)($body['id'] ?? 0);
            $st = $pdo->prepare('SELECT id, username, active FROM users WHERE id = ?');
            $st->execute([$uid]);
            $r = $st->fetch();
            if (!$r) jsonOut(['ok' => false, 'error' => 'Usuário não encontrado.'], 404);
            $next = $r['active'] ? 0 : 1;
            $pdo->prepare('UPDATE users SET active = ?, updated_at = ? WHERE id = ?')->execute([$next, nowStr(), $uid]);
            if ($next === 0) $pdo->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$uid]);
            jsonOut(buildBootstrap($pdo, $user));
        }

        case 'add_doc': {
            $title = trim((string)($body['title'] ?? ''));
            if ($title === '') jsonOut(['ok' => false, 'error' => 'Informe o título.'], 400);
            $pdo->prepare('INSERT INTO operational_docs (department, title, description, version, url, date, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
                ->execute([(string)($body['department'] ?? 'Cadastro'), $title, (string)($body['description'] ?? ''), (string)($body['version'] ?? '1.0'), (string)($body['url'] ?? ''), date('d/m/Y'), $user['name']]);
            jsonOut(buildBootstrap($pdo, $user));
        }

        case 'delete_doc':
            $pdo->prepare('DELETE FROM operational_docs WHERE id = ?')->execute([(int)($body['id'] ?? 0)]);
            jsonOut(buildBootstrap($pdo, $user));

        case 'add_lesson': {
            $title = trim((string)($body['title'] ?? ''));
            if ($title === '') jsonOut(['ok' => false, 'error' => 'Informe o título.'], 400);
            $pdo->prepare('INSERT INTO academy_lessons (department, type, title, description, url, created_by) VALUES (?, ?, ?, ?, ?, ?)')
                ->execute([(string)($body['department'] ?? 'Geral'), (string)($body['type'] ?? 'Videoaula'), $title, (string)($body['description'] ?? ''), (string)($body['url'] ?? ''), $user['name']]);
            jsonOut(buildBootstrap($pdo, $user));
        }

        case 'delete_lesson':
            $pdo->prepare('DELETE FROM academy_lessons WHERE id = ?')->execute([(int)($body['id'] ?? 0)]);
            jsonOut(buildBootstrap($pdo, $user));

        case 'save_manual_adjustment': {
            $name = trim((string)($body['name'] ?? ''));
            $val = trim((string)($body['value'] ?? ''));
            if ($name === '' || $val === '') jsonOut(['ok' => false, 'error' => 'Informe indicador e valor.'], 400);
            $pdo->prepare('INSERT INTO manual_adjustments (name, value, department, reason, created_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
                ->execute([$name, $val, (string)($body['department'] ?? 'Geral'), (string)($body['reason'] ?? ''), $user['name'], nowStr()]);
            jsonOut(buildBootstrap($pdo, $user));
        }

        case 'delete_manual_adjustment':
            $pdo->prepare('DELETE FROM manual_adjustments WHERE id = ?')->execute([(int)($body['id'] ?? 0)]);
            jsonOut(buildBootstrap($pdo, $user));

        case 'sync_ileva': {
            $dateFrom = (string)($body['dateFrom'] ?? $_GET['date_from'] ?? date('Y-m-d', strtotime('-30 days')));
            $dateTo = (string)($body['dateTo'] ?? $_GET['date_to'] ?? date('Y-m-d'));
            $applyInd = (bool)($body['applyToIndicators'] ?? true);
            $res = syncIlevaReal($pdo, $user['name'], $dateFrom, $dateTo, $applyInd);
            $payload = buildBootstrap($pdo, $user);
            $payload['ilevaSyncResult'] = $res;
            jsonOut($payload);
        }

        case 'sync_mock': {
            seedServicePulseTickets($pdo, 15, 3);
            $ts = nowStr();
            setKv($pdo, 'last_mock_sync', $ts);
            logAudit($pdo, $user['name'], 'SYNC_MOCK', 'EZ Chat (Mock)', '+15 atendimentos simulados');
            $payload = buildBootstrap($pdo, $user);
            $payload['syncSummary'] = ['addedTickets' => 15, 'syncedAt' => $ts];
            jsonOut($payload);
        }

        default:
            jsonOut(['ok' => false, 'error' => "Ação desconhecida: {$action}"], 404);
    }
} catch (Throwable $e) {
    jsonOut(['ok' => false, 'error' => $e->getMessage()], 500);
}
