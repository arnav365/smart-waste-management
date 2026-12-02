import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ text = 'Loading data...', size = 'md' }) {
  const iconSize = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6';

  return (
    <div className="flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400 gap-2">
      <Loader2 className={`${iconSize} animate-spin text-emerald-600 dark:text-emerald-400`} />
      {text && <span className="text-sm font-medium">{text}</span>}
    </div>
  );
}

