import React, { useState, useEffect } from 'react';
import { Settings, User, Zap, MessageSquare, FileText, CheckCircle, Package, MessageCircle, Loader2 } from 'lucide-react';
import { useAppStore } from './stores/appStore';
import { Sidebar } from './components/Sidebar';
import { ControlHeader } from './components/ControlHeader';
import { NewAgentModal } from './components/NewAgentModal';
import { SetupWizard } from './components/SetupWizard';
import { SettingsPage } from './pages/SettingsPage';
import { PersonaPage } from './pages/PersonaPage';
import { ChannelsPage } from './pages/ChannelsPage';
import { SkillsPage } from './pages/SkillsPage';
import { LogsPage } from './pages/LogsPage';
import { ChatPage } from './pages/ChatPage';
import { HelpPage } from './pages/HelpPage';
import './styles/global.css';
import './App.css';

// 标签页配置
const TABS = [
  { id: 'settings', label: '设置', icon: <Settings size={16} /> },
  { id: 'persona', label: '人格', icon: <User size={16} /> },
  { id: 'skills', label: '技能', icon: <Zap size={16} /> },
  { id: 'channels', label: '通道', icon: <MessageSquare size={16} /> },
  { id: 'chat', label: '对话', icon: <MessageCircle size={16} /> },
  { id: 'logs', label: '日志', icon: <FileText size={16} /> },
];

// 健康检查解析结果类型
interface DoctorParsedResult {
  items: Array<{ label: string; status: 'ok' | 'warning' | 'error'; detail: string }>;
  overallStatus: 'healthy' | 'warning' | 'error';
  hasErrors: boolean;
  hasWarnings: boolean;
}

interface HealthCheckResult {
  success: boolean;
  output?: string;
  errors?: string;
  error?: string;
  exitCode?: number;
  parsed?: DoctorParsedResult;
}

function App() {
  const { 
    currentTab, 
    setCurrentTab, 
    setGatewayRunning, 
    addLog,
    setAgents,
    setCurrentAgentId
  } = useAppStore();
  
  const [showNewAgentModal, setShowNewAgentModal] = useState(false);
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const [showHelpPage, setShowHelpPage] = useState(false);
  const [showHealthCheckResult, setShowHealthCheckResult] = useState(false);
  const [healthCheckResult, setHealthCheckResult] = useState<HealthCheckResult | null>(null);
  const [healthCheckLoading, setHealthCheckLoading] = useState(false);
  const [fixRunning, setFixRunning] = useState(false);
  const [fixLog, setFixLog] = useState('');
  const [fixResult, setFixResult] = useState<{ success: boolean; message?: string } | null>(null);
  const [openclawInfo, setOpenclawInfo] = useState<{
    installed: boolean;
    version?: string;
  } | null>(null);

  // 检查是否需要显示首次启动引导
  useEffect(() => {
    const setupComplete = localStorage.getItem('clawtopus_setup_complete');
    if (!setupComplete) {
      setShowSetupWizard(true);
    }
  }, []);

  // 初始化
  useEffect(() => {
    if (!showSetupWizard) {
      initializeApp();
    }
    setupEventListeners();
    setupGatewayListeners();
    
    // 监听修复日志
    window.electronAPI?.doctor.onFixLog((data) => {
      setFixLog(prev => prev + data.message);
    });
    
    return () => {
      window.removeEventListener('openNewAgentModal', handleOpenNewAgentModal);
      window.removeEventListener('openChatPage', handleOpenChatPage);
      window.removeEventListener('openHelpModal', handleOpenHelpModal);
      window.removeEventListener('runHealthCheck', handleRunHealthCheck);
    };
  }, [showSetupWizard]);

  const initializeApp = async () => {
    addLog('info', 'Clawtopus 启动中...');
    
    try {
      // 检查内置 OpenClaw 状态
      const openclawStatus = await window.electronAPI?.openclaw?.check();
      if (openclawStatus) {
        setOpenclawInfo({
          installed: openclawStatus.installed,
          version: openclawStatus.version
        });
        
        if (openclawStatus.installed) {
          addLog('success', `OpenClaw 已内置 (v${openclawStatus.version || 'unknown'})`);
        } else {
          addLog('warning', 'OpenClaw 未找到，请检查安装');
        }
      }
      
      // 检查 Gateway 状态
      const status = await window.electronAPI?.gateway.status();
      setGatewayRunning(status?.running || false);
      
      // 加载配置
      const config = await window.electronAPI?.config.read();
      if (config?.agents?.list) {
        const agents = config.agents.list.map((a: any) => ({
          id: a.id,
          name: a.name || a.id,
          model: a.model?.primary || 'anthropic/claude-sonnet-4',
          description: a.description,
          workspace: a.workspace,
          enabled: a.enabled !== false
        }));
        
        setAgents(agents);
        
        // 选择第一个 Agent
        if (agents.length > 0) {
          setCurrentAgentId(agents[0].id);
        }
      }
      
      addLog('success', '初始化完成');
    } catch (e: any) {
      addLog('error', `初始化失败: ${e.message}`);
    }
  };

  const setupEventListeners = () => {
    window.addEventListener('openNewAgentModal', handleOpenNewAgentModal);
    window.addEventListener('openChatPage', handleOpenChatPage);
    window.addEventListener('openHelpModal', handleOpenHelpModal);
    window.addEventListener('runHealthCheck', handleRunHealthCheck);
  };

  const handleOpenNewAgentModal = () => {
    setShowNewAgentModal(true);
  };

  const handleOpenChatPage = () => {
    setCurrentTab('chat');
  };

  const handleOpenHelpModal = () => {
    setShowHelpPage(true);
  };

  const handleRunHealthCheck = async () => {
    addLog('info', '正在运行健康检查...');
    setHealthCheckResult(null);
    setHealthCheckLoading(true);
    setFixResult(null);
    setFixLog('');
    setShowHealthCheckResult(true);
    
    try {
      const result = await window.electronAPI?.doctor.run();
      const checkResult = result || { success: false, error: '未知错误' };
      setHealthCheckResult(checkResult);
      
      if (checkResult.parsed?.overallStatus === 'healthy') {
        addLog('success', '健康检查完成：系统健康');
      } else if (checkResult.parsed?.overallStatus === 'warning') {
        addLog('warning', `健康检查完成：发现 ${checkResult.parsed.items.filter(i => i.status === 'warning').length} 个警告`);
      } else {
        addLog('warning', `健康检查发现问题: ${checkResult.error || '查看详情'}`);
      }
    } catch (e: any) {
      setHealthCheckResult({ success: false, error: e.message });
      addLog('error', `健康检查失败: ${e.message}`);
    }
    
    setHealthCheckLoading(false);
  };

  // 一键修复
  const handleFix = async () => {
    setFixRunning(true);
    setFixLog('');
    setFixResult(null);
    addLog('info', '正在执行一键修复...');
    
    try {
      const result = await window.electronAPI?.doctor.fix();
      
      if (result?.success) {
        setFixResult({ success: true, message: '修复完成' });
        addLog('success', '一键修复完成');
        
        // 修复完成后自动重新检查
        addLog('info', '正在重新检查...');
        setHealthCheckLoading(true);
        const recheckResult = await window.electronAPI?.doctor.run();
        setHealthCheckResult(recheckResult || { success: false, error: '重新检查失败' });
        setHealthCheckLoading(false);
        
        if (recheckResult?.parsed?.overallStatus === 'healthy') {
          addLog('success', '重新检查完成：所有问题已修复');
        } else {
          addLog('warning', '重新检查完成：仍有部分问题需要手动处理');
        }
      } else {
        setFixResult({ success: false, message: result?.error || '修复失败' });
        addLog('error', `一键修复失败: ${result?.error || '未知错误'}`);
      }
    } catch (e: any) {
      setFixResult({ success: false, message: e.message });
      addLog('error', `一键修复异常: ${e.message}`);
    }
    
    setFixRunning(false);
  };

  const setupGatewayListeners = () => {
    // 监听 Gateway 日志
    window.electronAPI?.gateway.onLog((data) => {
      const type = data.type === 'stderr' ? 'error' : 'info';
      addLog(type, data.message.trim());
    });
    
    // 监听 Gateway 状态变化
    window.electronAPI?.gateway.onStatus((data) => {
      setGatewayRunning(data.running);
      if (!data.running && data.code !== undefined) {
        addLog('warning', `Gateway 进程退出，退出码: ${data.code}`);
      }
    });
  };

  // 首次设置完成
  const handleSetupComplete = () => {
    setShowSetupWizard(false);
    initializeApp();
  };

  // 获取状态图标
  const getStatusIcon = (status: 'ok' | 'warning' | 'error') => {
    switch (status) {
      case 'ok': return '✅';
      case 'warning': return '⚠️';
      case 'error': return '❌';
    }
  };

  // 获取总体状态展示
  const getOverallStatusDisplay = (parsed: DoctorParsedResult) => {
    switch (parsed.overallStatus) {
      case 'healthy':
        return { icon: '✅', text: '系统健康', className: 'success' };
      case 'warning':
        return { icon: '⚠️', text: '存在警告', className: 'warning' };
      case 'error':
        return { icon: '❌', text: '发现问题', className: 'error' };
    }
  };

  // 渲染当前标签页内容
  const renderTabContent = () => {
    switch (currentTab) {
      case 'settings':
        return <SettingsPage />;
      case 'persona':
        return <PersonaPage />;
      case 'skills':
        return <SkillsPage />;
      case 'channels':
        return <ChannelsPage />;
      case 'chat':
        return <ChatPage />;
      case 'logs':
        return <LogsPage />;
      default:
        return <SettingsPage />;
    }
  };

  // 显示首次启动引导
  if (showSetupWizard) {
    return <SetupWizard onComplete={handleSetupComplete} />;
  }

  // 显示帮助页面
  if (showHelpPage) {
    return <HelpPage onClose={() => setShowHelpPage(false)} />;
  }

  return (
    <div className="app">
      <Sidebar />
      
      <main className="main-content">
        <ControlHeader />
        
        {/* OpenClaw 状态提示 */}
        {openclawInfo && (
          <div className={`openclaw-status ${openclawInfo.installed ? 'installed' : 'missing'}`}>
            {openclawInfo.installed ? (
              <>
                <CheckCircle size={14} />
                <span>OpenClaw 已内置</span>
                {openclawInfo.version && <span className="version">v{openclawInfo.version}</span>}
              </>
            ) : (
              <>
                <Package size={14} />
                <span>OpenClaw 未找到</span>
              </>
            )}
          </div>
        )}
        
        {/* 标签页导航 */}
        <div className="tabs-nav">
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`tab-btn ${currentTab === tab.id ? 'active' : ''}`}
              onClick={() => setCurrentTab(tab.id)}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
        
        {/* 标签页内容 */}
        <div className="tab-content">
          {renderTabContent()}
        </div>
      </main>
      
      {/* 新建 Agent 弹窗 */}
      <NewAgentModal 
        isOpen={showNewAgentModal} 
        onClose={() => setShowNewAgentModal(false)} 
      />
      
      {/* 健康检查结果弹窗 - 增强版 */}
      {showHealthCheckResult && (
        <div className="modal-overlay" onClick={() => !fixRunning && setShowHealthCheckResult(false)}>
          <div className="modal health-check-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>🩺 健康检查</h2>
              <button 
                className="btn-close" 
                onClick={() => setShowHealthCheckResult(false)}
                disabled={fixRunning}
              >×</button>
            </div>
            <div className="modal-body">
              {/* 加载状态 */}
              {healthCheckLoading && !healthCheckResult ? (
                <div className="health-loading">
                  <Loader2 size={32} className="spin" />
                  <p>正在运行健康检查...</p>
                </div>
              ) : healthCheckResult ? (
                <>
                  {/* 总体状态 */}
                  {healthCheckResult.parsed ? (
                    <>
                      <div className={`health-overall ${healthCheckResult.parsed.overallStatus}`}>
                        <span className="health-overall-icon">
                          {getOverallStatusDisplay(healthCheckResult.parsed).icon}
                        </span>
                        <span className="health-overall-text">
                          {getOverallStatusDisplay(healthCheckResult.parsed).text}
                        </span>
                        <span className="health-overall-summary">
                          {healthCheckResult.parsed.items.filter(i => i.status === 'ok').length} 通过
                          {healthCheckResult.parsed.hasWarnings && ` · ${healthCheckResult.parsed.items.filter(i => i.status === 'warning').length} 警告`}
                          {healthCheckResult.parsed.hasErrors && ` · ${healthCheckResult.parsed.items.filter(i => i.status === 'error').length} 错误`}
                        </span>
                      </div>
                      
                      {/* 详细检查项列表 */}
                      <div className="health-items">
                        {healthCheckResult.parsed.items.map((item, idx) => (
                          <div key={idx} className={`health-item ${item.status}`}>
                            <span className="health-item-icon">{getStatusIcon(item.status)}</span>
                            <div className="health-item-content">
                              <span className="health-item-label">{item.label}</span>
                              {item.detail && (
                                <span className="health-item-detail">{item.detail}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    /* 旧版兼容：无 parsed 数据时的展示 */
                    <div className={`health-result ${healthCheckResult.success ? 'success' : 'error'}`}>
                      <div className="result-header">
                        {healthCheckResult.success ? '✅ 系统健康' : '⚠️ 发现问题'}
                      </div>
                      {healthCheckResult.error && (
                        <div className="result-error">{healthCheckResult.error}</div>
                      )}
                      {healthCheckResult.output && (
                        <pre className="result-output">{healthCheckResult.output}</pre>
                      )}
                    </div>
                  )}
                  
                  {/* 原始输出（可折叠） */}
                  {(healthCheckResult.output || healthCheckResult.errors) && (
                    <details className="health-raw-output">
                      <summary>查看原始输出</summary>
                      {healthCheckResult.output && (
                        <pre className="result-output">{healthCheckResult.output}</pre>
                      )}
                      {healthCheckResult.errors && (
                        <pre className="result-output stderr">{healthCheckResult.errors}</pre>
                      )}
                    </details>
                  )}
                  
                  {/* 修复区域 */}
                  {healthCheckResult.parsed && (healthCheckResult.parsed.hasErrors || healthCheckResult.parsed.hasWarnings) && (
                    <div className="health-fix-area">
                      {!fixRunning && !fixResult && (
                        <button className="btn btn-primary health-fix-btn" onClick={handleFix}>
                          🔧 一键修复
                        </button>
                      )}
                      
                      {fixRunning && (
                        <div className="health-fix-running">
                          <Loader2 size={18} className="spin" />
                          <span>正在修复中，请稍候...</span>
                        </div>
                      )}
                      
                      {fixLog && (
                        <pre className="health-fix-log">{fixLog}</pre>
                      )}
                      
                      {fixResult && (
                        <div className={`health-fix-result ${fixResult.success ? 'success' : 'error'}`}>
                          {fixResult.success ? '✅ ' : '❌ '}{fixResult.message}
                          {fixResult.success && healthCheckLoading && (
                            <span className="recheck-hint">
                              <Loader2 size={14} className="spin" /> 正在重新检查...
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="health-loading">
                  <p>未知状态</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
