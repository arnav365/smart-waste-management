import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
  Check,
  AlertCircle,
  Lightbulb,
  XCircle,
  GitBranch
} from 'lucide-react';
import { classifyWasteImage } from '../../services/api';

/**
 * AI Waste Classifier Component (Week 7.1 + Week 7.2 Smart Category Suggestions)
 *
 * Provides photographic waste analysis, mapped database category recommendations,
 * confidence scores, alternative suggestions, explicit accept/reject controls,
 * and automated title/description generation with safe user confirmation guards.
 */
export default function AiWasteClassifier({
  imageFile,
  imagePreview,
  onClearImage,
  onApplyCategory,
  onRejectCategory,
  onApplyTitleAndDescription,
  onApplyAll,
  onPredictionChange,
  currentCategory,
  currentCategoryLabel,
  categorySource = 'default',
  hasManuallySelectedCategory = false
}) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [prediction, setPrediction] = useState(null);
  const [error, setError] = useState(null);
  const [showOverrideConfirm, setShowOverrideConfirm] = useState(false);
  const [pendingOverrideCategory, setPendingOverrideCategory] = useState(null);
  const [pendingApplyTextWithOverride, setPendingApplyTextWithOverride] = useState(false);
  const [suggestionDecision, setSuggestionDecision] = useState('pending'); // 'pending' | 'accepted' | 'rejected'
  const [acceptedCategory, setAcceptedCategory] = useState(null);
  const [appliedFields, setAppliedFields] = useState({
    category: false,
    text: false
  });

  // Reset AI state when the uploaded image changes or is cleared
  useEffect(() => {
    setPrediction(null);
    setError(null);
    setShowOverrideConfirm(false);
    setPendingOverrideCategory(null);
    setPendingApplyTextWithOverride(false);
    setSuggestionDecision('pending');
    setAcceptedCategory(null);
    setAppliedFields({ category: false, text: false });
  }, [imageFile]);

  const handleAnalyze = async () => {
    if (!imageFile) return;

    setIsAnalyzing(true);
    setError(null);
    setShowOverrideConfirm(false);
    setPendingOverrideCategory(null);
    setPendingApplyTextWithOverride(false);
    setSuggestionDecision('pending');
    setAcceptedCategory(null);
    setAppliedFields({ category: false, text: false });

    try {
      const res = await classifyWasteImage(imageFile);

      if (!res.ok) {
        if (res.status === 503 || res.data?.error === 'AI_PROVIDER_UNAVAILABLE') {
          setError({
            type: 'unavailable',
            message:
              res.data?.message ||
              'AI classification service is currently unconfigured or offline on the server. You can still select the category and submit your report manually.'
          });
        } else if (res.status === 429) {
          setError({
            type: 'rate_limited',
            message:
              res.data?.message ||
              'Rate limit reached. Please wait a moment before analyzing another image.'
          });
        } else {
          setError({
            type: 'error',
            message:
              res.error ||
              res.data?.message ||
              'AI was unable to classify this image. Please retry or categorize manually.'
          });
        }
        onPredictionChange?.(null);
        return;
      }

      if (res.data?.prediction) {
        setPrediction(res.data.prediction);
        onPredictionChange?.(res.data.prediction);
      } else {
        throw new Error('Malformed response received from classification service.');
      }
    } catch (err) {
      setError({
        type: 'error',
        message: err.message || 'Network error while contacting AI classification service.'
      });
      onPredictionChange?.(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const applyCategoryChoice = (dbCategory, alsoApplyText = false) => {
    if (!prediction) return;

    if (alsoApplyText) {
      onApplyAll({ ...prediction, dbCategory });
      setAppliedFields({ category: true, text: true });
    } else {
      onApplyCategory(dbCategory);
      setAppliedFields((prev) => ({ ...prev, category: true }));
    }

    setSuggestionDecision('accepted');
    setAcceptedCategory(dbCategory);
    setShowOverrideConfirm(false);
    setPendingOverrideCategory(null);
    setPendingApplyTextWithOverride(false);
  };

  const handleAcceptCategory = (targetDbCategory = prediction?.dbCategory) => {
    if (!prediction || !targetDbCategory) return;

    if (hasManuallySelectedCategory && categorySource === 'manual' && currentCategory !== targetDbCategory) {
      setPendingOverrideCategory(targetDbCategory);
      setPendingApplyTextWithOverride(false);
      setShowOverrideConfirm(true);
      return;
    }

    applyCategoryChoice(targetDbCategory, false);
  };

  const handleRejectSuggestion = () => {
    if (!prediction) return;
    setSuggestionDecision('rejected');
    setAcceptedCategory(null);
    setAppliedFields((prev) => ({ ...prev, category: false }));
    setShowOverrideConfirm(false);
    setPendingOverrideCategory(null);
    setPendingApplyTextWithOverride(false);
    onRejectCategory?.();
  };

  const handleReconsiderSuggestion = () => {
    setSuggestionDecision('pending');
  };

  const handleConfirmOverride = () => {
    if (!prediction) return;
    const targetCategory = pendingOverrideCategory || prediction.dbCategory;
    applyCategoryChoice(targetCategory, pendingApplyTextWithOverride);
  };

  const handleApplyTextClick = () => {
    if (!prediction) return;
    onApplyTitleAndDescription(prediction.title, prediction.description);
    setAppliedFields((prev) => ({ ...prev, text: true }));
  };

  const handleApplyAllClick = () => {
    if (!prediction) return;

    if (hasManuallySelectedCategory && categorySource === 'manual' && currentCategory !== prediction.dbCategory) {
      setPendingOverrideCategory(prediction.dbCategory);
      setPendingApplyTextWithOverride(true);
      setShowOverrideConfirm(true);
      return;
    }

    applyCategoryChoice(prediction.dbCategory, true);
  };

  if (!imagePreview) {
    return null;
  }

  const hasConfidence = typeof prediction?.confidence === 'number' && Number.isFinite(prediction.confidence);
  const isLowConfidence =
    Boolean(prediction?.isAmbiguous) ||
    (hasConfidence && prediction.confidence < 0.6) ||
    prediction?.dbCategory === 'Other';
  const alternatives = Array.isArray(prediction?.alternatives) ? prediction.alternatives : [];
  const isAiActiveInForm =
    suggestionDecision === 'accepted' &&
    categorySource === 'ai' &&
    acceptedCategory &&
    currentCategory === acceptedCategory;
  const wasOverriddenManually =
    suggestionDecision === 'accepted' &&
    (categorySource === 'manual' || (acceptedCategory && currentCategory !== acceptedCategory));

  return (
    <div className="mt-4 rounded-2xl border border-slate-700/80 bg-slate-800/60 p-4 sm:p-5 space-y-4 shadow-lg backdrop-blur-xs transition-all">
      {/* Header bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide flex items-center gap-1.5">
              <span>AI Waste Intelligence</span>
              <span className="text-3xs uppercase tracking-wider font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Smart Suggestions
              </span>
            </h3>
            <p className="text-3xs text-slate-400">
              Analyze photographic evidence for category, alternative, and report suggestions
            </p>
          </div>
        </div>

        {/* Clear Image Action */}
        <button
          type="button"
          onClick={onClearImage}
          className="inline-flex items-center gap-1 text-3xs text-slate-400 hover:text-rose-400 px-2 py-1 rounded-lg hover:bg-slate-700/50 transition-colors cursor-pointer"
          title="Clear uploaded image"
        >
          <X className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Clear Photo</span>
        </button>
      </div>

      {/* Trigger Button (if not yet analyzed or after reset) */}
      {!prediction && !isAnalyzing && !error && (
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleAnalyze}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-950 transition-all cursor-pointer hover:scale-[1.02]"
          >
            <Sparkles className="w-4 h-4 text-emerald-200" />
            <span>Analyze Image with AI</span>
          </button>
          <span className="text-3xs text-slate-400 text-center sm:text-left">
            Suggestions are optional. You control the category and report submission.
          </span>
        </div>
      )}

      {/* Loading Animation State */}
      {isAnalyzing && (
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/60 space-y-3 animate-pulse">
          <div className="flex items-center gap-3">
            <span className="w-4 h-4 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin shrink-0" />
            <span className="text-xs font-semibold text-emerald-400">
              Examining photograph visual features, materials, and context...
            </span>
          </div>
          <div className="h-2 w-3/4 bg-slate-700/60 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full w-2/3 animate-pulse" />
          </div>
          <p className="text-3xs text-slate-400">
            Mapping visual evidence to municipal waste categories and checking safety indicators...
          </p>
        </div>
      )}

      {/* Error / Service Unavailable State */}
      {error && !isAnalyzing && (
        <div
          className={`p-4 rounded-xl border text-xs space-y-3 ${
            error.type === 'unavailable'
              ? 'bg-amber-950/30 border-amber-500/40 text-amber-300'
              : 'bg-rose-950/30 border-rose-500/40 text-rose-300'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {error.type === 'unavailable' ? (
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <span className="font-bold block">
                {error.type === 'unavailable' ? 'AI Classification Offline' : 'Analysis Failed'}
              </span>
              <p className="text-3xs text-slate-300 leading-relaxed">{error.message}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleAnalyze}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-2xs font-semibold bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry Analysis</span>
            </button>
            <span className="text-3xs text-slate-400">
              Or continue selecting your category manually in Section 2.
            </span>
          </div>
        </div>
      )}

      {/* Successful Prediction Card */}
      {prediction && !isAnalyzing && (
        <div className="space-y-4 pt-1">
          {/* Category Recommendation Banner */}
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-700 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-300">AI Suggested Category:</span>
                <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-200 border border-indigo-400/40 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
                  <span>{prediction.category}</span>
                  {prediction.category !== prediction.dbCategory && (
                    <span className="text-3xs font-mono text-indigo-300/80">
                      ({prediction.dbCategory})
                    </span>
                  )}
                </span>

                {/* Active Form Provenance Badge */}
                {isAiActiveInForm && (
                  <span className="text-3xs font-semibold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Accepted in Form
                  </span>
                )}
                {wasOverriddenManually && (
                  <span className="text-3xs font-semibold px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 border border-sky-500/40">
                    Form Override: {currentCategoryLabel}
                  </span>
                )}
                {suggestionDecision === 'rejected' && (
                  <span className="text-3xs font-semibold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/30">
                    Suggestion Rejected
                  </span>
                )}
              </div>

              {/* Confidence Badge (when available) */}
              {hasConfidence ? (
                <div className="flex items-center gap-1 text-3xs font-mono px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                  <span>Confidence:</span>
                  <span
                    className={`font-bold ${
                      prediction.confidence >= 0.8
                        ? 'text-emerald-400'
                        : prediction.confidence >= 0.6
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {Math.round(prediction.confidence * 100)}%
                  </span>
                </div>
              ) : (
                <div className="text-3xs font-mono px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 border border-slate-700">
                  Confidence: Unavailable
                </div>
              )}
            </div>

            {/* Explanation / Reasoning */}
            {prediction.explanation && (
              <div className="flex items-start gap-2 text-3xs text-slate-300 bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/50">
                <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-200">AI Reasoning: </strong>
                  {prediction.explanation}
                </span>
              </div>
            )}

            {/* Ambiguity / Low Confidence Advisory */}
            {isLowConfidence && (
              <div className="flex items-start gap-2 text-3xs text-amber-200 bg-amber-950/30 p-2.5 rounded-lg border border-amber-500/30">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Unclear or low-confidence classification. Please review the explanation, consider an alternative below, or select a category manually in Section 2.
                </span>
              </div>
            )}

            {/* Alternative Category Suggestions (when appropriate) */}
            {alternatives.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-1.5 text-3xs font-bold uppercase tracking-wider text-slate-400">
                  <GitBranch className="w-3 h-3 text-indigo-400" />
                  <span>Alternative Category Suggestions</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {alternatives.map((alt) => {
                    const isAcceptedAlt =
                      isAiActiveInForm && acceptedCategory === alt.dbCategory;
                    return (
                      <div
                        key={alt.dbCategory}
                        className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 transition-colors ${
                          isAcceptedAlt
                            ? 'bg-emerald-500/10 border-emerald-500/40'
                            : 'bg-slate-800/50 border-slate-700/60'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-2xs font-bold text-slate-200 flex items-center gap-1.5">
                            <span>{alt.category}</span>
                            {alt.category !== alt.dbCategory && (
                              <span className="text-3xs font-mono text-slate-400">
                                ({alt.dbCategory})
                              </span>
                            )}
                          </div>
                          {alt.reason && (
                            <p className="text-3xs text-slate-400 leading-snug">{alt.reason}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAcceptCategory(alt.dbCategory)}
                          className={`shrink-0 px-2.5 py-1 rounded-lg text-3xs font-semibold border transition-colors cursor-pointer ${
                            isAcceptedAlt
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                              : 'bg-slate-900 hover:bg-indigo-600/30 border-slate-600 hover:border-indigo-400/50 text-slate-200'
                          }`}
                        >
                          {isAcceptedAlt ? 'Accepted' : 'Use'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Rejected Notice */}
            {suggestionDecision === 'rejected' && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-3xs text-slate-300 bg-slate-800/80 p-2.5 rounded-lg border border-slate-700">
                <span>
                  AI category suggestion dismissed. Current form category remains{' '}
                  <strong className="text-white">{currentCategoryLabel || currentCategory}</strong>.
                </span>
                <button
                  type="button"
                  onClick={handleReconsiderSuggestion}
                  className="text-indigo-300 hover:text-indigo-200 font-semibold underline cursor-pointer"
                >
                  Show Accept Controls
                </button>
              </div>
            )}

            {/* Suggested Title & Description Previews */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-2xs">
              <div className="p-2.5 rounded-lg bg-slate-800/40 border border-slate-700/40 space-y-1">
                <span className="text-3xs uppercase font-bold text-slate-400">Suggested Title</span>
                <p className="text-slate-200 font-medium truncate">{prediction.title}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-800/40 border border-slate-700/40 space-y-1">
                <span className="text-3xs uppercase font-bold text-slate-400">Suggested Description</span>
                <p className="text-slate-300 line-clamp-2">{prediction.description}</p>
              </div>
            </div>
          </div>

          {/* Manual Selection Override Guard Modal / Warning */}
          {showOverrideConfirm && (
            <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/50 text-xs space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-white block">Category Selection Conflict</span>
                  <p className="text-3xs text-slate-300 mt-0.5">
                    You manually selected <strong className="text-amber-300">{currentCategoryLabel || currentCategory}</strong>.
                    Would you like to replace it with AI suggested{' '}
                    <strong className="text-emerald-300">
                      {pendingOverrideCategory === prediction.dbCategory
                        ? prediction.category
                        : alternatives.find((a) => a.dbCategory === pendingOverrideCategory)?.category ||
                          pendingOverrideCategory}
                    </strong>?
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmOverride}
                  className="px-3 py-1.5 rounded-lg text-2xs font-bold bg-amber-600 hover:bg-amber-500 text-white transition-colors cursor-pointer"
                >
                  Yes, Replace with AI Category
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowOverrideConfirm(false);
                    setPendingOverrideCategory(null);
                    setPendingApplyTextWithOverride(false);
                  }}
                  className="px-3 py-1.5 rounded-lg text-2xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                >
                  Keep My Selection
                </button>
              </div>
            </div>
          )}

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-700/60">
            <div className="flex flex-wrap items-center gap-2">
              {suggestionDecision !== 'rejected' && (
                <>
                  {/* Accept All */}
                  <button
                    type="button"
                    onClick={handleApplyAllClick}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition-all cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {isAiActiveInForm && appliedFields.text
                        ? 'Suggestions Accepted'
                        : 'Accept All Suggestions'}
                    </span>
                  </button>

                  {/* Accept Category Only */}
                  <button
                    type="button"
                    onClick={() => handleAcceptCategory(prediction.dbCategory)}
                    className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-2xs font-semibold border transition-all cursor-pointer ${
                      isAiActiveInForm && acceptedCategory === prediction.dbCategory
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                  >
                    {isAiActiveInForm && acceptedCategory === prediction.dbCategory && (
                      <Check className="w-3 h-3 text-emerald-400" />
                    )}
                    <span>Accept Category</span>
                  </button>

                  {/* Reject Category Suggestion */}
                  <button
                    type="button"
                    onClick={handleRejectSuggestion}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-2xs font-semibold border bg-slate-800 hover:bg-rose-950/50 border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 transition-all cursor-pointer"
                  >
                    <XCircle className="w-3 h-3" />
                    <span>Reject Category</span>
                  </button>
                </>
              )}

              {/* Apply Title & Description Only (always available independently) */}
              <button
                type="button"
                onClick={handleApplyTextClick}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-2xs font-semibold border transition-all cursor-pointer ${
                  appliedFields.text
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                }`}
              >
                {appliedFields.text && <Check className="w-3 h-3 text-emerald-400" />}
                <span>Apply Title &amp; Description</span>
              </button>
            </div>

            {/* Re-analyze / Retry */}
            <button
              type="button"
              onClick={handleAnalyze}
              className="inline-flex items-center gap-1.5 text-2xs text-slate-400 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              title="Re-run AI model classification"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry Analysis</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
