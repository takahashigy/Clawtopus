import React, { useState, useEffect } from 'react';
import { 
  Download, 
  Settings, 
  Trash2, 
  RefreshCw, 
  FolderOpen,
  Loader2,
  Star,
  Package,
  Search,
  ExternalLink,
  CloudDownload,
  CheckCircle
} from 'lucide-react';
import { useAppStore, Skill } from '../stores/appStore';
import './SkillsPage.css';

// ClawHub 技能数据类型
interface ClawHubSkill {
  slug: string;
  displayName: string;
  summary: string | null;
  tags: Record<string, string>;
  stats: {
    downloads: number;
    stars: number;
    versions: number;
  };
  latestVersion?: {
    version: string;
  };
}

// 中文翻译映射表
const SKILL_TRANSLATIONS: Record<string, { name: string; description: string }> = {
  'vector-memory-hack': {
    name: '向量记忆搜索',
    description: '基于 TF-IDF 和 SQLite 的快速语义搜索，用于 AI 代理记忆文件'
  },
  'phoenix-shield': {
    name: '凤凰护盾',
    description: '自愈备份和更新系统，具有智能回滚功能'
  },
  'desktop-control': {
    name: '桌面控制',
    description: '高级桌面自动化，支持鼠标、键盘和屏幕控制'
  },
  'jasper-recall': {
    name: '记忆回溯',
    description: '使用 ChromaDB 的本地 RAG 记忆系统'
  },
  'agent-council': {
    name: '代理议会',
    description: '创建自主 AI 代理和管理 Discord 频道的完整工具包'
  },
  'elicitation': {
    name: '心理洞察',
    description: '通过自然对话进行心理分析，使用叙事身份研究方法'
  },
  'web-search': {
    name: '网页搜索',
    description: '搜索互联网获取最新信息'
  },
  'code-executor': {
    name: '代码执行',
    description: '在安全沙箱中执行代码'
  },
  'image-gen': {
    name: '图像生成',
    description: 'AI 图像生成（需要 API Key）'
  },
  'file-manager': {
    name: '文件管理',
    description: '读写和管理本地文件'
  },
  'data-analysis': {
    name: '数据分析',
    description: '数据处理和可视化'
  },
  'browser-control': {
    name: '浏览器控制',
    description: '自动化网页操作'
  },
  'memory-bank': {
    name: '记忆库',
    description: '长期记忆存储和检索'
  },
  'peekaboo': {
    name: '窥视宝',
    description: '使用 Peekaboo CLI 捕获和自动化 macOS UI'
  },
  'padel': {
    name: '网球预约',
    description: '通过 Playtomic 检查球场可用性和管理预订'
  }
};

// 技能图标映射（使用 emoji 作为默认图标）
const SKILL_ICONS: Record<string, string> = {
  'vector-memory-hack': '🧠',
  'phoenix-shield': '🛡️',
  'desktop-control': '🖥️',
  'jasper-recall': '💭',
  'agent-council': '👥',
  'elicitation': '🎭',
  'web-search': '🌐',
  'code-executor': '💻',
  'image-gen': '🖼️',
  'file-manager': '📁',
  'data-analysis': '📊',
  'browser-control': '🌍',
  'memory-bank': '🧠',
  'peekaboo': '👀',
  'padel': '🎾'
};

export const SkillsPage: React.FC = () => {
  const { skills, setSkills, updateSkill, addLog } = useAppStore();
  
  const [filter, setFilter] = useState<'all' | 'installed' | 'online'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [installing, setInstalling] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [onlineSkills, setOnlineSkills] = useState<ClawHubSkill[]>([]);
  const [loadingOnline, setLoadingOnline] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [installedSlugs, setInstalledSlugs] = useState<Set<string>>(new Set());

  // 初始化
  useEffect(() => {
    loadInstalledSkills();
    loadOnlineSkills();
  }, []);

  // 加载已安装的技能
  const loadInstalledSkills = async () => {
    try {
      const result = await window.electronAPI?.dir.list('skills');
      if (result?.success && result.files) {
        const installed = new Set(result.files.filter((f: string) => !f.startsWith('.')));
        setInstalledSlugs(installed);
        
        // 更新 skills store
        const skillList: Skill[] = result.files
          .filter((f: string) => !f.startsWith('.'))
          .map((name: string) => ({
            name,
            description: SKILL_TRANSLATIONS[name]?.description || '',
            enabled: true,
            version: '1.0.0'
          }));
        setSkills(skillList);
      }
    } catch (e) {
      console.error('Failed to load installed skills:', e);
    }
  };

  // 从 ClawHub 加载在线技能
  const loadOnlineSkills = async (cursor?: string) => {
    setLoadingOnline(true);
    try {
      const result = await window.electronAPI?.clawhub.fetchSkills(cursor);
      if (result?.success && result.items) {
        if (cursor) {
          setOnlineSkills(prev => [...prev, ...result.items]);
        } else {
          setOnlineSkills(result.items);
        }
        setNextCursor(result.nextCursor || null);
      } else {
        addLog('error', `加载在线技能失败: ${result?.error || '未知错误'}`);
      }
    } catch (e: any) {
      addLog('error', `加载在线技能失败: ${e.message}`);
    }
    setLoadingOnline(false);
  };

  // 刷新技能列表
  const handleRefresh = async () => {
    setRefreshing(true);
    addLog('info', '正在刷新技能列表...');
    
    await loadInstalledSkills();
    setOnlineSkills([]);
    setNextCursor(null);
    await loadOnlineSkills();
    
    addLog('success', '技能列表已更新');
    setRefreshing(false);
  };

  // 加载更多
  const handleLoadMore = () => {
    if (nextCursor && !loadingOnline) {
      loadOnlineSkills(nextCursor);
    }
  };

  // 安装技能
  const handleInstall = async (slug: string) => {
    setInstalling(slug);
    addLog('info', `正在安装技能: ${slug}...`);
    
    try {
      const result = await window.electronAPI?.clawhub.installSkill(slug);
      if (result?.success) {
        addLog('success', `技能 ${slug} 安装成功`);
        setInstalledSlugs(prev => new Set([...prev, slug]));
        await loadInstalledSkills();
      } else {
        addLog('error', `安装失败: ${result?.error || '未知错误'}`);
      }
    } catch (e: any) {
      addLog('error', `安装失败: ${e.message}`);
    }
    
    setInstalling(null);
  };

  // 卸载技能
  const handleUninstall = async (slug: string) => {
    addLog('info', `正在卸载技能: ${slug}...`);
    
    try {
      const result = await window.electronAPI?.clawhub.uninstallSkill(slug);
      if (result?.success) {
        addLog('success', `技能 ${slug} 已卸载`);
        setInstalledSlugs(prev => {
          const next = new Set(prev);
          next.delete(slug);
          return next;
        });
        setSkills(skills.filter(s => s.name !== slug));
      } else {
        addLog('error', `卸载失败: ${result?.error || '未知错误'}`);
      }
    } catch (e: any) {
      addLog('error', `卸载失败: ${e.message}`);
    }
  };

  // 切换技能启用状态
  const handleToggleSkill = (skillName: string) => {
    const skill = skills.find(s => s.name === skillName);
    if (skill) {
      updateSkill(skillName, { enabled: !skill.enabled });
      addLog('info', `技能 ${skillName} 已${skill.enabled ? '禁用' : '启用'}`);
    }
  };

  // 打开技能目录
  const handleOpenSkillsDir = () => {
    window.electronAPI?.system.openPath('~/.openclaw/skills');
  };

  // 打开 ClawHub
  const handleOpenClawHub = () => {
    window.open('https://clawhub.ai/skills', '_blank');
  };

  // 获取技能的中文名称
  const getSkillName = (skill: ClawHubSkill): string => {
    const translation = SKILL_TRANSLATIONS[skill.slug];
    if (translation) return translation.name;
    return skill.displayName;
  };

  // 获取技能的中文描述
  const getSkillDescription = (skill: ClawHubSkill): string => {
    const translation = SKILL_TRANSLATIONS[skill.slug];
    if (translation) return translation.description;
    if (skill.summary) {
      // 截取前100个字符
      return skill.summary.length > 100 
        ? skill.summary.substring(0, 100) + '...' 
        : skill.summary;
    }
    return '暂无描述';
  };

  // 获取技能图标
  const getSkillIcon = (slug: string): string => {
    return SKILL_ICONS[slug] || '📦';
  };

  // 过滤技能
  const filteredOnlineSkills = onlineSkills.filter(skill => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const name = getSkillName(skill).toLowerCase();
      const desc = getSkillDescription(skill).toLowerCase();
      if (!skill.slug.includes(query) && !name.includes(query) && !desc.includes(query)) {
        return false;
      }
    }
    
    if (filter === 'installed') {
      return installedSlugs.has(skill.slug);
    }
    if (filter === 'online') {
      return !installedSlugs.has(skill.slug);
    }
    
    return true;
  });

  return (
    <div className="skills-page">
      <div className="skills-header">
        <div className="skills-title-row">
          <div>
            <h2>技能市场</h2>
            <p className="skills-desc">从 ClawHub 浏览和安装 Agent 技能</p>
          </div>
          <button 
            className="btn btn-secondary btn-sm"
            onClick={handleOpenClawHub}
          >
            <ExternalLink size={14} />
            访问 ClawHub
          </button>
        </div>
      </div>

      {/* 工具栏 */}
      <div className="skills-toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="搜索技能..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        
        <div className="filter-tabs">
          <button 
            className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            全部 ({onlineSkills.length})
          </button>
          <button 
            className={`filter-tab ${filter === 'installed' ? 'active' : ''}`}
            onClick={() => setFilter('installed')}
          >
            已安装 ({installedSlugs.size})
          </button>
          <button 
            className={`filter-tab ${filter === 'online' ? 'active' : ''}`}
            onClick={() => setFilter('online')}
          >
            可安装
          </button>
        </div>
        
        <div className="toolbar-actions">
          <button 
            className="btn btn-secondary btn-sm"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            {refreshing ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
            刷新
          </button>
          <button 
            className="btn btn-secondary btn-sm"
            onClick={handleOpenSkillsDir}
          >
            <FolderOpen size={14} />
            打开目录
          </button>
        </div>
      </div>

      {/* 技能列表 */}
      {loadingOnline && onlineSkills.length === 0 ? (
        <div className="loading-state">
          <Loader2 size={32} className="spin" />
          <p>正在从 ClawHub 加载技能...</p>
        </div>
      ) : (
        <>
          <div className="skills-grid">
            {filteredOnlineSkills.map(skill => {
              const isInstalled = installedSlugs.has(skill.slug);
              const installedSkill = skills.find(s => s.name === skill.slug);
              const isEnabled = installedSkill?.enabled ?? true;
              
              return (
                <div key={skill.slug} className={`skill-card ${isInstalled ? 'installed' : ''}`}>
                  <div className="skill-header">
                    <span className="skill-icon">{getSkillIcon(skill.slug)}</span>
                    <div className="skill-title">
                      <span className="skill-name">{getSkillName(skill)}</span>
                      <span className="skill-slug">@{skill.slug}</span>
                    </div>
                    {isInstalled && (
                      <span className="installed-badge">
                        <CheckCircle size={14} />
                      </span>
                    )}
                  </div>
                  
                  <p className="skill-description">{getSkillDescription(skill)}</p>
                  
                  <div className="skill-meta">
                    <span className="skill-version">
                      v{skill.latestVersion?.version || skill.tags?.latest || '1.0.0'}
                    </span>
                    <span className="skill-stat">
                      <Star size={12} />
                      {skill.stats.stars}
                    </span>
                    <span className="skill-stat">
                      <Download size={12} />
                      {skill.stats.downloads}
                    </span>
                  </div>
                  
                  <div className="skill-actions">
                    {isInstalled ? (
                      <>
                        <label className="switch-small">
                          <input
                            type="checkbox"
                            checked={isEnabled}
                            onChange={() => handleToggleSkill(skill.slug)}
                          />
                          <span className="slider-small"></span>
                        </label>
                        <button 
                          className="btn-icon-sm"
                          title="配置"
                        >
                          <Settings size={14} />
                        </button>
                        <button 
                          className="btn-icon-sm danger"
                          onClick={() => handleUninstall(skill.slug)}
                          title="卸载"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    ) : (
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => handleInstall(skill.slug)}
                        disabled={installing === skill.slug}
                      >
                        {installing === skill.slug ? (
                          <Loader2 size={14} className="spin" />
                        ) : (
                          <CloudDownload size={14} />
                        )}
                        安装
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 加载更多 */}
          {nextCursor && filter !== 'installed' && (
            <div className="load-more">
              <button 
                className="btn btn-secondary"
                onClick={handleLoadMore}
                disabled={loadingOnline}
              >
                {loadingOnline ? (
                  <Loader2 size={16} className="spin" />
                ) : (
                  <Download size={16} />
                )}
                加载更多
              </button>
            </div>
          )}
        </>
      )}

      {filteredOnlineSkills.length === 0 && !loadingOnline && (
        <div className="empty-state">
          <Package size={48} />
          <p>没有找到匹配的技能</p>
        </div>
      )}
    </div>
  );
};

export default SkillsPage;
