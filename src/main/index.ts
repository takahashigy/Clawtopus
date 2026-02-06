import { app, BrowserWindow, ipcMain, shell } from 'electron';
import * as path from 'path';
import { spawn, ChildProcess, fork } from 'child_process';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';

let mainWindow: BrowserWindow | null = null;
let gatewayProcess: ChildProcess | null = null;

const isDev = process.env.NODE_ENV === 'development';

// OpenClaw 配置目录
const OPENCLAW_HOME = path.join(os.homedir(), '.openclaw');
const OPENCLAW_CONFIG = path.join(OPENCLAW_HOME, 'openclaw.json');

// 获取内置 OpenClaw 的路径
function getOpenClawPath(): string {
  if (isDev) {
    // 开发模式：从 node_modules 获取
    return path.join(__dirname, '../../node_modules/openclaw/openclaw.mjs');
  } else {
    // 生产模式：从打包后的 resources 目录获取
    // electron-builder 会将 node_modules 打包到 app.asar
    return path.join(process.resourcesPath, 'app.asar.unpacked/node_modules/openclaw/openclaw.mjs');
  }
}

// 获取内置 Node.js 路径（Electron 自带）
function getNodePath(): string {
  // Electron 内置的 Node.js 可执行文件
  return process.execPath;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Clawtopus',
    backgroundColor: '#0f0f1a',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, '../preload/index.js')
    }
  });

  // 修改 CSP 以允许连接到本地 Gateway HTTP 端点
  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; " +
          "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
          "style-src 'self' 'unsafe-inline'; " +
          "img-src 'self' data: https:; " +
          "font-src 'self' data:; " +
          "connect-src 'self' https: http://127.0.0.1:* http://localhost:* ws://127.0.0.1:* ws://localhost:*"  // 允许本地 HTTP/WS 连接
        ]
      }
    });
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// 确保配置目录存在
function ensureConfigDir() {
  if (!fs.existsSync(OPENCLAW_HOME)) {
    fs.mkdirSync(OPENCLAW_HOME, { recursive: true });
  }
  
  // 创建或更新配置文件
  let config: any = {};
  
  if (fs.existsSync(OPENCLAW_CONFIG)) {
    try {
      config = JSON.parse(fs.readFileSync(OPENCLAW_CONFIG, 'utf-8'));
    } catch (e) {
      console.error('Failed to parse config, creating new one');
    }
  }
  
  // 确保默认配置存在
  if (!config.agents) {
    config.agents = {
      defaults: {
        model: {
          primary: 'anthropic/claude-sonnet-4'
        }
      },
      list: []
    };
  }
  
  if (!config.channels) {
    config.channels = {};
  }
  
  if (!config.skills) {
    config.skills = { entries: {} };
  }
  
  // 设置 Gateway 配置
  if (!config.gateway) {
    config.gateway = {};
  }
  
  // 设置 gateway.mode = 'local'（本地模式，OpenClaw 新版本必须设置）
  config.gateway.mode = 'local';
  
  // 设置 Gateway 端口和绑定地址
  if (!config.gateway.port) {
    config.gateway.port = 18789;
  }
  // ✅ 使用 'loopback' 而不是 '127.0.0.1'
  if (!config.gateway.bind) {
    config.gateway.bind = 'loopback';
  }
  
  // 设置 Gateway 认证（OpenClaw 新版本已移除 none 模式，必须使用 token 或 password）
  // 如果还没有设置 auth，或者 auth 格式不正确，则自动生成 token
  if (!config.gateway.auth || typeof config.gateway.auth !== 'object' || !config.gateway.auth.mode) {
    const generatedToken = crypto.randomBytes(32).toString('hex');
    config.gateway.auth = {
      mode: 'token',
      token: generatedToken
    };
    console.log('Generated gateway token:', generatedToken);
  }
  
  // 启用 HTTP Chat Completions 端点（用于对话窗口与 Agent 通信）
  if (!config.gateway.http) {
    config.gateway.http = {};
  }
  if (!config.gateway.http.endpoints) {
    config.gateway.http.endpoints = {};
  }
  if (!config.gateway.http.endpoints.chatCompletions) {
    config.gateway.http.endpoints.chatCompletions = { enabled: true };
  } else {
    config.gateway.http.endpoints.chatCompletions.enabled = true;
  }
  
  fs.writeFileSync(OPENCLAW_CONFIG, JSON.stringify(config, null, 2));
}

// 读取配置
function readConfig(): any {
  try {
    if (fs.existsSync(OPENCLAW_CONFIG)) {
      const content = fs.readFileSync(OPENCLAW_CONFIG, 'utf-8');
      return JSON.parse(content);
    }
  } catch (e) {
    console.error('Failed to read config:', e);
  }
  return {};
}

// 写入配置
function writeConfig(config: any): boolean {
  try {
    fs.writeFileSync(OPENCLAW_CONFIG, JSON.stringify(config, null, 2));
    return true;
  } catch (e) {
    console.error('Failed to write config:', e);
    return false;
  }
}

// 启动 Gateway（使用内置 OpenClaw）
function startGateway(): Promise<{ success: boolean; message: string }> {
  return new Promise((resolve) => {
    if (gatewayProcess) {
      resolve({ success: false, message: 'Gateway is already running' });
      return;
    }

    try {
      const openclawPath = getOpenClawPath();
      
      // 检查 OpenClaw 是否存在
      if (!fs.existsSync(openclawPath)) {
        console.error('OpenClaw not found at:', openclawPath);
        resolve({ success: false, message: `OpenClaw not found at: ${openclawPath}` });
        return;
      }

      console.log('Starting OpenClaw from:', openclawPath);
      
      // 使用 Node.js 直接运行 OpenClaw 的入口文件
      // 注意：我们使用 spawn 而不是 fork，因为 openclaw.mjs 是 ESM 模块
      gatewayProcess = spawn(process.execPath, [
        '--experimental-modules',
        openclawPath,
        'gateway'
      ], {
        cwd: OPENCLAW_HOME,
        env: { 
          ...process.env,
          // 确保使用正确的 NODE_PATH
          NODE_PATH: isDev 
            ? path.join(__dirname, '../../node_modules')
            : path.join(process.resourcesPath, 'app.asar.unpacked/node_modules'),
          // 设置 OpenClaw 的 home 目录
          OPENCLAW_HOME: OPENCLAW_HOME,
          // 禁用 Electron 的一些特性以避免冲突
          ELECTRON_RUN_AS_NODE: '1'
        },
        stdio: ['pipe', 'pipe', 'pipe']
      });

      gatewayProcess.stdout?.on('data', (data) => {
        const message = data.toString();
        console.log('[Gateway]', message);
        mainWindow?.webContents.send('gateway:log', { type: 'stdout', message });
      });

      gatewayProcess.stderr?.on('data', (data) => {
        const message = data.toString();
        console.error('[Gateway Error]', message);
        mainWindow?.webContents.send('gateway:log', { type: 'stderr', message });
      });

      gatewayProcess.on('close', (code) => {
        console.log(`Gateway process exited with code ${code}`);
        gatewayProcess = null;
        mainWindow?.webContents.send('gateway:status', { running: false, code });
      });

      gatewayProcess.on('error', (err) => {
        console.error('Failed to start gateway:', err);
        gatewayProcess = null;
        resolve({ success: false, message: `Failed to start: ${err.message}` });
      });

      // 等待一小段时间确认启动成功
      setTimeout(() => {
        if (gatewayProcess && !gatewayProcess.killed) {
          mainWindow?.webContents.send('gateway:status', { running: true });
          resolve({ success: true, message: 'Gateway started successfully' });
        }
      }, 2000);

    } catch (e: any) {
      console.error('Exception starting gateway:', e);
      resolve({ success: false, message: e.message });
    }
  });
}

// 停止 Gateway
function stopGateway(): Promise<{ success: boolean; message: string }> {
  return new Promise((resolve) => {
    if (!gatewayProcess) {
      resolve({ success: false, message: 'Gateway is not running' });
      return;
    }

    try {
      gatewayProcess.kill('SIGTERM');
      
      // 给进程一些时间优雅退出
      setTimeout(() => {
        if (gatewayProcess && !gatewayProcess.killed) {
          gatewayProcess.kill('SIGKILL');
        }
        gatewayProcess = null;
        resolve({ success: true, message: 'Gateway stopped' });
      }, 3000);

    } catch (e: any) {
      resolve({ success: false, message: e.message });
    }
  });
}

// 检查 OpenClaw 是否已内置
function checkOpenClawInstalled(): { installed: boolean; path: string; version?: string } {
  const openclawPath = getOpenClawPath();
  const installed = fs.existsSync(openclawPath);
  
  let version: string | undefined;
  if (installed) {
    try {
      // 尝试读取 package.json 获取版本
      const pkgPath = isDev
        ? path.join(__dirname, '../../node_modules/openclaw/package.json')
        : path.join(process.resourcesPath, 'app.asar.unpacked/node_modules/openclaw/package.json');
      
      if (fs.existsSync(pkgPath)) {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
        version = pkg.version;
      }
    } catch (e) {
      console.error('Failed to read OpenClaw version:', e);
    }
  }
  
  return { installed, path: openclawPath, version };
}

// IPC 处理器
function setupIpcHandlers() {
  // 配置相关
  ipcMain.handle('config:read', () => readConfig());
  ipcMain.handle('config:write', (_, config) => writeConfig(config));
  
  // Gateway 控制
  ipcMain.handle('gateway:start', () => startGateway());
  ipcMain.handle('gateway:stop', () => stopGateway());
  ipcMain.handle('gateway:status', () => ({ running: gatewayProcess !== null }));
  
  // OpenClaw 信息
  ipcMain.handle('openclaw:check', () => checkOpenClawInstalled());
  
  // 文件操作
  ipcMain.handle('file:read', (_, filePath) => {
    try {
      const fullPath = filePath.startsWith('/') || filePath.startsWith('~') 
        ? filePath.replace('~', os.homedir())
        : path.join(OPENCLAW_HOME, filePath);
      if (fs.existsSync(fullPath)) {
        return { success: true, content: fs.readFileSync(fullPath, 'utf-8') };
      }
      return { success: false, error: 'File not found' };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });
  
  ipcMain.handle('file:write', (_, filePath, content) => {
    try {
      const fullPath = filePath.startsWith('/') || filePath.startsWith('~')
        ? filePath.replace('~', os.homedir())
        : path.join(OPENCLAW_HOME, filePath);
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(fullPath, content);
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });
  
  ipcMain.handle('file:exists', (_, filePath) => {
    const fullPath = filePath.startsWith('/') || filePath.startsWith('~')
      ? filePath.replace('~', os.homedir())
      : path.join(OPENCLAW_HOME, filePath);
    return fs.existsSync(fullPath);
  });
  
  ipcMain.handle('dir:list', (_, dirPath) => {
    try {
      const fullPath = dirPath.startsWith('/') || dirPath.startsWith('~')
        ? dirPath.replace('~', os.homedir())
        : path.join(OPENCLAW_HOME, dirPath);
      if (fs.existsSync(fullPath)) {
        return { success: true, files: fs.readdirSync(fullPath) };
      }
      return { success: false, error: 'Directory not found' };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });
  
  // 系统操作
  ipcMain.handle('shell:openPath', (_, filePath) => {
    const fullPath = filePath.replace('~', os.homedir());
    shell.openPath(fullPath);
  });
  
  ipcMain.handle('system:platform', () => process.platform);
  ipcMain.handle('system:openclawHome', () => OPENCLAW_HOME);
  
  // 模型检测
  ipcMain.handle('models:detect', async (_, baseUrl, apiKey) => {
    try {
      const url = `${baseUrl.replace(/\/$/, '')}/models`;
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }
      
      const text = await response.text();
      
      // 检查是否是 JSON
      if (text.startsWith('<!DOCTYPE') || text.startsWith('<html') || text.startsWith('<')) {
        return { success: false, error: 'API 返回了 HTML 而非 JSON，请检查 API 地址' };
      }
      
      try {
        const data = JSON.parse(text);
        const models = data.data?.map((m: any) => m.id) || [];
        return { success: true, models };
      } catch (parseError) {
        return { success: false, error: 'JSON 解析失败: ' + text.substring(0, 100) };
      }
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });
  
  // ClawHub 技能市场 API
  ipcMain.handle('clawhub:fetchSkills', async (_, cursor?: string) => {
    try {
      let url = 'https://clawhub.ai/api/v1/skills?limit=50';
      if (cursor) {
        url += `&cursor=${encodeURIComponent(cursor)}`;
      }
      
      const response = await fetch(url);
      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }
      
      const text = await response.text();
      
      // 检查是否是 JSON
      if (text.startsWith('<!DOCTYPE') || text.startsWith('<html')) {
        return { success: false, error: 'API 返回了 HTML 而非 JSON，请检查网络连接' };
      }
      
      try {
        const data = JSON.parse(text);
        return { 
          success: true, 
          items: data.items || [], 
          nextCursor: data.nextCursor 
        };
      } catch (parseError) {
        return { success: false, error: 'JSON 解析失败: ' + text.substring(0, 100) };
      }
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });
  
  // 安装技能 - 通过 ClawHub API 直接下载
  ipcMain.handle('clawhub:installSkill', async (_, slug: string) => {
    try {
      const https = await import('https');
      const http = await import('http');
      
      // 确保 skills 目录存在
      const skillsDir = path.join(OPENCLAW_HOME, 'skills');
      if (!fs.existsSync(skillsDir)) {
        fs.mkdirSync(skillsDir, { recursive: true });
      }
      
      const skillDir = path.join(skillsDir, slug);
      
      // 如果已存在，先删除
      if (fs.existsSync(skillDir)) {
        fs.rmSync(skillDir, { recursive: true });
      }
      
      // 创建技能目录
      fs.mkdirSync(skillDir, { recursive: true });
      
      mainWindow?.webContents.send('skill:installLog', { type: 'stdout', message: `正在获取技能信息: ${slug}...\n` });
      
      // 1. 获取技能详情
      const skillInfo = await new Promise<any>((resolve, reject) => {
        https.get(`https://clawhub.ai/api/v1/skills/${slug}`, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            try {
              resolve(JSON.parse(data));
            } catch (e) {
              reject(new Error('Failed to parse skill info'));
            }
          });
        }).on('error', reject);
      });
      
      if (!skillInfo.skill) {
        return { success: false, error: `技能 ${slug} 不存在` };
      }
      
      const version = skillInfo.latestVersion?.version || skillInfo.skill.tags?.latest || '1.0.0';
      
      mainWindow?.webContents.send('skill:installLog', { type: 'stdout', message: `获取版本 ${version} 的文件列表...\n` });
      
      // 2. 获取版本文件列表
      const versionInfo = await new Promise<any>((resolve, reject) => {
        https.get(`https://clawhub.ai/api/v1/skills/${slug}/versions/${version}`, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            try {
              resolve(JSON.parse(data));
            } catch (e) {
              reject(new Error('Failed to parse version info'));
            }
          });
        }).on('error', reject);
      });
      
      if (!versionInfo.version?.files || versionInfo.version.files.length === 0) {
        return { success: false, error: '无法获取技能文件列表' };
      }
      
      mainWindow?.webContents.send('skill:installLog', { type: 'stdout', message: `下载 ${versionInfo.version.files.length} 个文件...\n` });
      
      // 3. 下载每个文件
      for (const file of versionInfo.version.files) {
        const filePath = path.join(skillDir, file.path);
        const fileDir = path.dirname(filePath);
        
        // 确保子目录存在
        if (!fs.existsSync(fileDir)) {
          fs.mkdirSync(fileDir, { recursive: true });
        }
        
        mainWindow?.webContents.send('skill:installLog', { type: 'stdout', message: `  下载: ${file.path}\n` });
        
        // 从 ClawHub 下载文件内容
        const fileUrl = `https://clawhub.ai/api/v1/skills/${slug}/versions/${version}/files/${encodeURIComponent(file.path)}`;
        
        try {
          const content = await new Promise<string>((resolve, reject) => {
            https.get(fileUrl, (res) => {
              if (res.statusCode === 404) {
                // 如果 API 不支持直接下载，尝试从 GitHub 获取
                reject(new Error('File not found via API'));
                return;
              }
              let data = '';
              res.on('data', chunk => data += chunk);
              res.on('end', () => resolve(data));
            }).on('error', reject);
          });
          
          fs.writeFileSync(filePath, content);
        } catch (e) {
          // 如果无法下载，创建一个占位文件
          mainWindow?.webContents.send('skill:installLog', { type: 'stderr', message: `  警告: 无法下载 ${file.path}，创建占位文件\n` });
          
          // 创建基本的 SKILL.md
          if (file.path === 'SKILL.md') {
            const basicSkillMd = `---\nname: ${slug}\ndescription: ${skillInfo.skill.summary || 'No description'}\n---\n\n# ${skillInfo.skill.displayName}\n\n${skillInfo.skill.summary || ''}\n`;
            fs.writeFileSync(filePath, basicSkillMd);
          }
        }
      }
      
      mainWindow?.webContents.send('skill:installLog', { type: 'stdout', message: `\n✅ 技能 ${slug} 安装成功！\n` });
      
      return { success: true, message: `技能 ${slug} 安装成功` };
      
    } catch (e: any) {
      mainWindow?.webContents.send('skill:installLog', { type: 'stderr', message: `安装失败: ${e.message}\n` });
      return { success: false, error: e.message };
    }
  });
  
  // 卸载技能 - 直接删除目录
  ipcMain.handle('clawhub:uninstallSkill', async (_, slug: string) => {
    try {
      const skillDir = path.join(OPENCLAW_HOME, 'skills', slug);
      
      if (!fs.existsSync(skillDir)) {
        return { success: false, error: `技能 ${slug} 未安装` };
      }
      
      fs.rmSync(skillDir, { recursive: true });
      
      return { success: true, message: `技能 ${slug} 已卸载` };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });
  
  // 保存 Auth Profile（API Key）到正确的位置
  ipcMain.handle('auth:saveProfile', async (_, agentId: string, provider: string, apiKey: string, baseUrl?: string) => {
    try {
      // Auth profiles 存储路径
      const authDir = path.join(OPENCLAW_HOME, 'agents', agentId, 'agent');
      const authFile = path.join(authDir, 'auth-profiles.json');
      
      // 确保目录存在
      if (!fs.existsSync(authDir)) {
        fs.mkdirSync(authDir, { recursive: true });
      }
      
      // 读取现有配置
      let authProfiles: any = { profiles: {}, usageStats: {} };
      if (fs.existsSync(authFile)) {
        try {
          authProfiles = JSON.parse(fs.readFileSync(authFile, 'utf-8'));
        } catch (e) {
          console.error('Failed to parse auth-profiles.json, creating new one');
        }
      }
      
      // 确保 profiles 对象存在
      if (!authProfiles.profiles) {
        authProfiles.profiles = {};
      }
      
      // 添加或更新 profile
      const profileId = `${provider}:default`;
      authProfiles.profiles[profileId] = {
        type: 'api_key',
        provider: provider,
        key: apiKey
      };
      
      // 如果是自定义提供商，保存 baseUrl
      if (provider === 'custom' && baseUrl) {
        authProfiles.profiles[profileId].baseUrl = baseUrl;
      }
      
      // 写入文件
      fs.writeFileSync(authFile, JSON.stringify(authProfiles, null, 2));
      
      return { success: true, message: 'Auth profile saved' };
    } catch (e: any) {
      console.error('Failed to save auth profile:', e);
      return { success: false, error: e.message };
    }
  });
  
  // 同步 API 配置到 Agent（包括 models.aliases 和 auth-profiles）
  ipcMain.handle('agent:syncApiConfig', async (_, params: {
    agentId: string;
    provider: string;
    apiKey: string;
    baseUrl: string;
    model: string;
  }) => {
    try {
      const { agentId, provider, apiKey, baseUrl, model } = params;
      
      // 1. 更新 openclaw.json 配置
      const config = readConfig();
      
      // ✅ 使用正确的 OpenClaw models.providers 格式
      if (!config.models) {
        config.models = { providers: {} };
      }
      if (!config.models.providers) {
        config.models.providers = {};
      }
      
      // 创建 provider 名称
      const providerName = provider === 'custom' ? 'custom-api' : provider;
      
      // ✅ 正确的 provider 配置格式（必须包含 api 和 models 数组）
      config.models.providers[providerName] = {
        baseUrl: baseUrl.replace(/\/$/, ''),
        apiKey: apiKey,
        api: 'openai-completions',  // 必需：API 类型
        models: [  // 必需：模型列表数组
          {
            id: model,
            name: model
          }
        ]
      };
      
      // 2. 配置 agents.defaults
      if (!config.agents) {
        config.agents = { defaults: {}, list: [] };
      }
      if (!config.agents.defaults) {
        config.agents.defaults = {};
      }
      
      // ✅ 在 agents.defaults.models 中注册模型
      if (!config.agents.defaults.models) {
        config.agents.defaults.models = {};
      }
      
      // 格式：'provider/model'
      const modelRef = `${providerName}/${model}`;
      config.agents.defaults.models[modelRef] = {
        alias: provider === 'custom' ? 'custom' : provider
      };
      
      // ✅ 设置为 primary 模型
      if (!config.agents.defaults.model) {
        config.agents.defaults.model = {};
      }
      config.agents.defaults.model.primary = modelRef;
      
      // 写入配置
      writeConfig(config);
      
      console.log(`API config synced for agent ${agentId}:`, {
        provider: providerName,
        model: modelRef,
        baseUrl: baseUrl
      });
      
      return { 
        success: true, 
        message: 'API config synced successfully', 
        modelRef: modelRef 
      };
    } catch (e: any) {
      console.error('Failed to sync API config:', e);
      return { success: false, error: e.message };
    }
  });
  
  // 解析 doctor 输出，提取详细检查项
  function parseDoctorOutput(stdout: string, stderr: string, exitCode: number | null) {
    const combined = stdout + '\n' + stderr;
    // 清理 ANSI 转义码
    const cleanCombined = combined.replace(/\x1b\[[0-9;]*m/g, '');
    const lines = cleanCombined.split('\n').filter(l => l.trim());
    
    const items: Array<{ label: string; status: 'ok' | 'warning' | 'error'; detail: string }> = [];
    const warningKeywords = ['warning', 'warn', '⚠', 'missing', 'not found', 'not configured', 'deprecated', 'outdated', 'skipped'];
    const errorKeywords = ['error', 'err', '❌', 'fail', 'fatal', 'invalid', 'cannot', 'unable', 'not installed'];
    const okKeywords = ['✓', '✔', '√', 'ok', 'pass', 'healthy', 'valid', 'found', '✅', 'success'];
    const skipKeywords = ['openclaw doctor', 'running', '---', '===', 'checking'];
    
    for (const line of lines) {
      const lower = line.toLowerCase().trim();
      if (!lower) continue;
      if (skipKeywords.some(k => lower.startsWith(k))) continue;
      
      let status: 'ok' | 'warning' | 'error' = 'ok';
      
      if (errorKeywords.some(k => lower.includes(k))) {
        status = 'error';
      } else if (warningKeywords.some(k => lower.includes(k))) {
        status = 'warning';
      } else if (okKeywords.some(k => lower.includes(k))) {
        status = 'ok';
      }
      
      // 尝试提取标签和详情
      const colonIdx = line.indexOf(':');
      let label = line.trim();
      let detail = '';
      if (colonIdx > 0 && colonIdx < 60) {
        label = line.substring(0, colonIdx).trim();
        detail = line.substring(colonIdx + 1).trim();
      }
      
      if (label) {
        items.push({ label, status, detail });
      }
    }
    
    // 如果没有解析到任何项目，创建一个总结项
    if (items.length === 0) {
      if (exitCode === 0) {
        items.push({ label: '系统检查', status: 'ok', detail: '所有检查项通过' });
      } else {
        items.push({ label: '系统检查', status: 'error', detail: stdout.trim() || stderr.trim() || '检查失败' });
      }
    }
    
    const hasErrors = items.some(i => i.status === 'error');
    const hasWarnings = items.some(i => i.status === 'warning');
    
    let overallStatus: 'healthy' | 'warning' | 'error' = 'healthy';
    if (hasErrors || (exitCode !== null && exitCode !== 0)) overallStatus = 'error';
    else if (hasWarnings) overallStatus = 'warning';
    
    return { items, overallStatus, hasErrors, hasWarnings };
  }
  
  // 运行健康检查（openclaw doctor）- 增强版，解析详细输出
  ipcMain.handle('doctor:run', async () => {
    return new Promise((resolve) => {
      try {
        const openclawPath = getOpenClawPath();
        
        if (!fs.existsSync(openclawPath)) {
          resolve({ 
            success: false, 
            error: 'OpenClaw not found', 
            parsed: { 
              items: [{ label: 'OpenClaw', status: 'error', detail: '未找到 OpenClaw 安装' }], 
              overallStatus: 'error', hasErrors: true, hasWarnings: false 
            } 
          });
          return;
        }
        
        const doctorProcess = spawn(process.execPath, [
          '--experimental-modules',
          openclawPath,
          'doctor'
        ], {
          cwd: OPENCLAW_HOME,
          env: {
            ...process.env,
            NODE_PATH: isDev
              ? path.join(__dirname, '../../node_modules')
              : path.join(process.resourcesPath, 'app.asar.unpacked/node_modules'),
            OPENCLAW_HOME: OPENCLAW_HOME,
            ELECTRON_RUN_AS_NODE: '1'
          },
          stdio: ['pipe', 'pipe', 'pipe']
        });
        
        let stdout = '';
        let stderr = '';
        
        doctorProcess.stdout?.on('data', (data) => {
          stdout += data.toString();
        });
        
        doctorProcess.stderr?.on('data', (data) => {
          stderr += data.toString();
        });
        
        doctorProcess.on('close', (code) => {
          const parsed = parseDoctorOutput(stdout, stderr, code);
          resolve({
            success: code === 0,
            output: stdout,
            errors: stderr,
            exitCode: code,
            parsed
          });
        });
        
        doctorProcess.on('error', (err) => {
          resolve({ 
            success: false, 
            error: err.message, 
            parsed: { 
              items: [{ label: '进程错误', status: 'error', detail: err.message }], 
              overallStatus: 'error', hasErrors: true, hasWarnings: false 
            } 
          });
        });
        
        // 超时处理
        setTimeout(() => {
          if (!doctorProcess.killed) {
            doctorProcess.kill('SIGTERM');
            resolve({ 
              success: false, 
              error: 'Doctor command timed out', 
              parsed: { 
                items: [{ label: '超时', status: 'error', detail: '健康检查超时（30秒）' }], 
                overallStatus: 'error', hasErrors: true, hasWarnings: false 
              } 
            });
          }
        }, 30000);
        
      } catch (e: any) {
        resolve({ 
          success: false, 
          error: e.message, 
          parsed: { 
            items: [{ label: '异常', status: 'error', detail: e.message }], 
            overallStatus: 'error', hasErrors: true, hasWarnings: false 
          } 
        });
      }
    });
  });
  
  // 一键修复（openclaw doctor --fix）
  ipcMain.handle('doctor:fix', async () => {
    return new Promise((resolve) => {
      try {
        const openclawPath = getOpenClawPath();
        
        if (!fs.existsSync(openclawPath)) {
          resolve({ success: false, error: 'OpenClaw not found' });
          return;
        }
        
        const fixProcess = spawn(process.execPath, [
          '--experimental-modules',
          openclawPath,
          'doctor',
          '--fix'
        ], {
          cwd: OPENCLAW_HOME,
          env: {
            ...process.env,
            NODE_PATH: isDev
              ? path.join(__dirname, '../../node_modules')
              : path.join(process.resourcesPath, 'app.asar.unpacked/node_modules'),
            OPENCLAW_HOME: OPENCLAW_HOME,
            ELECTRON_RUN_AS_NODE: '1'
          },
          stdio: ['pipe', 'pipe', 'pipe']
        });
        
        let stdout = '';
        let stderr = '';
        
        fixProcess.stdout?.on('data', (data) => {
          stdout += data.toString();
          mainWindow?.webContents.send('doctor:fixLog', { type: 'stdout', message: data.toString() });
        });
        
        fixProcess.stderr?.on('data', (data) => {
          stderr += data.toString();
          mainWindow?.webContents.send('doctor:fixLog', { type: 'stderr', message: data.toString() });
        });
        
        fixProcess.on('close', (code) => {
          resolve({
            success: code === 0,
            output: stdout,
            errors: stderr,
            exitCode: code
          });
        });
        
        fixProcess.on('error', (err) => {
          resolve({ success: false, error: err.message });
        });
        
        // 修复超时 60 秒
        setTimeout(() => {
          if (!fixProcess.killed) {
            fixProcess.kill('SIGTERM');
            resolve({ success: false, error: '修复命令超时（60秒）' });
          }
        }, 60000);
        
      } catch (e: any) {
        resolve({ success: false, error: e.message });
      }
    });
  });
  
  // 对话代理（通过主进程转发请求到 Gateway，避免 CORS 问题）
  ipcMain.handle('chat:send', async (_, params: {
    messages: Array<{ role: string; content: string }>;
    agentId: string;
    stream?: boolean;
  }) => {
    try {
      const { messages, agentId, stream } = params;
      
      // 读取 Gateway Token
      const config = readConfig();
      const token = config?.gateway?.auth?.token;
      const port = config?.gateway?.port || 18789;
      
      if (!token) {
        return { success: false, error: 'Gateway Token 未配置，请确保 Gateway 已启动' };
      }
      
      const url = `http://127.0.0.1:${port}/v1/chat/completions`;
      
      console.log('[chat:send] Sending to Gateway:', { url, agentId, messageCount: messages.length });
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'x-openclaw-agent-id': agentId
        },
        body: JSON.stringify({
          model: `openclaw:${agentId}`,
          messages: messages,
          stream: false
        })
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('[chat:send] Gateway error:', errorText);
        return { success: false, error: `Gateway 请求失败 (${response.status}): ${errorText}` };
      }
      
      const text = await response.text();
      
      // 检查是否是 JSON
      if (text.startsWith('<!DOCTYPE') || text.startsWith('<html') || text.startsWith('<')) {
        return { success: false, error: 'Gateway 返回了 HTML 而非 JSON' };
      }
      
      try {
        const data = JSON.parse(text);
        const content = data.choices?.[0]?.message?.content || '无响应';
        return { success: true, content };
      } catch (parseError) {
        return { success: false, error: 'JSON 解析失败: ' + text.substring(0, 200) };
      }
      
    } catch (e: any) {
      console.error('[chat:send] Error:', e);
      return { success: false, error: e.message };
    }
  });
  
  // 模型测试
  ipcMain.handle('models:test', async (_, baseUrl, apiKey, model) => {
    try {
      const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
      const startTime = Date.now();
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'Hello, please respond with a brief greeting.' }],
          max_tokens: 50
        })
      });
      
      const latency = Date.now() - startTime;
      
      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}`, latency };
      }
      
      const text = await response.text();
      
      // 检查是否是 JSON
      if (text.startsWith('<!DOCTYPE') || text.startsWith('<html') || text.startsWith('<')) {
        return { success: false, error: 'API 返回了 HTML 而非 JSON，请检查 API 地址', latency };
      }
      
      try {
        const data = JSON.parse(text);
        const reply = data.choices?.[0]?.message?.content || '';
        return { success: true, latency, reply };
      } catch (parseError) {
        return { success: false, error: 'JSON 解析失败: ' + text.substring(0, 100), latency };
      }
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  });
}

// 应用生命周期
app.whenReady().then(() => {
  ensureConfigDir();
  setupIpcHandlers();
  createWindow();
  
  // 启动时检查 OpenClaw
  const openclawStatus = checkOpenClawInstalled();
  console.log('OpenClaw status:', openclawStatus);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // 关闭窗口时停止 Gateway
  if (gatewayProcess) {
    gatewayProcess.kill('SIGTERM');
  }
  
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (gatewayProcess) {
    gatewayProcess.kill('SIGTERM');
  }
});
