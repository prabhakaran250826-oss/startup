import React from 'react';

export default function BrandLogo({ showTagline = false, light = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-purple-600 to-cyan-400 p-[1.5px] shadow-md shadow-blue-600/25 flex-shrink-0">
        <div className="w-full h-full rounded-[10px] bg-[#0B1120] flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
            <defs>
              <linearGradient id="l2eRiseGrad" x1="2" y1="20" x2="22" y2="4" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#3B82F6" />
                <stop offset="50%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
            <rect x="3.5" y="15" width="4" height="5.5" rx="1" fill="url(#l2eRiseGrad)" opacity="0.7" />
            <rect x="9.5" y="11" width="4" height="9.5" rx="1" fill="url(#l2eRiseGrad)" opacity="0.85" />
            <rect x="15.5" y="7" width="4" height="13.5" rx="1" fill="url(#l2eRiseGrad)" />
            <path
              d="M4 11.5L11.5 5.5L14.5 7.5L20 3.5M20 3.5H16.5M20 3.5V7"
              stroke="#22D3EE"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`font-extrabold tracking-tight text-base sm:text-lg ${light ? 'text-white' : 'text-slate-900'}`}>
          LEARN{' '}
          <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
            TO
          </span>{' '}
          EARN
        </span>
        {showTagline && (
          <span className={`text-[10px] font-medium mt-0.5 ${light ? 'text-slate-300' : 'text-slate-500'}`}>
            Learn Skills. Build Proof. Earn Opportunities.
          </span>
        )}
      </div>
    </div>
  );
}
