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
    needsCrossCheck:
      'The trace of a transaction comes from a node run by another operator, outside the X\u00a0Layer nodes this copy of the site was published with, so nothing was asked. Turn on the cross-check on the Status page to ask it.',
    openCrossCheck: 'Open the cross-check',
  },
  {
    title: 'Circuit đã quyết\u00a0định gì',
    loading: 'Đang đọc giao\u00a0dịch và trace của nó từ X\u00a0Layer…',
    copyTx: 'Sao\u00a0chép mã giao\u00a0dịch',
    failed: 'Không tải được X-ray. Hãy kiểm tra kết\u00a0nối rồi thử\u00a0lại.',
    needsCrossCheck:
      'Trace của một giao\u00a0dịch đến từ một node do bên vận\u00a0hành khác chạy, ngoài các node X\u00a0Layer mà bản site này được phát\u00a0hành cùng, nên chưa có gì được hỏi. Hãy bật kiểm\u00a0chéo ở trang Trạng\u00a0thái để hỏi node đó.',
    openCrossCheck: 'Mở phần kiểm\u00a0chéo',
  },
  {
    title: '电路做了什么决定',
    loading: '正在从 X Layer 读取这笔交易及其执行轨迹…',
    copyTx: '复制交易哈希',
    failed: '决策透视未能加载。请检查网络连接，然后重试。',
    needsCrossCheck:
      '交易的执行轨迹来自另一家运营方运行的节点，不在本站这份副本发布时附带的 X Layer 节点之列，所以还没有向它查询。请在“状态”页面开启交叉核验，再向它查询。',
    openCrossCheck: '打开交叉核验',
  },
);
