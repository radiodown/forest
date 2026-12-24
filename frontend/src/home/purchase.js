import { saleVat } from './prices.js'

// 2026-12-24 reference, not a live quote. All calculations here are in won.
export const referenceDiscount = 13.1051
export const defaults = {
  homes: 1, regulated: false, firstHome: false, taxBase: null,
  bondBase: null, joint: false, share: 50, hold: false, discount: referenceDiscount,
  stamp: null, filing: 18000, extra: 0,
}
export const maxAmount = 99_999_999_999

// Persist user choices only. Leave calculated amounts unset so option edits reprice the home.
export function purchaseSettings(input) {
  const result = {}
  for (const [key, fallback] of Object.entries(defaults)) {
    const raw = input?.[key]
    if (raw == null || raw === '') continue
    if (typeof fallback === 'boolean') {
      if (raw === true) result[key] = true
      continue
    }
    if (typeof raw !== 'number' && typeof raw !== 'string') continue
    const value = Number(raw)
    if (!Number.isFinite(value) || value === fallback) continue
    if (key === 'discount') {
      if (value >= 0 && value <= 100) result[key] = Math.round(value * 10000) / 10000
    } else if (key === 'share') {
      if (value >= 0.01 && value <= 99.99) result[key] = Math.round(value * 100) / 100
    } else if (key === 'filing') {
      if ([10000, 15000, 18000].includes(value)) result[key] = value
    } else if (key === 'homes') {
      if ([1, 2, 3, 4].includes(value)) result[key] = value
    } else if (Number.isInteger(value) && value <= maxAmount &&
      value >= (key === 'taxBase' || key === 'bondBase' ? 1 : 0)) {
      result[key] = value
    }
  }
  if (result.homes) delete result.firstHome
  if (!result.joint) delete result.share
  if (result.hold) delete result.discount
  return result
}

// 지방세법 제11조·제13조의2. Store the rate in basis points (1 = 0.01%).
export function acquisitionRate(base, homes, regulated) {
  if (homes >= 4 || (regulated && homes >= 3)) return 1200
  if (homes === 3 || (regulated && homes === 2)) return 800
  if (base <= 600_000_000) return 100
  if (base >= 900_000_000) return 300
  return Math.round(base / 1_500_000) - 300
}

const truncateTax = value => Math.floor(value / 10) * 10

function acquisitionTaxes(base, over85, settings) {
  const { homes, regulated, firstHome } = settings
  const rate = acquisitionRate(base, homes, regulated)
  const gross = truncateTax(base * rate / 10000)
  const canReduce = homes === 1 && base <= 1_200_000_000
  const reduction = firstHome && canReduce ? Math.min(gross, 2_000_000) : 0
  const acquisition = gross - reduction
  const education = truncateTax(rate >= 800 ? base * 4 / 1000 : acquisition / 10)
  const ruralRate = rate === 1200 ? 10 : rate === 800 ? 6 : 2
  const rural = over85 ? truncateTax(base * ruralRate / 1000 + reduction / 5) : 0
  return { rate, canReduce, reduction, acquisition, education, rural }
}

// 주택도시기금법 시행령 별표. 파주시 주택 소유권이전은 '그 밖의 지역'.
function bondForShare(base) {
  const perThousand = base >= 600_000_000 ? 26 : base >= 260_000_000 ? 21
    : base >= 160_000_000 ? 18 : base >= 100_000_000 ? 16
      : base >= 50_000_000 ? 14 : base >= 20_000_000 ? 13 : 0
  const face = Math.round(base * perThousand / 10_000_000) * 10000
  return { base, perThousand, face }
}

export function housingBond(base, { joint, share, hold, discount }) {
  // Apply the bracket and 10,000-won rounding to each owner's interest separately.
  const first = joint ? Math.round(base * Math.round(share * 100) / 10000) : base
  const owners = [bondForShare(first)]
  if (joint) owners.push(bondForShare(base - first))
  const face = owners.reduce((sum, owner) => sum + owner.face, 0)
  const cash = hold ? face : Math.round(face * Math.round(discount * 10000) / 1_000_000)
  return { base, owners, face, cash }
}

// 인지세법 제3조. The unit supply contract is always over 100 million won here.
export function stampDuty(amount) {
  if (amount > 1_000_000_000) return 350000
  if (amount > 100_000_000) return 150000
  if (amount > 50_000_000) return 70000
  if (amount > 30_000_000) return 40000
  if (amount > 10_000_000) return 20000
  return 0
}

export function purchaseEstimate(prices, area, input) {
  const settings = { ...defaults, ...purchaseSettings(input) }
  const contract = prices.total * 1000
  const sale = (prices.sale ?? 0) * 1000
  const expansion = (prices.expansion ?? 0) * 1000
  const options = contract - sale - expansion
  const vat = saleVat(prices.sale) + Math.round((expansion + options) / 11)
  const autoBase = contract - vat
  const base = settings.taxBase ?? autoBase
  const taxes = acquisitionTaxes(base, area > 85, settings)
  const bond = housingBond(settings.bondBase ?? base, settings)
  const autoStamp = (stampDuty(sale) + stampDuty(expansion) + stampDuty(options)) / 2
  const stamp = settings.stamp ?? autoStamp
  const additional = taxes.acquisition + taxes.education + taxes.rural + stamp +
    settings.filing + settings.extra + bond.cash
  return {
    settings, contract, vat, autoBase, base, taxes, bond, autoStamp, stamp,
    additional, total: contract + additional,
  }
}
