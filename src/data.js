// SAMPLE DATA ONLY: not real stock, prices or sales.
const p = (code, name, category, vehicle, model, cost, price, stock, min) =>
  ({ code, name, category, vehicle, model, cost, price, stock, min });

export const PRODUCTS = [
  p('BRK-014', 'Brake shoe set', 'Brakes', 'Motorcycle', 'Bajaj Boxer BM 100', 300, 450, 24, 8),
  p('ELC-003', 'Spark plug', 'Electrical', 'Tuk-Tuk', 'TVS King', 150, 250, 3, 10),
  p('TRN-021', 'Chain and sprocket kit', 'Transmission', 'Motorcycle', 'TVS HLX 125', 1100, 1500, 12, 5),
  p('ENG-007', 'Piston ring set', 'Engine', 'Tuk-Tuk', 'Bajaj RE', 550, 850, 7, 4),
  p('ELC-010', 'Headlight bulb', 'Electrical', 'Motorcycle', 'Universal 12V', 90, 180, 40, 10),
  p('TRN-004', 'Clutch cable', 'Transmission', 'Tuk-Tuk', 'Piaggio Ape', 200, 350, 2, 6)
];

// Sample company and barcode assignments
PRODUCTS.forEach((x, i) => { x.company = i % 2 ? 'OCELOT' : 'COMBOTEK'; x.barcode = '200000000' + (i + 1); });

export const SUPPLIER_EXPENSES = [{ name: 'Shop rent (weekly share)', amount: 2500 }, { name: 'Electricity', amount: 600 }];

const line = (i, qty) => ({ code: PRODUCTS[i].code, name: PRODUCTS[i].name, price: PRODUCTS[i].price, cost: PRODUCTS[i].cost, company: PRODUCTS[i].company, qty });
export const SALES = Array.from({ length: 14 }, (_, n) => {
  const d = new Date();
  d.setDate(d.getDate() - Math.floor(n / 2));
  return { id: 'DEMO-' + (100 + n), date: d.toISOString(), method: 'Cash', items: [line(n % 6, 1 + (n % 3)), line((n + 2) % 6, 1)] };
});
