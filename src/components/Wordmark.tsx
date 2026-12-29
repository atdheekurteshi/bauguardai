import React from 'react';

/** The name with the red pencil stroke that also marks findings. */
export default function Wordmark({className = 'text-2xl'}: {className?: string}) {
  return (
    <span className={`relative inline-block pb-1 font-display font-extrabold leading-none [font-stretch:80%] ${className}`}>
      RiskBau
      <svg aria-hidden="true" viewBox="0 0 100 6" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-1 w-full text-pencil">
        <path d="M1 4C22 1.5 40 5 58 3s30-1.5 41-.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>
      </svg>
    </span>
  );
}
