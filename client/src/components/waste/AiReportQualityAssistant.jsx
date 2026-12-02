import React, { useState } from 'react';
import {
  Wand2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  Check,
  XCircle,
  ListChecks,
  Sparkles,
  FileText
} from 'lucide-react';
import { reviewReportQuality } from '../../services/api';

/**
 * AI Report Quality Assistant (Week 7.3)
 *
 * Evaluates draft title, description, category, location, and optional image
 * to provide a 0-100 quality score, clarity/completeness breakdown, missing info
 * checklist, and non-fabricating before/after writing suggestions.
 */
export default function AiReportQualityAssistant({
  title,
  description,
  category,
  locationAddress,
  ward,
  imageFile,
  onApplyTitle,
  onApplyDescription,
  onApplyAll,
  onReject
}) {
  const [isReviewing, setIsReviewing] = useState(false);
  const [assessment, setAssessment] = useState(null);
  const [error, setError] = useState(null);
  const [rejected, setRejected] = useState(false);

  const handleReview = async () => {
    setIsReviewing(true);
    setError(null);
    setRejected(false);

    try {
      const res = await reviewReportQuality({
        title,
        description,
        category,
        locationAddress,
        ward,
        imageFile
      });

      if (!res.ok) {
        if (res.status === 503 || res.data?.error === 'AI_PROVIDER_UNAVAILABLE') {
          setError({
            type: 'unavailable',
            message:
              res.data?.message ||
              'AI Report Assistant is currently unconfigured on the server. You can still submit your report manually.'
          });
        } else if (res.status === 429) {
          setError({
            type: 'rate_limited',
            message:
              res.data?.message ||
              'AI rate limit reached. Please wait a moment before analyzing again.'
          });
        } else {
          setError({
            type: 'error',
            message:
              res.error ||
              res.data?.message ||
              'Unable to analyze report quality right now. You can continue editing and submitting manually.'
          });
        }
        return;
      }

      if (res.data?.assessment) {
        setAssessment(res.data.assessment);
      } else {
        throw new Error('Malformed quality assessment response from server.');
      }
    } catch (err) {
      setError({
        type: 'error',
        message: err.message || 'Network error while contacting AI Report Assistant.'
      });
    } finally {
      setIsReviewing(false);
    }
  };

  const handleRejectClick = () => {
    setRejected(true);
    onReject?.();
  };

  const getScoreTheme = (score) => {
    if (score >= 85) {
      return {
        text: 'text-emerald-400',
        bar: 'bg-emerald-500',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
      };
    }
    if (score >= 65) {
      return {
        text: 'text-teal-300',
        bar: 'bg-teal-500',
        badge: 'bg-teal-500/20 text-teal-300 border-teal-500/40'
      };
    }
    if (score >= 40) {
      return {
        text: 'text-amber-400',
        bar: 'bg-amber-500',
        badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
      };
    }
    return {
      text: 'text-rose-400',
      bar: 'bg-rose-500',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40'
    };
  };

  const isTitleApplied =
    Boolean(assessment?.suggestedTitle) &&
    title.trim() === assessment.suggestedTitle.trim();
  const isDescriptionApplied =
    Boolean(assessment?.suggestedDescription) &&
    description.trim() === assessment.suggestedDescription.trim();
  const hasSuggestedTitle =
    Boolean(assessment?.suggestedTitle) &&
    assessment.suggestedTitle.trim() !== (assessment.originalTitle || '').trim();
  const hasSuggestedDescription =
    Boolean(assessment?.suggestedDescription) &&
    assessment.suggestedDescription.trim() !== (assessment.originalDescription || '').trim();

  const scoreTheme = assessment ? getScoreTheme(assessment.qualityScore) : null;

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-800/50 p-4 sm:p-5 space-y-4 shadow-lg">
      {/* Header & Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 shrink-0">
            <Wand2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
              <span>AI Report Quality Assistant</span>
              <span className="text-3xs uppercase tracking-wider font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                Pre-Submit Check
              </span>
            </h3>
            <p className="text-3xs text-slate-400 mt-0.5">
              Check report clarity, spot missing details, and get grounded writing suggestions before submitting.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReview}
          disabled={isReviewing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white shadow-md disabled:opacity-60 transition-all cursor-pointer shrink-0"
        >
          {isReviewing ? (
            <>
              <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Reviewing Draft...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{assessment ? 'Re-check Report with AI' : 'Improve Report with AI'}</span>
            </>
          )}
        </button>
      </div>

      {/* Loading State */}
      {isReviewing && (
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60 space-y-2.5 animate-pulse">
          <p className="text-xs font-semibold text-indigo-300">
            Evaluating title, description clarity, location context, and attached evidence...
          </p>
          <div className="h-2 w-2/3 bg-slate-700/70 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 w-3/4 rounded-full" />
          </div>
        </div>
      )}

      {/* Error State */}
      {error && !isReviewing && (
        <div
          className={`p-4 rounded-xl border text-xs space-y-2.5 ${
            error.type === 'unavailable'
              ? 'bg-amber-950/30 border-amber-500/40 text-amber-300'
              : 'bg-rose-950/30 border-rose-500/40 text-rose-300'
          }`}
        >
          <div className="flex items-start gap-2">
            {error.type === 'unavailable' ? (
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <div>
              <span className="font-bold block">
                {error.type === 'unavailable' ? 'AI Assistant Offline' : 'Quality Check Failed'}
              </span>
              <p className="text-3xs text-slate-300 mt-0.5">{error.message}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-2xs font-semibold bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
            <span className="text-3xs text-slate-400">Manual submission remains available below.</span>
          </div>
        </div>
      )}

      {/* Quality Assessment Panel */}
      {assessment && !isReviewing && (
        <div className="space-y-4 pt-1">
          {/* Score Overview + Clarity / Completeness */}
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-700 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-200">Overall Report Quality</span>
                <span className={`text-3xs font-bold px-2 py-0.5 rounded-md border ${scoreTheme.badge}`}>
                  {assessment.qualityBand}
                </span>
              </div>
              <div className="flex items-baseline gap-1 font-mono">
                <span className={`text-xl font-extrabold ${scoreTheme.text}`}>
                  {assessment.qualityScore}
                </span>
                <span className="text-xs text-slate-400">/ 100</span>
              </div>
            </div>

            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${scoreTheme.bar}`}
                style={{ width: `${assessment.qualityScore}%` }}
              />
            </div>

            {assessment.summary && (
              <p className="text-3xs text-slate-300 leading-relaxed">{assessment.summary}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/50 flex items-center justify-between">
                <span className="text-3xs text-slate-400 font-semibold uppercase">Description Clarity</span>
                <span className="text-2xs font-bold text-slate-200">
                  {assessment.clarity?.label} ({assessment.clarity?.score ?? 0}%)
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/50 flex items-center justify-between">
                <span className="text-3xs text-slate-400 font-semibold uppercase">Completeness</span>
                <span className="text-2xs font-bold text-slate-200">
                  {assessment.completeness?.label} ({assessment.completeness?.score ?? 0}%)
                </span>
              </div>
            </div>
          </div>

          {/* Warnings (never block legitimate submission) */}
          {Array.isArray(assessment.warnings) && assessment.warnings.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/35 space-y-1.5">
              <div className="flex items-center gap-1.5 text-2xs font-bold text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Advisory Checks (Will Not Block Submission)</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-3xs text-amber-100/90">
                {assessment.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Missing Information Checklist & Actionable Suggestions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Checklist */}
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-700/70 space-y-2.5">
              <div className="flex items-center gap-1.5 text-2xs font-bold text-slate-200">
                <ListChecks className="w-4 h-4 text-emerald-400" />
                <span>Missing Information Checklist</span>
              </div>
              <ul className="space-y-1.5">
                {(assessment.missingInformation || []).map((item) => (
                  <li key={item.key} className="flex items-start gap-2 text-3xs">
                    {item.satisfied ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className={item.satisfied ? 'text-slate-200 font-medium' : 'text-amber-200 font-semibold'}>
                        {item.label}
                      </span>
                      {item.detail && (
                        <span className="block text-slate-400">{item.detail}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Improvement Suggestions */}
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-700/70 space-y-2.5">
              <div className="flex items-center gap-1.5 text-2xs font-bold text-slate-200">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>Improvement Suggestions</span>
              </div>
              {Array.isArray(assessment.improvementSuggestions) && assessment.improvementSuggestions.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1.5 text-3xs text-slate-300">
                  {assessment.improvementSuggestions.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-3xs text-emerald-300">
                  Your report already includes clear, actionable details for municipal dispatch.
                </p>
              )}
            </div>
          </div>

          {/* Before / After Comparison & Writing Suggestions */}
          {!rejected ? (
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-700 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">
                  AI Writing Suggestions (Before vs. Suggested)
                </span>
                <span className="text-3xs text-slate-400">
                  Grounded only in your inputs &amp; photo. Review before applying.
                </span>
              </div>

              {/* Title Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-2xs">
                <div className="p-2.5 rounded-lg bg-slate-800/50 border border-slate-700/60 space-y-1">
                  <span className="text-3xs uppercase font-bold text-slate-400">Current Title</span>
                  <p className="text-slate-300">
                    {title.trim() ? title : <em className="text-slate-500">(empty)</em>}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-indigo-950/30 border border-indigo-500/35 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-3xs uppercase font-bold text-indigo-300">Suggested Title</span>
                    {isTitleApplied && (
                      <span className="text-3xs font-semibold text-emerald-400 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Applied
                      </span>
                    )}
                  </div>
                  <p className="text-white font-medium">
                    {assessment.suggestedTitle || <em className="text-slate-500">(none)</em>}
                  </p>
                </div>
              </div>

              {/* Description Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-2xs">
                <div className="p-2.5 rounded-lg bg-slate-800/50 border border-slate-700/60 space-y-1">
                  <span className="text-3xs uppercase font-bold text-slate-400">Current Description</span>
                  <p className="text-slate-300 whitespace-pre-wrap">
                    {description.trim() ? description : <em className="text-slate-500">(empty)</em>}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-950/25 border border-emerald-500/35 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-3xs uppercase font-bold text-emerald-300">Suggested Description</span>
                    {isDescriptionApplied && (
                      <span className="text-3xs font-semibold text-emerald-400 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Applied
                      </span>
                    )}
                  </div>
                  <p className="text-slate-100 whitespace-pre-wrap">
                    {assessment.suggestedDescription || (
                      <em className="text-slate-400">
                        Add a brief description or attach a photo for a tailored draft.
                      </em>
                    )}
                  </p>
                </div>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-700/60">
                <div className="flex flex-wrap items-center gap-2">
                  {(hasSuggestedTitle || hasSuggestedDescription) && (
                    <button
                      type="button"
                      onClick={() =>
                        onApplyAll({
                          title: assessment.suggestedTitle,
                          description: assessment.suggestedDescription
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {isTitleApplied && (!assessment.suggestedDescription || isDescriptionApplied)
                          ? 'All Suggestions Applied'
                          : 'Apply All Suggestions'}
                      </span>
                    </button>
                  )}

                  {assessment.suggestedTitle && (
                    <button
                      type="button"
                      onClick={() => onApplyTitle(assessment.suggestedTitle)}
                      className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-2xs font-semibold border transition-colors cursor-pointer ${
                        isTitleApplied
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                      }`}
                    >
                      {isTitleApplied && <Check className="w-3 h-3 text-emerald-400" />}
                      <span>Apply Improved Title</span>
                    </button>
                  )}

                  {assessment.suggestedDescription && (
                    <button
                      type="button"
                      onClick={() => onApplyDescription(assessment.suggestedDescription)}
                      className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-2xs font-semibold border transition-colors cursor-pointer ${
                        isDescriptionApplied
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                      }`}
                    >
                      {isDescriptionApplied && <Check className="w-3 h-3 text-emerald-400" />}
                      <span>Apply Improved Description</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRejectClick}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-2xs font-semibold border bg-slate-800 hover:bg-rose-950/50 border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    <XCircle className="w-3 h-3" />
                    <span>Reject Suggestions</span>
                  </button>
                </div>

                <span className="text-3xs text-slate-400">
                  You can edit any field manually at any time.
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-900/70 border border-slate-700 text-3xs text-slate-300">
              <span>AI writing suggestions dismissed. Your manual text is untouched.</span>
              <button
                type="button"
                onClick={() => setRejected(false)}
                className="text-indigo-300 hover:text-indigo-200 font-semibold underline cursor-pointer"
              >
                Show Suggestions Again
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
