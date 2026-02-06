import React, { useState, useEffect } from 'react';
import { 
  Save, 
  TestTube, 
  Check, 
  X, 
  Loader2,
  ExternalLink,
  HelpCircle,
  MessageCircle,
  Phone,
  Gamepad2,
  Hash,
  Globe
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import './ChannelsPage.css';

// 通道配置定义
const CHANNEL_DEFINITIONS = [
  {
    id: 'telegram',
    name: 'Telegram',
    icon: <MessageCircle size={24} />,
    color: '#0088cc',
    fields: [
      { key: 'token', label: 'Bot Token', type: 'password', placeholder: '123456:ABC-DEF...' },
      { key: 'botUsername', label: 'Bot Username', type: 'text', placeholder: '@my_bot' }
    ],
    helpUrl: 'https://core.telegram.org/bots#how-do-i-create-a-bot',
    helpText: '从 @BotFather 获取 Bot Token'
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    icon: <Phone size={24} />,
    color: '#25D366',
    fields: [
      { key: 'phoneNumber', label: '手机号', type: 'text', placeholder: '+86...' }
    ],
    helpUrl: 'https://docs.openclaw.ai/channels/whatsapp',
    helpText: '需要扫码配对 WhatsApp Business',
    requiresPairing: true
  },
  {
    id: 'discord',
    name: 'Discord',
    icon: <Gamepad2 size={24} />,
    color: '#5865F2',
    fields: [
      { key: 'token', label: 'Bot Token', type: 'password', placeholder: 'MTk...' },
      { key: 'applicationId', label: 'Application ID', type: 'text', placeholder: '123456789...' }
    ],
    helpUrl: 'https://discord.com/developers/applications',
    helpText: '从 Discord Developer Portal 获取'
  },
  {
    id: 'slack',
    name: 'Slack',
    icon: <Hash size={24} />,
    color: '#4A154B',
    fields: [
      { key: 'botToken', label: 'Bot Token', type: 'password', placeholder: 'xoxb-...' },
      { key: 'appToken', label: 'App Token', type: 'password', placeholder: 'xapp-...' }
    ],
    helpUrl: 'https://api.slack.com/apps',
    helpText: '从 Slack API 创建应用获取'
  },
  {
    id: 'webui',
    name: 'Web UI',
    icon: <Globe size={24} />,
    color: '#00d4ff',
    fields: [
      { key: 'port', label: '端口', type: 'number', placeholder: '3000' }
    ],
    helpText: '本地 Web 聊天界面',
    isLocal: true
  }
];

export const ChannelsPage: React.FC = () => {
  const { channels, updateChannel, config, setConfig, addLog } = useAppStore();
  
  // 表单状态
  const [formData, setFormData] = useState<Record<string, Record<string, string>>>({});
  const [testing, setTesting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // 初始化表单数据
  useEffect(() => {
    loadChannelConfig();
  }, []);

  const loadChannelConfig = async () => {
    try {
      const cfg = await window.electronAPI?.config.read();
      if (cfg?.channels) {
        const data: Record<string, Record<string, string>> = {};
        
        CHANNEL_DEFINITIONS.forEach(channel => {
          data[channel.id] = {};
          const channelConfig = cfg.channels[channel.id] || {};
          
          channel.fields.forEach(field => {
            data[channel.id][field.key] = channelConfig[field.key] || '';
          });
        });
        
        setFormData(data);
        setConfig(cfg);
      }
    } catch (e) {
      console.error('Failed to load channel config:', e);
    }
  };

  // 更新表单字段
  const handleFieldChange = (channelId: string, fieldKey: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [channelId]: {
        ...prev[channelId],
        [fieldKey]: value
      }
    }));
  };

  // 切换通道启用状态
  const handleToggleChannel = (channelId: string) => {
    const currentStatus = channels[channelId]?.enabled || false;
    updateChannel(channelId, { enabled: !currentStatus });
  };

  // 测试连接
  const handleTestConnection = async (channelId: string) => {
    setTesting(channelId);
    addLog('info', `正在测试 ${channelId} 连接...`);
    
    // 模拟测试（实际需要调用后端 API）
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const channelData = formData[channelId];
    const hasRequiredFields = CHANNEL_DEFINITIONS
      .find(c => c.id === channelId)
      ?.fields.every(f => channelData?.[f.key]);
    
    if (hasRequiredFields) {
      updateChannel(channelId, { status: 'connected' });
      addLog('success', `${channelId} 连接成功`);
    } else {
      updateChannel(channelId, { status: 'error' });
      addLog('error', `${channelId} 连接失败: 配置不完整`);
    }
    
    setTesting(null);
  };

  // 保存配置
  const handleSave = async () => {
    setSaving(true);
    
    try {
      const newConfig = { ...config };
      if (!newConfig.channels) newConfig.channels = {};
      
      // 更新各通道配置
      CHANNEL_DEFINITIONS.forEach(channel => {
        const channelData = formData[channel.id] || {};
        const channelState = channels[channel.id] || {};
        
        newConfig.channels[channel.id] = {
          enabled: channelState.enabled || false,
          ...channelData
        };
      });
      
      await window.electronAPI?.config.write(newConfig);
      setConfig(newConfig);
      
      setSaved(true);
      addLog('success', '通道配置已保存');
      
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      addLog('error', `保存失败: ${e.message}`);
    }
    
    setSaving(false);
  };

  return (
    <div className="channels-page">
      <div className="channels-header">
        <h2>消息通道配置</h2>
        <p className="channels-desc">配置 Agent 接入的消息平台，每个 Agent 可以绑定不同的通道</p>
      </div>

      <div className="channels-list">
        {CHANNEL_DEFINITIONS.map(channel => {
          const channelState = channels[channel.id] || { enabled: false, status: 'unconfigured' };
          const channelData = formData[channel.id] || {};
          
          return (
            <div key={channel.id} className={`channel-card ${channelState.enabled ? 'enabled' : ''}`}>
              <div className="channel-header">
                <div className="channel-info">
                  <div 
                    className="channel-icon" 
                    style={{ backgroundColor: `${channel.color}20`, color: channel.color }}
                  >
                    {channel.icon}
                  </div>
                  <div className="channel-meta">
                    <span className="channel-name">{channel.name}</span>
                    <span className={`channel-status status-${channelState.status}`}>
                      {channelState.status === 'connected' && '已连接'}
                      {channelState.status === 'disconnected' && '已断开'}
                      {channelState.status === 'error' && '连接错误'}
                      {channelState.status === 'unconfigured' && '未配置'}
                    </span>
                  </div>
                </div>
                
                <div className="channel-toggle">
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={channelState.enabled}
                      onChange={() => handleToggleChannel(channel.id)}
                    />
                    <span className="slider"></span>
                  </label>
                </div>
              </div>
              
              <div className="channel-body">
                {channel.fields.map(field => (
                  <div key={field.key} className="form-group">
                    <label className="form-label">{field.label}</label>
                    <input
                      type={field.type}
                      className="form-input"
                      value={channelData[field.key] || ''}
                      onChange={(e) => handleFieldChange(channel.id, field.key, e.target.value)}
                      placeholder={field.placeholder}
                    />
                  </div>
                ))}
                
                {channel.requiresPairing && (
                  <div className="pairing-notice">
                    <span>需要扫码配对，请先启动 Gateway</span>
                  </div>
                )}
                
                <div className="channel-actions">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleTestConnection(channel.id)}
                    disabled={testing === channel.id}
                  >
                    {testing === channel.id ? (
                      <Loader2 size={14} className="spin" />
                    ) : (
                      <TestTube size={14} />
                    )}
                    测试连接
                  </button>
                  
                  {channel.helpUrl && (
                    <a 
                      href={channel.helpUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="help-link"
                    >
                      <HelpCircle size={14} />
                      {channel.helpText}
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="channels-actions">
        <button 
          className={`btn ${saved ? 'btn-success' : 'btn-primary'}`}
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? (
            <Loader2 size={16} className="spin" />
          ) : saved ? (
            <Check size={16} />
          ) : (
            <Save size={16} />
          )}
          {saved ? '已保存' : '保存配置'}
        </button>
      </div>
    </div>
  );
};

export default ChannelsPage;
