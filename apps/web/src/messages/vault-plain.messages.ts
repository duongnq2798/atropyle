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
);
