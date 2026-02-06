import React, { useState, useEffect } from 'react';
import { Save, RotateCcw, Download, Upload, Check, Loader2 } from 'lucide-react';
import CodeMirror from '@uiw/react-codemirror';
import { markdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';
import { useAppStore, PERSONA_TEMPLATES } from '../stores/appStore';
import './PersonaPage.css';

export const PersonaPage: React.FC = () => {
  const { currentAgentId, agents, addLog } = useAppStore();
  const currentAgent = agents.find(a => a.id === currentAgentId);
  
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [identityContent, setIdentityContent] = useState('');
  const [soulContent, setSoulContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  // 加载当前 Agent 的人格文件
  useEffect(() => {
    if (currentAgentId) {
      loadPersonaFiles();
    }
  }, [currentAgentId]);

  const loadPersonaFiles = async () => {
    if (!currentAgentId) return;
    
    setLoading(true);
    
    try {
      // 读取 IDENTITY.md
      const identityPath = `workspaces/${currentAgentId}/IDENTITY.md`;
      const identityResult = await window.electronAPI?.file.read(identityPath);
      if (identityResult?.success) {
        setIdentityContent(identityResult.content || '');
      } else {
        // 使用默认模板
        const defaultTemplate = PERSONA_TEMPLATES.find(t => t.id === 'assistant');
        setIdentityContent(defaultTemplate?.identity || '# 身份设定\n\n请在这里定义 Agent 的身份和角色...');
      }
      
      // 读取 SOUL.md
      const soulPath = `workspaces/${currentAgentId}/SOUL.md`;
      const soulResult = await window.electronAPI?.file.read(soulPath);
      if (soulResult?.success) {
        setSoulContent(soulResult.content || '');
      } else {
        const defaultTemplate = PERSONA_TEMPLATES.find(t => t.id === 'assistant');
        setSoulContent(defaultTemplate?.soul || '# 核心价值观\n\n请在这里定义 Agent 的价值观和原则...');
      }
    } catch (e: any) {
      addLog('error', `加载人格文件失败: ${e.message}`);
    }
    
    setLoading(false);
  };

  // 应用模板
  const handleApplyTemplate = (templateId: string) => {
    const template = PERSONA_TEMPLATES.find(t => t.id === templateId);
    if (template) {
      setIdentityContent(template.identity);
      setSoulContent(template.soul);
      setSelectedTemplate(templateId);
      addLog('info', `已应用模板: ${template.name}`);
    }
  };

  // 保存人格文件
  const handleSave = async () => {
    if (!currentAgentId) {
      addLog('warning', '请先选择一个 Agent');
      return;
    }
    
    setSaving(true);
    
    try {
      // 保存 IDENTITY.md
      const identityPath = `workspaces/${currentAgentId}/IDENTITY.md`;
      await window.electronAPI?.file.write(identityPath, identityContent);
      
      // 保存 SOUL.md
      const soulPath = `workspaces/${currentAgentId}/SOUL.md`;
      await window.electronAPI?.file.write(soulPath, soulContent);
      
      setSaved(true);
      addLog('success', '人格配置已保存');
      
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      addLog('error', `保存失败: ${e.message}`);
    }
    
    setSaving(false);
  };

  // 重置为默认
  const handleReset = () => {
    const defaultTemplate = PERSONA_TEMPLATES.find(t => t.id === 'assistant');
    if (defaultTemplate) {
      setIdentityContent(defaultTemplate.identity);
      setSoulContent(defaultTemplate.soul);
      setSelectedTemplate('assistant');
      addLog('info', '已重置为默认人格');
    }
  };

  // 导出人格
  const handleExport = () => {
    const data = {
      identity: identityContent,
      soul: soulContent,
      exportedAt: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `persona-${currentAgentId || 'export'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    
    addLog('success', '人格配置已导出');
  };

  // 导入人格
  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        try {
          const text = await file.text();
          const data = JSON.parse(text);
          
          if (data.identity) setIdentityContent(data.identity);
          if (data.soul) setSoulContent(data.soul);
          
          addLog('success', '人格配置已导入');
        } catch (err) {
          addLog('error', '导入失败: 文件格式错误');
        }
      }
    };
    input.click();
  };

  if (!currentAgent) {
    return (
      <div className="persona-page">
        <div className="empty-state-large">
          <p>请先在左侧选择或创建一个 Agent</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="persona-page">
        <div className="loading-state">
          <Loader2 size={32} className="spin" />
          <p>加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="persona-page">
      {/* 模板选择器 */}
      <div className="template-selector">
        <div className="template-header">
          <span className="template-label">人格模板:</span>
          <select 
            className="template-select"
            value={selectedTemplate}
            onChange={(e) => handleApplyTemplate(e.target.value)}
          >
            <option value="">选择模板...</option>
            {PERSONA_TEMPLATES.map(t => (
              <option key={t.id} value={t.id}>{t.name} - {t.description}</option>
            ))}
          </select>
        </div>
        
        <div className="template-actions">
          <button className="btn btn-secondary btn-sm" onClick={handleImport}>
            <Upload size={14} />
            导入
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handleExport}>
            <Download size={14} />
            导出
          </button>
        </div>
      </div>

      {/* 编辑器区域 */}
      <div className="editors-container">
        <div className="editor-panel">
          <div className="editor-header">
            <span className="editor-title">IDENTITY.md</span>
            <span className="editor-hint">定义 Agent 的身份、角色和语气风格</span>
          </div>
          <div className="editor-wrapper">
            <CodeMirror
              value={identityContent}
              height="100%"
              theme={oneDark}
              extensions={[markdown()]}
              onChange={(value) => setIdentityContent(value)}
              className="code-editor"
            />
          </div>
        </div>
        
        <div className="editor-panel">
          <div className="editor-header">
            <span className="editor-title">SOUL.md</span>
            <span className="editor-hint">定义 Agent 的核心价值观和行为边界</span>
          </div>
          <div className="editor-wrapper">
            <CodeMirror
              value={soulContent}
              height="100%"
              theme={oneDark}
              extensions={[markdown()]}
              onChange={(value) => setSoulContent(value)}
              className="code-editor"
            />
          </div>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="persona-actions">
        <button className="btn btn-secondary" onClick={handleReset}>
          <RotateCcw size={16} />
          重置为默认
        </button>
        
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
          {saved ? '已保存' : '保存人格'}
        </button>
      </div>
    </div>
  );
};

export default PersonaPage;
