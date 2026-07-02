"use client";

import { useState } from "react";

const EXAMPLE_COMPANIES = [
  { label: "Apple", value: "Apple" },
  { label: "Tesla", value: "Tesla" },
  { label: "Reliance", value: "Reliance Industries" },
  { label: "NVIDIA", value: "NVIDIA" },
  { label: "Infosys", value: "Infosys" },
];

interface CompanyInputProps {
  onSubmit: (company: string) => void;
  isLoading: boolean;
}

export default function CompanyInput({ onSubmit, isLoading }: CompanyInputProps) {
  const [input, setInput] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isLoading) {
      onSubmit(input.trim());
    }
  };

  const handleExample = (value: string) => {
    if (!isLoading) {
      setInput(value);
      onSubmit(value);
    }
  };

  return (
    <div className="company-input-container">
      <form onSubmit={handleSubmit} className="input-form">
        <div className="input-wrapper">
          <svg
            className="search-icon"
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            id="company-search-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Try "Apple", "the company that makes teslas", or "RIL"...'
            disabled={isLoading}
            autoFocus
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="altuni-btn-pill"
          >
            <span className="btn-chevron-circle">
              {isLoading ? (
                <span className="spinner-sm" style={{ borderColor: "#ffffff", borderTopColor: "transparent" }} />
              ) : (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              )}
            </span>
            <span>Research</span>
          </button>
        </div>
      </form>

      <div className="example-chips">
        <span className="chips-label">Quick picks:</span>
        {EXAMPLE_COMPANIES.map((company) => (
          <button
            key={company.value}
            onClick={() => handleExample(company.value)}
            disabled={isLoading}
            className="chip"
          >
            {company.label}
          </button>
        ))}
      </div>
    </div>
  );
}
