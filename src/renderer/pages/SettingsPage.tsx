import React, { useState, useEffect } from 'react';
import { 
  Save, 
  RefreshCw, 
  TestTube, 
  Check, 
  X, 
  Loader2,
  ChevronDown 
} from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import './SettingsPage.css';

// 预设的 API Provider 列表
const API_PROVIDERS = [
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
  { id: 'anthropic', name: 'Anthropic', baseUrl: 'https://api.anthropic.com/v1' },
  { id: 'google', name: 'Google AI', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
  { id: 'openrouter', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1' },
  { id: 'custom', name: '自定义 OpenAI 兼容', baseUrl: '' },
];

// 预设模型列表
const PRESET_MODELS = [
  // OpenAI
  'gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'o1', 'o1-mini', 'o3-mini',
  // Anthropic
  'claude-opus-4', 'claude-sonnet-4', 'claude-3-5-sonnet', 'claude-3-5-haiku',
  // Google
  'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash',
  // DeepSeek
  'deepseek-chat', 'deepseek-reasoner',
  // 国产
  'qwen-max', 'qwen-plus', 'qwen-turbo',
  'glm-4-plus', 'glm-4-flash',
  'moonshot-v1-128k',
  'doubao-pro-256k',
];

export const SettingsPage: React.FC = () => {
  const { currentAgentId, agents, updateAgent, config, setConfig, addLog } = useAppStore();
  
  const currentAgent = agents.find(a => a.id === currentAgentId);
  
  // 表单状态
  const [provider, setProvider] = useState('openai');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://api.openai.com/v1');
  const [model, setModel] = useState('gpt-4o');
  const [customModel, setCustomModel] = useState('');
  const [useCustomModel, setUseCustomModel] = useState(false);
  
  // 检测状态
  const [detecting, setDetecting] = useState(false);
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [modelsFromApi, setModelsFromApi] = useState(false); // 标记模型是否来自 API
  const [hasAttemptedDetect, setHasAttemptedDetect] = useState(false); // 是否已尝试检测
  
  // 测试状态
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    latency?: number;
    reply?: string;
    error?: string;
  } | null>(null);
  
  // 保存状态
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // 加载配置
  useEffect(() => {
    loadConfig();
  }, [currentAgentId]);

  // 当切换到自定义提供商且有 API Key 时，自动检测模型
  useEffect(() => {
    if (provider === 'custom' && apiKey && baseUrl && !hasAttemptedDetect) {
      detectModels();
    }
  }, [provider, apiKey, baseUrl]);

  const loadConfig = async () => {
    try {
      const cfg = await window.electronAPI?.config.read();
      if (cfg) {
        setConfig(cfg);
        
        // 如果有当前 Agent，加载其配置
        if (currentAgent) {
          const agentConfig = cfg.agents?.list?.find((a: any) => a.id === currentAgentId);
          if (agentConfig?.model) {
            // 解析模型配置
            const modelStr = agentConfig.model.primary || '';
            const [prov, mod] = modelStr.includes('/') 
              ? modelStr.split('/') 
              : ['custom', modelStr];
            
            const matchedProvider = API_PROVIDERS.find(p => p.id === prov);
            if (matchedProvider) {
              setProvider(matchedProvider.id);
              setBaseUrl(matchedProvider.baseUrl);
            } else {
              setProvider('custom');
            }
            setModel(mod);
          }
        }
        
        // 加载全局 API Key
        if (cfg.credentials?.openai) {
          setApiKey(cfg.credentials.openai);
        }
      }
    } catch (e) {
      console.error('Failed to load config:', e);
    }
  };

  // Provider 变更
  const handleProviderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newProvider = e.target.value;
    setProvider(newProvider);
    
    const providerConfig = API_PROVIDERS.find(p => p.id === newProvider);
    if (providerConfig && providerConfig.baseUrl) {
      setBaseUrl(providerConfig.baseUrl);
    }
    
    // 重置检测状态
    setDetectedModels([]);
    setModelsFromApi(false);
    setHasAttemptedDetect(false);
    setTestResult(null);
  };

  // 检测可用模型（静默处理失败，来自 v11 的逻辑）
  const detectModels = async () => {
    if (!apiKey || !baseUrl) return;
    
    setDetecting(true);
    setHasAttemptedDetect(true);
    addLog('info', '正在检测可用模型...');
    
    try {
      const result = await window.electronAPI?.models.detect(baseUrl, apiKey);
      if (result?.success && result.models?.length > 0) {
        // 检测成功，使用 API 返回的模型列表
        setDetectedModels(result.models);
        setModelsFromApi(true);
        setModel(result.models[0]);
        addLog('success', `检测到 ${result.models.length} 个模型`);
      } else {
        // 检测失败，静默使用预设列表
        console.log('Model detection failed, using preset list:', result?.error);
        setDetectedModels([]);
        setModelsFromApi(false);
        addLog('info', '未能检测到模型，使用预设列表');
      }
    } catch (e: any) {
      // 出错时静默使用预设列表
      console.log('Model detection error, using preset list:', e.message);
      setDetectedModels([]);
      setModelsFromApi(false);
      addLog('info', '模型检测出错，使用预设列表');
    }
    
    setDetecting(false);
  };

  // 手动触发检测（按钮点击）
  const handleDetectModels = async () => {
    setHasAttemptedDetect(false); // 重置标记，允许重新检测
    await detectModels();
  };

  // 测试模型
  const handleTestModel = async () => {
    const testModel = useCustomModel ? customModel : model;
    if (!apiKey || !baseUrl || !testModel) {
      addLog('warning', '请填写完整的配置信息');
      return;
    }
    
    setTesting(true);
    setTestResult(null);
    addLog('info', `正在测试模型 ${testModel}...`);
    
    try {
      const result = await window.electronAPI?.models.test(baseUrl, apiKey, testModel);
      setTestResult(result || { success: false, error: '未知错误' });
      
      if (result?.success) {
        addLog('success', `模型测试成功，延迟 ${result.latency}ms`);
      } else {
        addLog('error', `模型测试失败: ${result?.error}`);
      }
    } catch (e: any) {
      setTestResult({ success: false, error: e.message });
      addLog('error', `测试异常: ${e.message}`);
    }
    
    setTesting(false);
  };

  // 保存配置
  const handleSave = async () => {
    if (!currentAgentId) {
      addLog('warning', '请先选择一个 Agent');
      return;
    }
    
    setSaving(true);
    
    try {
      const selectedModel = useCustomModel ? customModel : model;
      const modelString = provider === 'custom' 
        ? selectedModel 
        : `${provider}/${selectedModel}`;
      
      // 更新 Agent 模型
      updateAgent(currentAgentId, { model: modelString });
      
      // 更新配置文件（不包含 credentials，避免 OpenClaw 报错）
      const newConfig = { ...config };
      
      // 确保结构存在
      if (!newConfig.agents) newConfig.agents = { defaults: {}, list: [] };
      
      // 删除 credentials 字段（如果存在），避免写入 openclaw.json
      delete newConfig.credentials;
      
      // 更新 Agent 配置
      const agentIndex = newConfig.agents.list?.findIndex((a: any) => a.id === currentAgentId);
      if (agentIndex >= 0) {
        newConfig.agents.list[agentIndex].model = { primary: modelString };
      }
      
      // 保存配置到 openclaw.json（不含 credentials）
      await window.electronAPI?.config.write(newConfig);
      setConfig(newConfig);
      
      // 同步 API 配置到 Agent（包括 models.aliases 和 auth-profiles）
      if (apiKey && baseUrl) {
        const syncResult = await window.electronAPI?.agent.syncApiConfig({
          agentId: currentAgentId,
          provider: provider,
          apiKey: apiKey,
          baseUrl: baseUrl,
          model: selectedModel
        });
        
        if (syncResult?.success) {
          addLog('success', `API 配置已同步到 Agent`);
        } else {
          addLog('warning', `API 配置同步警告: ${syncResult?.error}`);
        }
      }
      
      setSaved(true);
      addLog('success', '配置已保存');
      
      setTimeout(() => setSaved(false), 2000);
    } catch (e: any) {
      addLog('error', `保存失败: ${e.message}`);
    }
    
    setSaving(false);
  };

  // 获取当前显示的模型列表
  const getDisplayModels = () => {
    if (modelsFromApi && detectedModels.length > 0) {
      return detectedModels;
    }
    return PRESET_MODELS;
  };

  if (!currentAgent) {
    return (
      <div className="settings-page">
        <div className="empty-state-large">
          <p>请先在左侧选择或创建一个 Agent</p>
        </div>
      </div>
    );
  }

  return (
    <div className="settings-page">
      <div className="settings-section">
        <h3 className="section-title">API 配置</h3>
        
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">API Provider</label>
            <select 
              className="form-input"
              value={provider}
              onChange={handleProviderChange}
            >
              {API_PROVIDERS.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="form-row">
          <div className="form-group flex-1">
            <label className="form-label">API Key</label>
            <input
              type="password"
              className="form-input"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-..."
            />
          </div>
        </div>
        
        {provider === 'custom' && (
          <div className="form-row">
            <div className="form-group flex-1">
              <label className="form-label">Base URL</label>
              <input
                type="text"
                className="form-input"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.example.com/v1"
              />
              <p className="form-hint">第三方聚合站的 API 地址，通常以 /v1 结尾</p>
            </div>
          </div>
        )}
      </div>

      <div className="settings-section">
        <div className="section-header-row">
          <h3 className="section-title">模型选择</h3>
          <button 
            className="btn btn-secondary btn-sm"
            onClick={handleDetectModels}
            disabled={detecting || !apiKey}
          >
            {detecting ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
            检测可用模型
          </button>
        </div>
        
        {/* 模型来源提示 */}
        {modelsFromApi && detectedModels.length > 0 && (
          <div className="model-source-hint success">
            <Check size={12} />
            已从 API 获取 {detectedModels.length} 个可用模型
          </div>
        )}
        
        <div className="model-selection">
          <div className="model-toggle">
            <label className="toggle-option">
              <input
                type="radio"
                name="modelType"
                checked={!useCustomModel}
                onChange={() => setUseCustomModel(false)}
              />
              <span>从列表选择</span>
            </label>
            <label className="toggle-option">
              <input
                type="radio"
                name="modelType"
                checked={useCustomModel}
                onChange={() => setUseCustomModel(true)}
              />
              <span>手动输入</span>
            </label>
          </div>
          
          {!useCustomModel ? (
            <div className="form-group">
              <label className="form-label">
                {modelsFromApi ? '可用模型（来自 API）' : '预设模型'}
              </label>
              <select
                className="form-input"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              >
                {getDisplayModels().map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label">模型名称</label>
              <input
                type="text"
                className="form-input"
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
                placeholder="输入模型名称，如 qwen-max-latest"
              />
              <p className="form-hint">如果检测不到模型，可以手动输入模型名称</p>
            </div>
          )}
        </div>
        
        {/* 模型测试 */}
        <div className="model-test">
          <button 
            className="btn btn-secondary"
            onClick={handleTestModel}
            disabled={testing || !apiKey || !(useCustomModel ? customModel : model)}
          >
            {testing ? <Loader2 size={16} className="spin" /> : <TestTube size={16} />}
            测试模型
          </button>
          
          {testResult && (
            <div className={`test-result ${testResult.success ? 'success' : 'error'}`}>
              <div className="test-result-header">
                {testResult.success ? (
                  <>
                    <Check size={16} />
                    <span>连接成功</span>
                    <span className="latency">延迟: {testResult.latency}ms</span>
                  </>
                ) : (
                  <>
                    <X size={16} />
                    <span>连接失败</span>
                  </>
                )}
              </div>
              {testResult.success && testResult.reply && (
                <div className="test-reply">
                  <span className="reply-label">测试回复:</span>
                  <span className="reply-text">{testResult.reply}</span>
                </div>
              )}
              {!testResult.success && testResult.error && (
                <div className="test-error">{testResult.error}</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 保存按钮 */}
      <div className="settings-actions">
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
          {saved ? '已保存' : '保存设置'}
        </button>
      </div>
    </div>
  );
};

export default SettingsPage;
