import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  MapPin,
  Calendar,
  Tag,
  Eye,
  Send,
  X,
  ExternalLink,
  CopyCheck
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';

/**
 * Resident Pre-Submission Duplicate Warning Panel (Week 7.4)
 *
 * Displays potentially duplicate nearby active reports (without exposing
 * private reporter details) and lets the resident inspect them or continue submitting.
 */
export default function DuplicateWarningPanel({
  duplicates = [],
  searchRadiusMeters = 250,
  isChecking = false,
  error = null,
  onContinueSubmit,
  onDismiss,
  isSubmitting = false
}) {
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  if (isChecking) {
    return (
      <div className="p-4 rounded-2xl bg-slate-800/70 border border-indigo-500/40 flex items-center gap-3 text-xs text-indigo-300">
        <span className="w-4 h-4 border-2 border-indigo-400/30 border-t-indigo-400 rounded-full animate-spin shrink-0" />
        <span>Scanning recent reports within {searchRadiusMeters}m for potential duplicates...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700 text-3xs text-slate-300 flex items-center justify-between gap-3">
        <span>Duplicate check could not complete ({error}). You may continue submitting normally.</span>
        <button
          type="button"
          onClick={onDismiss}
          className="text-slate-400 hover:text-white cursor-pointer"
          aria-label="Dismiss notice"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  if (!duplicates || duplicates.length === 0) {
    return null;
  }

  return (
    <>
      <div className="rounded-2xl border border-amber-500/50 bg-amber-950/25 p-4 sm:p-5 space-y-4 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
              <CopyCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-amber-200 flex items-center gap-2">
                <span>Potential Duplicate Reports Detected ({duplicates.length})</span>
              </h3>
              <p className="text-3xs text-slate-300 mt-0.5 leading-relaxed">
                Similar waste reports were recently logged nearby. Review them below to avoid duplicate tickets, or continue submitting if this is a separate incident.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="Dismiss warning and edit form"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Similar Report Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {duplicates.map((dup) => (
            <div
              key={dup.id}
              className="p-3.5 rounded-xl bg-slate-900/85 border border-slate-700/80 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-2xs font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                    {dup.referenceCode}
                  </span>
                  <span className="text-3xs font-mono text-slate-300">
                    {dup.similarityPercent}% match
                  </span>
                </div>
                <StatusBadge status={dup.status} size="sm" />
              </div>

              <h4 className="text-xs font-bold text-white leading-snug line-clamp-2">
                {dup.title}
              </h4>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-3xs text-slate-400">
                <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                  <Tag className="w-3 h-3" />
                  {dup.wasteCategory}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-amber-400" />
                  {dup.distanceLabel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {dup.createdAt ? new Date(dup.createdAt).toLocaleDateString() : 'Recent'}
                </span>
              </div>

              <p className="text-3xs text-slate-300 bg-slate-800/60 p-2 rounded-lg border border-slate-700/50 leading-relaxed">
                {dup.explanation}
              </p>
            </div>
          ))}
        </div>

        {/* Resident Decision Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-amber-500/25">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setReviewModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-amber-300" />
              <span>Review Existing Reports</span>
            </button>

            <button
              type="button"
              onClick={onContinueSubmit}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Continue and Submit New Report</span>
            </button>
          </div>

          <span className="text-3xs text-slate-400">
            Personal details of other reporters are kept private.
          </span>
        </div>
      </div>

      {/* Review Existing Reports Modal */}
      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title="Nearby Similar Waste Reports"
        size="lg"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              These active reports were matched by location proximity, category, and incident context. No personal reporter information is shared.
            </span>
          </div>

          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {duplicates.map((dup) => (
              <div
                key={dup.id}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-emerald-400">
                      {dup.referenceCode}
                    </span>
                    <span className="text-3xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {dup.wasteCategory}
                    </span>
                    <span className="text-3xs px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {dup.similarityPercent}% Similarity
                    </span>
                  </div>
                  <StatusBadge status={dup.status} size="sm" />
                </div>

                <h4 className="text-sm font-bold text-white">{dup.title}</h4>

                <div className="text-2xs text-slate-400 flex flex-wrap items-center gap-3">
                  <span>Location: <strong className="text-slate-200">{dup.locationAddress}</strong></span>
                  <span>Ward: <strong className="text-slate-200">{dup.ward}</strong></span>
                  <span>Distance: <strong className="text-amber-300">{dup.distanceLabel}</strong></span>
                  <span>Logged: <strong className="text-slate-200">{dup.createdAt ? new Date(dup.createdAt).toLocaleString() : 'Recent'}</strong></span>
                </div>

                <p className="text-xs text-slate-300 bg-slate-800/70 p-2.5 rounded-lg border border-slate-700/50">
                  {dup.explanation}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
            <div className="flex items-center gap-3">
              <Link
                to="/map"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                <span>Open Live Map</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/reports"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white"
              >
                <span>View My Reports</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReviewModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                Back to Form
              </button>
              <button
                type="button"
                onClick={() => {
                  setReviewModalOpen(false);
                  onContinueSubmit();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                Continue and Submit New Report
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
