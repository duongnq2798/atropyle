import { defineMessages } from '@/i18n/core';

/**
 * The wallet's buttons in the header, part of every page's first load. The sheet, the menu and the banner keep their
 * strings in wallet-overlays.messages.ts, which only their own chunks import (ruling R23).
 */
export const messages = defineMessages(
  {
    connect: 'Connect wallet',
    connectShort: 'Connect',
    connecting: 'Connecting…',
    restoring: 'Reconnecting your wallet…',
    accountButton: 'Wallet {account}',
    accountButtonWrong: 'Wallet {account}, wrong network',
  },
  {
    connect: 'Kết nối ví',
    connectShort: 'Kết nối',
    connecting: 'Đang kết nối…',
    restoring: 'Đang kết nối lại ví…',
    accountButton: 'Ví {account}',
    accountButtonWrong: 'Ví {account}, sai mạng',
  },
  {
    connect: '连接钱包',
    connectShort: '连接',
    connecting: '连接中…',
    restoring: '正在重新连接你的钱包…',
    accountButton: '钱包 {account}',
    accountButtonWrong: '钱包 {account}，网络不对',
  },
);
