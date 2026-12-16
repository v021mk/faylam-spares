export const COMPANIES = ['COMBOTEK', 'OCELOT'];
export function CompanyFilter({ value, onChange }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} aria-label="Company">
      <option value="">All companies</option>
      {COMPANIES.map(c => <option key={c}>{c}</option>)}
    </select>
  );
}
export const byCompany = (items, company) => items.filter(i => !company || i.company === company);
