import React, { useState } from 'react';
import { X, Bot, Loader2 } from 'lucide-react';
import { useAppStore, PERSONA_TEMPLATES, Agent } from '../stores/appStore';
import './NewAgentModal.css';

interface NewAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NewAgentModal: React.FC<NewAgentModalProps> = ({ isOpen, onClose }) => {
  const { addAgent, setCurrentAgentId, addLog } = useAppStore();
  
  const [name, setName] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('assistant');
  const [creating, setCreating] = useState(false);

  if (!isOpen) return null;

  const handleCreate = async () => {
    if (!name.trim()) {
      addLog('warning', '请输入 Agent 名称');
      return;
    }
    
    setCreating(true);
    
    try {
      const template = PERSONA_TEMPLATES.find(t => t.id === selectedTemplate);
      const agentId = `agent-${Date.now()}`;
      
      const newAgent: Agent = {
        id: agentId,
        name: name.trim(),
        model: template?.model || 'anthropic/claude-sonnet-4',
        description: template?.description,
        workspace: `workspaces/${agentId}`,
        enabled: true
      };
      
      // 创建 workspace 目录和人格文件
      if (template) {
        await window.electronAPI?.file.write(
          `workspaces/${agentId}/IDENTITY.md`,
          template.identity
        );
        await window.electronAPI?.file.write(
          `workspaces/${agentId}/SOUL.md`,
          template.soul
        );
      }
      
      addAgent(newAgent);
      setCurrentAgentId(agentId);
      
      addLog('success', `Agent "${name}" 创建成功`);
      
      // 重置表单
      setName('');
      setSelectedTemplate('assistant');
      onClose();
    } catch (e: any) {
      addLog('error', `创建失败: ${e.message}`);
    }
    
    setCreating(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !creating) {
      handleCreate();
    }
    if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="modal-header">
          <h3>
            <Bot size={20} />
            新建 Agent
          </h3>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Agent 名称</label>
            <input
              type="text"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="给你的 Agent 起个名字"
              autoFocus
            />
          </div>
          
          <div className="form-group">
            <label className="form-label">选择人格模板</label>
            <div className="template-grid">
              {PERSONA_TEMPLATES.map(template => (
                <div
                  key={template.id}
                  className={`template-card ${selectedTemplate === template.id ? 'selected' : ''}`}
                  onClick={() => setSelectedTemplate(template.id)}
                >
                  <span className="template-name">{template.name}</span>
                  <span className="template-desc">{template.description}</span>
                  <span className="template-model">{template.model.split('/').pop()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button 
            className="btn btn-primary" 
            onClick={handleCreate}
            disabled={creating || !name.trim()}
          >
            {creating ? <Loader2 size={16} className="spin" /> : null}
            创建
          </button>
        </div>
      </div>
    </div>
  );
};

export default NewAgentModal;
