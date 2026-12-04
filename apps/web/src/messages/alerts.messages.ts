import { defineMessages } from '@/i18n/core';

/**
 * `~` is a space where a line must not break; glue() turns it into U+00A0, as in proof.messages.ts. Vietnamese writes
 * the syllables of one word with spaces between them ("cảnh báo", "người thừa kế"), so a heading, a button or a short
 * label could break inside a word; vi-compounds-showcase.test.ts holds them. "X Layer" is one name in both languages.
 */
const glue = (s: string): string => s.replaceAll('~', '\u00A0');

export const messages = defineMessages(
  {
    confirmTitle: 'Confirming your email alerts',
    confirmedTitle: 'Your email alerts are on',
    confirmedStop: 'Every email has a link that stops them, in one click.',
    confirmError: 'The alerts could not be confirmed',
    vaultLabel: 'Vault',
    roleLabel: 'Your role',
    openVault: 'Open the vault',
    expiredTitle: 'This link no longer works',
    expiredBody:
      'It may have expired, or the alerts it was for were stopped. Sign up again from the vault page or your invitation link.',
    findVaults: 'Find your vaults',
    invalidTitle: 'This link is incomplete',
    invalidBody:
      'Part of it is missing or was changed, so nothing was sent. Open the link again from the email, or copy the whole address into your browser.',
    hostedOnlyTitle: 'Email alerts live on the main site',
    hostedOnlyBody:
      'This copy of Atropyle lives on the chain and has no server, so it cannot confirm or stop alerts. Open the link from the email as it came: it points to the main site.',
    unsubTitle: 'Stop email alerts?',
    unsubReady: 'This email address will get no more alerts for this vault. You can sign up again at any time.',
    unsubButton: 'Stop alerts',
    unsubWorking: 'Stopping…',
    unsubKeep: 'Nothing changes until you press the button. If you opened this link by mistake, just close the page.',
    unsubDoneTitle: 'Alerts stopped',
    unsubDoneBody: 'We deleted this email address from the alerts of this vault. You will get nothing more about it.',
    unsubAgain: 'Changed your mind? Sign up again from the vault page or your invitation link.',
    unsubError: 'The alerts could not be stopped',
    saidReading: 'Reading your link…',
    saidConfirming: 'Confirming…',
    confirmWorking: 'One moment: this page is telling Atropyle that this email address is yours. Nothing else is sent.',
    tokenNote:
      'The code from your link is no longer in the address bar, so a screenshot or a shared address cannot reveal it.',
    privacyLead: 'What Atropyle keeps, and for how long:',
  },
  {
    confirmTitle: glue('Đang xác~nhận cảnh~báo qua email'),
    confirmedTitle: glue('Cảnh~báo qua email đã bật'),
    confirmedStop: 'Mọi email đều có link để ngừng, chỉ bằng một lần bấm.',
    confirmError: glue('Chưa xác~nhận được cảnh~báo'),
    vaultLabel: 'Vault',
    roleLabel: glue('Vai~trò của bạn'),
    openVault: 'Mở vault',
    expiredTitle: 'Link này không còn dùng được',
    expiredBody:
      'Có thể link đã hết hạn, hoặc cảnh báo của nó đã bị ngừng. Hãy đăng ký lại từ trang vault hoặc từ link mời của bạn.',
    findVaults: 'Tìm vault của bạn',
    invalidTitle: glue('Link này không đầy~đủ'),
    invalidBody:
      'Một phần của link bị thiếu hoặc đã bị sửa, nên không có gì được gửi đi. Hãy mở lại link từ email, hoặc chép nguyên địa chỉ vào trình duyệt.',
    hostedOnlyTitle: glue('Cảnh~báo qua email nằm ở site chính'),
    hostedOnlyBody:
      'Bản Atropyle này nằm trên chain và không có máy chủ, nên không xác nhận hay ngừng cảnh báo được. Hãy mở link trong email đúng như nó được gửi: link đó trỏ tới site chính.',
    unsubTitle: glue('Ngừng cảnh~báo qua email?'),
    unsubReady:
      'Địa chỉ email này sẽ không nhận thêm cảnh báo nào cho vault này. Bạn có thể đăng ký lại bất cứ lúc nào.',
    unsubButton: glue('Ngừng cảnh~báo'),
    unsubWorking: 'Đang ngừng…',
    unsubKeep: 'Không có gì thay đổi cho tới khi bạn bấm nút. Nếu bạn lỡ mở link này, cứ đóng trang lại.',
    unsubDoneTitle: glue('Đã ngừng cảnh~báo'),
    unsubDoneBody:
      'Chúng tôi đã xoá địa chỉ email này khỏi cảnh báo của vault này. Bạn sẽ không nhận thêm gì về nó nữa.',
    unsubAgain: 'Đổi ý? Hãy đăng ký lại từ trang vault hoặc từ link mời của bạn.',
    unsubError: glue('Chưa ngừng được cảnh~báo'),
    saidReading: 'Đang đọc link của bạn…',
    saidConfirming: 'Đang xác nhận…',
    confirmWorking:
      'Chờ một chút: trang này đang báo cho Atropyle rằng địa chỉ email này là của bạn. Không gửi gì khác.',
    tokenNote: 'Mã trong link không còn trên thanh địa chỉ, nên ảnh chụp màn hình hay địa chỉ chia sẻ không làm lộ nó.',
    privacyLead: 'Atropyle giữ gì, và giữ bao lâu:',
  },
  {
    confirmTitle: '正在确认你的邮件提醒',
    confirmedTitle: '你的邮件提醒已开启',
    confirmedStop: '每封邮件都有一个链接，一键即可停止提醒。',
    confirmError: '无法确认提醒',
    vaultLabel: '金库',
    roleLabel: '你的角色',
    openVault: '打开金库',
    expiredTitle: '这个链接已失效',
    expiredBody: '它可能已经过期，或者它对应的提醒已被停止。请从金库页面或你的邀请链接重新订阅。',
    findVaults: '查找你的金库',
    invalidTitle: '这个链接不完整',
    invalidBody:
      '链接的一部分缺失或被改动了，所以没有发送任何内容。请从邮件中重新打开链接，或把完整地址复制到浏览器中。',
    hostedOnlyTitle: '邮件提醒在主站上',
    hostedOnlyBody:
      '这个 Atropyle 副本运行在链上，没有服务器，所以无法确认或停止提醒。请按邮件中的原样打开链接：它指向主站。',
    unsubTitle: '停止邮件提醒？',
    unsubReady: '这个邮箱地址将不再收到此金库的任何提醒。你可以随时重新订阅。',
    unsubButton: '停止提醒',
    unsubWorking: '正在停止…',
    unsubKeep: '在你按下按钮之前，什么都不会改变。如果你误点了这个链接，直接关闭页面即可。',
    unsubDoneTitle: '提醒已停止',
    unsubDoneBody: '我们已将这个邮箱地址从此金库的提醒中删除。你不会再收到与它有关的任何邮件。',
    unsubAgain: '改变主意了？请从金库页面或你的邀请链接重新订阅。',
    unsubError: '无法停止提醒',
    saidReading: '正在读取你的链接…',
    saidConfirming: '正在确认…',
    confirmWorking: '请稍候：本页面正在告诉 Atropyle 这个邮箱地址属于你。不会发送其他任何内容。',
    tokenNote: '你链接中的代码已从地址栏移除，所以截图或分享地址都不会泄露它。',
    privacyLead: 'Atropyle 保存什么，保存多久：',
  },
);
