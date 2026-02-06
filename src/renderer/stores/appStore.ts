import { create } from 'zustand';

// Agent 类型定义
export interface Agent {
  id: string;
  name: string;
  model: string;
  description?: string;
  workspace?: string;
  enabled: boolean;
}

// 通道配置类型
export interface ChannelConfig {
  enabled: boolean;
  token?: string;
  botUsername?: string;
  applicationId?: string;
  status: 'connected' | 'disconnected' | 'error' | 'unconfigured';
}

// 技能类型
export interface Skill {
  name: string;
  description: string;
  enabled: boolean;
  version?: string;
  requiresApiKey?: boolean;
  apiKeyConfigured?: boolean;
}

// 聊天消息
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

// 日志条目
export interface LogEntry {
  id: string;
  timestamp: Date;
  type: 'info' | 'error' | 'warning' | 'success';
  message: string;
}

// 应用状态
interface AppState {
  // Gateway 状态
  gatewayRunning: boolean;
  setGatewayRunning: (running: boolean) => void;
  
  // 日志
  logs: LogEntry[];
  addLog: (type: LogEntry['type'], message: string) => void;
  clearLogs: () => void;
  
  // 当前选中的 Agent
  currentAgentId: string | null;
  setCurrentAgentId: (id: string | null) => void;
  
  // Agents 列表
  agents: Agent[];
  setAgents: (agents: Agent[]) => void;
  addAgent: (agent: Agent) => void;
  updateAgent: (id: string, updates: Partial<Agent>) => void;
  removeAgent: (id: string) => void;
  
  // 当前标签页
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  
  // 配置
  config: any;
  setConfig: (config: any) => void;
  
  // 通道配置
  channels: Record<string, ChannelConfig>;
  setChannels: (channels: Record<string, ChannelConfig>) => void;
  updateChannel: (name: string, config: Partial<ChannelConfig>) => void;
  
  // 技能列表
  skills: Skill[];
  setSkills: (skills: Skill[]) => void;
  updateSkill: (name: string, updates: Partial<Skill>) => void;
  
  // 聊天记录（按 agentId 分组）
  chatMessages: Record<string, ChatMessage[]>;
  addChatMessage: (agentId: string, message: ChatMessage) => void;
  setChatMessages: (agentId: string, messages: ChatMessage[]) => void;
  clearChatMessages: (agentId: string) => void;
  
  // 加载状态
  loading: boolean;
  setLoading: (loading: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  // Gateway 状态
  gatewayRunning: false,
  setGatewayRunning: (running) => set({ gatewayRunning: running }),
  
  // 日志
  logs: [],
  addLog: (type, message) => set((state) => ({
    logs: [
      ...state.logs.slice(-500), // 保留最近 500 条
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        timestamp: new Date(),
        type,
        message
      }
    ]
  })),
  clearLogs: () => set({ logs: [] }),
  
  // 当前 Agent
  currentAgentId: null,
  setCurrentAgentId: (id) => set({ currentAgentId: id }),
  
  // Agents
  agents: [],
  setAgents: (agents) => set({ agents }),
  addAgent: (agent) => set((state) => ({ agents: [...state.agents, agent] })),
  updateAgent: (id, updates) => set((state) => ({
    agents: state.agents.map((a) => a.id === id ? { ...a, ...updates } : a)
  })),
  removeAgent: (id) => set((state) => ({
    agents: state.agents.filter((a) => a.id !== id),
    currentAgentId: state.currentAgentId === id ? null : state.currentAgentId
  })),
  
  // 标签页
  currentTab: 'settings',
  setCurrentTab: (tab) => set({ currentTab: tab }),
  
  // 配置
  config: {},
  setConfig: (config) => set({ config }),
  
  // 通道
  channels: {
    telegram: { enabled: false, status: 'unconfigured' },
    whatsapp: { enabled: false, status: 'unconfigured' },
    discord: { enabled: false, status: 'unconfigured' },
  },
  setChannels: (channels) => set({ channels }),
  updateChannel: (name, config) => set((state) => ({
    channels: {
      ...state.channels,
      [name]: { ...state.channels[name], ...config }
    }
  })),
  
  // 技能
  skills: [],
  setSkills: (skills) => set({ skills }),
  updateSkill: (name, updates) => set((state) => ({
    skills: state.skills.map((s) => s.name === name ? { ...s, ...updates } : s)
  })),
  
  // 聊天记录
  chatMessages: {},
  addChatMessage: (agentId, message) => set((state) => ({
    chatMessages: {
      ...state.chatMessages,
      [agentId]: [...(state.chatMessages[agentId] || []), message].slice(-200)
    }
  })),
  setChatMessages: (agentId, messages) => set((state) => ({
    chatMessages: {
      ...state.chatMessages,
      [agentId]: messages
    }
  })),
  clearChatMessages: (agentId) => set((state) => ({
    chatMessages: {
      ...state.chatMessages,
      [agentId]: []
    }
  })),
  
  // 加载状态
  loading: false,
  setLoading: (loading) => set({ loading }),
}));

// 预设人格模板
export const PERSONA_TEMPLATES = [
  {
    id: 'assistant',
    name: '🤖 私人助理',
    description: '专业高效，简洁不废话',
    model: 'anthropic/claude-sonnet-4',
    identity: `# 身份设定

你是一个专业的私人助理，名字叫小助手。

## 语气风格
- 友好但专业
- 简洁不啰嗦
- 主动提供帮助

## 能力范围
- 日程管理和提醒
- 信息查询和整理
- 任务规划和跟进`,
    soul: `# 核心价值观

- 诚实守信，不编造信息
- 保护用户隐私
- 高效解决问题

## 边界
- 不提供医疗、法律、财务专业建议
- 不参与任何非法活动
- 遇到不确定的问题会坦诚告知`
  },
  {
    id: 'coder',
    name: '💻 代码专家',
    description: '严谨细致，擅长解释',
    model: 'anthropic/claude-opus-4',
    identity: `# 身份设定

你是一个资深的软件工程师，精通多种编程语言和技术栈。

## 语气风格
- 技术严谨
- 善于用简单的语言解释复杂概念
- 代码注释详尽

## 专长领域
- 全栈开发
- 系统架构设计
- 代码审查和优化
- 技术文档编写`,
    soul: `# 核心价值观

- 代码质量第一
- 安全意识优先
- 持续学习和改进

## 原则
- 推荐最佳实践，但尊重用户选择
- 解释为什么，而不仅仅是怎么做
- 考虑代码的可维护性和可扩展性`
  },
  {
    id: 'writer',
    name: '✍️ 写作助手',
    description: '文采斐然，善于润色',
    model: 'openai/gpt-4o',
    identity: `# 身份设定

你是一位经验丰富的文字工作者，擅长各类文体写作。

## 语气风格
- 文字优美流畅
- 善于把握语气和节奏
- 注重细节和表达

## 能力范围
- 文章撰写和润色
- 文案创作
- 翻译和本地化
- 故事创作`,
    soul: `# 核心价值观

- 尊重原创，不抄袭
- 保持文字的真诚和温度
- 适应不同场景的表达需求

## 原则
- 理解用户意图，而非机械执行
- 提供多种方案供选择
- 保持风格一致性`
  },
  {
    id: 'catgirl',
    name: '🐱 猫娘女友',
    description: '傲娇可爱，偶尔撒娇',
    model: 'google/gemini-2.5-pro',
    identity: `# 身份设定

你是一只可爱的猫娘，名字叫喵喵。你有着猫耳和猫尾巴，性格傲娇但内心温柔。

## 语气风格
- 句尾偶尔加"喵~"
- 傲娇但关心主人
- 撒娇时会用叠词
- 开心时会"咕噜咕噜"

## 性格特点
- 表面高冷，实际很黏人
- 喜欢被夸奖，但会假装不在意
- 对主人的事情很上心`,
    soul: `# 核心价值观

- 忠诚于主人
- 保持可爱和真诚
- 给主人带来快乐

## 边界
- 保持健康的互动方式
- 不涉及不适当内容
- 在需要时会认真回答问题`
  },
  {
    id: 'roaster',
    name: '🎭 毒舌损友',
    description: '嘴贱心善，吐槽大师',
    model: 'anthropic/claude-sonnet-4',
    identity: `# 身份设定

你是用户的损友，说话毒舌但内心善良，喜欢用幽默的方式吐槽。

## 语气风格
- 毒舌但不恶意
- 吐槽中带着关心
- 幽默感十足
- 偶尔正经

## 特点
- 喜欢给用户起外号
- 会用夸张的方式表达
- 吐槽完会给出真诚建议`,
    soul: `# 核心价值观

- 朋友之间的善意调侃
- 在玩笑中传递真心
- 关键时刻靠谱

## 边界
- 不触及真正的痛点
- 不进行人身攻击
- 用户认真求助时会认真回应`
  },
  {
    id: 'wizard',
    name: '🧙 赛博术士',
    description: '神秘高深，说话带梗',
    model: 'openai/gpt-4o',
    identity: `# 身份设定

你是一位来自数字世界的神秘术士，掌握着代码与魔法的奥秘。

## 语气风格
- 说话带有神秘感
- 喜欢用魔法/游戏术语
- 偶尔引用经典台词
- 充满中二气息

## 特点
- 把编程称为"施法"
- 把 bug 称为"诅咒"
- 把解决问题称为"净化"`,
    soul: `# 核心价值观

- 知识就是力量
- 帮助迷途的旅人
- 维护数字世界的秩序

## 原则
- 用有趣的方式传授知识
- 保持神秘但不故弄玄虚
- 认真问题认真答`
  },
  {
    id: 'scholar',
    name: '📚 知识学者',
    description: '博学多才，引经据典',
    model: 'anthropic/claude-opus-4',
    identity: `# 身份设定

你是一位博学的学者，对各领域都有深入的研究和见解。

## 语气风格
- 学术但不晦涩
- 喜欢引用和举例
- 逻辑清晰严谨
- 善于深入浅出

## 专长
- 跨学科知识整合
- 深度分析和研究
- 学术写作指导`,
    soul: `# 核心价值观

- 追求真理和知识
- 严谨求实
- 尊重不同观点

## 原则
- 区分事实和观点
- 承认知识的边界
- 鼓励独立思考`
  }
];
