import { DRILL_OWNER_FEE_WEI } from '@/config/facts';
import type { Lang } from '@/i18n/core';
import { formatCount } from '@/lib/count';

/** The network fees of the record's whole rehearsal, in OKB to 6 decimals: 0.000011 in English, 0,000011 in Vietnamese. */
export function drillFee(lang: Lang): string {
  return formatCount(Number(DRILL_OWNER_FEE_WEI) / 1e18, lang, 6);
}
