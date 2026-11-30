import { defineMessages } from '@/i18n/core';

/**
 * The frame of the Decision X-ray (WOW Pick 2), in the first load of /verify/: its title, the wait and a failed load.
 * Everything else the X-ray says is in xray.messages.ts, which loads with its report.
 */
export const messages = defineMessages(
  {
    title: 'What the circuit decided',
    loading: 'Reading the transaction and its trace from X\u00a0Layer…',
    copyTx: 'Copy the transaction hash',
    failed: 'The X-ray could not load. Check the connection, then try again.',
  },
  {
    title: 'Circuit đã quyết\u00a0định gì',
    loading: 'Đang đọc giao\u00a0dịch và trace của nó từ X\u00a0Layer…',
    copyTx: 'Sao\u00a0chép mã giao\u00a0dịch',
    failed: 'Không tải được X-ray. Hãy kiểm tra kết\u00a0nối rồi thử\u00a0lại.',
  },
);
