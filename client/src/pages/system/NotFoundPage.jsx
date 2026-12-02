import React from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Home } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 mb-2">
        <Trash2 className="w-12 h-12 text-emerald-400" />
      </div>
      <h1 className="text-4xl font-extrabold text-white tracking-tight">404</h1>
      <h2 className="text-xl font-bold text-slate-200">Municipal Route Not Found</h2>
      <p className="text-sm text-slate-400 max-w-md">
        The requested municipal view does not exist or has been moved.
      </p>

      <div className="pt-4 flex items-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Return to Home</span>
        </Link>
        <Link
          to="/resident"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
        >
          <span>Resident Portal</span>
        </Link>
      </div>
    </div>
  );
}
