import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  MapPin,
  Send,
  ArrowLeft,
  X,
  CheckCircle2,
  LocateFixed,
  AlertCircle,
  FileCheck2,
  Camera,
  Sparkles,
  UserCheck
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { createWasteReport, checkDuplicateReports } from '../services/api';
import { uploadReportImage, validateReportImage } from '../services/storage';
import LocationPickerMap from '../components/maps/LocationPickerMap';
import AiWasteClassifier from '../components/waste/AiWasteClassifier';
import AiReportQualityAssistant from '../components/waste/AiReportQualityAssistant';
import DuplicateWarningPanel from '../components/waste/DuplicateWarningPanel';

const WASTE_CATEGORIES = [
  { id: 'General Waste', label: 'General Waste', description: 'Mixed household trash, unsegregated municipal refuse', icon: '🗑️' },
  { id: 'Plastic', label: 'Plastics & Packaging', description: 'Bottles, containers, polybags, LDPE film', icon: '🧴' },
  { id: 'Paper', label: 'Paper & Cardboard', description: 'Cartons, office documents, packaging boxes', icon: '📦' },
  { id: 'Glass', label: 'Glass Bottles', description: 'Jars, broken glassware, non-hazardous bottles', icon: '🍾' },
  { id: 'Metal', label: 'Metal & Scrap', description: 'Tin cans, aluminum wraps, discarded hardware', icon: '🥫' },
  { id: 'Organic Waste', label: 'Organic Compost', description: 'Food waste, vegetable peels, market perishables', icon: '🥬' },
  { id: 'Electronic Waste', label: 'E-Waste & Batteries', description: 'Cables, lithium cells, discarded appliances', icon: '🔋' },
  { id: 'Hazardous Waste', label: 'Hazardous / Medical', description: 'Chemicals, sanitizers, sharps, paint cans', icon: '☣️' },
  { id: 'Construction Waste', label: 'Debris / Rubble', description: 'Concrete rubble, tiles, illegal roadside dumping', icon: '🧱' },
  { id: 'Other', label: 'Other Waste Types', description: 'Special municipal cleanup requests', icon: '🏷️' }
];

const PRESET_LOCATIONS = [
  { name: 'Metro Station West Gate (MG Road)', ward: 'Ward 12 — Central', lat: 12.9716, lng: 77.5946 },
  { name: 'City Council Plaza (Town Hall Circle)', ward: 'Ward 14 — Koramangala', lat: 12.9750, lng: 77.5990 },
  { name: 'Green Market Arcade (Commercial Street)', ward: 'Ward 12 — Central', lat: 12.9680, lng: 77.5910 },
  { name: 'Tech Park North Boulevard (Whitefield)', ward: 'Ward 18 — Whitefield', lat: 12.9785, lng: 77.6030 },
  { name: 'Hospital Zone East (Victoria Gate)', ward: 'Ward 22 — Malleshwaram', lat: 12.9640, lng: 77.6015 }
];

export default function WasteReportingPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    title: '',
    category: 'Plastic',
    locationName: '',
    ward: 'Ward 12 — Central',
    lat: 12.9716,
    lng: 77.5946,
    description: '',
    selectedPreset: ''
  });

  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [submittedReport, setSubmittedReport] = useState(null);
  const [hasManuallySelectedCategory, setHasManuallySelectedCategory] = useState(false);
  const [categorySource, setCategorySource] = useState('default'); // 'default' | 'manual' | 'ai'
  const [aiPrediction, setAiPrediction] = useState(null);
  const [aiSuggestionRejected, setAiSuggestionRejected] = useState(false);
  const [preAiSelection, setPreAiSelection] = useState(null);
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState([]);
  const [duplicateRadiusMeters, setDuplicateRadiusMeters] = useState(250);
  const [duplicateCheckError, setDuplicateCheckError] = useState(null);
  const [duplicateCheckSignature, setDuplicateCheckSignature] = useState(null);

  const getDraftSignature = () =>
    JSON.stringify({
      title: formData.title.trim(),
      description: formData.description.trim(),
      category: formData.category,
      locationName: formData.locationName.trim(),
      ward: formData.ward,
      lat: formData.lat,
      lng: formData.lng,
      img: imageFile ? `${imageFile.name}:${imageFile.size}` : null
    });

  const handleCategorySelect = (catId) => {
    setFormData((prev) => ({ ...prev, category: catId }));
    setHasManuallySelectedCategory(true);
    setCategorySource('manual');
    setPreAiSelection(null);
  };

  const handleApplyAiCategory = (categoryDbValue) => {
    if (categorySource !== 'ai') {
      setPreAiSelection({ category: formData.category, source: categorySource });
    }
    setFormData((prev) => ({ ...prev, category: categoryDbValue }));
    setCategorySource('ai');
    setAiSuggestionRejected(false);
    addToast(`Category updated to ${categoryDbValue} (AI Suggestion)`, 'success');
  };

  const handleRejectAiCategory = () => {
    setAiSuggestionRejected(true);
    if (categorySource === 'ai' && preAiSelection) {
      setFormData((prev) => ({ ...prev, category: preAiSelection.category }));
      setCategorySource(preAiSelection.source);
      setPreAiSelection(null);
    } else if (categorySource === 'ai') {
      setCategorySource('manual');
    }
    addToast('AI category suggestion rejected. Your selection is preserved.', 'info');
  };

  const handlePredictionChange = (prediction) => {
    setAiPrediction(prediction);
    setAiSuggestionRejected(false);
  };

  const handleApplyAiTitleAndDescription = (title, description) => {
    setFormData((prev) => ({
      ...prev,
      title: title || prev.title,
      description: description || prev.description
    }));
    addToast('Title and description populated from AI suggestions', 'success');
  };

  const handleApplyAllAiSuggestions = (prediction) => {
    if (categorySource !== 'ai') {
      setPreAiSelection({ category: formData.category, source: categorySource });
    }
    setFormData((prev) => ({
      ...prev,
      category: prediction.dbCategory,
      title: prediction.title || prev.title,
      description: prediction.description || prev.description
    }));
    setCategorySource('ai');
    setAiSuggestionRejected(false);
    addToast('AI suggestions applied to report form', 'success');
  };

  const handleApplyQualityTitle = (improvedTitle) => {
    if (!improvedTitle) return;
    setFormData((prev) => ({ ...prev, title: improvedTitle }));
    setErrors((prev) => ({ ...prev, title: null }));
    addToast('Improved report title applied', 'success');
  };

  const handleApplyQualityDescription = (improvedDescription) => {
    if (!improvedDescription) return;
    setFormData((prev) => ({ ...prev, description: improvedDescription }));
    setErrors((prev) => ({ ...prev, description: null }));
    addToast('Improved report description applied', 'success');
  };

  const handleApplyAllQualitySuggestions = ({ title: improvedTitle, description: improvedDescription }) => {
    setFormData((prev) => ({
      ...prev,
      title: improvedTitle || prev.title,
      description: improvedDescription || prev.description
    }));
    setErrors((prev) => ({ ...prev, title: null, description: null }));
    addToast('AI writing suggestions applied. Feel free to edit manually.', 'success');
  };

  const handleRejectQualitySuggestions = () => {
    addToast('AI writing suggestions dismissed. Your draft text is unchanged.', 'info');
  };

  const handlePresetSelect = (e) => {
    const selected = PRESET_LOCATIONS.find((p) => p.name === e.target.value);
    if (selected) {
      setFormData((prev) => ({
        ...prev,
        selectedPreset: selected.name,
        locationName: selected.name,
        ward: selected.ward,
        lat: selected.lat,
        lng: selected.lng
      }));
    } else {
      setFormData((prev) => ({ ...prev, selectedPreset: '' }));
    }
  };

  const handleCoordinatesChange = (newLat, newLng) => {
    setFormData((prev) => ({
      ...prev,
      lat: newLat,
      lng: newLng
    }));
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      addToast('Geolocation is not supported by your browser.', 'error');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latitude = parseFloat(pos.coords.latitude.toFixed(6));
        const longitude = parseFloat(pos.coords.longitude.toFixed(6));

        setFormData((prev) => ({
          ...prev,
          lat: latitude,
          lng: longitude,
          locationName: prev.locationName || `GPS (${latitude}, ${longitude})`
        }));
        setIsLocating(false);
        addToast(`GPS coordinates locked: ${latitude}, ${longitude}`, 'success');
      },
      (err) => {
        setIsLocating(false);
        console.warn('Geolocation error:', err);
        // Graceful fallback to municipal center
        addToast('Unable to lock GPS. You can pin location manually on the map.', 'info');
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const validation = validateReportImage(file);
      if (!validation.valid) {
        setErrors((prev) => ({ ...prev, image: validation.error }));
        return;
      }

      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
      setErrors((prev) => ({ ...prev, image: null }));
    }
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    setImageFile(null);
    setUploadStatus('');
    setAiPrediction(null);
    setAiSuggestionRejected(false);
  };

  const submitValidatedReport = async () => {
    setErrors({});
    setIsSubmitting(true);
    setUploadStatus('Uploading evidence photo to storage...');

    try {
      let uploadedImagePath = null;

      // 1. Upload evidence photo to Supabase Storage if attached
      if (imageFile && user?.id) {
        const uploadRes = await uploadReportImage(imageFile, user.id);
        if (!uploadRes.ok) {
          throw new Error(`Photo upload failed: ${uploadRes.error}`);
        }
        uploadedImagePath = uploadRes.path;
      }

      setUploadStatus('Registering grievance with municipal dispatch...');

      // 2. Submit report payload to backend API
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        waste_category: formData.category,
        latitude: parseFloat(formData.lat),
        longitude: parseFloat(formData.lng),
        location_address: formData.locationName.trim(),
        ward: formData.ward,
        image_path: uploadedImagePath
      };

      const res = await createWasteReport(payload);

      if (!res.ok) {
        throw new Error(res.error || 'Failed to submit report.');
      }

      addToast('Waste grievance logged and registered successfully!', 'success');
      setSubmittedReport(res.data?.report);
      setDuplicateMatches([]);
      setDuplicateCheckSignature(null);
    } catch (err) {
      console.error('Report submission error:', err);
      const msg = err.message || 'An error occurred during submission.';
      setErrors({ submit: msg });
      addToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
      setUploadStatus('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Please provide an issue title or summary.';
    } else if (formData.title.trim().length < 3) {
      newErrors.title = 'Title must be at least 3 characters long.';
    }

    if (!formData.locationName.trim()) {
      newErrors.locationName = 'Location address or landmark is required for collection crew dispatch.';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Please describe the waste problem in detail.';
    } else if (formData.description.trim().length < 5) {
      newErrors.description = 'Please provide at least 5 characters describing the issue.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      addToast('Please complete the required form fields.', 'error');
      return;
    }

    const currentSignature = getDraftSignature();
    if (duplicateCheckSignature !== currentSignature) {
      setIsCheckingDuplicates(true);
      setDuplicateCheckError(null);

      try {
        const dupRes = await checkDuplicateReports({
          title: formData.title,
          description: formData.description,
          category: formData.category,
          locationAddress: formData.locationName,
          ward: formData.ward,
          latitude: formData.lat,
          longitude: formData.lng,
          imageFile
        });

        setDuplicateCheckSignature(currentSignature);

        if (dupRes.ok && dupRes.data?.hasDuplicates && dupRes.data.duplicates?.length > 0) {
          setDuplicateMatches(dupRes.data.duplicates);
          setDuplicateRadiusMeters(dupRes.data.searchRadiusMeters || 250);
          setIsCheckingDuplicates(false);
          addToast(
            `Found ${dupRes.data.duplicates.length} similar nearby report(s). Please review before confirming submission.`,
            'info'
          );
          return;
        }
      } catch (err) {
        // Fail open so manual reporting is never blocked if duplicate check errors
        setDuplicateCheckError(err.message || 'Unavailable');
      } finally {
        setIsCheckingDuplicates(false);
      }
    }

    await submitValidatedReport();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          aria-label="Go back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Report Waste Issue
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Submit photographic evidence and GPS coordinates directly to municipal collection crews
          </p>
        </div>
      </div>

      {/* Success Modal / Banner */}
      {submittedReport && (
        <div className="bg-emerald-950/40 border border-emerald-500/50 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500 text-emerald-400 mx-auto flex items-center justify-center">
            <FileCheck2 className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Grievance Successfully Registered</h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-lg mx-auto">
              Your ticket <span className="font-mono text-emerald-400 font-bold">{submittedReport.id}</span> has been saved in the database with status{' '}
              <span className="font-bold text-white uppercase font-mono bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/40">
                {submittedReport.status}
              </span>.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/reports"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-md"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>View in My Reports</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedReport(null);
                setFormData({
                  title: '',
                  category: 'Plastic',
                  locationName: '',
                  ward: 'Ward 12 — Central',
                  lat: 12.9716,
                  lng: 77.5946,
                  description: '',
                  selectedPreset: ''
                });
                setImagePreview(null);
                setImageFile(null);
                setHasManuallySelectedCategory(false);
                setCategorySource('default');
                setAiPrediction(null);
                setAiSuggestionRejected(false);
                setPreAiSelection(null);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              <span>Submit Another Grievance</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Reporting Form */}
      {!submittedReport && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          {errors.submit && (
            <div className="mb-6 p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
              <div>
                <span className="font-bold block">Submission Failed</span>
                <span>{errors.submit}</span>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* Issue Title */}
            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                1. Issue Summary / Title *
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g., Plastic bottle heap spilling onto pedestrian crosswalk"
                className={`w-full px-4 py-2.5 text-sm rounded-xl border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 transition-colors ${
                  errors.title ? 'border-rose-500' : 'border-slate-700'
                }`}
              />
              {errors.title && (
                <span className="text-2xs text-rose-400 mt-1 block font-medium">{errors.title}</span>
              )}
            </div>

            {/* Waste Category Selection Cards */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  2. Waste Category Selection *
                </label>
                {categorySource === 'ai' ? (
                  <span className="inline-flex items-center gap-1.5 text-3xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                    <Sparkles className="w-3 h-3" />
                    AI Suggestion Accepted ({WASTE_CATEGORIES.find((c) => c.id === formData.category)?.label || formData.category})
                  </span>
                ) : categorySource === 'manual' ? (
                  <span className="inline-flex items-center gap-1.5 text-3xs font-semibold px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/40">
                    <UserCheck className="w-3 h-3" />
                    Resident Selected ({WASTE_CATEGORIES.find((c) => c.id === formData.category)?.label || formData.category})
                  </span>
                ) : (
                  <span className="text-3xs text-slate-400">
                    Default: {WASTE_CATEGORIES.find((c) => c.id === formData.category)?.label || formData.category} (click any card to change)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {WASTE_CATEGORIES.map((cat) => {
                  const isSelected = formData.category === cat.id;
                  const isAiPrimary =
                    Boolean(aiPrediction) && !aiSuggestionRejected && aiPrediction.dbCategory === cat.id;
                  const isAiAlternative =
                    Boolean(aiPrediction) &&
                    !aiSuggestionRejected &&
                    !isAiPrimary &&
                    Array.isArray(aiPrediction.alternatives) &&
                    aiPrediction.alternatives.some((alt) => alt.dbCategory === cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategorySelect(cat.id)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                        isSelected
                          ? 'bg-emerald-500/15 border-emerald-500 text-white shadow-xs ring-1 ring-emerald-500'
                          : isAiPrimary
                          ? 'bg-indigo-500/10 border-indigo-400/50 text-slate-200 hover:bg-indigo-500/15'
                          : 'bg-slate-800/50 border-slate-800 text-slate-300 hover:bg-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-2xl shrink-0 p-1 bg-slate-900 rounded-xl border border-slate-800">
                        {cat.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-white flex items-center justify-between gap-1.5">
                          <span className="truncate">{cat.label}</span>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                        </div>
                        {(isAiPrimary || isAiAlternative || (isSelected && categorySource !== 'default')) && (
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            {isSelected && categorySource === 'ai' && (
                              <span className="text-3xs font-semibold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                AI Accepted
                              </span>
                            )}
                            {isSelected && categorySource === 'manual' && (
                              <span className="text-3xs font-semibold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                                Resident Choice
                              </span>
                            )}
                            {isAiPrimary && !(isSelected && categorySource === 'ai') && (
                              <span className="text-3xs font-semibold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                                AI Suggested
                              </span>
                            )}
                            {isAiAlternative && (
                              <span className="text-3xs font-semibold px-1.5 py-0.5 rounded bg-slate-700/70 text-indigo-200 border border-indigo-400/30">
                                AI Alt
                              </span>
                            )}
                          </div>
                        )}
                        <p className="text-3xs text-slate-400 mt-0.5 leading-snug">
                          {cat.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ward Selection */}
            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                3. Municipal Ward *
              </label>
              <select
                value={formData.ward}
                onChange={(e) => setFormData({ ...formData, ward: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-700 bg-slate-800 text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
              >
                <option value="Ward 12 — Central">Ward 12 — Central Indiranagar</option>
                <option value="Ward 14 — Koramangala">Ward 14 — Koramangala Valley</option>
                <option value="Ward 18 — Whitefield">Ward 18 — Whitefield Tech Corridor</option>
                <option value="Ward 22 — Malleshwaram">Ward 22 — Malleshwaram Heritage</option>
                <option value="Ward 08 — East Sector">Ward 08 — East Sector</option>
                <option value="Ward 15 — South Ridge">Ward 15 — South Ridge</option>
              </select>
            </div>

            {/* Location Selection & Map Picker */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  4. Location Address &amp; Interactive GPS Pin *
                </label>
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={isLocating}
                  className="inline-flex items-center gap-1.5 text-2xs font-semibold text-emerald-400 hover:text-emerald-300 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 transition-colors cursor-pointer self-start sm:self-auto"
                >
                  <LocateFixed className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
                  <span>{isLocating ? 'Acquiring GPS...' : 'Use My GPS Location'}</span>
                </button>
              </div>

              {/* Optional preset landmark dropdown */}
              <select
                value={formData.selectedPreset}
                onChange={handlePresetSelect}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-700 bg-slate-800/60 text-slate-300 focus:outline-hidden focus:ring-1 focus:ring-emerald-500/50"
              >
                <option value="">-- Or choose from known municipal bin landmarks --</option>
                {PRESET_LOCATIONS.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name} ({p.ward})
                  </option>
                ))}
              </select>

              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={formData.locationName}
                  onChange={(e) => setFormData({ ...formData, locationName: e.target.value })}
                  placeholder="Street address, road intersection, or nearby landmark..."
                  className={`w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 ${
                    errors.locationName ? 'border-rose-500' : 'border-slate-700'
                  }`}
                />
              </div>
              {errors.locationName && (
                <span className="text-2xs text-rose-400 block font-medium">{errors.locationName}</span>
              )}

              {/* Interactive Location Picker Map */}
              <div className="space-y-1">
                <LocationPickerMap
                  lat={formData.lat}
                  lng={formData.lng}
                  onPositionChange={handleCoordinatesChange}
                  height="260px"
                />
                <div className="grid grid-cols-2 gap-3 text-3xs text-slate-400 font-mono px-1">
                  <div>Latitude: <span className="text-emerald-400">{formData.lat}</span></div>
                  <div>Longitude: <span className="text-emerald-400">{formData.lng}</span></div>
                </div>
              </div>
            </div>

            {/* Description Field */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  5. Problem Description *
                </label>
                <span className="text-3xs text-slate-500">{formData.description.length} characters</span>
              </div>
              <textarea
                rows={4}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Provide details: Is waste spilling onto roads? Are hazardous liquids present? How long has it been accumulated?"
                className={`w-full p-3.5 text-sm rounded-xl border bg-slate-800/80 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 ${
                  errors.description ? 'border-rose-500' : 'border-slate-700'
                }`}
              />
              {errors.description && (
                <span className="text-2xs text-rose-400 mt-1 block font-medium">{errors.description}</span>
              )}
            </div>

            {/* Image Upload Interface */}
            <div>
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                6. Evidence Photo Upload (Stored in Supabase Storage)
              </label>

              {imagePreview ? (
                <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-800 max-w-sm">
                  <img
                    src={imagePreview}
                    alt="Waste evidence preview"
                    className="w-full h-48 object-cover"
                  />
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-950/80 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                    title="Remove image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="p-2.5 text-3xs text-slate-300 bg-slate-900/90 flex items-center justify-between">
                    <span className="truncate">{imageFile?.name || 'Evidence photo'}</span>
                    <span className="font-mono text-emerald-400 shrink-0">
                      {(imageFile?.size ? (imageFile.size / 1024).toFixed(0) + ' KB' : '')}
                    </span>
                  </div>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-slate-700 hover:border-emerald-500/60 bg-slate-800/40 hover:bg-slate-800/70 transition-all cursor-pointer">
                  <div className="p-3 rounded-full bg-slate-800 text-emerald-400 mb-2">
                    <Camera className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-200">
                    Click to upload or drag &amp; drop photo evidence
                  </span>
                  <span className="text-3xs text-slate-500 mt-1">
                    Supports JPG, PNG, WEBP up to 5MB (Securely stored in waste-reports bucket)
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              )}
              {errors.image && (
                <span className="text-2xs text-rose-400 mt-1 block font-medium">{errors.image}</span>
              )}

              {/* AI-Powered Waste Image Classification & Smart Category Suggestions (Week 7.1 + 7.2) */}
              <AiWasteClassifier
                imageFile={imageFile}
                imagePreview={imagePreview}
                onClearImage={handleRemoveImage}
                onApplyCategory={handleApplyAiCategory}
                onRejectCategory={handleRejectAiCategory}
                onApplyTitleAndDescription={handleApplyAiTitleAndDescription}
                onApplyAll={handleApplyAllAiSuggestions}
                onPredictionChange={handlePredictionChange}
                currentCategory={formData.category}
                currentCategoryLabel={
                  WASTE_CATEGORIES.find((c) => c.id === formData.category)?.label || formData.category
                }
                categorySource={categorySource}
                hasManuallySelectedCategory={hasManuallySelectedCategory}
              />
            </div>

            {/* AI Report Quality & Writing Assistant (Week 7.3) */}
            <AiReportQualityAssistant
              title={formData.title}
              description={formData.description}
              category={formData.category}
              locationAddress={formData.locationName}
              ward={formData.ward}
              imageFile={imageFile}
              onApplyTitle={handleApplyQualityTitle}
              onApplyDescription={handleApplyQualityDescription}
              onApplyAll={handleApplyAllQualitySuggestions}
              onReject={handleRejectQualitySuggestions}
            />

            {/* Pre-submission Duplicate Detection Warning (Week 7.4) */}
            <DuplicateWarningPanel
              duplicates={duplicateMatches}
              searchRadiusMeters={duplicateRadiusMeters}
              isChecking={isCheckingDuplicates}
              error={duplicateCheckError}
              isSubmitting={isSubmitting}
              onContinueSubmit={submitValidatedReport}
              onDismiss={() => {
                setDuplicateMatches([]);
                setDuplicateCheckError(null);
              }}
            />

            {/* Upload progress indication */}
            {uploadStatus && (
              <div className="p-3 rounded-xl bg-slate-800 border border-emerald-500/30 flex items-center gap-2.5 text-xs text-emerald-400">
                <span className="w-3.5 h-3.5 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin" />
                <span>{uploadStatus}</span>
              </div>
            )}

            {/* Form Actions */}
            <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting || isCheckingDuplicates}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xl shadow-emerald-950 disabled:opacity-50 transition-all cursor-pointer hover:scale-[1.01]"
              >
                {isCheckingDuplicates ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Checking Nearby Reports...</span>
                  </>
                ) : isSubmitting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Transmitting Grievance...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit Waste Grievance</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
