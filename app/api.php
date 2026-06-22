<?php
declare(strict_types=1);

error_reporting(E_ALL);
ini_set('display_errors', '0');

const MAX_BODY_SIZE = 2097152;
const PLAN_PREFIX = "<?php http_response_code(404); exit; ?>\n";
const TEAMS_LIMIT = 100;

set_security_headers();
$credentials = load_credentials();
$username = $credentials['username'];
$password = $credentials['password'];
$demoPassword = is_string($credentials['demo_password'] ?? null) && $credentials['demo_password'] !== ''
    ? $credentials['demo_password']
    : '1234abcd';

if ($username === '' || $password === '') {
    send_json(500, ['error' => 'В файле config.php не заданы логин и пароль.']);
}

$secureCookie = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

session_name('mos_gantt_session');
session_set_cookie_params([
    'lifetime' => 604800,
    'path' => '/',
    'secure' => $secureCookie,
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($action === 'session' && $method === 'GET') {
        send_json(200, !empty($_SESSION['authenticated'])
            ? ['authenticated' => true, 'username' => $username]
            : ['authenticated' => false]);
    }

    if ($action === 'demo_session' && $method === 'GET') {
        send_json(200, !empty($_SESSION['demo_authenticated']) || !empty($_SESSION['authenticated'])
            ? ['authenticated' => true, 'username' => 'Демо']
            : ['authenticated' => false]);
    }

    if ($action === 'login' && $method === 'POST') {
        handle_login($username, $password);
    }

    if ($action === 'demo_login' && $method === 'POST') {
        handle_demo_login($demoPassword);
    }

    if ($action === 'logout' && $method === 'POST') {
        require_same_origin();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'] ?? '', $params['secure'], $params['httponly']);
        }
        session_destroy();
        send_json(200, ['ok' => true]);
    }

    if ($action === 'demo_logout' && $method === 'POST') {
        require_same_origin();
        unset($_SESSION['demo_authenticated'], $_SESSION['demo_login_attempts']);
        send_json(200, ['ok' => true]);
    }

    if ($action === 'demo_plan' && $method === 'GET') {
        require_demo_access();
        send_json(200, read_plan());
    }

    if ($action === 'comments' && $method === 'GET') {
        require_comment_access();
        send_json(200, comments_response());
    }

    if ($action === 'comments' && $method === 'POST') {
        require_same_origin();
        require_comment_access();
        handle_create_comment();
    }

    require_login();

    if ($action === 'plan' && $method === 'GET') {
        send_json(200, read_plan());
    }

    if ($action === 'plan' && ($method === 'POST' || $method === 'PUT')) {
        require_same_origin();
        $body = read_json_body();
        $initiatives = $body['initiatives'] ?? null;
        validate_plan($initiatives);
        $teams = $body['teams'] ?? [];
        validate_teams($teams);
        $plan = [
            'updatedAt' => gmdate('c'),
            'initiatives' => $initiatives,
            'teams' => $teams,
        ];
        write_plan($plan);
        send_json(200, ['ok' => true, 'updatedAt' => $plan['updatedAt']]);
    }

    if ($action === 'comments_read' && $method === 'POST') {
        require_same_origin();
        handle_mark_comments_read();
    }

    send_json(404, ['error' => 'Маршрут не найден.']);
} catch (ApiException $error) {
    send_json($error->status, ['error' => $error->getMessage()]);
} catch (Throwable $error) {
    error_log((string) $error);
    send_json(500, ['error' => 'Внутренняя ошибка сервера.']);
}

function handle_login(string $expectedUsername, string $expectedPassword): void
{
    require_same_origin();
    $now = time();
    $attempts = $_SESSION['login_attempts'] ?? ['count' => 0, 'resetAt' => $now + 600];

    if (($attempts['resetAt'] ?? 0) <= $now) {
        $attempts = ['count' => 0, 'resetAt' => $now + 600];
    }
    if (($attempts['count'] ?? 0) >= 5) {
        throw new ApiException(429, 'Слишком много попыток. Повторите через несколько минут.');
    }

    $body = read_json_body();
    $receivedUsername = is_string($body['username'] ?? null) ? $body['username'] : '';
    $receivedPassword = is_string($body['password'] ?? null) ? $body['password'] : '';

    if (!hash_equals($expectedUsername, $receivedUsername) || !hash_equals($expectedPassword, $receivedPassword)) {
        $attempts['count']++;
        $_SESSION['login_attempts'] = $attempts;
        throw new ApiException(401, 'Неверный пользователь или пароль.');
    }

    session_regenerate_id(true);
    $_SESSION['authenticated'] = true;
    unset($_SESSION['login_attempts']);
    send_json(200, ['username' => $expectedUsername]);
}

function handle_demo_login(string $expectedPassword): void
{
    require_same_origin();
    $now = time();
    $attempts = $_SESSION['demo_login_attempts'] ?? ['count' => 0, 'resetAt' => $now + 600];

    if (($attempts['resetAt'] ?? 0) <= $now) {
        $attempts = ['count' => 0, 'resetAt' => $now + 600];
    }
    if (($attempts['count'] ?? 0) >= 8) {
        throw new ApiException(429, 'Слишком много попыток. Повторите через несколько минут.');
    }

    $body = read_json_body();
    $receivedPassword = is_string($body['password'] ?? null) ? $body['password'] : '';

    if (!hash_equals($expectedPassword, $receivedPassword)) {
        $attempts['count']++;
        $_SESSION['demo_login_attempts'] = $attempts;
        throw new ApiException(401, 'Неверный пароль.');
    }

    session_regenerate_id(true);
    $_SESSION['demo_authenticated'] = true;
    unset($_SESSION['demo_login_attempts']);
    send_json(200, ['username' => 'Демо']);
}

function require_login(): void
{
    if (empty($_SESSION['authenticated'])) {
        throw new ApiException(401, 'Требуется вход.');
    }
}

function require_demo_access(): void
{
    if (empty($_SESSION['demo_authenticated']) && empty($_SESSION['authenticated'])) {
        throw new ApiException(401, 'Требуется пароль для просмотра.');
    }
}

function require_comment_access(): void
{
    if (empty($_SESSION['demo_authenticated']) && empty($_SESSION['authenticated'])) {
        throw new ApiException(401, 'Требуется вход.');
    }
}

function require_same_origin(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '') {
        return;
    }
    $originHost = parse_url($origin, PHP_URL_HOST);
    $requestHost = explode(':', $_SERVER['HTTP_HOST'] ?? '')[0];
    if (!is_string($originHost) || !hash_equals(strtolower($requestHost), strtolower($originHost))) {
        throw new ApiException(403, 'Запрос с другого сайта запрещен.');
    }
}

function read_plan(): array
{
    $filename = plan_filename();
    if (!is_file($filename)) {
        return ['initiatives' => null, 'teams' => [], 'updatedAt' => null];
    }
    $content = file_get_contents($filename);
    if ($content === false || strpos($content, PLAN_PREFIX) !== 0) {
        throw new RuntimeException('Не удалось прочитать файл плана.');
    }
    $plan = json_decode(substr($content, strlen(PLAN_PREFIX)), true, 512, JSON_THROW_ON_ERROR);
    validate_plan($plan['initiatives'] ?? null);
    // Аддитивно и обратно совместимо: старые файлы без `teams` грузятся как
    // пустой список. На чтении не валидируем строго, чтобы план не падал.
    $teams = $plan['teams'] ?? [];
    $plan['teams'] = (is_array($teams) && array_is_list_compat($teams)) ? $teams : [];
    return $plan;
}

function write_plan(array $plan): void
{
    $directory = dirname(plan_filename());
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new ApiException(500, 'Не удалось создать папку data. Проверьте права на папку приложения.');
    }
    $filename = plan_filename();
    $json = json_encode($plan, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    $content = PLAN_PREFIX . $json;

    // Prefer an atomic replacement, but some shared hosts allow writing the
    // existing file while forbidding temporary files in the same directory.
    try {
        $temporary = $filename . '.' . bin2hex(random_bytes(6)) . '.tmp';
    } catch (Throwable $error) {
        $temporary = $filename . '.tmp';
    }
    if (file_put_contents($temporary, $content, LOCK_EX) !== false) {
        @chmod($temporary, 0600);
        if (@rename($temporary, $filename)) {
            return;
        }
        @unlink($temporary);
    }

    if (file_put_contents($filename, $content, LOCK_EX) === false) {
        throw new ApiException(500, 'Не удалось сохранить plan.php. Дайте PHP права на запись в папку data и файл data/plan.php.');
    }
    @chmod($filename, 0600);
}

function plan_filename(): string
{
    return __DIR__ . '/data/plan.php';
}

function comments_response(): array
{
    $state = read_comments_state();
    return [
        'comments' => $state['comments'],
        'lastReadAt' => $state['lastReadAt'],
        'updatedAt' => $state['updatedAt'],
        'unreadCount' => count_unread_comments($state),
    ];
}

function handle_create_comment(): void
{
    $body = read_json_body();
    $initiativeId = clean_body_text($body['initiativeId'] ?? null, 160);
    $author = clean_body_text($body['author'] ?? null, 80);
    $text = clean_body_text($body['text'] ?? null, 2000, false);

    if ($initiativeId === '') {
        throw new ApiException(400, 'Не выбрана инициатива.');
    }
    if ($author === '') {
        throw new ApiException(400, 'Укажите имя.');
    }
    if ($text === '') {
        throw new ApiException(400, 'Введите комментарий.');
    }
    if (!initiative_exists($initiativeId)) {
        throw new ApiException(404, 'Инициатива не найдена.');
    }

    $state = read_comments_state();
    $createdAt = gmdate('c');
    try {
        $suffix = bin2hex(random_bytes(5));
    } catch (Throwable $error) {
        $suffix = substr(hash('sha256', $createdAt . $initiativeId . $author . $text), 0, 10);
    }

    $comment = [
        'id' => 'comment-' . gmdate('YmdHis') . '-' . $suffix,
        'initiativeId' => $initiativeId,
        'author' => $author,
        'text' => $text,
        'createdAt' => $createdAt,
    ];

    $state['comments'][] = $comment;
    if (count($state['comments']) > 2000) {
        $state['comments'] = array_slice($state['comments'], -2000);
    }
    $state['updatedAt'] = $createdAt;
    write_comments_state($state);

    send_json(200, [
        'ok' => true,
        'comment' => $comment,
        'comments' => $state['comments'],
        'unreadCount' => count_unread_comments($state),
        'updatedAt' => $state['updatedAt'],
    ]);
}

function handle_mark_comments_read(): void
{
    $state = read_comments_state();
    $state['lastReadAt'] = gmdate('c');
    $state['updatedAt'] = $state['updatedAt'] ?: $state['lastReadAt'];
    write_comments_state($state);
    send_json(200, [
        'ok' => true,
        'comments' => $state['comments'],
        'lastReadAt' => $state['lastReadAt'],
        'updatedAt' => $state['updatedAt'],
        'unreadCount' => 0,
    ]);
}

function initiative_exists(string $initiativeId): bool
{
    $plan = read_plan();
    $initiatives = $plan['initiatives'] ?? [];
    if (!is_array($initiatives)) {
        return false;
    }
    foreach ($initiatives as $initiative) {
        if (is_array($initiative) && hash_equals((string) ($initiative['id'] ?? ''), $initiativeId)) {
            return true;
        }
    }
    return false;
}

function read_comments_state(): array
{
    $filename = comments_filename();
    if (!is_file($filename)) {
        return ['comments' => [], 'lastReadAt' => null, 'updatedAt' => null];
    }
    $content = file_get_contents($filename);
    if ($content === false || strpos($content, PLAN_PREFIX) !== 0) {
        throw new RuntimeException('Не удалось прочитать файл комментариев.');
    }
    $state = json_decode(substr($content, strlen(PLAN_PREFIX)), true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($state)) {
        throw new RuntimeException('Файл комментариев поврежден.');
    }

    $comments = $state['comments'] ?? [];
    validate_comments($comments);
    return [
        'comments' => $comments,
        'lastReadAt' => is_string($state['lastReadAt'] ?? null) ? $state['lastReadAt'] : null,
        'updatedAt' => is_string($state['updatedAt'] ?? null) ? $state['updatedAt'] : null,
    ];
}

function write_comments_state(array $state): void
{
    $directory = dirname(comments_filename());
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new ApiException(500, 'Не удалось создать папку data. Проверьте права на папку приложения.');
    }
    $filename = comments_filename();
    $json = json_encode($state, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    $content = PLAN_PREFIX . $json;

    try {
        $temporary = $filename . '.' . bin2hex(random_bytes(6)) . '.tmp';
    } catch (Throwable $error) {
        $temporary = $filename . '.tmp';
    }
    if (file_put_contents($temporary, $content, LOCK_EX) !== false) {
        @chmod($temporary, 0600);
        if (@rename($temporary, $filename)) {
            return;
        }
        @unlink($temporary);
    }

    if (file_put_contents($filename, $content, LOCK_EX) === false) {
        throw new ApiException(500, 'Не удалось сохранить comments.php. Дайте PHP права на запись в папку data и файл data/comments.php.');
    }
    @chmod($filename, 0600);
}

function comments_filename(): string
{
    return __DIR__ . '/data/comments.php';
}

function validate_comments($comments): void
{
    if (!is_array($comments) || !array_is_list_compat($comments)) {
        throw new RuntimeException('Поле comments должно быть массивом.');
    }
    foreach ($comments as $comment) {
        if (
            !is_array($comment)
            || !is_string($comment['id'] ?? null)
            || !is_string($comment['initiativeId'] ?? null)
            || !is_string($comment['author'] ?? null)
            || !is_string($comment['text'] ?? null)
            || !is_string($comment['createdAt'] ?? null)
        ) {
            throw new RuntimeException('Файл комментариев содержит некорректную запись.');
        }
    }
}

function count_unread_comments(array $state): int
{
    $lastReadAt = parse_timestamp($state['lastReadAt'] ?? null);
    $count = 0;
    foreach ($state['comments'] as $comment) {
        if (parse_timestamp($comment['createdAt'] ?? null) > $lastReadAt) {
            $count++;
        }
    }
    return $count;
}

function parse_timestamp($value): int
{
    if (!is_string($value) || $value === '') {
        return 0;
    }
    $timestamp = strtotime($value);
    return is_int($timestamp) ? $timestamp : 0;
}

function validate_plan($initiatives): void
{
    if (!is_array($initiatives) || !array_is_list_compat($initiatives)) {
        throw new ApiException(400, 'Поле initiatives должно быть массивом.');
    }
    if (count($initiatives) > 5000) {
        throw new ApiException(400, 'В плане слишком много инициатив.');
    }
    foreach ($initiatives as $index => $item) {
        if (!is_array($item) || !isset($item['id'], $item['title']) || !is_string($item['id']) || !is_string($item['title']) || $item['id'] === '' || $item['title'] === '') {
            throw new ApiException(400, 'У инициативы №' . ($index + 1) . ' нет id или названия.');
        }
    }
}

function validate_teams($teams): void
{
    if (!is_array($teams) || !array_is_list_compat($teams)) {
        throw new ApiException(400, 'Поле teams должно быть массивом.');
    }
    if (count($teams) > TEAMS_LIMIT) {
        throw new ApiException(400, 'Слишком много команд.');
    }
    foreach ($teams as $index => $team) {
        if (
            !is_array($team)
            || !is_string($team['id'] ?? null) || ($team['id'] ?? '') === ''
            || !is_string($team['name'] ?? null) || ($team['name'] ?? '') === ''
            || !is_string($team['color'] ?? null) || !preg_match('/^#[0-9a-fA-F]{6}$/', $team['color'])
        ) {
            throw new ApiException(400, 'У команды №' . ($index + 1) . ' неверные поля (нужны id, name, color #RRGGBB).');
        }
        if (isset($team['order']) && !is_int($team['order'])) {
            throw new ApiException(400, 'У команды №' . ($index + 1) . ' поле order должно быть целым числом.');
        }
    }
}

function array_is_list_compat(array $value): bool
{
    $expected = 0;
    foreach ($value as $key => $_) {
        if ($key !== $expected++) {
            return false;
        }
    }
    return true;
}

function clean_body_text($value, int $maxLength, bool $singleLine = true): string
{
    if (!is_string($value)) {
        return '';
    }
    $value = str_replace(["\r\n", "\r"], "\n", trim($value));
    if ($singleLine) {
        $value = preg_replace('/\s+/u', ' ', $value) ?? $value;
    }
    if (function_exists('mb_substr')) {
        return mb_substr($value, 0, $maxLength);
    }
    return substr($value, 0, $maxLength);
}

function read_json_body(): array
{
    $length = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($length > MAX_BODY_SIZE) {
        throw new ApiException(413, 'Запрос слишком большой.');
    }
    $raw = file_get_contents('php://input', false, null, 0, MAX_BODY_SIZE + 1);
    if ($raw === false || strlen($raw) > MAX_BODY_SIZE) {
        throw new ApiException(413, 'Запрос слишком большой.');
    }
    try {
        $body = json_decode($raw !== '' ? $raw : '{}', true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $error) {
        throw new ApiException(400, 'Некорректный JSON.');
    }
    if (!is_array($body)) {
        throw new ApiException(400, 'Некорректный JSON.');
    }
    return $body;
}

function load_credentials(): array
{
    $configFile = __DIR__ . '/config.php';
    if (is_file($configFile)) {
        $config = require $configFile;
        if (is_array($config) && is_string($config['username'] ?? null) && is_string($config['password'] ?? null)) {
            if (!is_string($config['demo_password'] ?? null) || $config['demo_password'] === '') {
                $config['demo_password'] = '1234abcd';
            }
            return $config;
        }
    }

    $envFile = __DIR__ . '/.env';
    $lines = is_file($envFile) ? file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : false;
    if ($lines === false) {
        return ['username' => '', 'password' => ''];
    }
    $values = [];
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || $trimmed[0] === '#') {
            continue;
        }
        $separator = strpos($trimmed, '=');
        if ($separator === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $separator));
        $value = trim(substr($trimmed, $separator + 1));
        if ((($value[0] ?? '') === '"' && substr($value, -1) === '"') || (($value[0] ?? '') === "'" && substr($value, -1) === "'")) {
            $value = substr($value, 1, -1);
        }
        $values[$key] = $value;
    }

    $config = [
        'username' => $values['APP_USERNAME'] ?? '',
        'password' => $values['APP_PASSWORD'] ?? '',
        'demo_password' => $values['APP_DEMO_PASSWORD'] ?? $values['DEMO_PASSWORD'] ?? '1234abcd',
    ];
    if ($config['username'] !== '' && $config['password'] !== '') {
        $content = "<?php\nreturn " . var_export($config, true) . ";\n";
        if (file_put_contents($configFile, $content, LOCK_EX) !== false) {
            @chmod($configFile, 0600);
            @unlink($envFile);
        }
    }
    return $config;
}

function set_security_headers(): void
{
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header('Cache-Control: no-store');
}

function send_json(int $status, array $payload): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

final class ApiException extends RuntimeException
{
    public int $status;

    public function __construct(int $status, string $message)
    {
        parent::__construct($message);
        $this->status = $status;
    }
}
