import React, { useState, useEffect } from 'react';
import { ChevronRight, ChevronLeft, Check, Loader2, AlertCircle, Sparkles, RefreshCw } from 'lucide-react';
import './SetupWizard.css';

interface SetupWizardProps {
  onComplete: () => void;
}

// 预设的 API 提供商
const API_PROVIDERS = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    placeholder: 'sk-...'
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    models: ['claude-opus-4', 'claude-sonnet-4', 'claude-3-haiku'],
    placeholder: 'sk-ant-...'
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: ['anthropic/claude-sonnet-4', 'openai/gpt-4o', 'google/gemini-2.5-pro', 'meta-llama/llama-3-70b'],
    placeholder: 'sk-or-...'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-coder'],
    placeholder: 'sk-...'
  },
  {
    id: 'custom',
    name: '自定义 / 第三方聚合',
    baseUrl: '',
    models: [],
    placeholder: 'sk-...'
  }
];

// 常用模型预设列表（用于第三方 API）
const COMMON_MODELS = [
  // OpenAI 系列
  'gpt-4o',
  'gpt-4o-mini',
  'gpt-4-turbo',
  'gpt-3.5-turbo',
  // Claude 系列
  'claude-sonnet-4',
  'claude-opus-4',
  'claude-3-haiku',
  'claude-haiku-4-5-20251001',
  // DeepSeek 系列
  'deepseek-chat',
  'deepseek-coder',
  'deepseek-v3',
  // Gemini 系列
  'gemini-2.5-pro',
  'gemini-2.5-flash',
  // 其他常用
  'llama-3-70b',
  'qwen-turbo',
  'glm-4',
];

export const SetupWizard: React.FC<SetupWizardProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [provider, setProvider] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsFromApi, setModelsFromApi] = useState(false); // 标记模型是否来自 API
  const [hasAttemptedDetect, setHasAttemptedDetect] = useState(false);

  const totalSteps = 3;

  // 当选择提供商时，自动填充 baseUrl
  useEffect(() => {
    const selectedProvider = API_PROVIDERS.find(p => p.id === provider);
    if (selectedProvider && selectedProvider.id !== 'custom') {
      setBaseUrl(selectedProvider.baseUrl);
      setAvailableModels(selectedProvider.models);
      setModelsFromApi(false);
      if (selectedProvider.models.length > 0) {
        setModel(selectedProvider.models[0]);
      }
      setHasAttemptedDetect(false);
    } else if (selectedProvider?.id === 'custom') {
      setBaseUrl('');
      setAvailableModels(COMMON_MODELS); // 默认显示常用模型
      setModelsFromApi(false);
      setModel(COMMON_MODELS[0]);
      setHasAttemptedDetect(false);
    }
  }, [provider]);

  // 当进入第3步时，尝试自动检测模型（仅对自定义提供商）
  useEffect(() => {
    if (step === 3 && provider === 'custom' && baseUrl && apiKey && !hasAttemptedDetect) {
      detectModels();
    }
  }, [step]);

  // 检测可用模型（静默处理失败）
  const detectModels = async () => {
    if (!baseUrl || !apiKey) return;
    
    setLoadingModels(true);
    setHasAttemptedDetect(true);
    
    try {
      const result = await window.electronAPI?.models.detect(baseUrl, apiKey);
      if (result?.success && result.models?.length > 0) {
        // 检测成功，使用 API 返回的模型列表
        setAvailableModels(result.models);
        setModelsFromApi(true);
        setModel(result.models[0]);
      } else {
        // 检测失败，静默使用预设列表
        console.log('Model detection failed, using preset list:', result?.error);
        setAvailableModels(COMMON_MODELS);
        setModelsFromApi(false);
        if (!model || !COMMON_MODELS.includes(model)) {
          setModel(COMMON_MODELS[0]);
        }
      }
    } catch (e: any) {
      // 出错时静默使用预设列表
      console.log('Model detection error, using preset list:', e.message);
      setAvailableModels(COMMON_MODELS);
      setModelsFromApi(false);
      if (!model || !COMMON_MODELS.includes(model)) {
        setModel(COMMON_MODELS[0]);
      }
    } finally {
      setLoadingModels(false);
    }
  };

  // 测试 API 连接
  const testConnection = async () => {
    const selectedModel = model || customModel;
    if (!baseUrl || !apiKey || !selectedModel) {
      setTestResult({ success: false, message: '请填写完整的配置信息' });
      return;
    }

    setTesting(true);
    setTestResult(null);

    try {
      const result = await window.electronAPI?.models.test(baseUrl, apiKey, selectedModel);
      if (result?.success) {
        setTestResult({ success: true, message: `连接成功！延迟: ${result.latency}ms` });
      } else {
        setTestResult({ success: false, message: result?.error || '连接失败' });
      }
    } catch (e: any) {
      setTestResult({ success: false, message: e.message || '测试失败' });
    } finally {
      setTesting(false);
    }
  };

  // 保存配置并完成
  const handleComplete = async () => {
    const selectedModel = model || customModel;
    
    try {
      // 同步 API 配置到默认 Agent（main）
      // 这会同时更新 models.aliases 和 auth-profiles.json
      const syncResult = await window.electronAPI?.agent.syncApiConfig({
        agentId: 'main',
        provider: provider,
        apiKey: apiKey,
        baseUrl: baseUrl,
        model: selectedModel
      });
      
      if (syncResult?.success) {
        console.log('API config synced to agent:', syncResult.aliasName);
      } else {
        console.warn('Failed to sync API config:', syncResult?.error);
      }
      
      // 标记已完成首次设置
      localStorage.setItem('clawtopus_setup_complete', 'true');
      
      onComplete();
    } catch (e) {
      console.error('Failed to save config:', e);
    }
  };

  const canProceed = () => {
    switch (step) {
      case 1:
        return provider !== '';
      case 2:
        return apiKey !== '' && baseUrl !== '';
      case 3:
        return (model !== '' || customModel !== '');
      default:
        return false;
    }
  };

  const selectedProvider = API_PROVIDERS.find(p => p.id === provider);

  return (
    <div className="setup-wizard-overlay">
      <div className="setup-wizard">
        {/* Header */}
        <div className="wizard-header">
          <div className="wizard-logo">
            <img src="./logo.png" alt="Clawtopus" />
          </div>
          <h1>欢迎使用 Clawtopus</h1>
          <p>让我们花一分钟完成初始配置，开启你的 AI Agent 之旅</p>
        </div>

        {/* Progress */}
        <div className="wizard-progress">
          {[1, 2, 3].map((s) => (
            <div key={s} className={`progress-step ${step >= s ? 'active' : ''} ${step > s ? 'completed' : ''}`}>
              <div className="step-number">
                {step > s ? <Check size={14} /> : s}
              </div>
              <span className="step-label">
                {s === 1 && '选择服务'}
                {s === 2 && 'API 配置'}
                {s === 3 && '选择模型'}
              </span>
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="wizard-content">
          {/* Step 1: 选择 API 提供商 */}
          {step === 1 && (
            <div className="wizard-step">
              <h2>选择 API 服务提供商</h2>
              <p className="step-description">
                选择你的 AI 模型 API 来源。支持官方 API 和各种第三方聚合服务。
              </p>
              
              <div className="provider-grid">
                {API_PROVIDERS.map((p) => (
                  <div
                    key={p.id}
                    className={`provider-card ${provider === p.id ? 'selected' : ''}`}
                    onClick={() => setProvider(p.id)}
                  >
                    <div className="provider-icon">
                      {p.id === 'openai' && '🤖'}
                      {p.id === 'anthropic' && '🧠'}
                      {p.id === 'openrouter' && '🌐'}
                      {p.id === 'deepseek' && '🔍'}
                      {p.id === 'custom' && '⚙️'}
                    </div>
                    <div className="provider-name">{p.name}</div>
                    {p.id === 'custom' && (
                      <div className="provider-hint">支持 OneAPI、New API 等</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: API 配置 */}
          {step === 2 && (
            <div className="wizard-step">
              <h2>配置 API 密钥</h2>
              <p className="step-description">
                输入你的 API Key{provider === 'custom' && ' 和 Base URL'}。
                你的密钥将安全地存储在本地。
              </p>

              {provider === 'custom' && (
                <div className="form-group">
                  <label>Base URL</label>
                  <input
                    type="text"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder="https://api.example.com/v1"
                    className="form-input"
                  />
                  <span className="form-hint">填写你的 API 服务地址，通常以 /v1 结尾</span>
                </div>
              )}

              <div className="form-group">
                <label>API Key</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={selectedProvider?.placeholder || 'sk-...'}
                  className="form-input"
                />
              </div>

              {provider !== 'custom' && (
                <div className="form-group">
                  <label>Base URL</label>
                  <input
                    type="text"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder="https://api.example.com/v1"
                    className="form-input"
                    disabled={true}
                  />
                  <span className="form-hint">使用 {selectedProvider?.name} 官方地址</span>
                </div>
              )}

              {provider === 'custom' && (
                <div className="custom-hint">
                  <Sparkles size={16} />
                  <span>
                    支持任何 OpenAI 兼容的 API，如 OneAPI、New API、各种中转站等。
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Step 3: 选择模型 */}
          {step === 3 && (
            <div className="wizard-step">
              <h2>选择默认模型</h2>
              <p className="step-description">
                {loadingModels 
                  ? '正在检测可用模型...'
                  : modelsFromApi 
                    ? '已从 API 获取可用模型列表，请选择：'
                    : '从常用模型中选择，或手动输入模型名称：'
                }
              </p>

              {/* 加载中状态 */}
              {loadingModels && (
                <div className="loading-models">
                  <Loader2 size={24} className="spin" />
                  <span>正在检测可用模型...</span>
                </div>
              )}

              {/* 模型下拉选择 */}
              {!loadingModels && availableModels.length > 0 && (
                <div className="form-group">
                  <label>
                    {modelsFromApi ? '可用模型（来自 API）' : '常用模型'}
                  </label>
                  <select
                    value={model}
                    onChange={(e) => {
                      setModel(e.target.value);
                      setCustomModel('');
                    }}
                    className="form-select"
                  >
                    {availableModels.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  {modelsFromApi && (
                    <span className="form-hint success">
                      <Check size={12} /> 已从 API 获取 {availableModels.length} 个可用模型
                    </span>
                  )}
                </div>
              )}

              {/* 手动输入模型 */}
              {!loadingModels && (
                <div className="form-group" style={{ marginTop: '16px' }}>
                  <label>或手动输入模型名称</label>
                  <input
                    type="text"
                    value={customModel}
                    onChange={(e) => {
                      setCustomModel(e.target.value);
                      if (e.target.value) setModel('');
                    }}
                    placeholder="输入你要使用的模型名称"
                    className="form-input"
                  />
                  <span className="form-hint">如果列表中没有你需要的模型，可以直接输入</span>
                </div>
              )}

              {/* 重新检测按钮（仅自定义提供商） */}
              {provider === 'custom' && !loadingModels && (
                <button 
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setHasAttemptedDetect(false);
                    detectModels();
                  }}
                  disabled={loadingModels || !baseUrl || !apiKey}
                  style={{ marginTop: '12px' }}
                >
                  <RefreshCw size={14} />
                  重新检测模型
                </button>
              )}

              {/* 测试连接 */}
              <div className="test-section">
                <button 
                  className="btn btn-primary"
                  onClick={testConnection}
                  disabled={testing || (!model && !customModel)}
                >
                  {testing ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
                  测试连接
                </button>
                
                {testResult && (
                  <div className={`test-result ${testResult.success ? 'success' : 'error'}`}>
                    {testResult.success ? <Check size={16} /> : <AlertCircle size={16} />}
                    <span>{testResult.message}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="wizard-footer">
          {step > 1 && (
            <button className="btn btn-secondary" onClick={() => setStep(step - 1)}>
              <ChevronLeft size={16} />
              上一步
            </button>
          )}
          
          <div className="footer-spacer"></div>
          
          {step < totalSteps ? (
            <button 
              className="btn btn-primary" 
              onClick={() => setStep(step + 1)}
              disabled={!canProceed()}
            >
              下一步
              <ChevronRight size={16} />
            </button>
          ) : (
            <button 
              className="btn btn-primary"
              onClick={handleComplete}
              disabled={!canProceed()}
            >
              <Check size={16} />
              完成设置
            </button>
          )}
        </div>

        {/* Skip option */}
        <div className="wizard-skip">
          <button onClick={() => {
            localStorage.setItem('clawtopus_setup_complete', 'true');
            onComplete();
          }}>
            跳过，稍后设置
          </button>
        </div>
      </div>
    </div>
  );
};

export default SetupWizard;
