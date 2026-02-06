import React from 'react';
import { X, Twitter, ExternalLink, Heart } from 'lucide-react';
import './HelpPage.css';

interface HelpPageProps {
  onClose: () => void;
}

export const HelpPage: React.FC<HelpPageProps> = ({ onClose }) => {
  const handleTwitterClick = () => {
    window.open('https://x.com/doncare79', '_blank');
  };

  return (
    <div className="help-page">
      {/* 关闭按钮 */}
      <button className="help-close-btn" onClick={onClose}>
        <X size={24} />
      </button>
      
      {/* 头部区域 */}
      <div className="help-header">
        <div className="help-avatar">
          <img src="./meiyuan.png" alt="美元" />
        </div>
        <h1 className="help-title">Hey! 我叫美元！</h1>
        <p className="help-subtitle">欢迎使用 Clawtopus - 你的 AI Agent 管理工具</p>
        
        <button className="twitter-btn" onClick={handleTwitterClick}>
          <Twitter size={18} />
          <span>关注我的推特</span>
          <ExternalLink size={14} />
        </button>
      </div>
      
      {/* 内容区域 */}
      <div className="help-content">
        <section className="help-section">
          <h2>🐙 关于 Clawtopus</h2>
          <p>
            Clawtopus 是一个基于 OpenClaw 的 AI Agent 启动器，让你可以轻松管理和运行多个 AI Agent。
            无需复杂的命令行操作，一切都在这个简洁的界面中完成。
          </p>
        </section>
        
        <section className="help-section">
          <h2>🚀 快速开始</h2>
          <ol>
            <li>配置你的 API Key（支持 OpenAI、Anthropic 等多种服务商）</li>
            <li>创建一个新的 Agent</li>
            <li>启动 Gateway 开始使用</li>
            <li>通过各种通道（WhatsApp、Telegram 等）与你的 Agent 交互</li>
          </ol>
        </section>
        
        <section className="help-section">
          <h2>📚 主要功能</h2>
          <ul>
            <li><strong>设置</strong> - 配置 API 和模型</li>
            <li><strong>人格</strong> - 自定义 Agent 的性格和行为</li>
            <li><strong>技能</strong> - 从 ClawHub 安装扩展技能</li>
            <li><strong>通道</strong> - 连接各种消息平台</li>
            <li><strong>对话</strong> - 直接与 Agent 对话测试</li>
            <li><strong>日志</strong> - 查看运行日志</li>
          </ul>
        </section>
        
        <section className="help-section">
          <h2>🔗 相关链接</h2>
          <div className="help-links">
            <a href="https://docs.openclaw.ai" target="_blank" rel="noopener noreferrer">
              OpenClaw 官方文档
              <ExternalLink size={14} />
            </a>
            <a href="https://clawhub.ai" target="_blank" rel="noopener noreferrer">
              ClawHub 技能市场
              <ExternalLink size={14} />
            </a>
            <a href="https://github.com/openclaw/openclaw" target="_blank" rel="noopener noreferrer">
              GitHub 仓库
              <ExternalLink size={14} />
            </a>
          </div>
        </section>
        
        <section className="help-section credits">
          <p>
            <Heart size={14} className="heart-icon" />
            Made with love by 美元
          </p>
        </section>
      </div>
    </div>
  );
};

export default HelpPage;
