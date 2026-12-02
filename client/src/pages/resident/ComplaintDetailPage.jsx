import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Truck,
  Star,
  ShieldCheck
} from 'lucide-react';
import StatusBadge from '../../components/common/StatusBadge';
import { DEMO_COMPLAINTS } from '../../data/demoData';
import { useToast } from '../../context/ToastContext';

export default function ComplaintDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  const complaint = DEMO_COMPLAINTS.find((c) => c.id === id) || DEMO_COMPLAINTS[0];

  const handleRatingSubmit = (e) => {
    e.preventDefault();
    setFeedbackSubmitted(true);
    addToast('Thank you! Your resolution rating was submitted to the municipal quality team.', 'success');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-emerald-400">{complaint.id}</span>
              <StatusBadge status={complaint.status} size="sm" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {complaint.title}
            </h1>
          </div>
        </div>
      </div>

      {/* Main Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Timeline & Overview */}
        <div className="lg:col-span-2 space-y-6">
          {/* Resolution Lifecycle Timeline */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Resolution Progress Timeline
            </h3>

            <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
              {/* Step 1 */}
              <div className="relative">
                <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                </div>
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-slate-200">Incident Logged by Citizen</span>
                  <p className="text-2xs text-slate-400">{complaint.createdAt} &bull; GPS tag registered</p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="relative">
                <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                </div>
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-slate-200">Municipal Dispatch Triage</span>
                  <p className="text-2xs text-slate-400">Assigned priority: {complaint.priority}</p>
                </div>
              </div>

              {/* Step 3 */}
              <div className="relative">
                <div className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center ${
                  complaint.status === 'Resolved' || complaint.status === 'In Progress'
                    ? 'bg-emerald-500/20 border-2 border-emerald-500'
                    : 'bg-slate-800 border-2 border-slate-700'
                }`}>
                  <Truck className="w-3 h-3 text-emerald-400" />
                </div>
                <div className="space-y-0.5">
                  <span className="text-xs font-semibold text-slate-200">Field Unit Dispatched</span>
                  <p className="text-2xs text-slate-400">Assigned crew: {complaint.assignedTeam}</p>
                </div>
              </div>

              {/* Step 4 */}
              <div className="relative">
                <div className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center ${
                  complaint.status === 'Resolved'
                    ? 'bg-emerald-500/20 border-2 border-emerald-500'
                    : 'bg-slate-800 border-2 border-slate-700'
                }`}>
                  <CheckCircle2 className={`w-3 h-3 ${complaint.status === 'Resolved' ? 'text-emerald-400' : 'text-slate-500'}`} />
                </div>
                <div className="space-y-0.5">
                  <span className={`text-xs font-semibold ${complaint.status === 'Resolved' ? 'text-slate-200' : 'text-slate-500'}`}>
                    Clearance &amp; Verification
                  </span>
                  <p className="text-2xs text-slate-400">
                    {complaint.status === 'Resolved' ? 'Completed & photo verified by driver' : 'Pending physical clearance'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Description & Notes */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Issue Description
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed bg-slate-800/40 p-4 rounded-xl border border-slate-800">
              {complaint.description}
            </p>
          </div>

          {/* Resolution Rating Feedback */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Citizen Satisfaction Rating
            </h3>
            {feedbackSubmitted ? (
              <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-900/40 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Feedback recorded. Thank you for contributing to municipal sanitation accountability!</span>
              </div>
            ) : (
              <form onSubmit={handleRatingSubmit} className="space-y-3">
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setRating(star)}
                      className="p-1 text-amber-400 hover:scale-110 transition-transform cursor-pointer"
                      aria-label={`${star} star rating`}
                    >
                      <Star className={`w-6 h-6 ${star <= rating ? 'fill-amber-400' : 'text-slate-600'}`} />
                    </button>
                  ))}
                  <span className="text-xs text-slate-400 ml-2">{rating} out of 5 stars</span>
                </div>

                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Leave optional comments for the sanitation crew..."
                  rows={2}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-slate-800 text-white placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50"
                />

                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                >
                  Submit Citizen Feedback
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Right Sidebar: Meta details */}
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Ticket Metadata
            </h4>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 block">Reported By</span>
                <span className="font-semibold text-slate-200">{complaint.reportedBy}</span>
              </div>

              <div>
                <span className="text-slate-400 block">Category</span>
                <span className="font-semibold text-slate-200">{complaint.category}</span>
              </div>

              <div>
                <span className="text-slate-400 block">Assigned Unit</span>
                <span className="font-semibold text-emerald-400">{complaint.assignedTeam}</span>
              </div>

              <div>
                <span className="text-slate-400 block">Street Location</span>
                <div className="flex items-start gap-1.5 mt-0.5 text-slate-200">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>{complaint.address}</span>
                </div>
              </div>

              <div>
                <span className="text-slate-400 block">Logged Timestamp</span>
                <div className="flex items-center gap-1.5 mt-0.5 text-slate-200 font-mono">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{complaint.createdAt}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>RLS Protected Record</span>
            </div>
            <p className="text-2xs text-slate-400 leading-relaxed">
              Ticket visibility is governed under Row Level Security policies. Only authorized municipal operators and the reporting resident can access this ticket record.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
