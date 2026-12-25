export const USER_PROFILE = {
  name: 'Vinay Deshmukh',
  shortName: 'Vinay',
  location: 'Nashik, Maharashtra',
  avatarUrl:
    'https://lh3.googleusercontent.com/aida/ALJJyrB2flVLBamVcNUORSdOxL_9B2LcpVdnZ1LgICQpkwSvuqd2Vy5M7XfjMbJm2YPaXFL5Ivc7pvVY9K3YJhbIjJOo2meWuvVUCgE7B0GhNwNheMR9t2KFlIyrwKy5Oj3YBw68JcSHe2asO63cZ9U4XvKFRfspW3Kr6ibnivy4fcPnpiB4zgZ4LgdU3MEbbaIZQUGIZT7FpCyl7Xf2yC1C2VU29pcWo-blXfwFSblrxFeoheqXuJbR1aypL2Zt',
};

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: '#dashboard' },
  { id: 'my-crops', label: 'My Crops', icon: 'eco', href: '#my-crops' },
  { id: 'crop-diary', label: 'Crop Diary', icon: 'menu_book', href: '#crop-diary' },
  { id: 'mandi-prices', label: 'Mandi Prices', icon: 'storefront', href: '#mandi-prices' },
  { id: 'profit-analysis', label: 'Profit Analysis', icon: 'monitoring', href: '#profit-analysis' },
  { id: 'price-alerts', label: 'Price Alerts', icon: 'notifications_active', href: '#price-alerts', badgeCount: 2 },
  { id: 'settings', label: 'Settings', icon: 'settings', href: '#settings' },
];

export const FINANCIAL_STATS = [
  {
    id: 'expenses',
    label: 'Total Expenses',
    value: '₹45,000',
    icon: 'receipt_long',
    iconBgClass: 'bg-light-error-container text-light-on-error-container',
    subtext: 'Seeds, fertilizer, labour & transport',
  },
  {
    id: 'earnings',
    label: 'Total Earnings',
    value: '₹78,000',
    icon: 'payments',
    iconBgClass: 'bg-light-primary-container text-light-on-primary-container',
    subtext: 'From 2 mandi crop sales',
  },
  {
    id: 'profit',
    label: 'Net Profit',
    value: '₹33,000',
    valueClass: 'text-light-primary',
    icon: 'trending_up',
    iconBgClass: 'bg-light-primary-container text-light-on-primary-container',
    badgeText: '42.3% Margin',
    subtext: 'this season',
  },
  {
    id: 'active-crops',
    label: 'Active Crops',
    value: '3',
    icon: 'spa',
    iconBgClass: 'bg-light-surface-container-high text-light-on-primary-container',
    subtext: 'Wheat, Onion, Tomato · 8.5 Acres',
  },
];

export const MANDI_PRICES = [
  {
    id: 'onion',
    crop: 'Onion (Red)',
    mandi: 'Lasalgaon APMC · 25 Dec',
    price: '₹2,450/qtl',
    priceClass: 'text-light-primary',
    note: 'Best Net Return',
  },
  {
    id: 'wheat',
    crop: 'Wheat (Lokwan)',
    mandi: 'Pimpalgaon APMC · 25 Dec',
    price: '₹2,620/qtl',
    priceClass: 'text-light-on-surface',
    note: 'Modal Price',
  },
  {
    id: 'tomato',
    crop: 'Tomato (Hybrid)',
    mandi: 'Nashik APMC · 24 Dec',
    price: '₹1,880/qtl',
    priceClass: 'text-light-on-surface',
    note: 'Modal Price',
  },
];

export const ACTIVE_CROPS = [
  {
    id: 'wheat-lokwan',
    name: 'Wheat (Lokwan)',
    seasonArea: 'Rabi 2025-26 · 3.5 Acres',
    status: 'Profitable',
    statusVariant: 'success',
    expenses: '₹18,500',
    currentStatus: '+₹14,500 Net',
    currentStatusClass: 'text-light-primary',
    imageAlt: 'Wheat crop in field',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCH6Zkrdia_KrckMUTSuv_RzbZmcWBUE-cr6-Xn3RG-cjpvq-UX61moMr6zJGQaHAazUD02aRu7V3UUUDYgiRqYmUFZzx3LSY8PrBGjC2u4q1CSxyiIrl4DlIaBoX0hiJzYYGEobScIyn5xbjkEiMABvo1r__H6iHGE3VDwLmNJ4iI1YMShSkHgwfhXYK1_dS35L1I9LBQBuUezNuh7M6StCkiypy9e2JYEVyvz-1fKP-z-',
  },
  {
    id: 'onion-red',
    name: 'Onion (Red Nashik)',
    seasonArea: 'Rabi 2025-26 · 3.0 Acres',
    status: 'Profitable',
    statusVariant: 'success',
    expenses: '₹16,200',
    currentStatus: '+₹18,500 Net',
    currentStatusClass: 'text-light-primary',
    imageAlt: 'Harvested red onions',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrDElnHpnAdodowjqu2uyFJrHvrT3PMnoqQdwc4AvWpG_zt79oERly7RgRS1oY30tup1yes1E2Pi3oX1zgLfMcWeHkBzDsZo6ykvAd6ZTzMRXQQmrcCIXDDRLhHoYPQc0woXBzFZngsMfK06BRy6wiysZMj5opycuOpmxeYZeNrDxT6x1yFnEWswrrzKxMecYS8s5S65jXhzkdMjOBoGxqG0wHPnRa28zUX0zb02_JQfoTE',
  },
  {
    id: 'tomato-hybrid',
    name: 'Tomato (Hybrid)',
    seasonArea: 'Rabi 2025-26 · 2.0 Acres',
    status: 'Growing',
    statusVariant: 'warning',
    expenses: '₹10,300',
    currentStatus: 'Pre-harvest stage',
    currentStatusClass: 'text-light-on-surface',
    imageAlt: 'Ripe tomatoes on vine',
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrDJLyb1YKX-RFY9tOF7iatetupZvfHWtFFb1bVxd8TliuTLD2tL62tb92klz8J4ltxW6e-rkltmSAgvZcmJe1MeHyVsyJ5WPDi88mTnma0muclhN_tWzgb9DSnhnuGZG3lWWz7i1rJzdsBHozFQx_inQm_7kCq1Kly1PUcsDZjgf-L28FMp4fPtFQjhsGZi64UcRhXn35-DfiBhZfOISRtgQHxzFQCjvMQbJU-IwXfAhOOkrQ',
  },
];

export const INITIAL_TRANSACTIONS = [
  {
    id: 'tx-1',
    description: 'Onion Lot Sale (14 qtl @ Lasalgaon)',
    crop: 'Onion',
    category: 'Crop Sale',
    date: '22 Dec 2026',
    type: 'income',
    amount: 34700,
  },
  {
    id: 'tx-2',
    description: 'DAP & Urea Fertilizer (6 Bags)',
    crop: 'Wheat',
    category: 'Fertilizer',
    date: '18 Dec 2026',
    type: 'expense',
    amount: 5400,
  },
  {
    id: 'tx-3',
    description: 'Harvesting & Sorting Labour (6 Workers)',
    crop: 'Onion',
    category: 'Labour',
    date: '15 Dec 2026',
    type: 'expense',
    amount: 4200,
  },
  {
    id: 'tx-4',
    description: 'Tractor Transport to Mandi',
    crop: 'Wheat',
    category: 'Transportation',
    date: '11 Dec 2026',
    type: 'expense',
    amount: 2800,
  },
  {
    id: 'tx-5',
    description: 'Certified Hybrid Tomato Seeds',
    crop: 'Tomato',
    category: 'Seeds',
    date: '05 Dec 2026',
    type: 'expense',
    amount: 3150,
  },
  {
    id: 'tx-6',
    description: 'Wheat Batch Sale (18 qtl @ Pimpalgaon)',
    crop: 'Wheat',
    category: 'Crop Sale',
    date: '02 Dec 2026',
    type: 'income',
    amount: 43300,
  },
];
