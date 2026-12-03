import { defineMessages } from '@/i18n/core';

/**
 * The record scene of the home page (spec §18.4.3 T7b, src/home/record-scene.tsx) and the hero's link to it, read only
 * by server components through src/i18n/say.tsx: none of it reaches a script. `~` is a space where a line must not
 * break, as in story.messages.ts. Every number is a parameter, read from src/content/witness.json; the token's symbol
 * is never in a message: the scene prints it apart, inside [data-untrusted].
 */
const glue = (s: string): string => s.replaceAll('~', ' ');

export const messages = defineMessages(
  {
    link: 'No wallet? Watch an heir get paid.',
    stamp: glue('{day} · X~Layer mainnet · a real vault'),
    stampDrill: glue('{day} · X~Layer mainnet · a~Drill'),
    title: 'One life, on the record',
    lead: glue(
      'A vault on X~Layer mainnet, replayed from its receipts: from the moment it was made to an heir paid {min}~min {sec}~s later.',
    ),
    leadDrill: glue(
      'A Drill is a rehearsal: a real vault on X~Layer mainnet whose clock runs in minutes instead of months. Replayed from its receipts, from the moment it was made to an heir paid {min}~min {sec}~s later.',
    ),
    block: 'Block number',
    clock: 'Time on the chain, UTC',
    play: 'Play the record',
    shown: glue('{span}~s, shown in~{play}'),
    stepAt: glue('{time} UTC · block~{block}'),
    ownerTitle: 'The owner signs, then goes silent.',
    ownerBefore: 'Makes the vault and lets it move',
    ownerMade: 'Makes the vault',
    ownerAfter: '. No signature after that.',
    alarmTitle: 'The keeper raises the alarm.',
    alarmTitleAnyone: 'Another wallet raises the alarm.',
    alarmBody:
      'Anyone could have: the call is open to every wallet. The keeper is an automatic courier that anyone can run, so no one can block it.',
    dollar: '(a digital dollar)',
    paidTitle: 'reaches the heir.',
    paidNew: 'A wallet outside the team that had never sent a transaction. It signed nothing.',
    paidOutside: 'A wallet outside the team. It signed nothing for this.',
    paidPlain: 'The heir signed nothing for this.',
    sentBy: 'Sent by {who}',
    paidTo: 'Paid to the heir',
    owner: 'the owner',
    keeper: 'the keeper',
    anyone: 'another wallet',
    decided: 'Decided:',
    txCreate: 'The vault is made',
    txApprove: 'The owner approves the vault',
    txAlarm: 'The alarm',
    txPaid: 'The payment',
    none: 'Nobody pressed a button.',
    open: 'Open this vault',
    verify: 'Verify it',
  },
  {
    link: glue('Không có ví? Xem một người~thừa~kế nhận~tiền.'),
    stamp: glue('{day} · mainnet X~Layer · một vault~thật'),
    stampDrill: glue('{day} · mainnet X~Layer · một~Drill'),
    title: glue('Một đời, có hồ~sơ'),
    lead: glue(
      'Một vault trên mainnet X~Layer, phát~lại từ biên~nhận của nó: từ lúc được tạo tới khi người~thừa~kế nhận~tiền, {min}~phút {sec}~giây sau.',
    ),
    leadDrill: glue(
      'Drill là một buổi diễn~tập: một vault thật trên mainnet X~Layer, với đồng~hồ chạy theo phút thay vì theo tháng. Phát~lại từ biên~nhận của nó, từ lúc được tạo tới khi người~thừa~kế nhận~tiền, {min}~phút {sec}~giây sau.',
    ),
    block: glue('Số block'),
    clock: glue('Giờ trên chain, UTC'),
    play: glue('Phát~lại hồ~sơ'),
    shown: glue('{span}~giây, chiếu trong~{play}'),
    stepAt: glue('{time} UTC · block~{block}'),
    ownerTitle: glue('Chủ~ví ký, rồi im~lặng.'),
    ownerBefore: glue('Tạo vault và cho~phép nó chuyển'),
    ownerMade: glue('Tạo vault'),
    ownerAfter: glue('. Sau đó không ký gì~nữa.'),
    alarmTitle: glue('Keeper bật báo~động.'),
    alarmTitleAnyone: glue('Một ví khác bật báo~động.'),
    alarmBody: glue(
      'Ai cũng gọi được: lệnh này mở cho mọi~ví. Keeper là một người đưa~thư tự~động mà ai cũng chạy được, nên không ai chặn được nó.',
    ),
    dollar: glue('(một đồng đô~la số)'),
    paidTitle: glue('tới tay người~thừa~kế.'),
    paidNew: glue('Một ví ngoài đội~ngũ, chưa từng gửi giao~dịch nào. Ví đó không ký gì cả.'),
    paidOutside: glue('Một ví ngoài đội~ngũ. Ví đó không ký gì cho việc này.'),
    paidPlain: glue('Người~thừa~kế không ký gì cho việc này.'),
    sentBy: glue('Gửi bởi {who}'),
    paidTo: glue('Trao cho người~thừa~kế'),
    owner: glue('chủ~ví'),
    keeper: 'keeper',
    anyone: glue('một ví khác'),
    decided: glue('Quyết~định:'),
    txCreate: glue('Vault được tạo'),
    txApprove: glue('Chủ~ví cho~phép vault'),
    txAlarm: glue('Báo~động'),
    txPaid: glue('Khoản trao'),
    none: glue('Không ai bấm nút nào.'),
    open: glue('Mở vault này'),
    verify: glue('Kiểm~chứng'),
  },
);
