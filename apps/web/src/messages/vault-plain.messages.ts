import { defineMessages } from '@/i18n/core';

/**
 * The vault page in plain words: what a Drill is, who gets what, and each asset in sentences. Apart from
 * vault.messages.ts, which the role panels load too: only the page's own first load carries these.
 * The vault never holds an asset: the owner keeps it and the vault holds a permission to move it at the release.
 */
export const messages = defineMessages(
  {
    drillNote: 'A rehearsal: a real vault whose clock runs in minutes instead of months.',
    guardiansHelp: 'People the owner trusts to confirm.',
    heirN: 'Heir {n}',
    guardianN: 'Guardian {n}',
    getsShare: 'Gets {share} of each token below.',
    getsShareItems: 'Gets {share} of each token below, and the items marked for {heir}.',
    getsItems: 'Gets the items below marked for {heir}.',
    lead: 'These stay in the owner’s wallet until the plan is released.',
    circuit: 'A TapeOut circuit (#{id})',
    circuitHelp: 'Whoever holds it owns the container that serves a website.',
    holdsIt: 'The owner still holds it.',
    holds: 'The owner still holds',
    notHeld: 'Not in the owner’s wallet now.',
    toHeir: 'If the plan is released, it goes to {heir}.',
    toHeirs: 'If the plan is released, the heirs share it as above.',
    wait: 'The plan is released: anyone can now deliver it.',
    partly: 'The vault may move only {percent}% of it.',
    engineers: 'For engineers',
    timingLine:
      'Check in every {period} to say “I’m still here”. After {threshold} missed check-ins anyone can raise an alarm, then the owner has {window} to cancel it.',
    untrustedNote:
      'Names in the typewriter font come from the token: anyone can write anything there. Trust the address, not the name.',
    recoveryPowerOwner:
      'Wallet recovery is on: {k} of {n} guardians acting together can move 100% of the covered assets to any wallet they choose. You can stop it only by checking in before the {window} alarm window ends.',
    recoveryPowerOther:
      'Wallet recovery is on: {k} of {n} guardians acting together can move 100% of the covered assets to any wallet they choose. The owner can stop it only by checking in before the {window} alarm window ends.',
    coverageLow: 'The vault can move only part of some assets. The heirs would receive less than the owner holds.',
  },
  {
    drillNote: 'Một bản diễn\u00a0tập: vault\u00a0thật, đồng hồ chạy theo phút thay vì theo tháng.',
    guardiansHelp: 'Những người chủ\u00a0vault tin để xác\u00a0nhận.',
    heirN: 'Người\u00a0thừa\u00a0kế\u00a0{n}',
    guardianN: 'Người\u00a0giám\u00a0hộ\u00a0{n}',
    getsShare: 'Nhận {share} mỗi token bên dưới.',
    getsShareItems: 'Nhận {share} mỗi token bên dưới, và các món ghi cho {heir}.',
    getsItems: 'Nhận các món bên dưới ghi cho {heir}.',
    lead: 'Chúng vẫn nằm trong ví của chủ vault cho tới lúc trao.',
    circuit: 'Một mạch TapeOut (#{id})',
    circuitHelp: 'Ai giữ nó thì sở hữu container đang phục vụ một trang web.',
    holdsIt: 'Chủ vault vẫn đang giữ nó.',
    holds: 'Chủ\u00a0vault vẫn đang giữ',
    notHeld: 'Lúc này không có trong ví của chủ vault.',
    toHeir: 'Khi tới lúc trao, nó sẽ về {heir}.',
    toHeirs: 'Khi tới lúc trao, những người thừa kế chia nó như trên.',
    wait: 'Đã tới lúc trao: giờ ai cũng có thể chuyển nó đi.',
    partly: 'Vault chỉ được chuyển {percent}% của nó.',
    engineers: 'Dành cho kỹ\u00a0sư',
    timingLine:
      'Điểm danh mỗi {period} để nói “Tôi vẫn ở đây”. Sau {threshold} lần bỏ lỡ, ai cũng có thể báo động, rồi chủ vault còn {window} để huỷ.',
    untrustedNote:
      'Tên in kiểu chữ máy do chính token khai: ai cũng viết gì vào đó được. Hãy tin địa chỉ, đừng tin cái tên.',
    recoveryPowerOwner:
      'Đã bật khôi phục ví: {k} trên {n} người giám hộ cùng hành động thì có thể chuyển 100% tài sản vault đang phủ sang bất kỳ ví nào họ chọn. Bạn chỉ có thể ngăn lại bằng cách điểm danh trước khi hết thời gian báo động {window}.',
    recoveryPowerOther:
      'Đã bật khôi phục ví: {k} trên {n} người giám hộ cùng hành động thì có thể chuyển 100% tài sản vault đang phủ sang bất kỳ ví nào họ chọn. Chủ vault chỉ có thể ngăn lại bằng cách điểm danh trước khi hết thời gian báo động {window}.',
    coverageLow: 'Vault chỉ chuyển được một phần của vài tài sản. Người thừa kế sẽ nhận ít hơn số chủ đang giữ.',
  },
  {
    drillNote: '一次演练：真实的金库，只是时钟以分钟计，而不是以月计。',
    guardiansHelp: '所有者信任、可以替他确认的人。',
    heirN: '继承人 {n}',
    guardianN: '守护人 {n}',
    getsShare: '获得下面每种代币的 {share}。',
    getsShareItems: '获得下面每种代币的 {share}，以及标明给 {heir} 的物品。',
    getsItems: '获得下面标明给 {heir} 的物品。',
    lead: '计划释放之前，这些资产一直留在所有者的钱包里。',
    circuit: '一个 TapeOut 电路（#{id}）',
    circuitHelp: '谁持有它，谁就拥有为一个网站提供服务的容器。',
    holdsIt: '所有者仍持有它。',
    holds: '所有者仍持有',
    notHeld: '目前不在所有者的钱包里。',
    toHeir: '如果计划释放，它将交给 {heir}。',
    toHeirs: '如果计划释放，继承人按上面的份额分配。',
    wait: '计划已释放：现在任何人都可以把它交付出去。',
    partly: '金库只能转移其中的 {percent}%。',
    engineers: '面向工程师',
    timingLine:
      '每 {period} 签到一次，告诉它“我还在”。错过 {threshold} 次签到后，任何人都可以拉响警报，之后所有者还有 {window} 可以取消。',
    untrustedNote: '打字机字体的名称来自代币本身：任何人都能在那里写任何内容。请相信地址，不要相信名称。',
    recoveryPowerOwner:
      '钱包恢复已开启：{n} 位守护人中有 {k} 位共同行动，就能把金库覆盖的资产 100% 转到他们选定的任何钱包。只有在 {window} 的警报窗口期结束前签到，你才能阻止。',
    recoveryPowerOther:
      '钱包恢复已开启：{n} 位守护人中有 {k} 位共同行动，就能把金库覆盖的资产 100% 转到他们选定的任何钱包。只有在 {window} 的警报窗口期结束前签到，所有者才能阻止。',
    coverageLow: '对某些资产，金库只能转移其中一部分。继承人收到的会比所有者持有的少。',
  },
);
