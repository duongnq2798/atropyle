import { defineMessages } from '@/i18n/core';

/**
 * The heir letter of /vault/ (Plan 7B Task 11, spec §16.2 and §18.4.2 T11), for an heir and for the recovery wallet.
 * The heir receives; nothing here says claim or unlock. In Vietnamese the vault "trao" (passes on) and nothing says
 * the assets were already handed over: they stay in the owner's wallet until someone delivers them (R22).
 */
export const messages = defineMessages(
  {
    title: 'What this vault leaves you',
    titleRecover: 'A recovery names this wallet',
    to: 'To',
    from: 'From',
    openActive: 'Nothing has happened. This is what was set aside for you. The owner last checked in on {date}.',
    openSilent:
      'They have been silent since {date}. That is longer than the plan allows: anyone, you included, may now raise the alarm, and the owner can still answer it.',
    openAlarm:
      'They have been silent since {date}. The alarm is raised: if they do not check in before it ends, the vault passes to the heirs.',
    openDue:
      'They have been silent since {date}, and did not answer the alarm. The vault can now pass to the heirs: anyone can make that happen, you included.',
    openRecovery:
      'The guardians have started a wallet recovery. If the owner does not stop it, the assets go to the recovery wallet, not to the heirs.',
    openReleased:
      "Since {date} the vault has passed to the heirs. The assets stay in the owner's wallet until someone delivers them; anyone can, you included.",
    openDelivered: 'On {date} the vault passed to the heirs, and your share has reached your wallet.',
    openReleasedEmpty:
      'On {date} the vault passed to the heirs. It covered no assets, so there was nothing to deliver.',
    openReleasedRecover: 'The vault passed to the recovery wallet the guardians chose. Nothing goes to the heirs.',
    openExpired: 'This Drill has expired: it was a rehearsal, and nothing more will happen to it.',
    openRecoverPending:
      "The guardians chose this wallet to receive the owner's assets. If the owner does not stop it, that can happen from {date}.",
    openRecoverDue:
      'The owner did not stop the recovery. The vault can now pass to this wallet: anyone can make that happen, you included.',
    openRecoverReleased:
      "Since {date} the vault has passed to this wallet. The assets stay in the owner's old wallet until someone delivers them; anyone can, you included.",
    openRecoverDelivered: 'On {date} the vault passed to this wallet, and the covered assets have reached it.',
    openRecoverReleasedEmpty:
      'On {date} the vault passed to this wallet. It covered no assets, so there was nothing to deliver.',
    body: "Atropyle never holds the assets. A circuit on X Layer decides when the vault passes on, and the vault's contract decides who receives how much. Anyone can check each step below.",
    drillNote: 'This vault is a Drill: a rehearsal that runs in minutes.',
    threadLabel: "The vault's thread: {state}",
    threadLabelAhead: "The vault's thread: {state} now; dashed, where it leads if nothing changes: {ahead}",
    legendTitle: 'Who each branch is',
    legendYou: 'You',
    legendHeir: 'Heir {n}',
    legendAbout: 'about',
    sharesTitle: 'Who receives what',
    sharesCaption: 'If the vault passed on now, from what the owner holds and allows today.',
    shareYou: 'you',
    shareNft: 'NFT',
    sharesEmpty: "The owner's wallet holds nothing the vault covers right now.",
    sharesEmptyReleased: "Nothing the vault covers is left in the owner's wallet to deliver.",
    receivedTitle: 'What you received',
    shareUncovered: "Part of this token is not covered: it stays in the owner's wallet.",
    signed: 'Signed by their last check-in',
    vaultOn: 'This vault on {name}',
    stepsTitle: 'What you can do',
    stepVerify: 'Check the circuit yourself',
    stepVerifyHelp: 'Anyone can prove that the circuit deciding this vault is the one that was published.',
    stepVerifyGo: 'Run the check',
    stepMoveTitle: 'Move the vault on',
    stepMoveIdle: 'Nothing to move on now.',
    moveHelpAlarm:
      'The owner has missed their check-ins. Raising the alarm gives them one last window to answer; if they do not, the vault passes to the heirs. Anyone can raise it, you included.',
    moveHelpRelease:
      'The time to answer the alarm is over. This passes the vault to the heirs; then step 3 sends each their share.',
    moveHelpRecover:
      'The time to stop the recovery is over. This passes the vault to this wallet; then step 3 sends the assets here.',
    stepReceiveTitle: 'Receive',
    stepReceivedTitle: 'Received',
    receiveHelp:
      "Sends each heir their share from the owner's wallet, in one transaction. Anyone can send it; the assets go only to the heirs.",
    receiveHelpRecover:
      "Sends the covered assets from the owner's old wallet to this wallet, in one transaction. Anyone can send it.",
    receive: 'Receive',
    receiveHint: 'Hold to receive. This cannot be undone.',
    receiveDone: 'Now confirm in your wallet',
    received: 'Received · block {block}',
    receiveIdle: 'Nothing to receive now.',
    receivedNote: 'Delivered to your wallet: what you received is in the letter above.',
    resultsTitle: 'Transfers',
  },
  {
    title: 'Điều vault này để\u00a0lại cho bạn',
    titleRecover: 'Một\u00a0lần khôi\u00a0phục đã chọn ví này',
    to: 'Gửi',
    from: 'Từ',
    openActive: 'Chưa có gì xảy ra. Đây là phần đã được dành cho bạn. Chủ vault điểm danh lần gần nhất vào {date}.',
    openSilent:
      'Chủ vault đã im lặng từ {date}. Như vậy là lâu hơn kế hoạch cho phép: bất kỳ ai, kể cả bạn, giờ có thể báo động, và chủ vault vẫn có thể trả lời.',
    openAlarm:
      'Chủ vault đã im lặng từ {date}. Báo động đã được bật: nếu chủ vault không điểm danh trước khi hết thời gian báo động, vault sẽ trao cho những người thừa kế.',
    openDue:
      'Chủ vault đã im lặng từ {date} và không trả lời báo động. Giờ vault có thể trao cho những người thừa kế: bất kỳ ai cũng làm được việc này, kể cả bạn.',
    openRecovery:
      'Những người giám hộ đã bắt đầu khôi phục ví. Nếu chủ vault không ngăn\u00a0lại, tài sản sẽ chuyển sang ví khôi phục, không đến những người thừa kế.',
    openReleased:
      'Từ {date}, đã tới lúc vault trao tài sản cho những người thừa kế. Tài sản vẫn nằm trong ví chủ vault cho tới khi có người chuyển đi; bất kỳ ai cũng làm được, kể cả bạn.',
    openDelivered: 'Ngày {date}, vault đã trao cho những người thừa kế, và phần của bạn đã về ví của bạn.',
    openReleasedEmpty:
      'Ngày {date}, vault đã được trao cho những người thừa kế. Vault không phủ tài sản nào, nên không có gì để chuyển.',
    openReleasedRecover:
      'Đã tới lúc vault trao tài sản cho ví khôi phục mà những người giám hộ chọn. Những người thừa kế sẽ không nhận gì.',
    openExpired: 'Drill (bản diễn tập) này đã hết hạn: đó chỉ là buổi diễn tập, và sẽ không có gì xảy ra với nó nữa.',
    openRecoverPending:
      'Những người giám hộ đã chọn ví này để nhận tài sản của chủ vault. Nếu chủ vault không ngăn\u00a0lại, việc này có thể diễn ra từ {date}.',
    openRecoverDue:
      'Chủ vault đã không ngăn lần khôi phục. Giờ vault có thể trao cho ví này: bất kỳ ai cũng làm được, kể cả bạn.',
    openRecoverReleased:
      'Từ {date}, đã tới lúc vault trao tài sản cho ví này. Tài sản vẫn nằm trong ví cũ của chủ vault cho tới khi có người chuyển đi; bất kỳ ai cũng làm được, kể cả bạn.',
    openRecoverDelivered: 'Ngày {date}, vault đã trao cho ví này, và tài sản vault phủ đã về ví này.',
    openRecoverReleasedEmpty:
      'Ngày {date}, vault đã được trao cho ví này. Vault không phủ tài sản nào, nên không có gì để chuyển.',
    body: 'Atropyle không bao giờ giữ tài sản. Một mạch trên X Layer quyết định khi nào vault được trao, còn hợp đồng của vault quyết định ai nhận bao nhiêu. Ai cũng có thể kiểm tra từng bước dưới đây.',
    drillNote: 'Vault này là Drill: một bản diễn tập chạy theo phút.',
    threadLabel: 'Sợi\u00a0chỉ của vault: {state}',
    threadLabelAhead: 'Sợi chỉ của vault: hiện là {state}; nét đứt là nơi nó dẫn tới nếu không có gì thay đổi: {ahead}',
    legendTitle: 'Mỗi nhánh là của ai',
    legendYou: 'Bạn',
    legendHeir: 'Người\u00a0thừa\u00a0kế {n}',
    legendAbout: 'khoảng',
    sharesTitle: 'Ai nhận gì',
    sharesCaption: 'Nếu vault được trao ngay lúc này, theo những gì chủ vault đang giữ và cho phép hôm nay.',
    shareYou: 'bạn',
    shareNft: 'NFT',
    sharesEmpty: 'Ví chủ vault hiện không có gì mà vault đang phủ.',
    sharesEmptyReleased: 'Trong ví chủ vault không còn gì vault phủ để chuyển đi.',
    receivedTitle: 'Những gì bạn đã nhận',
    shareUncovered: 'Một phần token này chưa được phủ: phần đó ở lại ví chủ vault.',
    signed: 'Ký bằng lần điểm\u00a0danh cuối',
    vaultOn: 'Vault này trên {name}',
    stepsTitle: 'Những việc bạn có thể làm',
    stepVerify: 'Tự kiểm\u00a0tra mạch',
    stepVerifyHelp: 'Ai cũng có thể chứng minh mạch quyết định vault này đúng là mạch đã được công bố.',
    stepVerifyGo: 'Chạy kiểm\u00a0tra',
    stepMoveTitle: 'Đẩy vault đi tiếp',
    stepMoveIdle: 'Hiện chưa có gì để đẩy đi tiếp.',
    moveHelpAlarm:
      'Chủ vault đã lỡ các lần điểm danh. Báo động cho chủ vault một khoảng thời gian cuối để trả lời; nếu không, vault sẽ trao cho những người thừa kế. Bất kỳ ai cũng bật được, kể cả bạn.',
    moveHelpRelease:
      'Thời gian trả lời báo động đã hết. Việc này trao vault cho những người thừa kế; sau đó bước 3 chuyển phần của từng người.',
    moveHelpRecover:
      'Thời gian ngăn lần khôi phục đã hết. Việc này trao vault cho ví này; sau đó bước 3 chuyển tài sản về đây.',
    stepReceiveTitle: 'Nhận',
    stepReceivedTitle: 'Đã nhận',
    receiveHelp:
      'Chuyển phần của từng người thừa kế từ ví chủ vault, trong một giao dịch. Ai cũng gửi được; tài sản chỉ đến những người thừa kế.',
    receiveHelpRecover:
      'Chuyển tài sản vault đang phủ từ ví cũ của chủ vault sang ví này, trong một giao dịch. Ai cũng gửi được.',
    receive: 'Nhận',
    receiveHint: 'Giữ để nhận. Việc này không thể hoàn tác.',
    receiveDone: 'Giờ hãy xác\u00a0nhận trong ví của bạn',
    received: 'Đã nhận · block {block}',
    receiveIdle: 'Hiện chưa có gì để nhận.',
    receivedNote: 'Đã chuyển về ví của bạn: những gì bạn đã nhận có trong lá thư phía trên.',
    resultsTitle: 'Các lần chuyển',
  },
  {
    title: '这个金库留给你的',
    titleRecover: '一次恢复指定了这个钱包',
    to: '致',
    from: '来自',
    openActive: '目前什么都没有发生。这是为你留下的部分。所有者最近一次签到是在 {date}。',
    openSilent:
      '所有者自 {date} 起一直沉默，已超出计划允许的时间：任何人（包括你）现在都可以拉响警报，而所有者仍然可以回应。',
    openAlarm: '所有者自 {date} 起一直沉默。警报已经拉响：如果警报结束前所有者没有签到，金库将交给继承人。',
    openDue: '所有者自 {date} 起一直沉默，也没有回应警报。现在金库可以交给继承人了：任何人都可以推动这一步，包括你。',
    openRecovery: '守护人已经发起钱包恢复。如果所有者不阻止，资产将转到恢复钱包，而不是交给继承人。',
    openReleased:
      '自 {date} 起，金库已交给继承人。在有人把资产送达之前，它们仍留在所有者的钱包里；任何人都可以送达，包括你。',
    openDelivered: '{date}，金库已交给继承人，你的份额也已到达你的钱包。',
    openReleasedEmpty: '{date}，金库已交给继承人。它没有覆盖任何资产，所以无需送达。',
    openReleasedRecover: '金库已转到守护人选定的恢复钱包。继承人不会收到任何东西。',
    openExpired: '这次演练已过期：它只是一次排练，之后不会再有任何变化。',
    openRecoverPending: '守护人选定了这个钱包来接收所有者的资产。如果所有者不阻止，最早可从 {date} 起执行。',
    openRecoverDue: '所有者没有阻止这次恢复。现在金库可以转到这个钱包了：任何人都可以推动这一步，包括你。',
    openRecoverReleased:
      '自 {date} 起，金库已转到这个钱包。在有人把资产送达之前，它们仍留在所有者原来的钱包里；任何人都可以送达，包括你。',
    openRecoverDelivered: '{date}，金库已转到这个钱包，覆盖的资产也已到达。',
    openRecoverReleasedEmpty: '{date}，金库已转到这个钱包。它没有覆盖任何资产，所以无需送达。',
    body: 'Atropyle 从不持有资产。X Layer 上的一个电路决定金库何时交出，金库的合约决定谁收到多少。下面的每一步，任何人都可以核对。',
    drillNote: '这个金库是演练（Drill）：一次以分钟计时的排练。',
    threadLabel: '金库的线：{state}',
    threadLabelAhead: '金库的线：现在是 {state}；虚线是没有任何变化时它的去向：{ahead}',
    legendTitle: '每条分支是谁',
    legendYou: '你',
    legendHeir: '继承人 {n}',
    legendAbout: '约',
    sharesTitle: '谁收到什么',
    sharesCaption: '假如金库此刻交出，按所有者今天持有并授权的资产计算。',
    shareYou: '你',
    shareNft: 'NFT',
    sharesEmpty: '所有者的钱包里目前没有金库覆盖的资产。',
    sharesEmptyReleased: '所有者的钱包里已没有金库覆盖、可以送达的资产。',
    receivedTitle: '你收到的',
    shareUncovered: '这种代币有一部分未被覆盖：那部分留在所有者的钱包里。',
    signed: '落款：最后一次签到',
    vaultOn: '这个金库在 {name} 上',
    stepsTitle: '你可以做什么',
    stepVerify: '亲自检查电路',
    stepVerifyHelp: '任何人都可以证明：决定这个金库的电路，正是公开发布的那一个。',
    stepVerifyGo: '运行检查',
    stepMoveTitle: '推动金库进入下一步',
    stepMoveIdle: '目前没有可推进的步骤。',
    moveHelpAlarm:
      '所有者错过了签到。拉响警报会给他们最后一段回应的时间；如果没有回应，金库将交给继承人。任何人都可以拉响，包括你。',
    moveHelpRelease: '回应警报的时间已经结束。这一步把金库交给继承人；随后第 3 步把每个人的份额发给他们。',
    moveHelpRecover: '阻止恢复的时间已经结束。这一步把金库转到这个钱包；随后第 3 步把资产发到这里。',
    stepReceiveTitle: '接收',
    stepReceivedTitle: '已接收',
    receiveHelp: '用一笔交易，从所有者的钱包把每位继承人的份额发给他们。任何人都可以发送；资产只会流向继承人。',
    receiveHelpRecover: '用一笔交易，把覆盖的资产从所有者原来的钱包发到这个钱包。任何人都可以发送。',
    receive: '接收',
    receiveHint: '按住以接收。此操作无法撤销。',
    receiveDone: '现在请在钱包中确认',
    received: '已接收 · 区块 {block}',
    receiveIdle: '目前没有可接收的资产。',
    receivedNote: '已送达你的钱包：你收到的内容见上方的信。',
    resultsTitle: '转账记录',
  },
);
