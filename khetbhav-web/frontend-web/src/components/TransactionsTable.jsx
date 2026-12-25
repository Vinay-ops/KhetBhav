export default function TransactionsTable({ transactions }) {
  return (
    <section aria-labelledby="recent-transactions-heading" className="flex flex-col gap-gutter-base">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div>
          <h3
            id="recent-transactions-heading"
            className="font-headline text-headline-md text-light-on-surface"
          >
            Recent Transactions
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Latest recorded farming expenses and mandi crop sales
          </p>
        </div>
        <a
          href="#crop-diary"
          className="inline-flex items-center gap-gutter-xs text-light-primary hover:text-light-on-secondary-container font-label text-label-lg"
        >
          <span>View Full Diary</span>
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            arrow_forward
          </span>
        </a>
      </div>

      <div className="w-full overflow-x-auto bg-light-surface-container border border-light-outline-variant rounded-md shadow-sm">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">Description</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">Crop</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">Category</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">Date</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-light-on-surface">
                <span className="font-label text-label-md">Type</span>
              </th>
              <th scope="col" className="py-gutter-md px-gutter-base text-right text-light-on-surface">
                <span className="font-label text-label-md">Amount</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-light-outline-variant">
            {transactions.map((tx) => {
              const isIncome = tx.type === 'income';
              const formattedAmount = `${isIncome ? '+' : '-'}₹${tx.amount.toLocaleString('en-IN')}`;

              return (
                <tr
                  key={tx.id}
                  className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <td className="py-gutter-md px-gutter-base text-light-on-surface">
                    <span className="font-title text-title-md">{tx.description}</span>
                  </td>
                  <td className="py-gutter-md px-gutter-base text-light-on-surface">
                    <span className="font-body text-body-md">{tx.crop}</span>
                  </td>
                  <td className="py-gutter-md px-gutter-base text-light-on-surface-variant">
                    <span className="font-body text-body-sm">{tx.category}</span>
                  </td>
                  <td className="py-gutter-md px-gutter-base text-light-on-surface-variant tabular-nums">
                    <span className="font-body text-body-sm">{tx.date}</span>
                  </td>
                  <td className="py-gutter-md px-gutter-base">
                    <span
                      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full ${
                        isIncome
                          ? 'bg-light-primary-container text-light-on-primary-container'
                          : 'bg-light-error-container text-light-on-error-container'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isIncome ? 'bg-light-secondary' : 'bg-light-error'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="font-label text-label-sm">
                        {isIncome ? 'Income' : 'Expense'}
                      </span>
                    </span>
                  </td>
                  <td
                    className={`py-gutter-md px-gutter-base text-right tabular-nums ${
                      isIncome ? 'text-light-primary' : 'text-light-error'
                    }`}
                  >
                    <span className="font-label text-label-lg">{formattedAmount}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
