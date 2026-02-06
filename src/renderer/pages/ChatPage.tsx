import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader2, Bot, User, Trash2, ChevronDown } from 'lucide-react';
import { useAppStore, ChatMessage } from '../stores/appStore';
import './ChatPage.css';

export const ChatPage: React.FC = () => {
  const { 
    currentAgentId, agents, addLog, setCurrentAgentId,
    chatMessages, addChatMessage, clearChatMessages
  } = useAppStore();
  const currentAgent = agents.find(a => a.id === currentAgentId);
  
  const agentId = currentAgentId || 'main';
  const messages = chatMessages[agentId] || [];
  
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showAgentSelector, setShowAgentSelector] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const selectorRef = useRef<HTMLDivElement>(null);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 点击外部关闭 Agent 选择器
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (selectorRef.current && !selectorRef.current.contains(e.target as Node)) {
        setShowAgentSelector(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 发送消息（通过主进程代理到 Gateway，避免 CORS）
  const handleSend = async () => {
    if (!input.trim() || sending) return;
    
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: Date.now()
    };
    
    addChatMessage(agentId, userMessage);
    setInput('');
    setSending(true);
    
    try {
      // 构建消息历史
      const chatMsgs = messages.map(m => ({
        role: m.role,
        content: m.content
      }));
      chatMsgs.push({ role: 'user', content: userMessage.content });
      
      console.log('[ChatPage] 通过 IPC 发送请求:', {
        agentId,
        messageCount: chatMsgs.length
      });
      
      // 通过 IPC 调用主进程代理（主进程不受 CORS 限制）
      const result = await window.electronAPI?.chat.send({
        messages: chatMsgs,
        agentId: agentId,
        stream: false
      });
      
      console.log('[ChatPage] IPC 响应:', result);
      
      if (!result || !result.success) {
        throw new Error(result?.error || '请求失败');
      }
      
      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: result.content || '无响应',
        timestamp: Date.now()
      };
      
      addChatMessage(agentId, assistantMessage);
      addLog('info', `Agent ${agentId} 响应成功`);
      
    } catch (e: any) {
      console.error('[ChatPage] 错误详情:', e);
      addLog('error', `对话失败: ${e.message}`);
      
      // 添加错误消息
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `❌ 错误: ${e.message}\n\n请确保：\n1. Gateway 已启动\n2. Agent 已正确配置\n3. API Key 已同步到 Agent`,
        timestamp: Date.now()
      };
      addChatMessage(agentId, errorMessage);
    }
    
    setSending(false);
  };

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // 清空对话
  const handleClear = () => {
    clearChatMessages(agentId);
  };

  // 切换 Agent
  const handleSelectAgent = (newAgentId: string) => {
    setCurrentAgentId(newAgentId);
    setShowAgentSelector(false);
    // 不再清空对话，切换回来时可以看到之前的记录
  };

  if (agents.length === 0) {
    return (
      <div className="chat-page">
        <div className="empty-state-large">
          <Bot size={48} />
          <h3>没有可用的 Agent</h3>
          <p>请先创建一个 Agent 才能开始对话</p>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-page">
      {/* 对话头部 */}
      <div className="chat-header">
        <div className="chat-info">
          {/* Agent 选择器 */}
          <div className="agent-selector" ref={selectorRef}>
            <button 
              className="agent-selector-btn"
              onClick={() => setShowAgentSelector(!showAgentSelector)}
            >
              <Bot size={20} />
              <span className="chat-agent-name">{currentAgent?.name || '选择 Agent'}</span>
              <ChevronDown size={16} className={showAgentSelector ? 'rotated' : ''} />
            </button>
            
            {showAgentSelector && (
              <div className="agent-dropdown">
                {agents.map(agent => (
                  <button
                    key={agent.id}
                    className={`agent-option ${agent.id === currentAgentId ? 'active' : ''}`}
                    onClick={() => handleSelectAgent(agent.id)}
                  >
                    <Bot size={16} />
                    <span className="agent-option-name">{agent.name}</span>
                    <span className="agent-option-model">{agent.model.split('/').pop()}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          
          {currentAgent && (
            <span className="chat-model">{currentAgent.model.split('/').pop()}</span>
          )}
        </div>
        <button className="btn btn-secondary btn-sm" onClick={handleClear} title="清空对话">
          <Trash2 size={14} />
          清空
        </button>
      </div>
      
      {/* 消息列表 */}
      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="chat-welcome">
            <Bot size={48} />
            <h3>开始对话</h3>
            <p>向 {currentAgent?.name || 'Agent'} 发送消息开始对话</p>
            <p className="chat-hint">对话将通过本地 Gateway 与 Agent 交互</p>
          </div>
        ) : (
          messages.map(message => (
            <div key={message.id} className={`message ${message.role}`}>
              <div className="message-avatar">
                {message.role === 'user' ? <User size={18} /> : <Bot size={18} />}
              </div>
              <div className="message-content">
                <div className="message-text">{message.content}</div>
                <div className="message-time">
                  {new Date(message.timestamp).toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))
        )}
        {sending && (
          <div className="message assistant">
            <div className="message-avatar">
              <Bot size={18} />
            </div>
            <div className="message-content">
              <div className="message-text typing">
                <Loader2 size={16} className="spin" />
                <span>Agent 正在思考...</span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      
      {/* 输入区域 */}
      <div className="chat-input-area">
        <textarea
          ref={inputRef}
          className="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
          rows={1}
          disabled={sending}
        />
        <button 
          className="btn btn-primary send-btn"
          onClick={handleSend}
          disabled={!input.trim() || sending}
        >
          {sending ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
        </button>
      </div>
    </div>
  );
};

export default ChatPage;
