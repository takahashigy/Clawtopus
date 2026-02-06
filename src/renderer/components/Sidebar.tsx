import React from 'react';
import { 
  Plus, 
  Settings, 
  FileText, 
  HelpCircle,
  FolderOpen,
  Activity,
  MessageCircle
} from 'lucide-react';
import { useAppStore, Agent } from '../stores/appStore';
import './Sidebar.css';

export const Sidebar: React.FC = () => {
  const { 
    agents, 
    currentAgentId, 
    setCurrentAgentId,
    gatewayRunning 
  } = useAppStore();

  const handleAddAgent = () => {
    // 触发新建 Agent 弹窗
    const event = new CustomEvent('openNewAgentModal');
    window.dispatchEvent(event);
  };

  return (
    <aside className="sidebar">
      {/* 顶部留白，避免与窗口控制按钮重叠 */}
      <div className="sidebar-drag-region"></div>

      {/* 状态指示 */}
      <div className="gateway-status">
        <div className={`status-indicator ${gatewayRunning ? 'running' : 'stopped'}`}>
          <span className="status-dot"></span>
          <span className="status-text">
            {gatewayRunning ? 'Gateway 运行中' : 'Gateway 已停止'}
          </span>
        </div>
      </div>

      {/* Agents 列表 */}
      <div className="sidebar-section">
        <div className="section-header">
          <span className="section-title">📦 Agents</span>
          <button className="btn-icon" onClick={handleAddAgent} title="新建 Agent">
            <Plus size={16} />
          </button>
        </div>
        
        <div className="agent-list">
          {agents.length === 0 ? (
            <div className="empty-state">
              <p>暂无 Agent</p>
              <button className="btn btn-secondary btn-sm" onClick={handleAddAgent}>
                <Plus size={14} />
                创建第一个
              </button>
            </div>
          ) : (
            agents.map((agent) => (
              <AgentItem
                key={agent.id}
                agent={agent}
                isActive={agent.id === currentAgentId}
                onClick={() => setCurrentAgentId(agent.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* 快捷操作 */}
      <div className="sidebar-section">
        <div className="section-header">
          <span className="section-title">⚡ 快捷操作</span>
        </div>
        
        <div className="quick-actions">
          <QuickAction 
            icon={<MessageCircle size={16} />} 
            label="AI 对话"
            onClick={() => {
              const event = new CustomEvent('openChatPage');
              window.dispatchEvent(event);
            }}
          />
          <QuickAction 
            icon={<FolderOpen size={16} />} 
            label="打开配置目录"
            onClick={() => window.electronAPI?.system.openPath('~/.openclaw')}
          />
          <QuickAction 
            icon={<Activity size={16} />} 
            label="健康检查"
            onClick={() => {
              const event = new CustomEvent('runHealthCheck');
              window.dispatchEvent(event);
            }}
          />
          <QuickAction 
            icon={<FileText size={16} />} 
            label="查看文档"
            onClick={() => window.open('https://docs.openclaw.ai', '_blank')}
          />
          <QuickAction 
            icon={<HelpCircle size={16} />} 
            label="帮助"
            onClick={() => {
              const event = new CustomEvent('openHelpModal');
              window.dispatchEvent(event);
            }}
          />
        </div>
      </div>

      {/* 底部版本信息 */}
      <div className="sidebar-footer">
        <span className="version">v1.0.0</span>
      </div>
    </aside>
  );
};

// Agent 列表项组件
interface AgentItemProps {
  agent: Agent;
  isActive: boolean;
  onClick: () => void;
}

const AgentItem: React.FC<AgentItemProps> = ({ agent, isActive, onClick }) => {
  return (
    <div 
      className={`agent-item ${isActive ? 'active' : ''} ${agent.enabled ? '' : 'disabled'}`}
      onClick={onClick}
    >
      <div className="agent-icon">
        {agent.name.charAt(0)}
      </div>
      <div className="agent-info">
        <span className="agent-name">{agent.name}</span>
        <span className="agent-model">{agent.model.split('/').pop()}</span>
      </div>
      {agent.enabled && <span className="agent-status-dot"></span>}
    </div>
  );
};

// 快捷操作项组件
interface QuickActionProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}

const QuickAction: React.FC<QuickActionProps> = ({ icon, label, onClick }) => {
  return (
    <button className="quick-action" onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
};

export default Sidebar;
