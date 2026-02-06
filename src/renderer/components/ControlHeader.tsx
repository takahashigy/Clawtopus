import React, { useState } from 'react';
import { Play, Square, RotateCcw, Loader2 } from 'lucide-react';
import { useAppStore } from '../stores/appStore';
import './ControlHeader.css';

export const ControlHeader: React.FC = () => {
  const { 
    gatewayRunning, 
    setGatewayRunning, 
    currentAgentId, 
    agents,
    addLog 
  } = useAppStore();
  
  const [loading, setLoading] = useState(false);
  
  const currentAgent = agents.find(a => a.id === currentAgentId);

  const handleStart = async () => {
    setLoading(true);
    addLog('info', '正在启动 Gateway...');
    
    try {
      const result = await window.electronAPI?.gateway.start();
      if (result?.success) {
        setGatewayRunning(true);
        addLog('success', 'Gateway 启动成功');
      } else {
        addLog('error', `启动失败: ${result?.message}`);
      }
    } catch (e: any) {
      addLog('error', `启动异常: ${e.message}`);
    }
    
    setLoading(false);
  };

  const handleStop = async () => {
    setLoading(true);
    addLog('info', '正在停止 Gateway...');
    
    try {
      const result = await window.electronAPI?.gateway.stop();
      if (result?.success) {
        setGatewayRunning(false);
        addLog('success', 'Gateway 已停止');
      } else {
        addLog('error', `停止失败: ${result?.message}`);
      }
    } catch (e: any) {
      addLog('error', `停止异常: ${e.message}`);
    }
    
    setLoading(false);
  };

  const handleRestart = async () => {
    await handleStop();
    setTimeout(() => handleStart(), 1000);
  };

  return (
    <div className="control-header">
      <div className="header-left">
        {/* Logo 和项目名称 */}
        <div className="header-brand">
          <img src="./logo.png" alt="Clawtopus" className="header-logo" />
          <span className="header-title">Clawtopus</span>
        </div>
        
        <div className="header-divider"></div>
        
        <div className="current-agent">
          {currentAgent ? (
            <>
              <span className={`status-dot ${gatewayRunning ? 'running' : 'stopped'}`}></span>
              <span className="agent-label">当前 Agent:</span>
              <span className="agent-name">{currentAgent.name}</span>
            </>
          ) : (
            <span className="no-agent">请选择或创建一个 Agent</span>
          )}
        </div>
      </div>
      
      <div className="header-right">
        <div className="control-buttons">
          <button 
            className="btn btn-success"
            onClick={handleStart}
            disabled={loading || gatewayRunning}
          >
            {loading && !gatewayRunning ? (
              <Loader2 size={16} className="spin" />
            ) : (
              <Play size={16} />
            )}
            启动
          </button>
          
          <button 
            className="btn btn-danger"
            onClick={handleStop}
            disabled={loading || !gatewayRunning}
          >
            {loading && gatewayRunning ? (
              <Loader2 size={16} className="spin" />
            ) : (
              <Square size={16} />
            )}
            停止
          </button>
          
          <button 
            className="btn btn-secondary"
            onClick={handleRestart}
            disabled={loading || !gatewayRunning}
          >
            <RotateCcw size={16} />
            重启
          </button>
        </div>
      </div>
    </div>
  );
};

export default ControlHeader;
