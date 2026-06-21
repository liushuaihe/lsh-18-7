import React, { useState, useMemo } from 'react';
import { Alert, Cause } from '../../types';
import { useMonitorStore } from '../../store/useMonitorStore';
import {
  ThumbsUp, ChevronDown, ChevronUp, Lock,
  CheckCircle2, Vote, Target, User,
} from 'lucide-react';

interface Props {
  alert: Alert;
}

const COMMON_CAUSES = [
  '温度传感器故障',
  '冷却系统失效',
  '电源电压异常',
  '负载过载',
  '环境温度过高',
  '风扇转速下降',
  '导热硅脂老化',
  '电路板故障',
];

export const CauseVote: React.FC<Props> = ({ alert }) => {
  const [expanded, setExpanded] = useState(false);
  const [selectedReason, setSelectedReason] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [confidence, setConfidence] = useState(80);
  const [voter, setVoter] = useState('操作员A');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const voteCause = useMonitorStore(s => s.voteCause);
  const verifyCause = useMonitorStore(s => s.verifyCause);
  const causes = useMonitorStore(s => s.causes);

  const deviceCauses = useMemo(() => {
    return causes.filter(c => c.deviceId === alert.deviceId);
  }, [causes, alert.deviceId]);

  const reasonVoteCounts = useMemo(() => {
    const counts: Record<string, { count: number; confidence: number; locked: boolean; verified: boolean; causeIds: string[] }> = {};
    for (const c of deviceCauses) {
      if (!counts[c.reason]) {
        counts[c.reason] = { count: 0, confidence: 0, locked: false, verified: false, causeIds: [] };
      }
      counts[c.reason].count += 1;
      counts[c.reason].confidence += c.confidence;
      if (c.locked) counts[c.reason].locked = true;
      if (c.verified) counts[c.reason].verified = true;
      counts[c.reason].causeIds.push(c.id);
    }
    for (const reason of Object.keys(counts)) {
      counts[reason].confidence = Math.round(counts[reason].confidence / counts[reason].count);
    }
    return counts;
  }, [deviceCauses]);

  const lockedCause = useMemo(() => {
    const locked = Object.entries(reasonVoteCounts).find(([, v]) => v.locked && !v.verified);
    if (!locked) return null;
    return { reason: locked[0], ...locked[1] };
  }, [reasonVoteCounts]);

  const verifiedCause = useMemo(() => {
    const verified = Object.entries(reasonVoteCounts).find(([, v]) => v.verified);
    if (!verified) return null;
    return { reason: verified[0], ...verified[1] };
  }, [reasonVoteCounts]);

  const handleVote = () => {
    const reason = selectedReason === 'custom' ? customReason.trim() : selectedReason;
    if (!reason) {
      setMessage({ type: 'error', text: '请选择或输入原因' });
      return;
    }
    const result = voteCause(alert.id, reason, confidence, voter);
    if (result.success) {
      setMessage({ type: 'success', text: result.message || '投票成功' });
      setSelectedReason('');
      setCustomReason('');
      setTimeout(() => setMessage(null), 2000);
    } else {
      setMessage({ type: 'error', text: result.message || '投票失败' });
      setTimeout(() => setMessage(null), 2000);
    }
  };

  const handleVerify = () => {
    if (!lockedCause || lockedCause.causeIds.length === 0) return;
    const causeId = lockedCause.causeIds[0];
    const success = verifyCause(causeId);
    if (success) {
      setMessage({ type: 'success', text: '验收成功' });
      setTimeout(() => setMessage(null), 2000);
    }
  };

  return (
    <div className="mt-2 pt-2 border-t border-slate-700/50">
      <button
        onClick={() => setExpanded(v => !v)}
        className="flex items-center gap-1.5 text-[10px] font-mono text-cyber-cyan/70 hover:text-cyber-cyan transition-colors"
      >
        <Vote size={12} />
        <span>根因投票 ({deviceCauses.length}票)</span>
        {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>

      {verifiedCause && (
        <div className="mt-2 flex items-center gap-2 px-2 py-1.5 rounded bg-emerald-950/40 border border-emerald-500/40">
          <CheckCircle2 size={14} className="text-emerald-400" />
          <span className="text-[11px] text-emerald-300 font-mono">
            已验收: {verifiedCause.reason}
          </span>
          <span className="text-[10px] text-emerald-400/70 font-mono ml-auto">
            置信度 {verifiedCause.confidence}%
          </span>
        </div>
      )}

      {lockedCause && !verifiedCause && (
        <div className="mt-2 flex items-center gap-2 px-2 py-1.5 rounded bg-amber-950/40 border border-amber-500/40">
          <Lock size={14} className="text-amber-400" />
          <span className="text-[11px] text-amber-300 font-mono">
            已锁定: {lockedCause.reason}
          </span>
          <span className="text-[10px] text-amber-400/70 font-mono">
            {lockedCause.count}/3票
          </span>
          <button
            onClick={handleVerify}
            className="ml-auto text-[10px] font-mono px-2 py-0.5 rounded
              bg-emerald-900/40 text-emerald-300 border border-emerald-500/50
              hover:bg-emerald-900/60 transition-colors flex items-center gap-1"
          >
            <CheckCircle2 size={10} />
            验收
          </button>
        </div>
      )}

      {expanded && (
        <div className="mt-2 space-y-2">
          {!verifiedCause && (
            <>
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                  <Target size={10} />
                  选择根因
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {COMMON_CAUSES.map(reason => {
                    const voteInfo = reasonVoteCounts[reason];
                    const isSelected = selectedReason === reason;
                    return (
                      <button
                        key={reason}
                        onClick={() => setSelectedReason(reason)}
                        disabled={!!lockedCause}
                        className={`text-[10px] font-mono text-left px-2 py-1 rounded border transition-all
                          ${isSelected
                            ? 'bg-cyber-cyan/20 text-cyber-cyan border-cyber-cyan/50'
                            : 'bg-slate-800/50 text-slate-400 border-slate-700/50 hover:text-slate-200'
                          }
                          ${lockedCause ? 'opacity-50 cursor-not-allowed' : ''}
                        `}
                      >
                        <div className="flex items-center justify-between">
                          <span className="truncate">{reason}</span>
                          {voteInfo && (
                            <span className={`text-[9px] ${voteInfo.locked ? 'text-amber-400' : 'text-slate-500'}`}>
                              {voteInfo.count}票
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono text-slate-400">
                  自定义原因
                </label>
                <input
                  type="text"
                  value={customReason}
                  onChange={e => {
                    setCustomReason(e.target.value);
                    setSelectedReason('custom');
                  }}
                  disabled={!!lockedCause}
                  placeholder="输入其他原因..."
                  className="w-full text-[10px] font-mono px-2 py-1 rounded
                    bg-slate-900/60 border border-slate-700/50 text-slate-200
                    placeholder:text-slate-600 focus:outline-none focus:border-cyber-cyan/50
                    disabled:opacity-50"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-mono text-slate-400">
                    置信度
                  </label>
                  <span className="text-[10px] font-mono text-cyber-cyan">
                    {confidence}%
                  </span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  step="5"
                  value={confidence}
                  onChange={e => setConfidence(Number(e.target.value))}
                  disabled={!!lockedCause}
                  className="w-full accent-cyan-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                  <User size={10} />
                  投票人
                </label>
                <select
                  value={voter}
                  onChange={e => setVoter(e.target.value)}
                  disabled={!!lockedCause}
                  className="w-full text-[10px] font-mono px-2 py-1 rounded
                    bg-slate-900/60 border border-slate-700/50 text-slate-200
                    focus:outline-none focus:border-cyber-cyan/50
                    disabled:opacity-50"
                >
                  <option value="操作员A">操作员A</option>
                  <option value="操作员B">操作员B</option>
                  <option value="工程师张">工程师张</option>
                  <option value="工程师李">工程师李</option>
                  <option value="值班长">值班长</option>
                </select>
              </div>

              <button
                onClick={handleVote}
                disabled={!!lockedCause}
                className="w-full text-[10px] font-mono py-1.5 rounded
                  bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/50
                  hover:bg-cyber-cyan/30 transition-colors
                  disabled:opacity-50 disabled:cursor-not-allowed
                  flex items-center justify-center gap-1"
              >
                <ThumbsUp size={12} />
                提交投票
              </button>
            </>
          )}

          {message && (
            <div className={`text-[10px] font-mono text-center py-1 rounded
              ${message.type === 'success'
                ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-500/40'
                : 'bg-rose-900/40 text-rose-300 border border-rose-500/40'
              }`}
            >
              {message.text}
            </div>
          )}

          {deviceCauses.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-700/30">
              <div className="text-[10px] font-mono text-slate-500">投票记录</div>
              {deviceCauses.slice(0, 5).map(c => (
                <div
                  key={c.id}
                  className="flex items-center gap-2 text-[10px] font-mono
                    text-slate-400 px-1.5 py-1 rounded bg-slate-900/40"
                >
                  <span className="text-cyber-cyan/70">{c.voter}</span>
                  <span className="flex-1 truncate">{c.reason}</span>
                  <span className="text-slate-500">{c.confidence}%</span>
                  {c.locked && <Lock size={10} className="text-amber-400" />}
                  {c.verified && <CheckCircle2 size={10} className="text-emerald-400" />}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
