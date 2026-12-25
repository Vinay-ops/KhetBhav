export default function FinancialChart() {
  return (
    <article className="xl:col-span-8 bg-light-surface-container border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-base">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div>
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            Financial Performance
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Monthly expenses, earnings &amp; profit (Jul – Dec 2026)
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-gutter-base">
          <div className="flex items-center gap-gutter-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-light-secondary" aria-hidden="true" />
            <span className="font-label text-label-md text-light-on-surface">Earnings</span>
          </div>
          <div className="flex items-center gap-gutter-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-light-error" aria-hidden="true" />
            <span className="font-label text-label-md text-light-on-surface">Expenses</span>
          </div>
          <div className="flex items-center gap-gutter-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-light-primary" aria-hidden="true" />
            <span className="font-label text-label-md text-light-on-surface">Net Profit</span>
          </div>
        </div>
      </header>

      {/* Responsive SVG Line & Area Chart */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox="0 0 680 250"
          className="w-full h-auto min-w-[520px]"
          role="img"
          aria-label="Monthly financial performance chart showing earnings, expenses, and profit trend from July to December"
        >
          <defs>
            <linearGradient id="earningsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#16A34A" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#16A34A" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          <g stroke="#E5E7EB" strokeWidth="1">
            <line x1="64" y1="24" x2="656" y2="24" strokeDasharray="3 3" />
            <line x1="64" y1="69" x2="656" y2="69" strokeDasharray="3 3" />
            <line x1="64" y1="114" x2="656" y2="114" strokeDasharray="3 3" />
            <line x1="64" y1="159" x2="656" y2="159" strokeDasharray="3 3" />
            <line x1="64" y1="204" x2="656" y2="204" />
          </g>

          {/* Y-Axis Labels */}
          <g fill="#6B7280" fontFamily="Instrument Sans, sans-serif" fontSize="12" textAnchor="end">
            <text x="54" y="28">₹40k</text>
            <text x="54" y="73">₹30k</text>
            <text x="54" y="118">₹20k</text>
            <text x="54" y="163">₹10k</text>
            <text x="54" y="208">₹0</text>
          </g>

          {/* X-Axis Month Labels */}
          <g fill="#6B7280" fontFamily="Instrument Sans, sans-serif" fontSize="12" textAnchor="middle">
            <text x="92" y="232">Jul</text>
            <text x="200" y="232">Aug</text>
            <text x="308" y="232">Sep</text>
            <text x="416" y="232">Oct</text>
            <text x="524" y="232">Nov</text>
            <text x="632" y="232">Dec</text>
          </g>

          {/* Earnings Area & Line (#16A34A) */}
          <path
            d="M92,204 L200,186 L308,177 L416,141 L524,118.5 L632,46.5 L632,204 L92,204 Z"
            fill="url(#earningsFill)"
          />
          <polyline
            fill="none"
            stroke="#16A34A"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points="92,204 200,186 308,177 416,141 524,118.5 632,46.5"
          />

          {/* Expenses Line (#DC2626) */}
          <polyline
            fill="none"
            stroke="#DC2626"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points="92,174.75 200,168 308,179.25 416,172.5 524,165.75 632,161.25"
          />

          {/* Profit Trend Line (#14532D) */}
          <polyline
            fill="none"
            stroke="#14532D"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points="92,204 200,204 308,201.75 416,172.5 524,156.75 632,89.25"
          />

          {/* Data Points */}
          <g fill="#FFFFFF" strokeWidth="2">
            <circle cx="92" cy="204" r="4" stroke="#16A34A" />
            <circle cx="200" cy="186" r="4" stroke="#16A34A" />
            <circle cx="308" cy="177" r="4" stroke="#16A34A" />
            <circle cx="416" cy="141" r="4" stroke="#16A34A" />
            <circle cx="524" cy="118.5" r="4" stroke="#16A34A" />
            <circle cx="632" cy="46.5" r="4.5" stroke="#16A34A" fill="#16A34A" />

            <circle cx="416" cy="172.5" r="4" stroke="#14532D" />
            <circle cx="524" cy="156.75" r="4" stroke="#14532D" />
            <circle cx="632" cy="89.25" r="4.5" stroke="#14532D" fill="#14532D" />
          </g>

          {/* Dec Callout Pill */}
          <g transform="translate(550, 14)">
            <rect width="102" height="24" rx="6" fill="#EAF3E8" stroke="#DCE5DA" />
            <text
              x="51"
              y="16"
              textAnchor="middle"
              fill="#14532D"
              fontFamily="Instrument Sans, sans-serif"
              fontSize="11"
              fontWeight="600"
            >
              Dec: +₹25,500
            </text>
          </g>
        </svg>
      </div>
    </article>
  );
}
