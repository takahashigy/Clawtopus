import React, { useEffect, useRef } from 'react';
import { Trash2, Download, AlertCircle, CheckCircle, Info, AlertTriangle } from 'lucide-react';
import { useAppStore, LogEntry } from '../stores/appStore';
import './LogsPage.css';

export const LogsPage: React.FC = () => {
  const { logs, clearLogs } = useAppStore();
  const logsEndRef = useRef<HTMLDivElement>(null);

  // 自动滚动到底部
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // 导出日志
  const handleExportLogs = () => {
    const logText = logs.map(log => {
      const time = log.timestamp.toLocaleTimeString('zh-CN', { hour12: false });
      return `[${time}] [${log.type.toUpperCase()}] ${log.message}`;
    }).join('\n');
    
    const blob = new Blob([logText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agent-capsule-logs-${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 获取日志图标
  const getLogIcon = (type: LogEntry['type']) => {
    switch (type) {
      case 'success':
        return <CheckCircle size={14} />;
      case 'error':
        return <AlertCircle size={14} />;
      case 'warning':
        return <AlertTriangle size={14} />;
      default:
        return <Info size={14} />;
    }
  };

  return (
    <div className="logs-page">
      <div className="logs-header">
        <h2>运行日志</h2>
        <div className="logs-actions">
          <button className="btn btn-secondary btn-sm" onClick={handleExportLogs}>
            <Download size={14} />
            导出
          </button>
          <button className="btn btn-secondary btn-sm" onClick={clearLogs}>
            <Trash2 size={14} />
            清空
          </button>
        </div>
      </div>

      <div className="logs-container">
        {logs.length === 0 ? (
          <div className="logs-empty">
            <Info size={32} />
            <p>暂无日志</p>
          </div>
        ) : (
          <div className="logs-list">
            {logs.map((log) => (
              <div key={log.id} className={`log-entry log-${log.type}`}>
                <span className="log-time">
                  {log.timestamp.toLocaleTimeString('zh-CN', { hour12: false })}
                </span>
                <span className="log-icon">
                  {getLogIcon(log.type)}
                </span>
                <span className="log-message">{log.message}</span>
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        )}
      </div>
    </div>
  );
};

export default LogsPage;
