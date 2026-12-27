import express from 'express';
import { findOverlap, describeConflict } from './src/pomodoroInterval.js';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

// Load environment variables. Local secrets live in .env.local; .env remains an optional fallback.
dotenv.config({ path: '.env.local' });
dotenv.config();

// Setup Express
const app = express();
const PORT = Number(process.env.PORT || 3000);
const isServerlessRuntime = process.env.APP_RUNTIME !== 'node';

app.use(express.json({ limit: '10mb' }));

// Database directory setup in the workspace root
const DB_DIR = path.join(process.cwd(), 'data_db');
if (!isServerlessRuntime && !fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const USERS_FILE = path.join(DB_DIR, 'users.json');
const SUPABASE_SETUP_SQL_PATH = path.join(process.cwd(), 'supabase', 'migrations', '0001_initial_schema.sql');
const SUPABASE_SETUP_SQL = fs.existsSync(SUPABASE_SETUP_SQL_PATH)
  ? fs.readFileSync(SUPABASE_SETUP_SQL_PATH, 'utf8')
  : '';

// Interface for User DB
interface UserRecord {
  id: string;
  username: string;
  salt: string;
  hash: string;
  createdAt: string;
}

// ==================== SUPABASE CONFIGURATION ====================
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sessionSigningSecret = process.env.SESSION_SECRET || supabaseServiceRoleKey || 'local-development-session-secret';

const isSupabaseConfigured = !!(supabaseUrl && supabaseServiceRoleKey);
let supabase: ReturnType<typeof createClient> | null = null;
let supabaseStatusError: string | null = null;

if (isSupabaseConfigured) {
  try {
    supabase = createClient(supabaseUrl!, supabaseServiceRoleKey!, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
    console.log('Supabase client initialized with service role key.');
  } catch (err: any) {
    supabaseStatusError = err.message || 'Initialization failed';
    console.error('Failed to initialize Supabase client:', err);
  }
} else {
  console.log('Supabase credentials not found in env. Falling back to local file-based database.');
}

// Check if tables are available in Supabase
async function checkSupabaseTables() {
  if (!supabase) return;
  try {
    const tableChecks = await Promise.all([
      (supabase as any).from('users').select('id').limit(1),
      (supabase as any).from('planners').select('user_id').limit(1)
    ]);

    const errors = tableChecks.map(result => result.error).filter(Boolean);
    if (errors.length > 0) {
      const missingTable = errors.some(error => error.code === '42P01');
      if (missingTable) {
        supabaseStatusError = 'tables_missing';
        console.warn('Supabase tables are missing. Run supabase/migrations/0001_initial_schema.sql.');
        return;
      }

      const firstError = errors[0];
      supabaseStatusError = firstError.message;
      console.error('Supabase connection error:', firstError.message);
    } else {
      console.log('Supabase connection and tables verified successfully.');
      supabaseStatusError = null;
    }
  } catch (err: any) {
    supabaseStatusError = err.message || 'Verification failed';
    console.error('Failed to verify Supabase tables:', err);
  }
}

function canUseSupabase(): boolean {
  return !!supabase && !supabaseStatusError;
}

function shouldTrySupabase(): boolean {
  return !!supabase && supabaseStatusError !== 'tables_missing';
}

function getDbType(): 'supabase' | 'local-file' {
  return canUseSupabase() ? 'supabase' : 'local-file';
}

function getMaskedSupabaseUrl(): string | null {
  return supabaseUrl ? `${supabaseUrl.substring(0, 15)}...` : null;
}

function getSupabaseStatusMessage(): string {
  if (!isSupabaseConfigured) {
    return 'Supabase env vars are missing. Using local file storage.';
  }
  if (supabaseStatusError === 'tables_missing') {
    return 'Supabase is configured, but tables are missing. Run the migration SQL.';
  }
  if (supabaseStatusError) {
    return `Supabase error: ${supabaseStatusError}`;
  }
  return 'Supabase is connected and active.';
}

function shouldUseSupabaseForWrites(): boolean {
  return canUseSupabase();
}

function shouldUseSupabaseForReads(): boolean {
  return shouldTrySupabase();
}

function canUseLocalFallback(): boolean {
  return !isServerlessRuntime;
}

function logSupabaseFallback(context: string, error: any) {
  console.error(`Supabase ${context} failed, falling back to local file:`, error);
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function mapSupabaseUser(u: any): UserRecord {
  return {
    id: u.id,
    username: u.username,
    salt: u.salt,
    hash: u.hash,
    createdAt: u.created_at || u.createdAt
  };
}

function getPasswordValidationError(password: string, label = '密码'): string | null {
  if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return `${label}至少需要 8 位，并包含大写字母、小写字母和数字`;
  }
  return null;
}

interface SessionPayload {
  userId: string;
  username: string;
  expiresAt: number;
  credentialVersion: string;
}

function signSessionValue(value: string): string {
  return crypto.createHmac('sha256', sessionSigningSecret).update(value).digest('base64url');
}

function getCredentialVersion(user: UserRecord): string {
  return signSessionValue(`${user.id}:${user.hash}`);
}

function createSessionToken(user: UserRecord): string {
  const payload: SessionPayload = {
    userId: user.id,
    username: user.username,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    credentialVersion: getCredentialVersion(user)
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${encodedPayload}.${signSessionValue(encodedPayload)}`;
}

function parseSessionToken(token: string): SessionPayload | null {
  const [encodedPayload, signature] = token.split('.');
  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = signSessionValue(encodedPayload);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);
  if (signatureBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.userId || !payload.username || !payload.credentialVersion || payload.expiresAt < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/*
 * Supabase is intentionally a backend-only dependency in this app. The React
 * client talks to Express; Express talks to Supabase with service credentials.
 */

// Read local users backup helper
function readUsersLocal(): UserRecord[] {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const content = fs.readFileSync(USERS_FILE, 'utf8');
      return JSON.parse(content) as UserRecord[];
    }
  } catch (err) {
    console.error('Error reading local users file:', err);
  }
  return [];
}

// Write local users helper
function writeUsersLocal(users: UserRecord[]): void {
  try {
    const tempPath = `${USERS_FILE}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(users, null, 2), 'utf8');
    fs.renameSync(tempPath, USERS_FILE);
  } catch (err) {
    console.error('Error writing local users file:', err);
  }
}

// Password helpers
function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, hash: string): boolean {
  const verifyHash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return verifyHash === hash;
}

// --- Unified DB Wrapper for Users ---

async function dbFindUserByUsername(username: string): Promise<UserRecord | null> {
  const cleanUsername = normalizeUsername(username);
  
  if (shouldUseSupabaseForReads()) {
    try {
      const { data, error } = await (supabase as any)
        .from('users')
        .select('*')
        .eq('username', cleanUsername)
        .limit(1);
        
      if (error) {
        logSupabaseFallback('findUser', error);
      } else if (data && data.length > 0) {
        return mapSupabaseUser(data[0]);
      }
    } catch (err) {
      logSupabaseFallback('findUser', err);
    }
  }
  
  if (!canUseLocalFallback()) {
    return null;
  }

  // Local development fallback
  const users = readUsersLocal();
  const user = users.find(u => u.username.toLowerCase() === cleanUsername);
  return user || null;
}

async function dbFindUserById(userId: string): Promise<UserRecord | null> {
  if (shouldUseSupabaseForReads()) {
    try {
      const { data, error } = await (supabase as any)
        .from('users')
        .select('*')
        .eq('id', userId)
        .limit(1);

      if (error) {
        logSupabaseFallback('findUserById', error);
      } else if (data && data.length > 0) {
        return mapSupabaseUser(data[0]);
      }
    } catch (err) {
      logSupabaseFallback('findUserById', err);
    }
  }

  if (!canUseLocalFallback()) {
    return null;
  }

  return readUsersLocal().find(user => user.id === userId) || null;
}

async function dbCreateUser(user: UserRecord): Promise<boolean> {
  if (shouldUseSupabaseForWrites()) {
    try {
      const { error } = await (supabase as any)
        .from('users')
        .insert([{
          id: user.id,
          username: user.username,
          salt: user.salt,
          hash: user.hash,
          created_at: user.createdAt
        }]);
        
      if (!error) {
        return true;
      }
      logSupabaseFallback('createUser', error);
    } catch (err) {
      logSupabaseFallback('createUser', err);
    }
  }
  
  if (!canUseLocalFallback()) {
    return false;
  }

  // Local development fallback
  const users = readUsersLocal();
  users.push(user);
  writeUsersLocal(users);
  return true;
}

async function dbUpdateUserPassword(userId: string, credentials: { salt: string; hash: string }): Promise<boolean> {
  if (shouldUseSupabaseForWrites()) {
    try {
      const { error } = await (supabase as any)
        .from('users')
        .update({
          salt: credentials.salt,
          hash: credentials.hash
        })
        .eq('id', userId);

      if (!error) {
        return true;
      }
      logSupabaseFallback('updateUserPassword', error);
    } catch (err) {
      logSupabaseFallback('updateUserPassword', err);
    }
  }

  if (!canUseLocalFallback()) {
    return false;
  }

  const users = readUsersLocal();
  const idx = users.findIndex(u => u.id === userId);
  if (idx === -1) {
    return false;
  }

  users[idx] = {
    ...users[idx],
    salt: credentials.salt,
    hash: credentials.hash
  };
  writeUsersLocal(users);
  return true;
}

// --- Unified DB Wrapper for Planners ---

async function dbGetPlanner(userId: string): Promise<any | null> {
  if (shouldUseSupabaseForReads()) {
    try {
      const { data, error } = await (supabase as any)
        .from('planners')
        .select('data')
        .eq('user_id', userId)
        .single();
        
      if (error) {
        if (error.code === 'PGRST116') { // Record not found
          return null;
        }
        logSupabaseFallback('getPlanner', error);
      } else if (data) {
        return data.data;
      }
    } catch (err) {
      logSupabaseFallback('getPlanner', err);
    }
  }
  
  if (!canUseLocalFallback()) {
    return null;
  }

  // Local development fallback
  const userFile = path.join(DB_DIR, `planner_${userId}.json`);
  if (fs.existsSync(userFile)) {
    try {
      const content = fs.readFileSync(userFile, 'utf8');
      return JSON.parse(content);
    } catch (e) {
      console.error('Error reading local planner file:', e);
    }
  }
  return null;
}

async function dbSavePlanner(userId: string, dataToSave: any): Promise<boolean> {
  if (shouldUseSupabaseForWrites()) {
    try {
      const { error } = await (supabase as any)
        .from('planners')
        .upsert({
          user_id: userId,
          data: dataToSave,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });
        
      if (!error) {
        return true;
      }
      logSupabaseFallback('savePlanner', error);
    } catch (err) {
      logSupabaseFallback('savePlanner', err);
    }
  }
  
  if (!canUseLocalFallback()) {
    return false;
  }

  // Local development fallback
  try {
    const userFile = path.join(DB_DIR, `planner_${userId}.json`);
    const tempPath = `${userFile}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(dataToSave, null, 2), 'utf8');
    fs.renameSync(tempPath, userFile);
    return true;
  } catch (err) {
    console.error('Error saving local planner:', err);
    return false;
  }
}

async function getAuthenticatedUser(req: express.Request): Promise<UserRecord | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const session = parseSessionToken(authHeader.substring(7));
  if (!session) {
    return null;
  }

  const user = await dbFindUserById(session.userId);
  if (!user || user.username !== session.username) {
    return null;
  }

  const actualVersion = getCredentialVersion(user);
  const receivedVersion = Buffer.from(session.credentialVersion);
  const actualVersionBuffer = Buffer.from(actualVersion);
  if (receivedVersion.length !== actualVersionBuffer.length || !crypto.timingSafeEqual(receivedVersion, actualVersionBuffer)) {
    return null;
  }

  return user;
}

// Auth Middleware
async function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: '登录会话已过期，请重新登录' });
  }

  (req as any).userId = user.id;
  (req as any).username = user.username;
  next();
}

// ==================== API ROUTES ====================

// 0. DB Connection Status Endpoint
app.get('/api/db-status', (req, res) => {
  res.json({
    isConfigured: isSupabaseConfigured,
    dbType: getDbType(),
    supabaseUrl: getMaskedSupabaseUrl(),
    keyType: supabaseServiceRoleKey ? 'service-role' : 'none',
    error: supabaseStatusError,
    message: getSupabaseStatusMessage(),
    migrationPath: 'supabase/migrations/0001_initial_schema.sql',
    setupSql: SUPABASE_SETUP_SQL
  });
});

// 1. Register Endpoint
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' });
    }

    const cleanUsername = normalizeUsername(String(username));
    if (cleanUsername.length < 2) {
      return res.status(400).json({ error: '用户名长度至少为 2 个字符' });
    }
    const passwordError = getPasswordValidationError(String(password));
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const existingUser = await dbFindUserByUsername(cleanUsername);
    if (existingUser) {
      return res.status(400).json({ error: '用户名已被注册' });
    }

    const { salt, hash } = hashPassword(password);
    const newUser: UserRecord = {
      id: crypto.randomUUID(),
      username: cleanUsername,
      salt,
      hash,
      createdAt: new Date().toISOString()
    };

    const created = await dbCreateUser(newUser);
    if (!created) {
      return res.status(500).json({ error: '账号保存失败，请稍后重试' });
    }

    const token = createSessionToken(newUser);

    return res.json({
      success: true,
      message: '注册成功！',
      token,
      user: {
        id: newUser.id,
        username: newUser.username
      }
    });
  } catch (err: any) {
    console.error('Registration error:', err);
    return res.status(500).json({ error: '服务器内部错误，请稍后重试' });
  }
});

// 2. Login Endpoint
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: '请输入用户名和密码' });
    }

    const cleanUsername = normalizeUsername(String(username));
    const user = await dbFindUserByUsername(cleanUsername);

    if (!user || !verifyPassword(password, user.salt, user.hash)) {
      return res.status(400).json({ error: '用户名或密码不正确' });
    }

    const token = createSessionToken(user);

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username
      }
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ error: '服务器内部错误，请稍后重试' });
  }
});

// 3. Change Password Endpoint
app.post('/api/auth/change-password', async (req, res) => {
  try {
    const { username, currentPassword, newPassword } = req.body;
    if (!username || !currentPassword || !newPassword) {
      return res.status(400).json({ error: '请输入用户名、旧密码和新密码' });
    }

    const cleanUsername = normalizeUsername(String(username));
    const user = await dbFindUserByUsername(cleanUsername);

    if (!user || !verifyPassword(String(currentPassword), user.salt, user.hash)) {
      return res.status(400).json({ error: '用户名或旧密码不正确' });
    }

    const passwordError = getPasswordValidationError(String(newPassword), '新密码');
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }
    if (String(currentPassword) === String(newPassword)) {
      return res.status(400).json({ error: '新密码不能与旧密码相同' });
    }

    const nextCredentials = hashPassword(String(newPassword));
    const success = await dbUpdateUserPassword(user.id, nextCredentials);
    if (!success) {
      return res.status(500).json({ error: '密码更新失败，请稍后重试' });
    }

    return res.json({ success: true, message: '密码修改成功，请重新登录' });
  } catch (err: any) {
    console.error('Change password error:', err);
    return res.status(500).json({ error: '服务器内部错误，请稍后重试' });
  }
});

// 4. Current User Endpoint
app.get('/api/auth/me', async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: '会话已过期' });
  }

  return res.json({
    id: user.id,
    username: user.username
  });
});

// 5. Logout Endpoint
app.post('/api/auth/logout', (req, res) => {
  return res.json({ success: true });
});

// 6. Get Planner Data
app.get('/api/planner', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const data = await dbGetPlanner(userId);

    if (data) {
      return res.json(data);
    } else {
      return res.json({ message: 'No stored data, default is recommended.' });
    }
  } catch (err: any) {
    console.error('Error fetching planner data:', err);
    return res.status(500).json({ error: '读取计划表数据失败' });
  }
});

// Use a version check so two tabs cannot spend the last allowance twice.
// Local reads and writes are synchronous within this single Node process.
async function updateWithSessions(userId: string, build: (planner: any) => any) {
  const cloud = shouldUseSupabaseForWrites();
  for (let attempt = 0; attempt < 3; attempt++) {
    let planner, version;
    if (cloud) {
      const result = await (supabase as any).from('planners').select('data,updated_at').eq('user_id', userId).single();
      if (result.error) throw result.error;
      planner = result.data.data;
      version = result.data.updated_at;
    } else {
      if (!canUseLocalFallback() || shouldUseSupabaseForReads()) throw new Error('Storage unavailable');
      planner = await dbGetPlanner(userId);
    }
    if (!planner || !Array.isArray(planner.pomodoros ?? [])) throw new Error('Invalid planner');
    const updated = build(planner);
    if (!updated) return;
    if (!cloud) {
      if (!await dbSavePlanner(userId, updated)) throw new Error('Save failed');
      return;
    }
    const updated_at = new Date(Math.max(Date.now(), Date.parse(version) + 1)).toISOString();
    const result = await (supabase as any).from('planners').update({ data: updated, updated_at })
      .eq('user_id', userId).eq('updated_at', version).select('user_id');
    if (result.error) throw result.error;
    if (result.data.length) return;
  }
  throw new Error('Concurrent edits');
}
app.patch('/api/planner', requireAuth, async (req, res) => {
  const userId = (req as any).userId;
  const { id, eventName, durationMinutes, completedAt, timeZone } = req.body ?? {};
  const end = new Date(completedAt);
  const now = new Date();
  if (typeof id !== 'string' || !/^manual-[\w-]{1,80}$/.test(id) ||
      typeof eventName !== 'string' || !eventName.trim() ||
      ![15, 25, 35, 45].includes(durationMinutes) || typeof completedAt !== 'string' ||
      !Number.isFinite(end.getTime()) || end > now || typeof timeZone !== 'string') {
    return res.status(400).json({ error: '请检查事件、时长和完成时间' });
  }
  let day: Intl.DateTimeFormat;
  try {
    day = new Intl.DateTimeFormat('en-CA', { timeZone });
  } catch {
    return res.status(400).json({ error: '无法识别设备时区' });
  }
  const today = day.format(now);
  if (day.format(end) !== today) return res.status(400).json({ error: '只能补录今天的番茄钟' });
  if (day.format(end.getTime() - durationMinutes * 60000) !== today) {
    return res.status(400).json({ error: '补录的开始和结束时间都必须在今天' });
  }
  try {
    let manual: any[] = [];
    let conflict = '';
    await updateWithSessions(userId, planner => {
      const sessions = planner.pomodoros ?? [];
      manual = sessions.filter((s: any) => s?.source === 'manual' &&
        Number.isFinite(Date.parse(s.completedAt)) && day.format(new Date(s.completedAt)) === today);
      if (manual.some(s => s.id === id) || manual.length >= 3) return;
      const overlap = findOverlap(sessions, end.getTime(), durationMinutes);
      if (overlap) {
        conflict = describeConflict(overlap, timeZone);
        return;
      }
      const session = { id, eventName, durationMinutes, completedAt: end.toISOString(), source: 'manual' };
      manual.push(session);
      return { ...planner, pomodoros: [...sessions, session] };
    });
    if (conflict) return res.status(409).json({ error: conflict, manual });
    if (!manual.some(s => s.id === id)) return res.status(409).json({ error: '今日补录次数已用完', manual });
    return res.json({ manual });
  } catch {
    return res.status(503).json({ error: '补录未确认，请检查网络后重试' });
  }
});

// 7. Save Planner Data
app.post('/api/planner', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const dataToSave = req.body;

    // Normal edits are append-only for focus records. Explicit backup imports,
    // first saves and resets still use the original replacement contract.
    if (req.get('X-Preserve-Pomodoros') === '1') {
      let missing: any[] = [];
      const incoming = dataToSave.pomodoros ?? [];
      const ids = new Set(incoming.map((s: any) => s?.id));
      await updateWithSessions(userId, planner => {
        missing = (planner.pomodoros ?? []).filter((s: any) => s?.id && !ids.has(s.id));
        return { ...dataToSave, pomodoros: [...incoming, ...missing] };
      });
      return res.json({ success: true, missing });
    }
    const success = await dbSavePlanner(userId, dataToSave);
    if (success) {
      return res.json({ success: true, message: '数据保存成功' });
    } else {
      return res.status(500).json({ error: '保存数据失败' });
    }
  } catch (err: any) {
    console.error('Error saving planner data:', err);
    return res.status(500).json({ error: '保存计划表数据失败' });
  }
});

// ==================== VITE MIDDLEWARE SETUP ====================

async function startServer() {
  // Check Supabase connection and tables on boot
  if (supabase) {
    await checkSupabaseTables();
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  });
}

if (!isServerlessRuntime) {
  startServer().catch((err) => {
    console.error('Server failed to start:', err);
  });
}

export default app;
