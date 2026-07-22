import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ path: '.env.local' });
dotenv.config();

interface UserRecord {
  id: string;
  username: string;
  salt: string;
  hash: string;
  createdAt: string;
}

const DB_DIR = path.join(process.cwd(), 'data_db');
const USERS_FILE = path.join(DB_DIR, 'users.json');

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return { salt, hash };
}

function getPasswordValidationError(password: string): string | null {
  if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return '新密码至少需要 8 位，并包含大写字母、小写字母和数字。';
  }
  return null;
}

function readUsersLocal(): UserRecord[] {
  if (!fs.existsSync(USERS_FILE)) {
    return [];
  }
  return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')) as UserRecord[];
}

function writeUsersLocal(users: UserRecord[]): void {
  fs.mkdirSync(DB_DIR, { recursive: true });
  const tempPath = `${USERS_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(users, null, 2), 'utf8');
  fs.renameSync(tempPath, USERS_FILE);
}

async function resetSupabasePassword(
  username: string,
  credentials: { salt: string; hash: string }
): Promise<'updated' | 'not-found' | 'skipped'> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceRoleKey) {
    return 'skipped';
  }

  const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });

  const { data, error: findError } = await supabase
    .from('users')
    .select('id, username')
    .eq('username', username)
    .limit(1);

  if (findError) {
    throw new Error(`Supabase 查询用户失败：${findError.message}`);
  }
  if (!data || data.length === 0) {
    return 'not-found';
  }

  const { error: updateError } = await supabase
    .from('users')
    .update(credentials)
    .eq('id', data[0].id);

  if (updateError) {
    throw new Error(`Supabase 更新密码失败：${updateError.message}`);
  }

  return 'updated';
}

function resetLocalPassword(
  username: string,
  credentials: { salt: string; hash: string }
): 'updated' | 'not-found' | 'skipped' {
  if (!fs.existsSync(USERS_FILE)) {
    return 'skipped';
  }

  const users = readUsersLocal();
  const idx = users.findIndex(user => normalizeUsername(user.username) === username);

  if (idx === -1) {
    return 'not-found';
  }

  users[idx] = {
    ...users[idx],
    salt: credentials.salt,
    hash: credentials.hash
  };
  writeUsersLocal(users);
  return 'updated';
}

async function main() {
  const [rawUsername, ...passwordParts] = process.argv.slice(2);
  const newPassword = passwordParts.join(' ');

  if (!rawUsername || !newPassword) {
    console.error('用法：npm run admin:reset-password -- <用户名> <新密码>');
    process.exit(1);
  }

  const passwordError = getPasswordValidationError(newPassword);
  if (passwordError) {
    console.error(passwordError);
    process.exit(1);
  }

  const username = normalizeUsername(rawUsername);
  const credentials = hashPassword(newPassword);

  let supabaseResult: 'updated' | 'not-found' | 'skipped' = 'skipped';
  let localResult: 'updated' | 'not-found' | 'skipped' = 'skipped';

  try {
    supabaseResult = await resetSupabasePassword(username, credentials);
    localResult = resetLocalPassword(username, credentials);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }

  if (supabaseResult !== 'updated' && localResult !== 'updated') {
    console.error(`未找到用户：${username}`);
    console.error(`Supabase：${supabaseResult}；本地 JSON：${localResult}`);
    process.exit(1);
  }

  console.log(`已重置用户 ${username} 的密码。`);
  console.log(`Supabase：${supabaseResult}；本地 JSON：${localResult}`);
}

main();
