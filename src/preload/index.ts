import { contextBridge, ipcRenderer } from 'electron';

// 暴露给渲染进程的 API
contextBridge.exposeInMainWorld('electronAPI', {
  // 配置
  config: {
    read: () => ipcRenderer.invoke('config:read'),
    write: (config: any) => ipcRenderer.invoke('config:write', config),
    save: (config: any) => ipcRenderer.invoke('config:write', config)  // save 是 write 的别名
  },
  
  // Gateway 控制
  gateway: {
    start: () => ipcRenderer.invoke('gateway:start'),
    stop: () => ipcRenderer.invoke('gateway:stop'),
    status: () => ipcRenderer.invoke('gateway:status'),
    onLog: (callback: (data: any) => void) => {
      ipcRenderer.on('gateway:log', (_, data) => callback(data));
    },
    onStatus: (callback: (data: any) => void) => {
      ipcRenderer.on('gateway:status', (_, data) => callback(data));
    }
  },
  
  // OpenClaw 信息
  openclaw: {
    check: () => ipcRenderer.invoke('openclaw:check')
  },
  
  // Auth Profile（API Key 存储）
  auth: {
    saveProfile: (agentId: string, provider: string, apiKey: string, baseUrl?: string) => 
      ipcRenderer.invoke('auth:saveProfile', agentId, provider, apiKey, baseUrl)
  },
  
  // Agent 配置
  agent: {
    syncApiConfig: (params: {
      agentId: string;
      provider: string;
      apiKey: string;
      baseUrl: string;
      model: string;
    }) => ipcRenderer.invoke('agent:syncApiConfig', params)
  },
  
  // 对话（通过主进程代理，避免 CORS）
  chat: {
    send: (params: {
      messages: Array<{ role: string; content: string }>;
      agentId: string;
      stream?: boolean;
    }) => ipcRenderer.invoke('chat:send', params)
  },
  
  // 健康检查
  doctor: {
    run: () => ipcRenderer.invoke('doctor:run'),
    fix: () => ipcRenderer.invoke('doctor:fix'),
    onFixLog: (callback: (data: any) => void) => {
      ipcRenderer.on('doctor:fixLog', (_, data) => callback(data));
    }
  },
  
  // 文件操作
  file: {
    read: (path: string) => ipcRenderer.invoke('file:read', path),
    write: (path: string, content: string) => ipcRenderer.invoke('file:write', path, content),
    exists: (path: string) => ipcRenderer.invoke('file:exists', path)
  },
  
  // 目录操作
  dir: {
    list: (path: string) => ipcRenderer.invoke('dir:list', path)
  },
  
  // 系统
  system: {
    platform: () => ipcRenderer.invoke('system:platform'),
    openclawHome: () => ipcRenderer.invoke('system:openclawHome'),
    openPath: (path: string) => ipcRenderer.invoke('shell:openPath', path)
  },
  
  // 模型
  models: {
    detect: (baseUrl: string, apiKey: string) => ipcRenderer.invoke('models:detect', baseUrl, apiKey),
    test: (baseUrl: string, apiKey: string, model: string) => ipcRenderer.invoke('models:test', baseUrl, apiKey, model)
  },
  
  // ClawHub 技能市场
  clawhub: {
    fetchSkills: (cursor?: string) => ipcRenderer.invoke('clawhub:fetchSkills', cursor),
    installSkill: (slug: string) => ipcRenderer.invoke('clawhub:installSkill', slug),
    uninstallSkill: (slug: string) => ipcRenderer.invoke('clawhub:uninstallSkill', slug),
    onInstallLog: (callback: (data: any) => void) => {
      ipcRenderer.on('skill:installLog', (_, data) => callback(data));
    }
  }
});

// TypeScript 类型声明
declare global {
  interface Window {
    electronAPI: {
      config: {
        read: () => Promise<any>;
        write: (config: any) => Promise<boolean>;
        save: (config: any) => Promise<boolean>;
      };
      gateway: {
        start: () => Promise<{ success: boolean; message: string }>;
        stop: () => Promise<{ success: boolean; message: string }>;
        status: () => Promise<{ running: boolean }>;
        onLog: (callback: (data: { type: string; message: string }) => void) => void;
        onStatus: (callback: (data: { running: boolean; code?: number }) => void) => void;
      };
      openclaw: {
        check: () => Promise<{ installed: boolean; path: string; version?: string }>;
      };
      auth: {
        saveProfile: (agentId: string, provider: string, apiKey: string, baseUrl?: string) => 
          Promise<{ success: boolean; message?: string; error?: string }>;
      };
      agent: {
        syncApiConfig: (params: {
          agentId: string;
          provider: string;
          apiKey: string;
          baseUrl: string;
          model: string;
        }) => Promise<{ success: boolean; message?: string; aliasName?: string; error?: string }>;
      };
      chat: {
        send: (params: {
          messages: Array<{ role: string; content: string }>;
          agentId: string;
          stream?: boolean;
        }) => Promise<{ success: boolean; content?: string; error?: string }>;
      };
      doctor: {
        run: () => Promise<{ success: boolean; output?: string; errors?: string; exitCode?: number; error?: string; parsed?: { items: Array<{ label: string; status: 'ok' | 'warning' | 'error'; detail: string }>; overallStatus: 'healthy' | 'warning' | 'error'; hasErrors: boolean; hasWarnings: boolean } }>;
        fix: () => Promise<{ success: boolean; output?: string; errors?: string; exitCode?: number; error?: string }>;
        onFixLog: (callback: (data: { type: string; message: string }) => void) => void;
      };
      file: {
        read: (path: string) => Promise<{ success: boolean; content?: string; error?: string }>;
        write: (path: string, content: string) => Promise<{ success: boolean; error?: string }>;
        exists: (path: string) => Promise<boolean>;
      };
      dir: {
        list: (path: string) => Promise<{ success: boolean; files?: string[]; error?: string }>;
      };
      system: {
        platform: () => Promise<string>;
        openclawHome: () => Promise<string>;
        openPath: (path: string) => Promise<void>;
      };
      models: {
        detect: (baseUrl: string, apiKey: string) => Promise<{ success: boolean; models?: string[]; error?: string }>;
        test: (baseUrl: string, apiKey: string, model: string) => Promise<{ success: boolean; latency?: number; reply?: string; error?: string }>;
      };
      clawhub: {
        fetchSkills: (cursor?: string) => Promise<{ success: boolean; items?: any[]; nextCursor?: string; error?: string }>;
        installSkill: (slug: string) => Promise<{ success: boolean; message?: string; error?: string }>;
        uninstallSkill: (slug: string) => Promise<{ success: boolean; message?: string; error?: string }>;
        onInstallLog: (callback: (data: { type: string; message: string }) => void) => void;
      };
    };
  }
}

export {};
