import React, { useState, useEffect, useCallback } from 'react';
import {
  CopyCheck,
  RefreshCw,
  Eye,
  CheckCircle2,
  XCircle,
  MapPin,
  Calendar,
  AlertCircle,
  Loader2,
  Info
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';
import { getAdminDuplicatePairs, reviewDuplicatePair } from '../../services/api';
import { getReportImageUrl } from '../../services/storage';
import { useToast } from '../../context/ToastContext';

const FILTER_TABS = [
  { id: 'all', label: 'All Pairs' },
  { id: 'pending', label: 'Pending Review' },
  { id: 'duplicate', label: 'Confirmed Duplicate' },
  { id: 'not_duplicate', label: 'Not Duplicate' }
];

/**
 * Admin Duplicate Report Review Panel (Week 7.4)
 *
 * Surfaces matched waste report pairs on the Admin Dashboard, allows inspecting
 * both reports side-by-side, and records admin duplicate / not-duplicate decisions
 * without ever deleting or merging original grievances.
 */
export default function DuplicateReviewPanel() {
  const { addToast } = useToast();
  const [pairs, setPairs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [submittingKey, setSubmittingKey] = useState(null);
  const [inspectedPair, setInspectedPair] = useState(null);

  const loadPairs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminDuplicatePairs(statusFilter);
      if (res.ok && res.data?.success) {
        setPairs(res.data.pairs || []);
        setMigrationRequired(Boolean(res.data.migrationRequired));
      } else {
        setError(res.error || 'Failed to load duplicate report pairs.');
      }
    } catch (err) {
      setError(err.message || 'Network error loading duplicate report pairs.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadPairs();
  }, [loadPairs]);

  const handleDecision = async (pair, decision) => {
    setSubmittingKey(pair.pairKey);
    try {
      const res = await reviewDuplicatePair({
        reportId1: pair.reportId1,
        reportId2: pair.reportId2,
        decision,
        similarityScore: pair.similarityScore,
        distanceMeters: pair.distanceMeters,
        matchReasons: pair.matchReasons
      });

      if (!res.ok) {
        if (res.data?.code === 'DUPLICATE_MIGRATION_REQUIRED' || res.data?.migrationRequired) {
          setMigrationRequired(true);
        }
        addToast(res.data?.message || res.error || 'Failed to record duplicate review decision.', 'error');
        return;
      }

      const updatedReview = res.data?.review;
      setPairs((prev) =>
        prev
          .map((item) =>
            item.pairKey === pair.pairKey
              ? {
                  ...item,
                  reviewStatus: updatedReview?.review_status || decision,
                  reviewedBy: updatedReview?.reviewed_by || item.reviewedBy,
                  reviewedAt: updatedReview?.reviewed_at || new Date().toISOString()
                }
              : item
          )
          .filter((item) => statusFilter === 'all' || item.reviewStatus === statusFilter)
      );

      if (inspectedPair?.pairKey === pair.pairKey) {
        setInspectedPair((prev) =>
          prev
            ? {
                ...prev,
                reviewStatus: updatedReview?.review_status || decision,
                reviewedBy: updatedReview?.reviewed_by || prev.reviewedBy,
                reviewedAt: updatedReview?.reviewed_at || new Date().toISOString()
              }
            : null
        );
      }

      addToast(
        decision === 'duplicate'
          ? 'Pair marked as Confirmed Duplicate (original reports preserved).'
          : 'Pair marked as Not Duplicate.',
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Error saving review decision.', 'error');
    } finally {
      setSubmittingKey(null);
    }
  };

  const renderReviewStatusBadge = (status) => {
    if (status === 'duplicate') {
      return (
        <span className="text-3xs font-bold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/35">
          Confirmed Duplicate
        </span>
      );
    }
    if (status === 'not_duplicate') {
      return (
        <span className="text-3xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
          Not Duplicate
        </span>
      );
    }
    return (
      <span className="text-3xs font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35">
        Pending Review
      </span>
    );
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xs space-y-5">
      {/* Header & Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <CopyCheck className="w-5 h-5 text-amber-400" />
            <h3 className="text-base sm:text-lg font-bold text-white">
              AI Duplicate Report Review
            </h3>
            <span className="text-3xs font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              Audit Queue
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Review matched waste report pairs detected by proximity, category, and similarity. Original reports are never deleted or merged automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-2xs font-semibold border transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={loadPairs}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-2xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {migrationRequired && (
        <div className="p-3.5 rounded-xl bg-amber-950/35 border border-amber-500/40 text-3xs text-amber-200 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-amber-100 block">
              Migration 009 Required for Persistent Reviews
            </span>
            <span>
              Database table <code className="font-mono">public.duplicate_reviews</code> is not yet available in Supabase. Apply <code className="font-mono">server/migrations/009_duplicate_detection.sql</code> in the Supabase SQL Editor to enable saving duplicate review decisions. Review actions are disabled until persistence is available.
            </span>
          </div>
        </div>
      )}

      {/* Body States */}
      {loading ? (
        <div className="flex items-center justify-center py-10 gap-2 text-xs text-slate-400">
          <Loader2 className="w-5 h-5 text-emerald-400 animate-spin" />
          <span>Scanning recent reports for duplicate pairs...</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadPairs}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-2xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : pairs.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-400/70 mx-auto" />
          <p className="text-sm font-semibold text-slate-200">No potential duplicate pairs found</p>
          <p className="text-xs text-slate-400">
            No recent active reports matched the current duplicate filter ({statusFilter}).
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pairs.map((pair) => {
            const isBusy = submittingKey === pair.pairKey;
            return (
              <div
                key={pair.pairKey}
                className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-3"
              >
                {/* Pair Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-2xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-400/30">
                      {pair.similarityPercent}% Match
                    </span>
                    <span className="text-2xs font-medium text-amber-300 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {pair.distanceLabel}
                    </span>
                    {renderReviewStatusBadge(pair.reviewStatus)}
                  </div>

                  {pair.reviewedAt && (
                    <span className="text-3xs text-slate-400 font-mono">
                      Reviewed {new Date(pair.reviewedAt).toLocaleString()}
                      {pair.reviewedBy ? ` · Admin ${String(pair.reviewedBy).slice(0, 8)}` : ''}
                    </span>
                  )}
                </div>

                {/* Matched Reports Side-by-Side */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[pair.report1, pair.report2].map((rep, idx) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-3xs font-mono font-bold text-emerald-400">
                          Report {idx + 1} · #{String(rep.id).slice(0, 8).toUpperCase()}
                        </span>
                        <StatusBadge status={rep.status} size="sm" />
                      </div>
                      <h4 className="text-xs font-bold text-white truncate" title={rep.title}>
                        {rep.title}
                      </h4>
                      <div className="text-3xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-slate-300 font-medium">{rep.waste_category}</span>
                        <span className="truncate max-w-[200px]">{rep.location_address}</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(rep.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Match Reasons */}
                {Array.isArray(pair.matchReasons) && pair.matchReasons.length > 0 && (
                  <div className="text-3xs text-slate-300 bg-slate-900/70 px-3 py-2 rounded-lg border border-slate-800/80">
                    <strong className="text-slate-200">Match Reasons: </strong>
                    {pair.matchReasons.join(' ')}
                  </div>
                )}

                {/* Pair Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setInspectedPair(pair)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-2xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-indigo-300" />
                    <span>Inspect Both Reports</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy || migrationRequired}
                      title={
                        migrationRequired
                          ? 'Apply Migration 009 (009_duplicate_detection.sql) in Supabase to enable review actions'
                          : 'Confirm this pair is a duplicate'
                      }
                      onClick={() => handleDecision(pair, 'duplicate')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-2xs font-bold border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        pair.reviewStatus === 'duplicate'
                          ? 'bg-rose-600 border-rose-500 text-white'
                          : 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Mark Duplicate</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || migrationRequired}
                      title={
                        migrationRequired
                          ? 'Apply Migration 009 (009_duplicate_detection.sql) in Supabase to enable review actions'
                          : 'Confirm this pair is not a duplicate'
                      }
                      onClick={() => handleDecision(pair, 'not_duplicate')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-2xs font-bold border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        pair.reviewStatus === 'not_duplicate'
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Not Duplicate</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Side-by-Side Inspection Modal */}
      <Modal
        isOpen={Boolean(inspectedPair)}
        onClose={() => setInspectedPair(null)}
        title="Inspect Matched Report Pair"
        size="xl"
      >
        {inspectedPair && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-indigo-300">
                  {inspectedPair.similarityPercent}% Match
                </span>
                <span className="text-amber-300">{inspectedPair.distanceLabel}</span>
                {renderReviewStatusBadge(inspectedPair.reviewStatus)}
              </div>
              <span className="text-3xs text-slate-400">
                Original reports remain unmodified regardless of decision.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[inspectedPair.report1, inspectedPair.report2].map((rep, idx) => {
                const imgUrl = rep.image_path ? getReportImageUrl(rep.image_path) : null;
                return (
                  <div
                    key={rep.id}
                    className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-emerald-400">
                        Report {idx + 1}: #{String(rep.id).slice(0, 8).toUpperCase()}
                      </span>
                      <StatusBadge status={rep.status} size="sm" />
                    </div>
                    <h4 className="text-sm font-bold text-white">{rep.title}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{rep.description}</p>
                    <div className="text-3xs text-slate-400 space-y-1 pt-1 border-t border-slate-800">
                      <div>Category: <strong className="text-slate-200">{rep.waste_category}</strong></div>
                      <div>Address: <strong className="text-slate-200">{rep.location_address}</strong></div>
                      <div>Ward: <strong className="text-slate-200">{rep.ward}</strong></div>
                      <div>Coordinates: <span className="font-mono">{rep.latitude}, {rep.longitude}</span></div>
                      <div>Submitted: {new Date(rep.created_at).toLocaleString()}</div>
                    </div>
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={`Report ${idx + 1} evidence`}
                        className="w-full h-40 object-cover rounded-lg border border-slate-800"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => handleDecision(inspectedPair, 'not_duplicate')}
                disabled={submittingKey === inspectedPair.pairKey || migrationRequired}
                title={
                  migrationRequired
                    ? 'Apply Migration 009 (009_duplicate_detection.sql) in Supabase to enable review actions'
                    : 'Confirm this pair is not a duplicate'
                }
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Mark Not Duplicate
              </button>
              <button
                type="button"
                onClick={() => handleDecision(inspectedPair, 'duplicate')}
                disabled={submittingKey === inspectedPair.pairKey || migrationRequired}
                title={
                  migrationRequired
                    ? 'Apply Migration 009 (009_duplicate_detection.sql) in Supabase to enable review actions'
                    : 'Confirm this pair is a duplicate'
                }
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Mark Confirmed Duplicate
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
